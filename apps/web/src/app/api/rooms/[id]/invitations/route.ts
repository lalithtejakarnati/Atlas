/**
 * Phase 15: Learning Rooms API - Invitations
 * GET /api/rooms/[id]/invitations - Get room invitations
 * POST /api/rooms/[id]/invitations - Create invitation
 * PATCH /api/rooms/[id]/invitations - Accept/decline/cancel invitation
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import {
  getRoom,
  createInvitation,
  getInvitations,
  acceptInvitation,
  declineInvitation,
  cancelInvitation,
  type CreateInvitationInput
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
      .select('role')
      .eq('room_id', id)
      .eq('user_id', user.id)
      .eq('status', 'active')
      .single();

    const isOwner = room.owner_id === user.id;
    const isModerator = membership?.role === 'moderator' || membership?.role === 'owner';

    // Only owner/moderators can see all invitations for the room
    // Regular users can only see their own
    const invitations = await getInvitations(supabase, user.id, isOwner || isModerator ? id : undefined);

    // Filter to relevant invitations for non-moderators
    const filteredInvitations = (isOwner || isModerator)
      ? invitations
      : invitations.filter(inv => inv.invitee_id === user.id || inv.inviter_id === user.id);

    return NextResponse.json({ invitations: filteredInvitations });
  } catch (error) {
    console.error('Room invitations GET error:', error);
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

    // Check permissions - owner/moderators can invite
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
      return NextResponse.json({ error: 'Insufficient permissions to invite' }, { status: 403 });
    }

    const body = await request.json();

    const input: CreateInvitationInput = {
      room_id: id,
      invitee_id: body.invitee_id,
      invitee_email: body.invitee_email,
      role: body.role || 'member',
      message: body.message,
      expires_at: body.expires_at,
    };

    if (!input.invitee_id && !input.invitee_email) {
      return NextResponse.json({ error: 'Invitee ID or email is required' }, { status: 400 });
    }

    // Check if already a member
    if (input.invitee_id) {
      const existing = await supabase
        .from('room_memberships')
        .select('id')
        .eq('room_id', id)
        .eq('user_id', input.invitee_id)
        .eq('status', 'active')
        .single();

      if (existing.data) {
        return NextResponse.json({ error: 'User is already a member' }, { status: 400 });
      }
    }

    // Check for existing pending invitation
    if (input.invitee_id) {
      const existing = await supabase
        .from('room_invitations')
        .select('id')
        .eq('room_id', id)
        .eq('invitee_id', input.invitee_id)
        .eq('status', 'pending')
        .single();

      if (existing.data) {
        return NextResponse.json({ error: 'Pending invitation already exists' }, { status: 400 });
      }
    }

    const invitation = await createInvitation(supabase, input, user.id);

    return NextResponse.json({ invitation }, { status: 201 });
  } catch (error) {
    console.error('Room invitations POST error:', error);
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

    const body = await request.json();
    const { invitationId, action } = body;

    if (!invitationId || !action) {
      return NextResponse.json({ error: 'Invitation ID and action are required' }, { status: 400 });
    }

    let result;

    switch (action) {
      case 'accept':
        result = await acceptInvitation(supabase, invitationId, user.id);
        break;
      case 'decline':
        result = await declineInvitation(supabase, invitationId, user.id);
        break;
      case 'cancel':
        result = await cancelInvitation(supabase, invitationId, user.id);
        break;
      default:
        return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
    }

    return NextResponse.json({ invitation: result });
  } catch (error) {
    console.error('Room invitations PATCH error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}