/**
 * Phase 15: Learning Rooms API - Messages
 * GET /api/rooms/[id]/messages - Get room messages
 * POST /api/rooms/[id]/messages - Send a message
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import {
  getRoom,
  sendMessage,
  getMessages,
  editMessage,
  deleteMessage,
  type SendMessageInput,
  type GetMessagesInput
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

    // Check membership
    const { data: membership } = await supabase
      .from('room_memberships')
      .select('id')
      .eq('room_id', id)
      .eq('user_id', user.id)
      .eq('status', 'active')
      .single();

    const room = await getRoom(supabase, id);
    if (!room) {
      return NextResponse.json({ error: 'Room not found' }, { status: 404 });
    }

    if (!membership && room.owner_id !== user.id) {
      return NextResponse.json({ error: 'Not a member of this room' }, { status: 403 });
    }

    // Parse query parameters
    const { searchParams } = new URL(request.url);

    const input: GetMessagesInput = {
      room_id: id,
      limit: parseInt(searchParams.get('limit') || '50'),
      before: searchParams.get('before') || undefined,
      after: searchParams.get('after') || undefined,
      message_type: searchParams.get('message_type') as GetMessagesInput['message_type'],
    };

    const messages = await getMessages(supabase, input);

    return NextResponse.json({ messages });
  } catch (error) {
    console.error('Room messages GET error:', error);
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

    // Check membership
    const { data: membership } = await supabase
      .from('room_memberships')
      .select('id')
      .eq('room_id', id)
      .eq('user_id', user.id)
      .eq('status', 'active')
      .single();

    const room = await getRoom(supabase, id);
    if (!room) {
      return NextResponse.json({ error: 'Room not found' }, { status: 404 });
    }

    if (!membership && room.owner_id !== user.id) {
      return NextResponse.json({ error: 'Not a member of this room' }, { status: 403 });
    }

    // Check if muted
    if (membership && membership.status === 'muted' && membership.muted_until && new Date(membership.muted_until) > new Date()) {
      return NextResponse.json({ error: 'You are muted in this room' }, { status: 403 });
    }

    const body = await request.json();

    const input: SendMessageInput = {
      room_id: id,
      content: body.content,
      message_type: body.message_type,
      reply_to_id: body.reply_to_id,
      metadata: body.metadata,
    };

    if (!input.content || !input.content.trim()) {
      return NextResponse.json({ error: 'Message content is required' }, { status: 400 });
    }

    const message = await sendMessage(supabase, input, user.id);

    return NextResponse.json({ message }, { status: 201 });
  } catch (error) {
    console.error('Room messages POST error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}