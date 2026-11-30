import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/server/supabase-server';

// Called by: /apps/web/src/lib/pilot/pilot-service.ts (recordProblemSolvingIndicator)
// No existing file serves this purpose - new problem-solving indicators API
// Data schemas read/written: problem_solving_indicators (INSERT)
// User instruction: "ATLAS — PHASE 11: LEARNER PILOT IMPLEMENTATION - Implement operational functionality for running a real learner pilot including cohort management, learner journey, learning outcome measurement, analytics dashboard, feedback collection, privacy/security"

export async function POST(request: NextRequest) {
  try {
    const supabase = await createSupabaseServerClient();
    if (!supabase) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 503 });
    }

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { cohortId, participantId, assignmentId, indicatorType, value, context } = body;

    if (!cohortId || !participantId || !assignmentId || !indicatorType || value === undefined) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    // Verify participant exists in cohort
    const { data: participant } = await supabase
      .from('pilot_participants')
      .select('id, user_id')
      .eq('id', participantId)
      .eq('cohort_id', cohortId)
      .single();

    if (!participant) {
      return NextResponse.json({ error: 'Participant not found in cohort' }, { status: 404 });
    }

    // Only allow recording for own progress or admin
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    const isAdmin = profile?.role === 'admin';
    const isOwner = participant.user_id === user.id;

    if (!isAdmin && !isOwner) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Call the database function
    const { error } = await supabase.rpc('record_problem_solving_indicator', {
      p_cohort_id: cohortId,
      p_participant_id: participantId,
      p_assignment_id: assignmentId,
      p_indicator_type: indicatorType,
      p_value: value,
      p_context: context || {},
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Record indicator error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}