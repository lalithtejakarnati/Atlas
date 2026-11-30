import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/server/supabase-server';

// Called by: /apps/web/src/app/pilot/onboarding/page.tsx (handleSubmit for consent step)
// No existing file serves this purpose - new participant consent API
// Data schemas read/written: pilot_participants (UPDATE consent_given)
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
    const { participantId, consentGiven } = body;

    if (!participantId || consentGiven === undefined) {
      return NextResponse.json({ error: 'Participant ID and consentGiven are required' }, { status: 400 });
    }

    // Verify participant belongs to user
    const { data: participant } = await supabase
      .from('pilot_participants')
      .select('user_id')
      .eq('id', participantId)
      .single();

    if (!participant) {
      return NextResponse.json({ error: 'Participant not found' }, { status: 404 });
    }

    if (participant.user_id !== user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { data, error } = await supabase
      .from('pilot_participants')
      .update({ consent_given: consentGiven })
      .eq('id', participantId)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ participant: data });
  } catch (error) {
    console.error('Update consent error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}