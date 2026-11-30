/**
 * Phase 13: Teaching Session Snapshots API
 * GET /api/ai/snapshots - List user's session snapshots
 * POST /api/ai/snapshots - Create a new session snapshot
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { SnapshotType } from '@/lib/ai/types';
import { createServerClient } from '@/lib/server/supabase-server';

export async function GET(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get('session_id');
    const snapshotType = searchParams.get('snapshot_type') as SnapshotType | null;
    const limit = parseInt(searchParams.get('limit') ?? '20', 10);
    const offset = parseInt(searchParams.get('offset') ?? '0', 10);

    let query = supabase
      .from('teaching_session_snapshots')
      .select('id, session_id, user_id, snapshot_type, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (sessionId) {
      query = query.eq('session_id', sessionId);
    }
    if (snapshotType) {
      query = query.eq('snapshot_type', snapshotType);
    }

    const { data: snapshots, error } = await query;

    if (error) {
      console.error('[Snapshots API] Error fetching:', error);
      return NextResponse.json({ error: 'Failed to fetch snapshots' }, { status: 500 });
    }

    return NextResponse.json({ snapshots: snapshots ?? [] });
  } catch (error) {
    console.error('[Snapshots API] Error fetching:', error);
    return NextResponse.json({ error: 'Failed to fetch snapshots' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { sessionId, snapshotType } = body;

    if (!sessionId || typeof sessionId !== 'string') {
      return NextResponse.json({ error: 'sessionId is required' }, { status: 400 });
    }

    // Verify session belongs to user
    const { data: session } = await supabase
      .from('teaching_sessions')
      .select('id')
      .eq('id', sessionId)
      .eq('user_id', user.id)
      .single();

    if (!session) {
      return NextResponse.json({ error: 'Teaching session not found or access denied' }, { status: 404 });
    }

    // Validate snapshot type
    const validTypes: SnapshotType[] = ['auto', 'manual', 'pre_doubt', 'post_doubt'];
    if (snapshotType && !validTypes.includes(snapshotType)) {
      return NextResponse.json({ error: 'Invalid snapshotType' }, { status: 400 });
    }

    // Create snapshot directly in database
    const { data: snapshot, error } = await supabase
      .from('teaching_session_snapshots')
      .insert({
        session_id: sessionId,
        user_id: user.id,
        snapshot_type: snapshotType ?? 'manual',
        session_state: {},
        activities_state: {},
        artifacts_state: {},
        practice_state: {},
        adaptation_state: {},
        memory_state: {},
      })
      .select()
      .single();

    if (error) {
      console.error('[Snapshots API] Error creating:', error);
      return NextResponse.json({ error: 'Failed to create snapshot' }, { status: 500 });
    }

    return NextResponse.json({ snapshot }, { status: 201 });
  } catch (error) {
    console.error('[Snapshots API] Error creating:', error);
    if (error instanceof Error && error.message.includes('Invalid')) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ error: 'Failed to create snapshot' }, { status: 500 });
  }
}