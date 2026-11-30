/**
 * Phase 7: Assessment & Competency Tracking
 * GET /api/assessments/[id] - Get assessment details
 * PATCH /api/assessments/[id] - Update assessment (admin)
 * DELETE /api/assessments/[id] - Delete assessment (admin)
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { createAdminClient } from '@/lib/server/supabase-admin';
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

    // Check if user is admin
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    const isAdmin = profile?.role === 'admin';

    // Fetch assessment
    let query = supabase
      .from('assessments')
      .select(`
        *,
        courses(title),
        modules(title),
        lessons(title)
      `)
      .eq('id', id);

    if (!isAdmin) {
      query = query.eq('status', 'published');
    }

    const { data: assessment, error } = await query.single();

    if (error || !assessment) {
      return NextResponse.json({ error: 'Assessment not found' }, { status: 404 });
    }

    // Fetch sections with questions (hide solutions for non-admin)
    const { data: sections, error: sectionsError } = await supabase
      .from('assessment_sections')
      .select(`
        *,
        assessment_questions (
          id,
          type,
          prompt,
          explanation,
          position,
          points,
          partial_credit,
          required,
          config
        )
      `)
      .eq('assessment_id', id)
      .order('position');

    if (sectionsError) {
      console.error('Error fetching sections:', sectionsError);
      return NextResponse.json({ error: 'Failed to fetch assessment sections' }, { status: 500 });
    }

    // Sanitize questions for non-admin users
    const sanitizedSections = (sections || []).map((section: any) => ({
      ...section,
      assessment_questions: (section.assessment_questions || []).map((q: any) => {
        const config = q.config as any;
        if (!isAdmin && q.type === 'code') {
          return {
            ...q,
            config: {
              ...config,
              solution: undefined,
              test_cases: config.test_cases?.map((tc: any) => ({
                ...tc,
                expected_output: tc.hidden ? undefined : tc.expected_output,
              })),
            },
          };
        }
        return q;
      }),
    }));

    // Fetch rubric if exists
    const { data: rubric } = await supabase
      .from('rubrics')
      .select(`
        *,
        rubric_criteria (*)
      `)
      .eq('assessment_id', id)
      .single();

    // Fetch competency evidence mappings
    const { data: competencyEvidence } = await supabase
      .from('competency_evidence')
      .select(`
        *,
        competencies (id, code, name, level)
      `)
      .eq('assessment_id', id);

    // Get user's attempt info
    const { data: userAttempts } = await supabase
      .from('assessment_attempts')
      .select('id, started_at, submitted_at, status, score, total_points, earned_points')
      .eq('assessment_id', id)
      .eq('user_id', user.id)
      .order('started_at', { ascending: false });

    return NextResponse.json({
      assessment: {
        ...assessment,
        sections: sanitizedSections,
        rubric,
        competency_evidence: competencyEvidence || [],
        user_attempts: userAttempts || [],
        attempts_used: userAttempts?.length || 0,
        can_attempt: (userAttempts?.length || 0) < assessment.max_attempts,
      },
    });
  } catch (error) {
    console.error('Assessment GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PATCH(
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

    // Check admin role
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    if (profile?.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden - Admin required' }, { status: 403 });
    }

    const body = await request.json();
    const {
      title,
      description,
      assessment_type,
      time_limit_minutes,
      max_attempts,
      passing_score,
      shuffle_questions,
      shuffle_options,
      show_results_immediately,
      allow_review,
      status,
      course_id,
      module_id,
      lesson_id,
      position,
    } = body;

    const adminClient = await createAdminClient();
    const { data: assessment, error } = await adminClient
      .from('assessments')
      .update({
        ...(title !== undefined && { title }),
        ...(description !== undefined && { description }),
        ...(assessment_type !== undefined && { assessment_type }),
        ...(time_limit_minutes !== undefined && { time_limit_minutes }),
        ...(max_attempts !== undefined && { max_attempts }),
        ...(passing_score !== undefined && { passing_score }),
        ...(shuffle_questions !== undefined && { shuffle_questions }),
        ...(shuffle_options !== undefined && { shuffle_options }),
        ...(show_results_immediately !== undefined && { show_results_immediately }),
        ...(allow_review !== undefined && { allow_review }),
        ...(status !== undefined && { status }),
        ...(course_id !== undefined && { course_id }),
        ...(module_id !== undefined && { module_id }),
        ...(lesson_id !== undefined && { lesson_id }),
        ...(position !== undefined && { position }),
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('Error updating assessment:', error);
      return NextResponse.json({ error: 'Failed to update assessment' }, { status: 500 });
    }

    return NextResponse.json({ assessment });
  } catch (error) {
    console.error('Assessment PATCH error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(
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

    // Check admin role
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    if (profile?.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden - Admin required' }, { status: 403 });
    }

    const adminClient = await createAdminClient();
    const { error } = await adminClient.from('assessments').delete().eq('id', id);

    if (error) {
      console.error('Error deleting assessment:', error);
      return NextResponse.json({ error: 'Failed to delete assessment' }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Assessment DELETE error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}