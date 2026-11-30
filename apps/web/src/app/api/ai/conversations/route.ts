/**
 * Phase 9: AI Conversations API
 * GET /api/ai/conversations - List user's conversations
 * POST /api/ai/conversations - Create new conversation
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { getProviderRegistry } from '@/lib/ai/providers/provider-factory';
import { createAIService } from '@/lib/ai/service';
import { createServerClient } from '@/lib/server/supabase-server';

export async function GET(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const contextType = searchParams.get('context_type');
    const contextId = searchParams.get('context_id');
    const limit = parseInt(searchParams.get('limit') ?? '20', 10);
    const offset = parseInt(searchParams.get('offset') ?? '0', 10);

    let query = supabase
      .from('ai_conversations')
      .select('*')
      .eq('user_id', user.id)
      .order('updated_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (contextType) {
      query = query.eq('context_type', contextType);
    }
    if (contextId) {
      query = query.eq('context_id', contextId);
    }

    const { data: conversations, error } = await query;

    if (error) {
      console.error('[AI Conversations] Error fetching:', error);
      return NextResponse.json({ error: 'Failed to fetch conversations' }, { status: 500 });
    }

    return NextResponse.json({ conversations: conversations ?? [] });
  } catch (error) {
    console.error('[AI Conversations] Unexpected error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { context_type, context_id, title } = body;

    if (!context_type || !['lesson', 'exercise', 'project', 'portfolio', 'general'].includes(context_type)) {
      return NextResponse.json({ error: 'Invalid context_type' }, { status: 400 });
    }

    const { data: conversation, error } = await supabase
      .from('ai_conversations')
      .insert({
        user_id: user.id,
        context_type,
        context_id: context_id ?? null,
        title: title ?? 'New Conversation',
      })
      .select()
      .single();

    if (error) {
      console.error('[AI Conversations] Error creating:', error);
      return NextResponse.json({ error: 'Failed to create conversation' }, { status: 500 });
    }

    return NextResponse.json({ conversation }, { status: 201 });
  } catch (error) {
    console.error('[AI Conversations] Unexpected error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}