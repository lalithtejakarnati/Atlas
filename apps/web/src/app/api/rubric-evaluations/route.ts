/**
 * Phase 8: Projects & Portfolio
 * GET /api/rubric-evaluations - List rubric evaluations (instructor for review, learner for own)
 * POST /api/rubric-evaluations - Create new rubric evaluation (instructor only)
 * PATCH /api/rubric-evaluations - Update rubric evaluation (instructor only)
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { createServerClient } from '@/lib/server/supabase-server';

export async function GET(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);

    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const submissionId = searchParams.get('submissionId');
    const rubricId = searchParams.get('rubricId');

    // Check if user is instructor/admin
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    const isInstructorOrAdmin = profile?.role === 'instructor' || profile?.role === 'admin';

    let query = supabase
      .from('rubric_evaluations')
      .select(`
        *,
        rubrics!inner (title, max_score, passing_score, project_id),
        profiles!evaluator_id (display_name, avatar_url),
        rubric_criterion_scores (
          id,
          criterion_id,
          score,
          max_score,
          feedback,
          rubric_criteria (title, description, max_score, weight, is_required, position)
        )
      `);

    if (submissionId) {
      query = query.eq('submission_id', submissionId);
    }

    if (rubricId) {
      query = query.eq('rubric_id', rubricId);
    }

    if (!isInstructorOrAdmin) {
      // Learners can only see evaluations for their own submissions
      query = query.in('submission_id',
        supabase
          .from('project_submissions')
          .select('id')
          .eq('user_id', user.id)
      );
    }

    query = query.order('created_at', { ascending: false });

    const { data: evaluations, error } = await query;

    if (error) {
      console.error('Error fetching rubric evaluations:', error);
      return NextResponse.json({ error: 'Failed to fetch evaluations' }, { status: 500 });
    }

    const transformed = (evaluations || []).map((e: any) => ({
      id: e.id,
      submissionId: e.submission_id,
      rubricId: e.rubric_id,
      evaluatorId: e.evaluator_id,
      evaluatorName: e.profiles?.display_name,
      evaluatorAvatar: e.profiles?.avatar_url,
      totalScore: e.total_score,
      maxPossibleScore: e.max_possible_score,
      percentage: e.percentage,
      status: e.status,
      feedback: e.feedback,
      createdAt: e.created_at,
      updatedAt: e.updated_at,
      submittedAt: e.submitted_at,
      rubric: e.rubrics ? {
        title: e.rubrics.title,
        maxScore: e.rubrics.max_score,
        passingScore: e.rubrics.passing_score,
        projectId: e.rubrics.project_id,
      } : null,
      criterionScores: e.rubric_criterion_scores?.map((cs: any) => ({
        id: cs.id,
        criterionId: cs.criterion_id,
        score: cs.score,
        maxScore: cs.max_score,
        feedback: cs.feedback,
        criterion: cs.rubric_criteria ? {
          title: cs.rubric_criteria.title,
          description: cs.rubric_criteria.description,
          maxScore: cs.rubric_criteria.max_score,
          weight: cs.rubric_criteria.weight,
          isRequired: cs.rubric_criteria.is_required,
          position: cs.rubric_criteria.position,
        } : null,
      })) || [],
    }));

    return NextResponse.json({ evaluations: transformed });
  } catch (error) {
    console.error('GET /api/rubric-evaluations error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);

    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Check if user is instructor/admin
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    if (profile?.role !== 'instructor' && profile?.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden: Only instructors and admins can create evaluations' }, { status: 403 });
    }

    const body = await request.json();
    const { submissionId, rubricId, criterionScores, feedback } = body;

    if (!submissionId || !rubricId) {
      return NextResponse.json({ error: 'submissionId and rubricId are required' }, { status: 400 });
    }

    // Verify submission exists
    const { data: submission } = await supabase
      .from('project_submissions')
      .select('id, project_id, learner_project_id')
      .eq('id', submissionId)
      .single();

    if (!submission) {
      return NextResponse.json({ error: 'Submission not found' }, { status: 404 });
    }

    // Verify rubric exists and matches project
    const { data: rubric } = await supabase
      .from('rubrics')
      .select('id, max_score, project_id')
      .eq('id', rubricId)
      .eq('project_id', submission.project_id)
      .single();

    if (!rubric) {
      return NextResponse.json({ error: 'Rubric not found for this project' }, { status: 404 });
    }

    // Get criteria for this rubric
    const { data: criteria } = await supabase
      .from('rubric_criteria')
      .select('id, max_score, weight, is_required')
      .eq('rubric_id', rubricId);

    type Criterion = { id: string; max_score: number; weight: number; is_required: boolean };
    const criteriaTyped = (criteria || []) as Criterion[];

    // Calculate scores
    let totalScore = 0;
    let maxPossibleScore = 0;

    if (criterionScores && Array.isArray(criterionScores)) {
      for (const cs of criterionScores) {
        const criterion = criteriaTyped.find(c => c.id === cs.criterionId);
        if (criterion) {
          totalScore += cs.score || 0;
          maxPossibleScore += criterion.max_score * (criterion.weight || 1);
        }
      }
    }

    const percentage = maxPossibleScore > 0 ? Math.round((totalScore / maxPossibleScore) * 100) : 0;

    // Create evaluation
    const { data: evaluation, error } = await supabase
      .from('rubric_evaluations')
      .insert({
        submission_id: submissionId,
        rubric_id: rubricId,
        evaluator_id: user.id,
        total_score: totalScore,
        max_possible_score: maxPossibleScore,
        percentage,
        status: 'draft',
        feedback: feedback || null,
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating evaluation:', error);
      return NextResponse.json({ error: 'Failed to create evaluation' }, { status: 500 });
    }

    // Create criterion scores
    if (criterionScores && Array.isArray(criterionScores)) {
      const criterionScoreData = criterionScores.map((cs: any) => ({
        evaluation_id: evaluation.id,
        criterion_id: cs.criterionId,
        score: cs.score || 0,
        max_score: cs.maxScore || 0,
        feedback: cs.feedback || null,
      }));

      await supabase
        .from('rubric_criterion_scores')
        .insert(criterionScoreData);
    }

    return NextResponse.json({
      evaluation: {
        id: evaluation.id,
        submissionId: evaluation.submission_id,
        rubricId: evaluation.rubric_id,
        evaluatorId: evaluation.evaluator_id,
        totalScore: evaluation.total_score,
        maxPossibleScore: evaluation.max_possible_score,
        percentage: evaluation.percentage,
        status: evaluation.status,
        feedback: evaluation.feedback,
        createdAt: evaluation.created_at,
        updatedAt: evaluation.updated_at,
      }
    }, { status: 201 });
  } catch (error) {
    console.error('POST /api/rubric-evaluations error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);

    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const evaluationId = searchParams.get('id');

    if (!evaluationId) {
      return NextResponse.json({ error: 'Evaluation ID is required' }, { status: 400 });
    }

    // Check if user is instructor/admin
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    if (profile?.role !== 'instructor' && profile?.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden: Only instructors and admins can update evaluations' }, { status: 403 });
    }

    // Verify evaluation exists and user is the evaluator (or admin)
    const { data: evaluation } = await supabase
      .from('rubric_evaluations')
      .select('id, evaluator_id, status')
      .eq('id', evaluationId)
      .single();

    if (!evaluation) {
      return NextResponse.json({ error: 'Evaluation not found' }, { status: 404 });
    }

    if (evaluation.evaluator_id !== user.id && profile?.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden: Can only update your own evaluations' }, { status: 403 });
    }

    const body = await request.json();
    const { criterionScores, feedback, status } = body;

    // Update evaluation
    const updates: Record<string, any> = { updated_at: new Date().toISOString() };
    if (feedback !== undefined) updates.feedback = feedback;
    if (status !== undefined) {
      updates.status = status;
      if (status === 'submitted') {
        updates.submitted_at = new Date().toISOString();
      }
    }

    // Recalculate scores if criterionScores provided
    if (criterionScores && Array.isArray(criterionScores)) {
      let totalScore = 0;
      let maxPossibleScore = 0;

      const { data: evaluationRubric } = await supabase
        .from('rubric_evaluations')
        .select('rubric_id')
        .eq('id', evaluationId)
        .single();

      const { data: criteria } = await supabase
        .from('rubric_criteria')
        .select('id, max_score, weight, is_required')
        .eq('rubric_id', evaluationRubric?.rubric_id);

      type Criterion = { id: string; max_score: number; weight: number; is_required: boolean };
      const criteriaTyped = (criteria || []) as Criterion[];

      for (const cs of criterionScores) {
        const criterion = criteriaTyped.find(c => c.id === cs.criterionId);
        if (criterion) {
          totalScore += cs.score || 0;
          maxPossibleScore += criterion.max_score * (criterion.weight || 1);
        }
      }

      const percentage = maxPossibleScore > 0 ? Math.round((totalScore / maxPossibleScore) * 100) : 0;
      updates.total_score = totalScore;
      updates.max_possible_score = maxPossibleScore;
      updates.percentage = percentage;

      // Update criterion scores
      for (const cs of criterionScores) {
        await supabase
          .from('rubric_criterion_scores')
          .upsert({
            evaluation_id: evaluationId,
            criterion_id: cs.criterionId,
            score: cs.score || 0,
            max_score: cs.maxScore || 0,
            feedback: cs.feedback || null,
          }, { onConflict: 'evaluation_id,criterion_id' });
      }
    }

    const { data: updated, error } = await supabase
      .from('rubric_evaluations')
      .update(updates)
      .eq('id', evaluationId)
      .select()
      .single();

    if (error) {
      console.error('Error updating evaluation:', error);
      return NextResponse.json({ error: 'Failed to update evaluation' }, { status: 500 });
    }

    return NextResponse.json({
      evaluation: {
        id: updated.id,
        submissionId: updated.submission_id,
        rubricId: updated.rubric_id,
        evaluatorId: updated.evaluator_id,
        totalScore: updated.total_score,
        maxPossibleScore: updated.max_possible_score,
        percentage: updated.percentage,
        status: updated.status,
        feedback: updated.feedback,
        createdAt: updated.created_at,
        updatedAt: updated.updated_at,
        submittedAt: updated.submitted_at,
      }
    });
  } catch (error) {
    console.error('PATCH /api/rubric-evaluations error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}