/**
 * Phase 15: Learning Rooms API - Individual Session
 * GET /api/rooms/[id]/sessions/[sessionId] - Get session details
 * PATCH /api/rooms/[id]/sessions/[sessionId] - Update session
 * DELETE /api/rooms/[id]/sessions/[sessionId] - Delete session
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import {
  getRoom,
  getSession,
  updateSession,
  startSession,
  endSession,
  cancelSession,
  type RoomSessionStatus
} from '@/lib/rooms/room-service';
import { createServerClient } from '@/lib/server/supabase-server';

export async function GET(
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

    // Get attendee count
    const { count: attendeeCount } = await supabase
      .from('room_session_registrations')
      .select('*', { count: 'exact', head: true })
      .eq('session_id', sessionId)
      .eq('status', 'registered');

    // Get user's registration
    const { data: userRegistration } = await supabase
      .from('room_session_registrations')
      .select('*')
      .eq('session_id', sessionId)
      .eq('user_id', user.id)
      .single();

    return NextResponse.json({
      session: {
        ...session,
        attendee_count: attendeeCount || 0,
        user_registration: userRegistration || null,
      }
    });
  } catch (error) {
    console.error('Session GET error:', error);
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

    const room = await getRoom(supabase, id);
    if (!room) {
      return NextResponse.json({ error: 'Room not found' }, { status: 404 });
    }

    const session = await getSession(supabase, sessionId);
    if (!session || session.room_id !== id) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 });
    }

    // Check permissions - owner/moderators/host can update
    const { data: membership } = await supabase
      .from('room_memberships')
      .select('role')
      .eq('room_id', id)
      .eq('user_id', user.id)
      .eq('status', 'active')
      .single();

    const isOwner = room.owner_id === user.id;
    const isModerator = membership?.role === 'moderator' || membership?.role === 'owner';
    const isHost = session.host_id === user.id;

    if (!isOwner && !isModerator && !isHost) {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 });
    }

    const body = await request.json();
    const { action, ...updateData } = body;

    let updatedSession;

    if (action === 'start') {
      updatedSession = await startSession(supabase, sessionId);
    } else if (action === 'end') {
      updatedSession = await endSession(supabase, sessionId);
    } else if (action === 'cancel') {
      updatedSession = await cancelSession(supabase, sessionId);
    } else {
      updatedSession = await updateSession(supabase, sessionId, updateData);
    }

    return NextResponse.json({ session: updatedSession });
  } catch (error) {
    console.error('Session PATCH error:', error);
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

    const room = await getRoom(supabase, id);
    if (!room) {
      return NextResponse.json({ error: 'Room not found' }, { status: 404 });
    }

    const session = await getSession(supabase, sessionId);
    if (!session || session.room_id !== id) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 });
    }

    // Check permissions - owner/moderators/host can delete
    const { data: membership } = await supabase
      .from('room_memberships')
      .select('role')
      .eq('room_id', id)
      .eq('user_id', user.id)
      .eq('status', 'active')
      .single();

    const isOwner = room.owner_id === user.id;
    const isModerator = membership?.role === 'moderator' || membership?.role === 'owner';
    const isHost = session.host_id === user.id;

    if (!isOwner && !isModerator && !isHost) {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 });
    }

    // Soft delete - mark as cancelled
    await updateSession(supabase, sessionId, { status: 'cancelled' });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Session DELETE error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}