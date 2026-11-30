import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/server/supabase-server';

// Called by: /apps/web/src/app/pilot/onboarding/page.tsx (useEffect to load onboarding steps)
// No existing file serves this purpose - new onboarding steps API
// Data schemas read: pilot_cohorts (SELECT onboarding_steps)
// User instruction: "ATLAS — PHASE 11: LEARNER PILOT IMPLEMENTATION - Implement operational functionality for running a real learner pilot including cohort management, learner journey, learning outcome measurement, analytics dashboard, feedback collection, privacy/security"

export async function GET(request: NextRequest) {
  try {
    const supabase = await createSupabaseServerClient();
    if (!supabase) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 503 });
    }

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const cohortId = searchParams.get('cohortId');

    if (!cohortId) {
      return NextResponse.json({ error: 'Cohort ID is required' }, { status: 400 });
    }

    // Check access - admin or participant with valid invitation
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
      .select('onboarding_steps, name')
      .eq('id', cohortId)
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    if (!data) {
      return NextResponse.json({ error: 'Cohort not found' }, { status: 404 });
    }

    // Return onboarding steps with default if not set
    const steps = data.onboarding_steps || [
      { id: 'consent', title: 'Consent & Privacy', description: 'Review and accept consent', required: true },
      { id: 'profile', title: 'Profile Setup', description: 'Complete your learner profile', required: true },
      { id: 'baseline', title: 'Baseline Assessment', description: 'Take the initial skills assessment', required: true },
      { id: 'tutorial', title: 'Platform Tutorial', description: 'Learn how to use the platform', required: false },
      { id: 'welcome_video', title: 'Welcome Video', description: 'Watch the cohort welcome video', required: false },
    ];

    return NextResponse.json({ onboardingSteps: steps, cohortName: data.name });
  } catch (error) {
    console.error('Get onboarding steps error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}