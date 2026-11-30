/**
 * Phase 16: Collaborative Coding API - Individual Collaborative Session
 * GET /api/collab/sessions/[id] - Get session details
 * PATCH /api/collab/sessions/[id] - Update session (start/end/update)
 * DELETE /api/collab/sessions/[id] - Delete session
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import {
  getCollabSession,
  updateCollabSession,
  startCollabSession,
  endCollabSession,
} from '@/lib/collab/collab-service';
import { getRoom } from '@/lib/rooms/room-service';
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

    const session = await getCollabSession(supabase, id);
    if (!session) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 });
    }

    // Check room membership
    const room = await getRoom(supabase, session.room_id);
    if (!room) {
      return NextResponse.json({ error: 'Room not found' }, { status: 404 });
    }

    const { data: membership } = await supabase
      .from('room_memberships')
      .select('id')
      .eq('room_id', session.room_id)
      .eq('user_id', user.id)
      .eq('status', 'active')
      .single();

    if (!membership && room.owner_id !== user.id) {
      return NextResponse.json({ error: 'Not a member of this room' }, { status: 403 });
    }

    // Get associated documents
    const { data: documents } = await supabase
      .from('collab_documents')
      .select('*')
      .eq('session_id', id)
      .order('updated_at', { ascending: false });

    return NextResponse.json({
      session: {
        ...session,
        documents: documents || [],
      },
    });
  } catch (error) {
    console.error('Collab session GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PATCH(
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

    const session = await getCollabSession(supabase, id);
    if (!session) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 });
    }

    // Check permissions
    const room = await getRoom(supabase, session.room_id);
    if (!room) {
      return NextResponse.json({ error: 'Room not found' }, { status: 404 });
    }

    const { data: membership } = await supabase
      .from('room_memberships')
      .select('role')
      .eq('room_id', session.room_id)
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
      updatedSession = await startCollabSession(supabase, id);
    } else if (action === 'end') {
      updatedSession = await endCollabSession(supabase, id);
    } else {
      updatedSession = await updateCollabSession(supabase, id, updateData);
    }

    return NextResponse.json({ session: updatedSession });
  } catch (error) {
    console.error('Collab session PATCH error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(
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

    const session = await getCollabSession(supabase, id);
    if (!session) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 });
    }

    // Check permissions
    const room = await getRoom(supabase, session.room_id);
    if (!room) {
      return NextResponse.json({ error: 'Room not found' }, { status: 404 });
    }

    const { data: membership } = await supabase
      .from('room_memberships')
      .select('role')
      .eq('room_id', session.room_id)
      .eq('user_id', user.id)
      .eq('status', 'active')
      .single();

    const isOwner = room.owner_id === user.id;
    const isModerator = membership?.role === 'moderator' || membership?.role === 'owner';
    const isHost = session.host_id === user.id;

    if (!isOwner && !isModerator && !isHost) {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 });
    }

    // Soft delete
    await updateCollabSession(supabase, id, { status: 'ended', ended_at: new Date().toISOString() });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Collab session DELETE error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}