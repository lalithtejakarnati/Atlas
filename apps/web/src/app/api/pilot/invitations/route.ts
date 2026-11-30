import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/server/supabase-server';

// Called by: /apps/web/src/app/admin/pilot/[cohortId]/invitations/page.tsx
// No existing file serves this purpose - new invitation management API
// Data schemas read/written: pilot_invitations (SELECT, INSERT), pilot_cohorts (SELECT for validation)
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

    // Check admin role
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    if (!profile || profile.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const cohortId = searchParams.get('cohortId');

    if (!cohortId) {
      return NextResponse.json({ error: 'Cohort ID is required' }, { status: 400 });
    }

    const { data, error } = await supabase
      .from('pilot_invitations')
      .select('*')
      .eq('cohort_id', cohortId)
      .order('created_at', { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ invitations: data || [] });
  } catch (error) {
    console.error('Get invitations error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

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

    // Check admin role
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    if (!profile || profile.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();
    const { cohortId, emails } = body;

    if (!cohortId || !emails || !Array.isArray(emails) || emails.length === 0) {
      return NextResponse.json({ error: 'Cohort ID and emails array are required' }, { status: 400 });
    }

    // Validate cohort exists
    const { data: cohort } = await supabase
      .from('pilot_cohorts')
      .select('id, capacity')
      .eq('id', cohortId)
      .single();

    if (!cohort) {
      return NextResponse.json({ error: 'Cohort not found' }, { status: 404 });
    }

    // Check capacity
    const { count: currentCount } = await supabase
      .from('pilot_participants')
      .select('*', { count: 'exact', head: true })
      .eq('cohort_id', cohortId);

    const { count: pendingCount } = await supabase
      .from('pilot_invitations')
      .select('*', { count: 'exact', head: true })
      .eq('cohort_id', cohortId)
      .eq('status', 'pending');

    const totalExpected = (currentCount || 0) + (pendingCount || 0) + emails.length;
    if (cohort.capacity && totalExpected > cohort.capacity) {
      return NextResponse.json({ error: `Would exceed cohort capacity of ${cohort.capacity}` }, { status: 400 });
    }

    const invitations = emails.map(email => ({
      cohort_id: cohortId,
      email: email.toLowerCase().trim(),
      invited_by: user.id,
    }));

    const { data, error } = await supabase
      .from('pilot_invitations')
      .insert(invitations)
      .select();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ invitations: data || [] }, { status: 201 });
  } catch (error) {
    console.error('Create invitations error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}