/**
 * Phase 15: Learning Rooms API - Moderation
 * GET /api/rooms/[id]/moderation - Get moderation actions
 * POST /api/rooms/[id]/moderation - Create moderation action
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import {
  getRoom,
  createModerationAction,
  getModerationActions,
  type CreateModerationActionInput,
  type ModerationActionType
} from '@/lib/rooms/room-service';
import { createServerClient } from '@/lib/server/supabase-server';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { id } = await params;

    // Get current user
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const room = await getRoom(supabase, id);
    if (!room) {
      return NextResponse.json({ error: 'Room not found' }, { status: 404 });
    }

    // Check permissions - only moderators/owner can view moderation log
    const { data: membership } = await supabase
      .from('room_memberships')
      .select('role')
      .eq('room_id', id)
      .eq('user_id', user.id)
      .eq('status', 'active')
      .single();

    const isOwner = room.owner_id === user.id;
    const isModerator = membership?.role === 'moderator' || membership?.role === 'owner';

    if (!isOwner && !isModerator) {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 });
    }

    const actions = await getModerationActions(supabase, id);

    return NextResponse.json({ actions });
  } catch (error) {
    console.error('Room moderation GET error:', error);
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
    const { id } = await params;

    // Get current user
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const room = await getRoom(supabase, id);
    if (!room) {
      return NextResponse.json({ error: 'Room not found' }, { status: 404 });
    }

    // Check permissions - only moderators/owner can moderate
    const { data: membership } = await supabase
      .from('room_memberships')
      .select('role')
      .eq('room_id', id)
      .eq('user_id', user.id)
      .eq('status', 'active')
      .single();

    const isOwner = room.owner_id === user.id;
    const isModerator = membership?.role === 'moderator' || membership?.role === 'owner';

    if (!isOwner && !isModerator) {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 });
    }

    const body = await request.json();

    const input: CreateModerationActionInput = {
      room_id: id,
      target_user_id: body.target_user_id,
      action: body.action,
      reason: body.reason,
      duration_minutes: body.duration_minutes,
      related_message_id: body.related_message_id,
    };

    if (!input.target_user_id || !input.action || !input.reason) {
      return NextResponse.json({ error: 'Target user, action, and reason are required' }, { status: 400 });
    }

    // Cannot moderate owner
    if (input.target_user_id === room.owner_id) {
      return NextResponse.json({ error: 'Cannot moderate room owner' }, { status: 400 });
    }

    // Cannot moderate other moderators unless owner
    if (!isOwner) {
      const { data: targetMembership } = await supabase
        .from('room_memberships')
        .select('role')
        .eq('room_id', id)
        .eq('user_id', input.target_user_id)
        .single();

      if (targetMembership?.role === 'moderator' || targetMembership?.role === 'owner') {
        return NextResponse.json({ error: 'Cannot moderate other moderators' }, { status: 403 });
      }
    }

    // Validate action type
    const validActions: ModerationActionType[] = ['warn', 'mute', 'ban', 'kick', 'delete_message', 'lock_room'];
    if (!validActions.includes(input.action)) {
      return NextResponse.json({ error: 'Invalid moderation action' }, { status: 400 });
    }

    // For mute/ban, duration is required
    if ((input.action === 'mute' || input.action === 'ban') && !input.duration_minutes) {
      return NextResponse.json({ error: 'Duration is required for mute/ban actions' }, { status: 400 });
    }

    const action = await createModerationAction(supabase, input, user.id);

    return NextResponse.json({ action }, { status: 201 });
  } catch (error) {
    console.error('Room moderation POST error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}