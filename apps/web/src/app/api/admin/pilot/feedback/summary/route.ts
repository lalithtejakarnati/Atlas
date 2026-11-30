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

  // Build query with cohort filtering
  let query = supabase
    .from('learner_feedback')
    .select('context_type, category, rating, feedback_text')
    .order('created_at', { ascending: true });

  if (cohortId) {
    query = query.eq('cohort_id', cohortId);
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
      return NextResponse.json({
        by_context: {},
        by_category: {},
        avg_rating: 0,
        nps: 0,
        total: 0
      });
    }
  }

  // Get all feedback for calculations
  const { data: allFeedback, error } = await query;

  if (error) {
    console.error('[Admin Feedback Summary API] Query error:', error);
    return NextResponse.json({ error: 'Failed to fetch feedback summary' }, { status: 500 });
  }

  const feedback = allFeedback || [];
  const total = feedback.length;

  // By context type
  const byContext: Record<string, number> = {};
  for (const f of feedback) {
    byContext[f.context_type] = (byContext[f.context_type] || 0) + 1;
  }

  // By category
  const byCategory: Record<string, number> = {};
  for (const f of feedback) {
    byCategory[f.category] = (byCategory[f.category] || 0) + 1;
  }

  // Average rating
  const avgRating = total > 0
    ? feedback.reduce((sum, f) => sum + f.rating, 0) / total
    : 0;

  // NPS (from final questionnaire context_type='final', rating is 0-10)
  const finalFeedback = feedback.filter(f => f.context_type === 'final' && f.rating <= 10);
  const nps = finalFeedback.length > 0
    ? (finalFeedback.filter(f => f.rating >= 9).length / finalFeedback.length * 100) -
      (finalFeedback.filter(f => f.rating <= 6).length / finalFeedback.length * 100)
    : 0;

  return NextResponse.json({
    by_context: byContext,
    by_category: byCategory,
    avg_rating: Math.round(avgRating * 100) / 100,
    nps: Math.round(nps),
    total
  });
}