/**
 * Phase 16: Collaborative Coding API - WebRTC Signaling
 * GET /api/collab/webrtc - Get WebRTC signals for a room
 * POST /api/collab/webrtc - Create WebRTC signal
 * DELETE /api/collab/webrtc - Delete user's WebRTC signals
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import {
  createWebRTCSignal,
  getWebRTCSignals,
  deleteWebRTCSignals,
  type CreateWebRTCSignalInput,
  type WebRTCSignalType,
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
    const since = searchParams.get('since');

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

    const signals = await getWebRTCSignals(supabase, roomId, user.id, since || undefined);

    return NextResponse.json({ signals });
  } catch (error) {
    console.error('WebRTC signals GET error:', error);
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

    const input: CreateWebRTCSignalInput = {
      room_id: body.room_id,
      session_id: body.session_id,
      target_id: body.target_id,
      type: body.type,
      payload: body.payload,
    };

    if (!input.room_id || !input.type || !input.payload) {
      return NextResponse.json({ error: 'Room ID, type, and payload are required' }, { status: 400 });
    }

    // Validate signal type
    const validTypes: WebRTCSignalType[] = ['offer', 'answer', 'ice-candidate', 'join', 'leave', 'renegotiate'];
    if (!validTypes.includes(input.type)) {
      return NextResponse.json({ error: 'Invalid signal type' }, { status: 400 });
    }

    // Check room membership
    const room = await getRoom(supabase, input.room_id);
    if (!room) {
      return NextResponse.json({ error: 'Room not found' }, { status: 404 });
    }

    const { data: membership } = await supabase
      .from('room_memberships')
      .select('id')
      .eq('room_id', input.room_id)
      .eq('user_id', user.id)
      .eq('status', 'active')
      .single();

    if (!membership && room.owner_id !== user.id) {
      return NextResponse.json({ error: 'Not a member of this room' }, { status: 403 });
    }

    const signal = await createWebRTCSignal(supabase, input, user.id);

    return NextResponse.json({ signal }, { status: 201 });
  } catch (error) {
    console.error('WebRTC signal POST error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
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

    await deleteWebRTCSignals(supabase, roomId, user.id);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('WebRTC signals DELETE error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}