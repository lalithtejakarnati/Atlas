import { createServerClient } from '@supabase/ssr';
import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  const supabaseResponse = NextResponse.next({ request: { headers: request.headers } });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() { return request.cookies.getAll(); },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
      cookieOptions: { name: 'sb-127-auth-token' },
    }
  );

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Verify admin/instructor role
  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single();

  if (!profile || !['admin', 'instructor'].includes(profile.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const cohortId = searchParams.get('cohort_id');
  const contextType = searchParams.get('context_type');
  const limit = parseInt(searchParams.get('limit') || '100');
  const offset = parseInt(searchParams.get('offset') || '0');

  let query = supabase
    .from('learner_feedback')
    .select(`
      id,
      user_id,
      cohort_id,
      context_type,
      context_id,
      rating,
      feedback_text,
      category,
      metadata,
      created_at,
      profiles:user_id (email, full_name)
    `)
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (cohortId) {
    query = query.eq('cohort_id', cohortId);
  }

  if (contextType) {
    query = query.eq('context_type', contextType);
  }

  // If instructor (not admin), filter to their cohorts
  if (profile.role === 'instructor') {
    const { data: instructorCohorts } = await supabase
      .from('pilot_participants')
      .select('cohort_id')
      .eq('user_id', user.id);

    const cohortIds = instructorCohorts?.map(c => c.cohort_id) || [];
    if (cohortIds.length > 0) {
      query = query.in('cohort_id', cohortIds);
    } else {
      return NextResponse.json({ feedback: [], total: 0 });
    }
  }

  const { data, error, count } = await query;

  if (error) {
    console.error('[Admin Feedback API] Query error:', error);
    return NextResponse.json({ error: 'Failed to fetch feedback' }, { status: 500 });
  }

  return NextResponse.json({
    feedback: data || [],
    total: count || 0,
    limit,
    offset
  });
}