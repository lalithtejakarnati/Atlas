/**
 * Phase 7: Assessment & Competency Tracking
 * GET /api/assessments/[id]/submissions - Get all submissions for an assessment (instructor/admin)
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { createServerClient } from '@/lib/server/supabase-server';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { id } = await params;

    // Get current user
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Check if user is admin or instructor
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    const isAdminOrInstructor = profile?.role === 'admin' || profile?.role === 'instructor';

    if (!isAdminOrInstructor) {
      return NextResponse.json({ error: 'Forbidden - Instructor or Admin required' }, { status: 403 });
    }

    // Fetch assessment
    const { data: assessment } = await supabase
      .from('assessments')
      .select('id, title')
      .eq('id', id)
      .single();

    if (!assessment) {
      return NextResponse.json({ error: 'Assessment not found' }, { status: 404 });
    }

    // Fetch all submissions (completed attempts) for this assessment
    const { data: attempts, error } = await supabase
      .from('assessment_attempts')
      .select(`
        id,
        user_id,
        score,
        status,
        submitted_at,
        rubric_score,
        rubric_evaluated_at,
        profiles!inner(email)
      `)
      .eq('assessment_id', id)
      .in('status', ['submitted', 'timed_out'])
      .order('submitted_at', { ascending: false });

    if (error) {
      console.error('Error fetching submissions:', error);
      return NextResponse.json({ error: 'Failed to fetch submissions' }, { status: 500 });
    }

    const submissions = (attempts || []).map((attempt: any) => ({
      id: attempt.id,
      user_id: attempt.user_id,
      user_email: attempt.profiles?.email || 'Unknown',
      score: attempt.score,
      status: attempt.status,
      submitted_at: attempt.submitted_at,
      rubric_evaluated: !!attempt.rubric_evaluated_at,
    }));

    return NextResponse.json({ submissions });
  } catch (error) {
    console.error('Get submissions error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}