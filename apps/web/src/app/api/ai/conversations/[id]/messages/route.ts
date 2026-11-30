/**
 * Phase 9: AI Conversation Messages API
 * GET /api/ai/conversations/[id]/messages - Get conversation messages
 * POST /api/ai/conversations/[id]/messages - Send message (non-streaming)
 * POST /api/ai/conversations/[id]/messages/stream - Send message (streaming)
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { createAIService } from '@/lib/ai/service';
import { createServerClient } from '@/lib/server/supabase-server';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;

    // Verify conversation belongs to user
    const { data: conversation, error: convError } = await supabase
      .from('ai_conversations')
      .select('id')
      .eq('id', id)
      .eq('user_id', user.id)
      .single();

    if (convError || !conversation) {
      return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
    }

    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get('limit') ?? '50', 10);
    const before = searchParams.get('before');

    let query = supabase
      .from('ai_messages')
      .select('*')
      .eq('conversation_id', id)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (before) {
      query = query.lt('created_at', before);
    }

    const { data: messages, error } = await query;

    if (error) {
      console.error('[AI Messages] Error fetching:', error);
      return NextResponse.json({ error: 'Failed to fetch messages' }, { status: 500 });
    }

    // Return in chronological order
    return NextResponse.json({ messages: (messages ?? []).reverse() });
  } catch (error) {
    console.error('[AI Messages] Unexpected error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();
    const { message, stream } = body;

    if (!message || typeof message !== 'string') {
      return NextResponse.json({ error: 'Message is required' }, { status: 400 });
    }

    // Verify conversation belongs to user
    const { data: conversation, error: convError } = await supabase
      .from('ai_conversations')
      .select('*')
      .eq('id', id)
      .eq('user_id', user.id)
      .single();

    if (convError || !conversation) {
      return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
    }

    // Handle streaming request
    if (stream === true) {
      return handleStreamingMessage(supabase, user.id, conversation, message);
    }

    // Non-streaming response
    return handleRegularMessage(supabase, user.id, conversation, message);
  } catch (error) {
    console.error('[AI Messages] Unexpected error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

async function handleRegularMessage(
  supabase: any,
  userId: string,
  conversation: { id: string; context_type: string; context_id: string | null },
  message: string
): Promise<NextResponse> {
  const service = await createAIService(userId);

  const response = await service.continueConversation({
    message,
    contextType: conversation.context_type as any,
    contextId: conversation.context_id,
  });

  // Save user message
  await supabase.from('ai_messages').insert({
    conversation_id: conversation.id,
    role: 'user',
    content: message,
  });

  // Save assistant message
  const { data: assistantMessage } = await supabase
    .from('ai_messages')
    .insert({
      conversation_id: conversation.id,
      role: 'assistant',
      content: response.content,
      tokens_used: response.usage.totalTokens,
      model: response.model,
    })
    .select()
    .single();

  // Update conversation timestamp
  await supabase
    .from('ai_conversations')
    .update({ updated_at: new Date().toISOString() })
    .eq('id', conversation.id);

  return NextResponse.json({
    message: assistantMessage,
    usage: response.usage,
  });
}

async function handleStreamingMessage(
  supabase: any,
  userId: string,
  conversation: { id: string; context_type: string; context_id: string | null },
  message: string
): Promise<NextResponse> {
  const service = await createAIService(userId);

  // Save user message first
  await supabase.from('ai_messages').insert({
    conversation_id: conversation.id,
    role: 'user',
    content: message,
  });

  // Create a streaming response
  const encoder = new TextEncoder();
  let fullContent = '';
  let totalTokens = 0;

  const stream = new ReadableStream({
    async start(controller) {
      try {
        for await (const chunk of service.streamResponse({
          prompt: message,
          options: {
            temperature: 0.7,
            maxTokens: 1000,
            stream: true,
          },
        })) {
          fullContent += chunk.content;

          // Send chunk as SSE
          const data = JSON.stringify({
            content: chunk.content,
            isComplete: chunk.isComplete,
            usage: chunk.usage,
          });
          controller.enqueue(encoder.encode(`data: ${data}\n\n`));

          if (chunk.isComplete && chunk.usage) {
            totalTokens = chunk.usage.totalTokens;
          }
        }

        // Save assistant message
        await supabase.from('ai_messages').insert({
          conversation_id: conversation.id,
          role: 'assistant',
          content: fullContent,
          tokens_used: totalTokens,
          model: service.getProvider().config.model,
        });

        // Update conversation timestamp
        await supabase
          .from('ai_conversations')
          .update({ updated_at: new Date().toISOString() })
          .eq('id', conversation.id);

        controller.enqueue(encoder.encode('data: [DONE]\n\n'));
        controller.close();
      } catch (error) {
        console.error('[AI Streaming] Error:', error);
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ error: 'Stream error' })}\n\n`));
        controller.close();
      }
    },
  });

  return new NextResponse(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  });
}