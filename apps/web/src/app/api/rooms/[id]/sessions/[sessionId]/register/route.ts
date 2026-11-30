/**
 * Phase 15: Learning Rooms API - Session Registration
 * POST /api/rooms/[id]/sessions/[sessionId]/register - Register for session
 * DELETE /api/rooms/[id]/sessions/[sessionId]/register - Cancel registration
 * PATCH /api/rooms/[id]/sessions/[sessionId]/register - Submit feedback
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import {
  getRoom,
  getSession,
  registerForSession,
  cancelRegistration,
  submitSessionFeedback,
  type RoomRegistrationStatus
} from '@/lib/rooms/room-service';
import { createServerClient } from '@/lib/server/supabase-server';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; sessionId: string }> }
) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { id, sessionId } = await params;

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

    const session = await getSession(supabase, sessionId);
    if (!session || session.room_id !== id) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 });
    }

    // Check if session is still open for registration
    if (session.status !== 'scheduled') {
      return NextResponse.json({ error: 'Cannot register for this session' }, { status: 400 });
    }

    // Check if already registered
    const { data: existing } = await supabase
      .from('room_session_registrations')
      .select('id')
      .eq('session_id', sessionId)
      .eq('user_id', user.id)
      .single();

    if (existing) {
      return NextResponse.json({ error: 'Already registered' }, { status: 400 });
    }

    // Check capacity
    if (session.max_capacity) {
      const { count } = await supabase
        .from('room_session_registrations')
        .select('*', { count: 'exact', head: true })
        .eq('session_id', sessionId)
        .eq('status', 'registered');

      if ((count || 0) >= session.max_capacity) {
        return NextResponse.json({ error: 'Session is full' }, { status: 400 });
      }
    }

    const registration = await registerForSession(supabase, sessionId, user.id);

    return NextResponse.json({ registration }, { status: 201 });
  } catch (error) {
    console.error('Session registration POST error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; sessionId: string }> }
) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { id, sessionId } = await params;

    // Get current user
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const session = await getSession(supabase, sessionId);
    if (!session || session.room_id !== id) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 });
    }

    await cancelRegistration(supabase, sessionId, user.id);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Session registration DELETE error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; sessionId: string }> }
) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { id, sessionId } = await params;

    // Get current user
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const session = await getSession(supabase, sessionId);
    if (!session || session.room_id !== id) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 });
    }

    // Check if session is completed and user attended
    if (session.status !== 'completed') {
      return NextResponse.json({ error: 'Can only submit feedback for completed sessions' }, { status: 400 });
    }

    const { data: registration } = await supabase
      .from('room_session_registrations')
      .select('status')
      .eq('session_id', sessionId)
      .eq('user_id', user.id)
      .single();

    if (!registration || registration.status !== 'attended') {
      return NextResponse.json({ error: 'Must have attended the session to submit feedback' }, { status: 400 });
    }

    const body = await request.json();
    const { rating, feedback } = body;

    if (!rating || rating < 1 || rating > 5) {
      return NextResponse.json({ error: 'Rating must be between 1 and 5' }, { status: 400 });
    }

    const updated = await submitSessionFeedback(supabase, sessionId, user.id, rating, feedback);

    return NextResponse.json({ registration: updated });
  } catch (error) {
    console.error('Session registration PATCH error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}