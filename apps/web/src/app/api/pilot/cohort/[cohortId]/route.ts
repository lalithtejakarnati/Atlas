import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/server/supabase-server';

// Called by: /apps/web/src/app/pilot/join/[token]/page.tsx, /apps/web/src/app/pilot/journey/page.tsx
// No existing file serves this purpose - new cohort retrieval API
// Data schemas read: pilot_cohorts (SELECT)
// User instruction: "ATLAS — PHASE 11: LEARNER PILOT IMPLEMENTATION - Implement operational functionality for running a real learner pilot including cohort management, learner journey, learning outcome measurement, analytics dashboard, feedback collection, privacy/security"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ cohortId: string }> }
) {
  try {
    const supabase = await createSupabaseServerClient();
    if (!supabase) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 503 });
    }

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { cohortId } = await params;

    // Check access - admin or participant
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    const isAdmin = profile?.role === 'admin';

    if (!isAdmin) {
      // Check if participant in cohort
      const { data: participant } = await supabase
        .from('pilot_participants')
        .select('id')
        .eq('cohort_id', cohortId)
        .eq('user_id', user.id)
        .single();

      if (!participant) {
        // Also allow if they have a valid invitation
        const { data: profileData } = await supabase
          .from('profiles')
          .select('email')
          .eq('id', user.id)
          .single();

        const { data: invitation } = await supabase
          .from('pilot_invitations')
          .select('id')
          .eq('cohort_id', cohortId)
          .eq('email', profileData?.email)
          .eq('status', 'pending')
          .gt('expires_at', new Date().toISOString())
          .single();

        if (!invitation) {
          return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        }
      }
    }

    const { data, error } = await supabase
      .from('pilot_cohorts')
      .select('*')
      .eq('id', cohortId)
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    if (!data) {
      return NextResponse.json({ error: 'Cohort not found' }, { status: 404 });
    }

    return NextResponse.json({ cohort: data });
  } catch (error) {
    console.error('Get cohort error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}