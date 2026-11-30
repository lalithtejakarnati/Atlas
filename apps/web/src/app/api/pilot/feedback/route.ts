import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/server/supabase-server';

// Called by: /apps/web/src/app/pilot/feedback/page.tsx (handleSubmit)
// No existing file serves this purpose - new pilot feedback submission API
// Data schemas read/written: learner_feedback (INSERT with is_pilot_feedback=true, cohort_phase, would_recommend)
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
    const { userId, cohortId, ...feedbackData } = body;

    // Verify the userId matches the authenticated user
    if (userId !== user.id) {
      return NextResponse.json({ error: 'Invalid user' }, { status: 403 });
    }

    // Verify participant exists in cohort
    const { data: participant } = await supabase
      .from('pilot_participants')
      .select('id')
      .eq('cohort_id', cohortId)
      .eq('user_id', userId)
      .single();

    if (!participant) {
      return NextResponse.json({ error: 'Not enrolled in this cohort' }, { status: 403 });
    }

    // Validate rating
    if (feedbackData.rating !== undefined && (feedbackData.rating < 1 || feedbackData.rating > 5)) {
      return NextResponse.json({ error: 'Rating must be between 1 and 5' }, { status: 400 });
    }

    const { data, error } = await supabase
      .from('learner_feedback')
      .insert({
        user_id: userId,
        cohort_id: cohortId,
        ...feedbackData,
        is_pilot_feedback: true,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ feedback: data }, { status: 201 });
  } catch (error) {
    console.error('Submit feedback error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}