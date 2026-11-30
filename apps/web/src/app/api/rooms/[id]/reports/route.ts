/**
 * Phase 15: Learning Rooms API - Reports
 * GET /api/rooms/[id]/reports - Get reports (moderators only)
 * POST /api/rooms/[id]/reports - Create report
 * PATCH /api/rooms/[id]/reports - Resolve report (moderators only)
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import {
  getRoom,
  createReport,
  getReports,
  resolveReport,
  type CreateReportInput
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

    // Check permissions - only moderators/owner can view reports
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

    const reports = await getReports(supabase, id);

    return NextResponse.json({ reports });
  } catch (error) {
    console.error('Room reports GET error:', error);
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

    const body = await request.json();

    const input: CreateReportInput = {
      room_id: id,
      reported_user_id: body.reported_user_id,
      reported_message_id: body.reported_message_id,
      report_type: body.report_type,
      description: body.description,
    };

    if (!input.report_type) {
      return NextResponse.json({ error: 'Report type is required' }, { status: 400 });
    }

    if (!input.reported_user_id && !input.reported_message_id) {
      return NextResponse.json({ error: 'Reported user or message is required' }, { status: 400 });
    }

    const validTypes = ['harassment', 'spam', 'inappropriate_content', 'cheating', 'other'];
    if (!validTypes.includes(input.report_type)) {
      return NextResponse.json({ error: 'Invalid report type' }, { status: 400 });
    }

    const report = await createReport(supabase, input, user.id);

    return NextResponse.json({ report }, { status: 201 });
  } catch (error) {
    console.error('Room reports POST error:', error);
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

    // Check permissions - only moderators/owner can resolve reports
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

    const body = await request.json();
    const { reportId, resolution, actionTaken } = body;

    if (!reportId || !resolution) {
      return NextResponse.json({ error: 'Report ID and resolution are required' }, { status: 400 });
    }

    const report = await resolveReport(supabase, reportId, resolution, user.id, actionTaken);

    return NextResponse.json({ report });
  } catch (error) {
    console.error('Room reports PATCH error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}