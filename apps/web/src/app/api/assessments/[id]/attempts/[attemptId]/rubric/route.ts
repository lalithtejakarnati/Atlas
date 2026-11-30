/**
 * Phase 7: Assessment & Competency Tracking
 * GET /api/assessments/[id]/attempts/[attemptId]/rubric - Get rubric scores for an attempt (instructor view)
 * POST /api/assessments/[id]/attempts/[attemptId]/rubric - Submit rubric evaluation (instructor)
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { createAdminClient } from '@/lib/server/supabase-admin';
import { createServerClient } from '@/lib/server/supabase-server';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; attemptId: string }> }
) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { id, attemptId } = await params;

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

    // Fetch attempt with assessment to verify ownership and get rubric
    const { data: attempt, error: attemptError } = await supabase
      .from('assessment_attempts')
      .select(`
        *,
        assessments!inner (
          id,
          title,
          passing_score,
          rubric:rubrics (
            *,
            rubric_criteria (*)
          )
        )
      `)
      .eq('id', attemptId)
      .eq('assessment_id', id)
      .single();

    if (attemptError || !attempt) {
      return NextResponse.json({ error: 'Attempt not found' }, { status: 404 });
    }

    const assessment = attempt.assessments as any;
    const rubric = assessment.rubric?.[0];

    if (!rubric) {
      return NextResponse.json({ error: 'No rubric found for this assessment' }, { status: 404 });
    }

    // Fetch existing rubric scores for this attempt
    const { data: rubricScores } = await supabase
      .from('assessment_rubric_scores')
      .select('*')
      .eq('attempt_id', attemptId);

    // Build response with rubric criteria and existing scores
    const criteriaWithScores = (rubric.rubric_criteria || []).map((criterion: any) => {
      const existingScore = rubricScores?.find((rs: any) => rs.criterion_id === criterion.id);
      return {
        ...criterion,
        score: existingScore ? {
          level_achieved: existingScore.level_achieved,
          score: existingScore.score,
          evidence: existingScore.evidence,
          grader_id: existingScore.grader_id,
          created_at: existingScore.created_at,
          updated_at: existingScore.updated_at,
        } : null,
      };
    });

    return NextResponse.json({
      attempt: {
        id: attempt.id,
        user_id: attempt.user_id,
        started_at: attempt.started_at,
        submitted_at: attempt.submitted_at,
        score: attempt.score,
        status: attempt.status,
      },
      assessment: {
        id: assessment.id,
        title: assessment.title,
        passing_score: assessment.passing_score,
      },
      rubric: {
        id: rubric.id,
        title: rubric.title,
        description: rubric.description,
        total_points: rubric.total_points,
        passing_score: rubric.passing_score,
        criteria: criteriaWithScores,
      },
    });
  } catch (error) {
    console.error('Get rubric evaluation error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; attemptId: string }> }
) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { id, attemptId } = await params;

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

    const body = await request.json();
    const { evaluations } = body;

    if (!evaluations || !Array.isArray(evaluations)) {
      return NextResponse.json({ error: 'Evaluations array is required' }, { status: 400 });
    }

    // Verify attempt exists and belongs to this assessment
    const { data: attempt } = await supabase
      .from('assessment_attempts')
      .select('id, assessment_id, status')
      .eq('id', attemptId)
      .eq('assessment_id', id)
      .single();

    if (!attempt) {
      return NextResponse.json({ error: 'Attempt not found' }, { status: 404 });
    }

    if (attempt.status === 'in_progress') {
      return NextResponse.json({ error: 'Cannot evaluate rubric for in-progress attempt' }, { status: 400 });
    }

    // Fetch rubric with criteria to validate
    const { data: rubric } = await supabase
      .from('rubrics')
      .select(`
        *,
        rubric_criteria (*)
      `)
      .eq('assessment_id', id)
      .single();

    if (!rubric) {
      return NextResponse.json({ error: 'Rubric not found for this assessment' }, { status: 404 });
    }

    // Validate evaluations against rubric criteria
    const criterionIds = new Set(rubric.rubric_criteria.map((c: any) => c.id));
    const validLevels = new Map<string, string[]>();
    rubric.rubric_criteria.forEach((c: any) => {
      validLevels.set(c.id, c.levels.map((l: any) => l.label));
    });

    for (const evaluation of evaluations) {
      if (!criterionIds.has(evaluation.criterion_id)) {
        return NextResponse.json({ error: `Invalid criterion_id: ${evaluation.criterion_id}` }, { status: 400 });
      }
      const levels = validLevels.get(evaluation.criterion_id) || [];
      if (!levels.includes(evaluation.level_achieved)) {
        return NextResponse.json({ error: `Invalid level for criterion ${evaluation.criterion_id}: ${evaluation.level_achieved}` }, { status: 400 });
      }
      if (typeof evaluation.score !== 'number' || evaluation.score < 0) {
        return NextResponse.json({ error: `Invalid score for criterion ${evaluation.criterion_id}` }, { status: 400 });
      }
      if (!evaluation.evidence || typeof evaluation.evidence !== 'string') {
        return NextResponse.json({ error: `Evidence is required for criterion ${evaluation.criterion_id}` }, { status: 400 });
      }
    }

    const adminClient = await createAdminClient();

    // Upsert rubric scores
    const scoresToUpsert = evaluations.map((evaluation: any) => ({
      attempt_id: attemptId,
      criterion_id: evaluation.criterion_id,
      level_achieved: evaluation.level_achieved,
      score: evaluation.score,
      evidence: evaluation.evidence,
      grader_id: user.id,
      updated_at: new Date().toISOString(),
    }));

    const { data: upsertedScores, error: upsertError } = await adminClient
      .from('assessment_rubric_scores')
      .upsert(scoresToUpsert, { onConflict: 'attempt_id,criterion_id' })
      .select();

    if (upsertError) {
      console.error('Error upserting rubric scores:', upsertError);
      return NextResponse.json({ error: 'Failed to save rubric evaluation' }, { status: 500 });
    }

    // Calculate aggregate rubric score and update attempt if needed
    const totalWeightedScore = upsertedScores?.reduce((sum: number, s: any) => {
      const criterion = rubric.rubric_criteria.find((c: any) => c.id === s.criterion_id);
      const weight = criterion?.weight || 0;
      const maxScore = Math.max(...criterion.levels.map((l: any) => l.max_score));
      return sum + (s.score * weight) / 100;
    }, 0) || 0;

    const maxTotalScore = rubric.rubric_criteria.reduce((sum: number, c: any) => {
      const maxScore = Math.max(...c.levels.map((l: any) => l.max_score));
      return sum + (maxScore * c.weight) / 100;
    }, 0);

    const rubricPercentage = maxTotalScore > 0 ? Math.round((totalWeightedScore / maxTotalScore) * 10000) / 100 : 0;
    const passed = rubricPercentage >= (rubric.passing_score || 70);

    // Update attempt with rubric score (could be separate from auto-graded score)
    await adminClient
      .from('assessment_attempts')
      .update({
        rubric_score: rubricPercentage,
        rubric_passed: passed,
        rubric_evaluated_at: new Date().toISOString(),
        rubric_evaluated_by: user.id,
        updated_at: new Date().toISOString(),
      })
      .eq('id', attemptId);

    return NextResponse.json({
      success: true,
      evaluations: upsertedScores,
      aggregate: {
        totalWeightedScore: Math.round(totalWeightedScore * 100) / 100,
        maxTotalScore: Math.round(maxTotalScore * 100) / 100,
        percentage: rubricPercentage,
        passed,
        passingScore: rubric.passing_score || 70,
      },
    });
  } catch (error) {
    console.error('Submit rubric evaluation error:', error);
    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}