/**
 * Phase 7: Assessment & Competency Tracking
 * GET /api/assessments - List available assessments
 * POST /api/assessments - Create assessment (admin)
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { createAdminClient } from '@/lib/server/supabase-admin';
import { createServerClient } from '@/lib/server/supabase-server';

export async function GET(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);

    // Get current user
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Parse query parameters
    const { searchParams } = new URL(request.url);
    const courseId = searchParams.get('course_id');
    const moduleId = searchParams.get('module_id');
    const lessonId = searchParams.get('lesson_id');
    const assessmentType = searchParams.get('type');
    const status = searchParams.get('status') || 'published';
    const limit = parseInt(searchParams.get('limit') || '50');
    const offset = parseInt(searchParams.get('offset') || '0');

    // Build query
    let query = supabase
      .from('assessments')
      .select(`
        *,
        courses!inner(title),
        modules!inner(title),
        lessons!inner(title)
      `)
      .eq('status', status)
      .order('position')
      .range(offset, offset + limit - 1);

    if (courseId) query = query.eq('course_id', courseId);
    if (moduleId) query = query.eq('module_id', moduleId);
    if (lessonId) query = query.eq('lesson_id', lessonId);
    if (assessmentType) query = query.eq('assessment_type', assessmentType);

    // Check if user is admin
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    const isAdmin = profile?.role === 'admin';

    // If not admin, only show published assessments
    if (!isAdmin) {
      query = query.eq('status', 'published');
    }

    const { data: assessments, error, count } = await query;

    if (error) {
      console.error('Error fetching assessments:', error);
      return NextResponse.json({ error: 'Failed to fetch assessments' }, { status: 500 });
    }

    // Get user's attempt counts and best scores
    const assessmentIds = (assessments || []).map((a: any) => a.id);
    const attemptData: Record<string, { count: number; bestScore: number | null }> = {};

    if (assessmentIds.length > 0) {
      const { data: attempts } = await supabase
        .from('assessment_attempts')
        .select('assessment_id, score')
        .eq('user_id', user.id)
        .in('assessment_id', assessmentIds)
        .eq('status', 'submitted');

      if (attempts) {
        for (const attempt of attempts) {
          const existing = attemptData[attempt.assessment_id];
          if (!existing) {
            attemptData[attempt.assessment_id] = { count: 1, bestScore: attempt.score };
          } else {
            existing.count++;
            if (attempt.score !== null && (existing.bestScore === null || attempt.score > existing.bestScore)) {
              existing.bestScore = attempt.score;
            }
          }
        }
      }
    }

    // Format response
    const formattedAssessments = (assessments || []).map((a: any) => ({
      id: a.id,
      title: a.title,
      description: a.description,
      assessment_type: a.assessment_type,
      time_limit_minutes: a.time_limit_minutes,
      passing_score: a.passing_score,
      max_attempts: a.max_attempts,
      status: a.status,
      course_title: a.courses?.title || null,
      module_title: a.modules?.title || null,
      lesson_title: a.lessons?.title || null,
      attempt_count: attemptData[a.id]?.count || 0,
      best_score: attemptData[a.id]?.bestScore || null,
    }));

    return NextResponse.json({
      assessments: formattedAssessments,
      total: count || 0,
      limit,
      offset,
    });
  } catch (error) {
    console.error('Assessments GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);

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
      assessment_type = 'formative',
      time_limit_minutes,
      max_attempts = 3,
      passing_score = 70,
      shuffle_questions = false,
      shuffle_options = false,
      show_results_immediately = true,
      allow_review = true,
      status = 'draft',
      course_id,
      module_id,
      lesson_id,
      position = 0,
    } = body;

    if (!title) {
      return NextResponse.json({ error: 'Title is required' }, { status: 400 });
    }

    const adminClient = await createAdminClient();
    const { data: assessment, error } = await adminClient
      .from('assessments')
      .insert({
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
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating assessment:', error);
      return NextResponse.json({ error: 'Failed to create assessment' }, { status: 500 });
    }

    return NextResponse.json({ assessment }, { status: 201 });
  } catch (error) {
    console.error('Assessments POST error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}