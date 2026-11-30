/**
 * Phase 16: Collaborative Coding API - Whiteboard
 * GET /api/collab/whiteboard - Get whiteboard snapshots
 * POST /api/collab/whiteboard - Save whiteboard snapshot
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import {
  getCollabDocument,
  saveWhiteboardSnapshot,
  getWhiteboardSnapshots,
  getLatestWhiteboardSnapshot,
  type ExcalidrawState,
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
    const documentId = searchParams.get('document_id');
    const latest = searchParams.get('latest') === 'true';
    const limit = parseInt(searchParams.get('limit') || '10');

    if (!documentId) {
      return NextResponse.json({ error: 'Document ID is required' }, { status: 400 });
    }

    // Check document and room membership
    const document = await getCollabDocument(supabase, documentId);
    if (!document) {
      return NextResponse.json({ error: 'Document not found' }, { status: 404 });
    }

    const room = await getRoom(supabase, document.room_id);
    if (!room) {
      return NextResponse.json({ error: 'Room not found' }, { status: 404 });
    }

    const { data: membership } = await supabase
      .from('room_memberships')
      .select('id')
      .eq('room_id', document.room_id)
      .eq('user_id', user.id)
      .eq('status', 'active')
      .single();

    if (!membership && room.owner_id !== user.id) {
      return NextResponse.json({ error: 'Not a member of this room' }, { status: 403 });
    }

    if (latest) {
      const snapshot = await getLatestWhiteboardSnapshot(supabase, documentId);
      return NextResponse.json({ snapshot });
    }

    const snapshots = await getWhiteboardSnapshots(supabase, documentId, limit);

    return NextResponse.json({ snapshots });
  } catch (error) {
    console.error('Whiteboard GET error:', error);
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

    const documentId = body.document_id;
    const state: ExcalidrawState = body.state;

    if (!documentId || !state) {
      return NextResponse.json({ error: 'Document ID and state are required' }, { status: 400 });
    }

    // Check document and room membership
    const document = await getCollabDocument(supabase, documentId);
    if (!document) {
      return NextResponse.json({ error: 'Document not found' }, { status: 404 });
    }

    // Verify document is a whiteboard type
    if (document.type !== 'whiteboard') {
      return NextResponse.json({ error: 'Document is not a whiteboard' }, { status: 400 });
    }

    const room = await getRoom(supabase, document.room_id);
    if (!room) {
      return NextResponse.json({ error: 'Room not found' }, { status: 404 });
    }

    const { data: membership } = await supabase
      .from('room_memberships')
      .select('id')
      .eq('room_id', document.room_id)
      .eq('user_id', user.id)
      .eq('status', 'active')
      .single();

    if (!membership && room.owner_id !== user.id) {
      return NextResponse.json({ error: 'Not a member of this room' }, { status: 403 });
    }

    const snapshot = await saveWhiteboardSnapshot(supabase, documentId, state, user.id);

    return NextResponse.json({ snapshot }, { status: 201 });
  } catch (error) {
    console.error('Whiteboard POST error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}