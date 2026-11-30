/**
 * Phase 15: Learning Rooms API - Sessions
 * GET /api/rooms/[id]/sessions - Get room sessions
 * POST /api/rooms/[id]/sessions - Create session
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import {
  getRoom,
  createSession,
  getRoomSessions,
  type CreateSessionInput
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

    // Check membership
    const { data: membership } = await supabase
      .from('room_memberships')
      .select('id')
      .eq('room_id', id)
      .eq('user_id', user.id)
      .eq('status', 'active')
      .single();

    if (!membership && room.owner_id !== user.id) {
      return NextResponse.json({ error: 'Not a member of this room' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status') as 'scheduled' | 'live' | 'completed' | 'cancelled' | null;

    const sessions = await getRoomSessions(supabase, id, status || undefined);

    // Get user's registration status for each session
    const sessionIds = sessions.map(s => s.id);
    const registrations: Record<string, any> = {};

    if (sessionIds.length > 0) {
      const { data: regs } = await supabase
        .from('room_session_registrations')
        .select('*')
        .eq('user_id', user.id)
        .in('session_id', sessionIds);

      if (regs) {
        for (const reg of regs) {
          registrations[reg.session_id] = reg;
        }
      }
    }

    const sessionsWithRegistration = sessions.map(session => ({
      ...session,
      user_registration: registrations[session.id] || null,
    }));

    return NextResponse.json({ sessions: sessionsWithRegistration });
  } catch (error) {
    console.error('Room sessions GET error:', error);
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

    // Check permissions - owner/moderators can create sessions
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
      return NextResponse.json({ error: 'Insufficient permissions to create sessions' }, { status: 403 });
    }

    const body = await request.json();

    const input: CreateSessionInput = {
      room_id: id,
      title: body.title,
      description: body.description,
      session_type: body.session_type,
      scheduled_at: body.scheduled_at,
      duration_minutes: body.duration_minutes || 60,
      max_capacity: body.max_capacity,
      is_recorded: body.is_recorded,
      ai_facilitator_plan: body.ai_facilitator_plan,
      session_settings: body.session_settings,
      tags: body.tags,
    };

    if (!input.title) {
      return NextResponse.json({ error: 'Session title is required' }, { status: 400 });
    }

    if (!input.scheduled_at) {
      return NextResponse.json({ error: 'Scheduled time is required' }, { status: 400 });
    }

    const session = await createSession(supabase, input, user.id);

    return NextResponse.json({ session }, { status: 201 });
  } catch (error) {
    console.error('Room sessions POST error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}