/**
 * Phase 13: Teaching Session Snapshot Detail API
 * POST /api/ai/snapshots/[id] - Restore a session from a snapshot
 */

import { SupabaseClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { createServerClient } from '@/lib/server/supabase-server';

async function getSnapshotAndVerify(supabase: SupabaseClient, userId: string, snapshotId: string) {
  const { data, error } = await supabase
    .from('teaching_session_snapshots')
    .select('*')
    .eq('id', snapshotId)
    .eq('user_id', userId)
    .single();

  if (error) {
    if (error.code === 'PGRST116') return null;
    throw new Error(`Failed to fetch snapshot: ${error.message}`);
  }
  return data;
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;

    // Verify ownership
    const existing = await getSnapshotAndVerify(supabase, user.id, id);
    if (!existing) {
      return NextResponse.json({ error: 'Snapshot not found' }, { status: 404 });
    }

    // Restore from snapshot directly in database
    // We'll fetch the session state from the snapshot and create a new session
    const { data: restoredSession, error } = await supabase
      .from('teaching_sessions')
      .insert({
        user_id: user.id,
        conversation_id: existing.session_state?.conversationId || '',
        session_type: existing.session_state?.sessionType || 'lesson_teaching',
        status: 'active',
        lesson_id: existing.session_state?.lessonId || null,
        exercise_id: existing.session_state?.exerciseId || null,
        project_id: existing.session_state?.projectId || null,
        learning_objective: existing.session_state?.learningObjective || null,
        current_concept: existing.session_state?.currentConcept || null,
        concepts_covered: existing.session_state?.conceptsCovered || [],
        started_at: new Date().toISOString(),
        last_activity_at: new Date().toISOString(),
        difficulty_adjustment: existing.session_state?.difficultyAdjustment || 0,
        pace_adjustment: existing.session_state?.paceAdjustment || 'normal',
        metadata: {
          ...existing.session_state?.metadata,
          restored_from_snapshot: id,
        },
      })
      .select()
      .single();

    if (error) {
      console.error('[Snapshot Detail API] Error restoring:', error);
      return NextResponse.json({ error: 'Failed to restore from snapshot' }, { status: 500 });
    }

    return NextResponse.json({
      session: restoredSession,
      restored: true,
    });
  } catch (error) {
    console.error('[Snapshot Detail API] Error restoring:', error);
    if (error instanceof Error && error.message.includes('Invalid')) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ error: 'Failed to restore from snapshot' }, { status: 500 });
  }
}