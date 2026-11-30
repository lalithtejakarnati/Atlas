/**
 * Phase 8: Projects & Portfolio
 * POST /api/project-submissions/validate - Run validation on submission files
 * GET /api/project-submissions/validate - Get validation history for a learner project
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import {
  runValidation,
  getValidationHistory,
  getValidationForSubmission,
  ValidationType,
} from '@/lib/project-validation';
import { createServerClient } from '@/lib/server/supabase-server';

export async function POST(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);

    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { learnerProjectId, files, validationType = 'automated', submissionId } = body;

    if (!learnerProjectId) {
      return NextResponse.json({ error: 'learnerProjectId is required' }, { status: 400 });
    }

    if (!files || !Array.isArray(files) || files.length === 0) {
      return NextResponse.json({ error: 'At least one file is required for validation' }, { status: 400 });
    }

    // Verify learner project belongs to user
    const { data: learnerProject, error: lpError } = await supabase
      .from('learner_projects')
      .select('id, project_id, user_id, status')
      .eq('id', learnerProjectId)
      .single();

    if (lpError || !learnerProject) {
      return NextResponse.json({ error: 'Learner project not found' }, { status: 404 });
    }

    if (learnerProject.user_id !== user.id) {
      // Check if user is instructor/admin
      const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .single();

      const isInstructorOrAdmin = profile?.role === 'instructor' || profile?.role === 'admin';

      if (!isInstructorOrAdmin) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
    }

    // Validate validationType
    const validTypes: ValidationType[] = ['automated', 'manual', 'ai_assisted'];
    if (!validTypes.includes(validationType)) {
      return NextResponse.json({ error: `Invalid validationType. Must be one of: ${validTypes.join(', ')}` }, { status: 400 });
    }

    // Run validation
    const results = await runValidation(
      learnerProjectId,
      files,
      validationType,
      submissionId,
      learnerProject.project_id
    );

    return NextResponse.json({
      validation: {
        valid: results.valid,
        summary: results.summary,
        checks: results.checks,
      },
    });
  } catch (error) {
    console.error('POST /api/project-submissions/validate error:', error);
    return NextResponse.json({
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error',
    }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);

    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const learnerProjectId = searchParams.get('learnerProjectId');
    const submissionId = searchParams.get('submissionId');

    if (!learnerProjectId && !submissionId) {
      return NextResponse.json({ error: 'learnerProjectId or submissionId is required' }, { status: 400 });
    }

    // If submissionId provided, get validation for that submission
    if (submissionId) {
      // Verify user has access to this submission
      const { data: submission } = await supabase
        .from('project_submissions')
        .select('id, user_id, learner_project_id')
        .eq('id', submissionId)
        .single();

      if (!submission) {
        return NextResponse.json({ error: 'Submission not found' }, { status: 404 });
      }

      const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .single();

      const isInstructorOrAdmin = profile?.role === 'instructor' || profile?.role === 'admin';
      const isOwner = submission.user_id === user.id;

      if (!isOwner && !isInstructorOrAdmin) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }

      const validation = await getValidationForSubmission(submissionId);

      if (!validation) {
        return NextResponse.json({ validations: [] });
      }

      return NextResponse.json({
        validations: [{
          id: validation.id,
          learnerProjectId: validation.learner_project_id,
          submissionId: validation.submission_id,
          validationType: validation.validation_type,
          status: validation.status,
          validationRules: validation.validation_rules,
          results: validation.results,
          evidence: validation.evidence,
          errorMessage: validation.error_message,
          startedAt: validation.started_at,
          completedAt: validation.completed_at,
          createdAt: validation.created_at,
          updatedAt: validation.updated_at,
        }],
      });
    }

    // Otherwise, get validation history for learner project
    // Verify user has access to this learner project
    const { data: learnerProject } = await supabase
      .from('learner_projects')
      .select('id, user_id')
      .eq('id', learnerProjectId)
      .single();

    if (!learnerProject) {
      return NextResponse.json({ error: 'Learner project not found' }, { status: 404 });
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    const isInstructorOrAdmin = profile?.role === 'instructor' || profile?.role === 'admin';
    const isOwner = learnerProject.user_id === user.id;

    if (!isOwner && !isInstructorOrAdmin) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // learnerProjectId is guaranteed to be non-null here because we checked at the start
    const history = await getValidationHistory(learnerProjectId!);

    const transformed = history.map(v => ({
      id: v.id,
      learnerProjectId: v.learner_project_id,
      submissionId: v.submission_id,
      validationType: v.validation_type,
      status: v.status,
      validationRules: v.validation_rules,
      results: v.results,
      evidence: v.evidence,
      errorMessage: v.error_message,
      startedAt: v.started_at,
      completedAt: v.completed_at,
      createdAt: v.created_at,
      updatedAt: v.updated_at,
    }));

    return NextResponse.json({ validations: transformed });
  } catch (error) {
    console.error('GET /api/project-submissions/validate error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}