/**
 * Phase 15: Learning Rooms API - Individual Room
 * GET /api/rooms/[id] - Get room details
 * PATCH /api/rooms/[id] - Update room
 * DELETE /api/rooms/[id] - Delete room
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import {
  getRoom,
  updateRoom,
  deleteRoom,
  type UpdateRoomInput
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

    // Check if user is a member (for private rooms)
    if (room.requires_approval) {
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
    }

    // Get user's membership if they're a member
    const { data: membership } = await supabase
      .from('room_memberships')
      .select('*')
      .eq('room_id', id)
      .eq('user_id', user.id)
      .single();

    // Get unread count
    let unread_count = 0;
    if (membership?.last_read_at) {
      const { count } = await supabase
        .from('room_messages')
        .select('*', { count: 'exact', head: true })
        .eq('room_id', id)
        .gt('created_at', membership.last_read_at)
        .eq('is_deleted', false);
      unread_count = count || 0;
    } else if (membership) {
      const { count } = await supabase
        .from('room_messages')
        .select('*', { count: 'exact', head: true })
        .eq('room_id', id)
        .eq('is_deleted', false);
      unread_count = count || 0;
    }

    return NextResponse.json({
      room: {
        ...room,
        membership: membership || null,
        is_member: !!membership,
        unread_count,
      }
    });
  } catch (error) {
    console.error('Room GET error:', error);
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

    // Check if user is owner or moderator
    const { data: membership } = await supabase
      .from('room_memberships')
      .select('role')
      .eq('room_id', id)
      .eq('user_id', user.id)
      .eq('status', 'active')
      .single();

    const room = await getRoom(supabase, id);
    if (!room) {
      return NextResponse.json({ error: 'Room not found' }, { status: 404 });
    }

    const isOwner = room.owner_id === user.id;
    const isModerator = membership?.role === 'moderator' || membership?.role === 'owner';

    if (!isOwner && !isModerator) {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 });
    }

    const body = await request.json();

    const input: UpdateRoomInput = {
      name: body.name,
      description: body.description,
      room_type: body.room_type,
      subject: body.subject,
      technologies: body.technologies,
      skill_level: body.skill_level,
      max_members: body.max_members,
      is_active: body.is_active,
      is_nsfw: body.is_nsfw,
      requires_approval: body.requires_approval,
      avatar_url: body.avatar_url,
      cover_url: body.cover_url,
      rules: body.rules,
      tags: body.tags,
      settings: body.settings,
    };

    const updatedRoom = await updateRoom(supabase, id, input);

    return NextResponse.json({ room: updatedRoom });
  } catch (error) {
    console.error('Room PATCH error:', error);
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

    // Check if user is owner
    const room = await getRoom(supabase, id);
    if (!room) {
      return NextResponse.json({ error: 'Room not found' }, { status: 404 });
    }

    if (room.owner_id !== user.id) {
      return NextResponse.json({ error: 'Only the room owner can delete the room' }, { status: 403 });
    }

    await deleteRoom(supabase, id);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Room DELETE error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}