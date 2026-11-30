/**
 * Phase 16: Collaborative Coding API - Collaborative Sessions
 * GET /api/collab/sessions - List collaborative sessions for a room
 * POST /api/collab/sessions - Create new collaborative session
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import {
  createCollabSession,
  getRoomCollabSessions,
  type CreateCollabSessionInput,
} from '@/lib/collab';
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
    const status = searchParams.get('status');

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
      .select('id')
      .eq('room_id', roomId)
      .eq('user_id', user.id)
      .eq('status', 'active')
      .single();

    if (!membership && room.owner_id !== user.id) {
      return NextResponse.json({ error: 'Not a member of this room' }, { status: 403 });
    }

    const sessions = await getRoomCollabSessions(supabase, roomId, status || undefined);

    return NextResponse.json({ sessions });
  } catch (error) {
    console.error('Collab sessions GET error:', error);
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

    const input: CreateCollabSessionInput = {
      room_id: body.room_id,
      title: body.title,
      description: body.description,
      session_type: body.session_type,
      scheduled_at: body.scheduled_at,
      max_participants: body.max_participants,
      settings: body.settings,
    };

    if (!input.room_id || !input.title || !input.session_type) {
      return NextResponse.json({ error: 'Room ID, title, and session type are required' }, { status: 400 });
    }

    // Check room membership and permissions
    const room = await getRoom(supabase, input.room_id);
    if (!room) {
      return NextResponse.json({ error: 'Room not found' }, { status: 404 });
    }

    const { data: membership } = await supabase
      .from('room_memberships')
      .select('role')
      .eq('room_id', input.room_id)
      .eq('user_id', user.id)
      .eq('status', 'active')
      .single();

    const isOwner = room.owner_id === user.id;
    const isModerator = membership?.role === 'moderator' || membership?.role === 'owner';

    if (!isOwner && !isModerator) {
      return NextResponse.json({ error: 'Insufficient permissions to create sessions' }, { status: 403 });
    }

    const session = await createCollabSession(supabase, input, user.id);

    return NextResponse.json({ session }, { status: 201 });
  } catch (error) {
    console.error('Collab sessions POST error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}