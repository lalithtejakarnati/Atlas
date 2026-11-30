/**
 * Phase 15: Learning Rooms API - Members
 * GET /api/rooms/[id]/members - Get room members
 * POST /api/rooms/[id]/members - Join room (or invite)
 * PATCH /api/rooms/[id]/members - Update membership (role, status, notifications)
 * DELETE /api/rooms/[id]/members - Leave room or remove member
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import {
  getRoom,
  getRoomMembers,
  getUserMembership,
  joinRoom,
  leaveRoom,
  updateMembershipRole,
  updateMembershipStatus,
  updateNotificationLevel,
  markMessagesAsRead,
  type RoomRole,
  type RoomMembershipStatus,
  type NotificationLevel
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

    const members = await getRoomMembers(supabase, id);

    return NextResponse.json({ members });
  } catch (error) {
    console.error('Room members GET error:', error);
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

    // Check if already a member
    const existingMembership = await getUserMembership(supabase, id, user.id);
    if (existingMembership?.status === 'active') {
      return NextResponse.json({ error: 'Already a member' }, { status: 400 });
    }

    // Check if room requires approval
    if (room.requires_approval && room.owner_id !== user.id) {
      // Create invitation instead
      return NextResponse.json({
        error: 'This room requires approval to join',
        requiresApproval: true
      }, { status: 403 });
    }

    // Check max members
    if (room.member_count >= room.max_members) {
      return NextResponse.json({ error: 'Room is full' }, { status: 400 });
    }

    const membership = await joinRoom(supabase, { room_id: id }, user.id);

    return NextResponse.json({ membership }, { status: 201 });
  } catch (error) {
    console.error('Room members POST error:', error);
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

    const room = await getRoom(supabase, id);
    if (!room) {
      return NextResponse.json({ error: 'Room not found' }, { status: 404 });
    }

    const body = await request.json();
    const { targetUserId, role, status, notificationLevel, mutedUntil, bannedUntil, banReason } = body;

    // If targeting another user, check permissions
    if (targetUserId && targetUserId !== user.id) {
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

      if (role) {
        const updated = await updateMembershipRole(supabase, id, targetUserId, role as RoomRole);
        return NextResponse.json({ membership: updated });
      }

      if (status) {
        const updated = await updateMembershipStatus(supabase, id, targetUserId, status as RoomMembershipStatus, {
          muted_until: mutedUntil,
          banned_until: bannedUntil,
          ban_reason: banReason,
        });
        return NextResponse.json({ membership: updated });
      }
    } else {
      // Self-updates
      if (notificationLevel) {
        await updateNotificationLevel(supabase, id, user.id, notificationLevel as NotificationLevel);
        return NextResponse.json({ success: true });
      }

      if (body.markRead) {
        await markMessagesAsRead(supabase, id, user.id);
        return NextResponse.json({ success: true });
      }
    }

    return NextResponse.json({ error: 'Invalid update' }, { status: 400 });
  } catch (error) {
    console.error('Room members PATCH error:', error);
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

    const { searchParams } = new URL(request.url);
    const targetUserId = searchParams.get('userId');

    const room = await getRoom(supabase, id);
    if (!room) {
      return NextResponse.json({ error: 'Room not found' }, { status: 404 });
    }

    // If removing another user, check permissions
    if (targetUserId && targetUserId !== user.id) {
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

      // Cannot remove owner
      if (targetUserId === room.owner_id) {
        return NextResponse.json({ error: 'Cannot remove room owner' }, { status: 400 });
      }

      await updateMembershipStatus(supabase, id, targetUserId, 'left');
      return NextResponse.json({ success: true });
    }

    // Self leave - cannot leave if owner
    if (room.owner_id === user.id) {
      return NextResponse.json({ error: 'Owner cannot leave. Transfer ownership or delete room.' }, { status: 400 });
    }

    await leaveRoom(supabase, id, user.id);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Room members DELETE error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}