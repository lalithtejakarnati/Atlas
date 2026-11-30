import { createServerClient } from '@supabase/ssr';
import { NextRequest, NextResponse } from 'next/server';

const ALLOWED_CONTEXT_TYPES = ['lesson', 'exercise', 'general', 'onboarding', 'week1', 'final'];
const ALLOWED_CATEGORIES = ['confusing', 'broken', 'missing', 'suggestion', 'praise', 'other'];

export async function POST(request: NextRequest) {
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

  try {
    const body = await request.json();
    const { rating, category, text, context_type, context_id, metadata } = body;

    // Validation
    if (!rating || typeof rating !== 'number' || rating < 1 || rating > 5) {
      return NextResponse.json({ error: 'Rating must be 1-5' }, { status: 400 });
    }

    if (!category || !ALLOWED_CATEGORIES.includes(category)) {
      return NextResponse.json({ error: 'Invalid category' }, { status: 400 });
    }

    if (!context_type || !ALLOWED_CONTEXT_TYPES.includes(context_type)) {
      return NextResponse.json({ error: 'Invalid context_type' }, { status: 400 });
    }

    if (text && typeof text === 'string' && text.length > 5000) {
      return NextResponse.json({ error: 'Feedback text too long (max 5000 chars)' }, { status: 400 });
    }

    // Get user's cohort
    const { data: participant } = await supabase
      .from('pilot_participants')
      .select('cohort_id')
      .eq('user_id', user.id)
      .maybeSingle();

    // Insert feedback
    const { data, error } = await supabase
      .from('learner_feedback')
      .insert({
        user_id: user.id,
        cohort_id: participant?.cohort_id || null,
        context_type,
        context_id: context_id || null,
        rating,
        feedback_text: text || null,
        category,
        metadata: metadata || {},
      })
      .select('id, created_at')
      .single();

    if (error) {
      console.error('[Feedback API] Insert error:', error);
      return NextResponse.json({ error: 'Failed to save feedback' }, { status: 500 });
    }

    return NextResponse.json({ success: true, id: data.id, created_at: data.created_at });

  } catch (err) {
    console.error('[Feedback API] Unexpected error:', err);
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }
}