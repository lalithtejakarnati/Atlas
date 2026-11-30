/**
 * Phase 13: Teaching Doubt Detail API
 * GET /api/ai/doubts/[id] - Get a specific doubt
 * PATCH /api/ai/doubts/[id] - Resolve a specific doubt
 */

import { SupabaseClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { StudentSatisfaction } from '@/lib/ai/types';
import { createServerClient } from '@/lib/server/supabase-server';

async function getDoubtAndVerify(supabase: SupabaseClient, userId: string, doubtId: string) {
  const { data, error } = await supabase
    .from('teaching_doubts')
    .select('*')
    .eq('id', doubtId)
    .eq('user_id', userId)
    .single();

  if (error) {
    if (error.code === 'PGRST116') return null;
    throw new Error(`Failed to fetch doubt: ${error.message}`);
  }
  return data;
}

export async function GET(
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
    const doubt = await getDoubtAndVerify(supabase, user.id, id);

    if (!doubt) {
      return NextResponse.json({ error: 'Doubt not found' }, { status: 404 });
    }

    // Also fetch related activities and artifacts if resolved
    let resolutionActivities = [];
    let resolutionArtifacts = [];

    if (doubt.resolution_activities && doubt.resolution_activities.length > 0) {
      const { data: activities } = await supabase
        .from('teaching_activities')
        .select('*')
        .in('id', doubt.resolution_activities);
      resolutionActivities = activities ?? [];
    }

    if (doubt.resolution_artifacts && doubt.resolution_artifacts.length > 0) {
      const { data: artifacts } = await supabase
        .from('visual_learning_artifacts')
        .select('*')
        .in('id', doubt.resolution_artifacts);
      resolutionArtifacts = artifacts ?? [];
    }

    return NextResponse.json({
      doubt,
      resolutionActivities,
      resolutionArtifacts,
    });
  } catch (error) {
    console.error('[Doubt Detail API] Error fetching:', error);
    return NextResponse.json({ error: 'Failed to fetch doubt' }, { status: 500 });
  }
}

export async function PATCH(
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
    const body = await request.json();
    const {
      resolutionExplanation,
      resolutionActivities,
      resolutionArtifacts,
      studentSatisfaction,
    } = body;

    // Verify ownership first
    const existing = await getDoubtAndVerify(supabase, user.id, id);
    if (!existing) {
      return NextResponse.json({ error: 'Doubt not found' }, { status: 404 });
    }

    // Validate satisfaction if provided
    const validSatisfaction: StudentSatisfaction[] = ['satisfied', 'partial', 'unsatisfied'];
    if (studentSatisfaction && !validSatisfaction.includes(studentSatisfaction)) {
      return NextResponse.json({ error: 'Invalid studentSatisfaction' }, { status: 400 });
    }

    // Update doubt directly in database
    const { data: updatedDoubt, error } = await supabase
      .from('teaching_doubts')
      .update({
        status: 'resolved',
        resolution_explanation: resolutionExplanation ?? null,
        resolution_activities: resolutionActivities ?? [],
        resolution_artifacts: resolutionArtifacts ?? [],
        student_satisfaction: studentSatisfaction ?? null,
        resolved_at: new Date().toISOString(),
      })
      .eq('id', id)
      .eq('user_id', user.id)
      .select()
      .single();

    if (error) {
      console.error('[Doubt Detail API] Error resolving:', error);
      return NextResponse.json({ error: 'Failed to resolve doubt' }, { status: 500 });
    }

    return NextResponse.json({ doubt: updatedDoubt });
  } catch (error) {
    console.error('[Doubt Detail API] Error resolving:', error);
    if (error instanceof Error && error.message.includes('Invalid')) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ error: 'Failed to resolve doubt' }, { status: 500 });
  }
}