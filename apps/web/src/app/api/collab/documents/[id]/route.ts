/**
 * Phase 16: Collaborative Coding API - Individual Document
 * GET /api/collab/documents/[id] - Get document details
 * PATCH /api/collab/documents/[id] - Update document
 * DELETE /api/collab/documents/[id] - Delete document
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import {
  getCollabDocument,
  updateCollabDocument,
  deleteCollabDocument,
  type UpdateCollabDocumentInput,
} from '@/lib/collab';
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

    const document = await getCollabDocument(supabase, id);
    if (!document) {
      return NextResponse.json({ error: 'Document not found' }, { status: 404 });
    }

    // Check room membership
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

    // Load Yjs state if available
    const { state, version } = await (await import('@/lib/collab/collab-service')).loadYjsState(supabase, id);

    return NextResponse.json({
      document: {
        ...document,
        yjs_state: state,
        version,
      },
    });
  } catch (error) {
    console.error('Collab document GET error:', error);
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

    const document = await getCollabDocument(supabase, id);
    if (!document) {
      return NextResponse.json({ error: 'Document not found' }, { status: 404 });
    }

    // Check room membership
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

    const body = await request.json();

    const input: UpdateCollabDocumentInput = {
      title: body.title,
      content: body.content,
      yjs_state: body.yjs_state ? Uint8Array.from(Buffer.from(body.yjs_state, 'base64')) : undefined,
      version: body.version,
    };

    const updated = await updateCollabDocument(supabase, id, input);

    return NextResponse.json({ document: updated });
  } catch (error) {
    console.error('Collab document PATCH error:', error);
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

    const document = await getCollabDocument(supabase, id);
    if (!document) {
      return NextResponse.json({ error: 'Document not found' }, { status: 404 });
    }

    // Check permissions - owner or document creator can delete
    const room = await getRoom(supabase, document.room_id);
    if (!room) {
      return NextResponse.json({ error: 'Room not found' }, { status: 404 });
    }

    const isOwner = room.owner_id === user.id;
    const isCreator = document.created_by === user.id;

    if (!isOwner && !isCreator) {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 });
    }

    await deleteCollabDocument(supabase, id);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Collab document DELETE error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}