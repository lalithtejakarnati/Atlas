/**
 * Phase 16: Collaborative Coding API - Documents
 * GET /api/collab/documents - List documents for a room
 * POST /api/collab/documents - Create new collaborative document
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import {
  createCollabDocument,
  getRoomCollabDocuments,
  type CreateCollabDocumentInput,
  type CollabDocumentType,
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
    const type = searchParams.get('type') as CollabDocumentType | null;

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

    const documents = await getRoomCollabDocuments(supabase, roomId, type || undefined);

    return NextResponse.json({ documents });
  } catch (error) {
    console.error('Collab documents GET error:', error);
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

    const input: CreateCollabDocumentInput = {
      room_id: body.room_id,
      session_id: body.session_id,
      type: body.type,
      title: body.title,
      content: body.content,
      language: body.language,
    };

    if (!input.room_id || !input.type || !input.title) {
      return NextResponse.json({ error: 'Room ID, type, and title are required' }, { status: 400 });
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

    const document = await createCollabDocument(supabase, input, user.id);

    return NextResponse.json({ document }, { status: 201 });
  } catch (error) {
    console.error('Collab documents POST error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}