/**
 * Phase 16: Collaborative Coding API - Presence
 * GET /api/collab/presence - Get presence for a room/document
 * POST /api/collab/presence - Update presence
 * DELETE /api/collab/presence - Remove presence
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import {
  upsertPresence,
  updatePresence,
  getPresence,
  removePresence,
  cleanupStalePresence,
  type PresenceUpdate,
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
    const documentId = searchParams.get('document_id');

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

    const presence = await getPresence(supabase, roomId, documentId || undefined);

    return NextResponse.json({ presence });
  } catch (error) {
    console.error('Presence GET error:', error);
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

    const roomId = body.room_id;
    const documentId = body.document_id;
    const update: PresenceUpdate = {
      cursor_position: body.cursor_position,
      selection: body.selection,
      status: body.status,
      metadata: body.metadata,
    };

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

    // Get user profile for name/avatar
    const { data: profile } = await supabase
      .from('profiles')
      .select('display_name, avatar_url')
      .eq('id', user.id)
      .single();

    // Use a consistent color based on user ID
    const colors = [
      '#FF6B6B', '#4ECDC4', '#45B7D1', '#FFBE0B', '#FB5607',
      '#8338EC', '#3A86FF', '#06D6A0', '#FF006E', '#8AC926',
    ];
    const colorIndex = user.id.split('').reduce((acc: number, char: string) => acc + char.charCodeAt(0), 0) % colors.length;

    let presence;
    if (Object.keys(update).length > 0) {
      // Update existing presence
      presence = await updatePresence(supabase, roomId, user.id, documentId, update);
      if (!presence) {
        // Create new presence if doesn't exist
        presence = await upsertPresence(supabase, {
          room_id: roomId,
          document_id: documentId,
          user_id: user.id,
          user_name: profile?.display_name || user.email?.split('@')[0] || 'Anonymous',
          user_avatar: profile?.avatar_url,
          color: colors[colorIndex],
          status: update.status || 'active',
          ...update,
        });
      }
    } else {
      // Just upsert presence (join)
      presence = await upsertPresence(supabase, {
        room_id: roomId,
        document_id: documentId,
        user_id: user.id,
        user_name: profile?.display_name || user.email?.split('@')[0] || 'Anonymous',
        user_avatar: profile?.avatar_url,
        color: colors[colorIndex],
        status: 'active',
      });
    }

    return NextResponse.json({ presence });
  } catch (error) {
    console.error('Presence POST error:', error);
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
    const documentId = searchParams.get('document_id');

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

    await removePresence(supabase, roomId, user.id, documentId || undefined);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Presence DELETE error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}