/**
 * Phase 16: Collaborative Coding API - AI Facilitator
 * GET /api/collab/ai-facilitator - Get AI facilitator config and actions
 * POST /api/collab/ai-facilitator - Run AI facilitator or update config
 * PATCH /api/collab/ai-facilitator - Update AI facilitator config
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import {
  getAIFacilitatorConfig,
  upsertAIFacilitatorConfig,
  createAIFacilitatorAction,
  getAIFacilitatorActions,
  runGroupAIFacilitator,
  generateGroupAISummary,
  generateGroupAISuggestions,
  getGroupAIContext,
  markAIFacilitatorActionExecuted,
  type AIFacilitatorConfig,
  type AIFacilitatorContext,
} from '@/lib/collab';
import { createGroupAIService } from '@/lib/ai/group-ai-service';
import { getRoom } from '@/lib/rooms/room-service';
import { createServerClient } from '@/lib/server/supabase-server';

export async function GET(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);

    // Get current user
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const roomId = searchParams.get('room_id');
    const sessionId = searchParams.get('session_id');
    const action = searchParams.get('action'); // 'config' | 'actions' | 'summary' | 'suggestions' | 'context'

    if (!roomId) {
      return NextResponse.json({ error: 'Room ID is required' }, { status: 400 });
    }

    // Check room membership
    const room = await getRoom(supabase, roomId);
    if (!room) {
      return NextResponse.json({ error: 'Room not found' }, { status: 404 });
    }

    const { data: membership } = await supabase
      .from('room_memberships')
      .select('role')
      .eq('room_id', roomId)
      .eq('user_id', user.id)
      .eq('status', 'active')
      .single();

    const isOwner = room.owner_id === user.id;
    const isModerator = membership?.role === 'moderator' || membership?.role === 'owner';

    // All actions require at least membership
    if (!membership) {
      return NextResponse.json({ error: 'Not a member of this room' }, { status: 403 });
    }

    if (action === 'actions') {
      const actions = await getAIFacilitatorActions(supabase, roomId, sessionId || undefined);
      return NextResponse.json({ actions });
    }

    if (action === 'summary') {
      if (!isOwner && !isModerator) {
        return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 });
      }
      const summary = await generateGroupAISummary(supabase, roomId, user.id, sessionId || undefined);
      return NextResponse.json({ summary });
    }

    if (action === 'suggestions') {
      if (!isOwner && !isModerator) {
        return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 });
      }
      const suggestions = await generateGroupAISuggestions(supabase, roomId, user.id, sessionId || undefined);
      return NextResponse.json({ suggestions });
    }

    if (action === 'context') {
      if (!isOwner && !isModerator) {
        return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 });
      }
      const context = await getGroupAIContext(supabase, roomId, user.id, sessionId || undefined);
      return NextResponse.json({ context });
    }

    const config = await getAIFacilitatorConfig(supabase, roomId);

    return NextResponse.json({ config });
  } catch (error) {
    console.error('AI Facilitator GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);

    // Get current user
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { action, ...data } = body;

    if (action === 'run') {
      // Run AI facilitator manually
      const roomId = data.room_id;
      const sessionId = data.session_id;
      const documentId = data.document_id;
      const topic = data.topic;

      if (!roomId) {
        return NextResponse.json({ error: 'Room ID is required' }, { status: 400 });
      }

      // Check permissions
      const room = await getRoom(supabase, roomId);
      if (!room) {
        return NextResponse.json({ error: 'Room not found' }, { status: 404 });
      }

      const { data: membership } = await supabase
        .from('room_memberships')
        .select('role')
        .eq('room_id', roomId)
        .eq('user_id', user.id)
        .eq('status', 'active')
        .single();

      const isOwner = room.owner_id === user.id;
      const isModerator = membership?.role === 'moderator' || membership?.role === 'owner';

      if (!isOwner && !isModerator) {
        return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 });
      }

      // Get recent messages for context
      const { data: recentMessages } = await supabase
        .from('room_messages')
        .select('user_id, content, created_at')
        .eq('room_id', roomId)
        .order('created_at', { ascending: false })
        .limit(50);

      // Get participants
      const { data: participants } = await supabase
        .from('room_memberships')
        .select('user_id')
        .eq('room_id', roomId)
        .eq('status', 'active');

      const context: AIFacilitatorContext = {
        roomId,
        sessionId,
        documentId,
        topic,
        participants: participants?.map((p: { user_id: string }) => p.user_id) || [],
        recentMessages: (recentMessages || []).reverse().map((m: { user_id: string; content: string; created_at: string }) => ({
          user_id: m.user_id,
          user_name: '', // Would need to join with profiles
          content: m.content,
          created_at: m.created_at,
        })),
        roomSettings: room.settings,
      };

      const responses = await runGroupAIFacilitator(supabase, context, user.id);

      return NextResponse.json({ responses });
    }

    if (action === 'stream') {
      // Streaming endpoint for real-time AI facilitator responses
      const roomId = data.room_id;
      const sessionId = data.session_id;
      const capability = data.capability;
      const role = data.role || 'moderator';
      const trigger = data.trigger || 'manual';

      if (!roomId || !capability) {
        return NextResponse.json({ error: 'Room ID and capability are required' }, { status: 400 });
      }

      const room = await getRoom(supabase, roomId);
      if (!room) {
        return NextResponse.json({ error: 'Room not found' }, { status: 404 });
      }

      const { data: membership } = await supabase
        .from('room_memberships')
        .select('role')
        .eq('room_id', roomId)
        .eq('user_id', user.id)
        .eq('status', 'active')
        .single();

      const isOwner = room.owner_id === user.id;
      const isModerator = membership?.role === 'moderator' || membership?.role === 'owner';

      if (!isOwner && !isModerator) {
        return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 });
      }

      // Create streaming response
      const encoder = new TextEncoder();
      const stream = new ReadableStream({
        async start(controller) {
          try {
            const groupAI = await createGroupAIService(roomId, user.id, sessionId);
            const context = await groupAI.getContext();

            const result = await groupAI.executeCapability(
              capability as any,
              context,
              trigger as any,
              role as any
            );

            // Send the response as Server-Sent Events
            controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'start', capability, role })}\n\n`));
            controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'content', content: result.response.content })}\n\n`));
            controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'complete', tokensUsed: result.tokensUsed, costUsd: result.costUsd })}\n\n`));
            controller.close();
          } catch (error) {
            controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'error', error: error instanceof Error ? error.message : 'Unknown error' })}\n\n`));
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

    if (action === 'session_start') {
      // Start a new AI facilitator session
      const roomId = data.room_id;
      const sessionId = data.session_id;
      const topic = data.topic;

      if (!roomId || !sessionId) {
        return NextResponse.json({ error: 'Room ID and Session ID are required' }, { status: 400 });
      }

      const room = await getRoom(supabase, roomId);
      if (!room) {
        return NextResponse.json({ error: 'Room not found' }, { status: 404 });
      }

      const { data: membership } = await supabase
        .from('room_memberships')
        .select('role')
        .eq('room_id', roomId)
        .eq('user_id', user.id)
        .eq('status', 'active')
        .single();

      const isOwner = room.owner_id === user.id;
      const isModerator = membership?.role === 'moderator' || membership?.role === 'owner';

      if (!isOwner && !isModerator) {
        return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 });
      }

      const groupAI = await createGroupAIService(supabase, roomId, user.id, sessionId);
      const context = await groupAI.getContext();

      // Create session record
      const { data: aiSession, error } = await supabase
        .from('ai_facilitator_sessions')
        .insert({
          room_id: roomId,
          session_id: sessionId,
          topic: topic || context.currentActivity,
          participants: (context.participants || []).map(p => typeof p === 'string' ? p : p.id),
          status: 'active',
          context_summary: '',
          started_at: new Date().toISOString(),
        })
        .select()
        .single();

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }

      return NextResponse.json({ session: aiSession });
    }

    if (action === 'session_end') {
      // End an AI facilitator session
      const roomId = data.room_id;
      const sessionId = data.session_id;

      if (!roomId || !sessionId) {
        return NextResponse.json({ error: 'Room ID and Session ID are required' }, { status: 400 });
      }

      const { error } = await supabase
        .from('ai_facilitator_sessions')
        .update({
          status: 'ended',
          ended_at: new Date().toISOString(),
        })
        .eq('room_id', roomId)
        .eq('session_id', sessionId)
        .eq('status', 'active');

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }

      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error) {
    console.error('AI Facilitator POST error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);

    // Get current user
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const roomId = body.room_id;
    const config: Partial<AIFacilitatorConfig> = body.config;

    if (!roomId || !config) {
      return NextResponse.json({ error: 'Room ID and config are required' }, { status: 400 });
    }

    // Check permissions - only owner/moderators
    const room = await getRoom(supabase, roomId);
    if (!room) {
      return NextResponse.json({ error: 'Room not found' }, { status: 404 });
    }

    const { data: membership } = await supabase
      .from('room_memberships')
      .select('role')
      .eq('room_id', roomId)
      .eq('user_id', user.id)
      .eq('status', 'active')
      .single();

    const isOwner = room.owner_id === user.id;
    const isModerator = membership?.role === 'moderator' || membership?.role === 'owner';

    if (!isOwner && !isModerator) {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 });
    }

    const updated = await upsertAIFacilitatorConfig(supabase, roomId, config, user.id);

    return NextResponse.json({ config: updated });
  } catch (error) {
    console.error('AI Facilitator PATCH error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}