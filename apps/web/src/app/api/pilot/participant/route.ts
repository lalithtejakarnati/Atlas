import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/server/supabase-server';

// Called by: /apps/web/src/app/pilot/onboarding/page.tsx, /apps/web/src/app/pilot/journey/page.tsx
// No existing file serves this purpose - new participant retrieval API
// Data schemas read: pilot_participants (SELECT)
// User instruction: "ATLAS — PHASE 11: LEARNER PILOT IMPLEMENTATION - Implement operational functionality for running a real learner pilot including cohort management, learner journey, learning outcome measurement, analytics dashboard, feedback collection, privacy/security"

export async function GET(request: NextRequest) {
  try {
    const supabase = await createSupabaseServerClient();
    if (!supabase) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 503 });
    }

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized', debug: { authUser: user?.id } }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');
    const cohortId = searchParams.get('cohortId');

    if (!userId || !cohortId) {
      return NextResponse.json({ error: 'User ID and Cohort ID are required' }, { status: 400 });
    }

    // Verify the userId matches the authenticated user or user is admin
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    const isAdmin = profile?.role === 'admin';
    const userIdMatch = userId !== user.id;

    // Add debug to all responses
    const debugInfo = { authUserId: user.id, queryUserId: userId, isAdmin, userIdMatch, profileRole: profile?.role, profileError: profileError?.message };

    if (!isAdmin && userIdMatch) {
      return NextResponse.json({ error: 'Forbidden', debug: debugInfo }, { status: 403 });
    }

    const { data, error } = await supabase
      .from('pilot_participants')
      .select('*')
      .eq('user_id', userId)
      .eq('cohort_id', cohortId)
      .single();

    if (error) {
      return NextResponse.json({ error: 'Participant not found', debug: debugInfo }, { status: 404 });
    }

    return NextResponse.json({ participant: data, debug: debugInfo });
  } catch (error) {
    console.error('Get participant error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}