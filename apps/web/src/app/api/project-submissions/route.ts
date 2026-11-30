/**
 * Phase 8: Projects & Portfolio
 * GET /api/project-submissions - List submissions (learner's own or instructor's to review)
 * POST /api/project-submissions - Create new submission
 * PATCH /api/project-submissions - Update submission (withdraw, etc.)
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import {
  isValidTransition,
  assertValidTransition,
  LearnerProjectStatus,
  TransitionActor,
} from '@/lib/project-lifecycle';
import {
  executeValidation,
  getProjectValidationRules,
  createValidationRecord,
  updateValidationRunning,
  updateValidationResults,
} from '@/lib/project-validation';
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
    const learnerProjectId = searchParams.get('learnerProjectId');
    const projectId = searchParams.get('projectId');
    const status = searchParams.get('status');
    const forReview = searchParams.get('forReview') === 'true';

    // Check if user is instructor/admin
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    const isInstructorOrAdmin = profile?.role === 'instructor' || profile?.role === 'admin';

    let query = supabase
      .from('project_submissions')
      .select(`
        *,
        learner_projects!inner (
          id,
          user_id,
          project_id,
          projects!inner (title, slug)
        ),
        profiles!reviewer_id (display_name, avatar_url)
      `);

    if (forReview && isInstructorOrAdmin) {
      // Instructor view: submissions needing review
      query = query.in('status', ['submitted', 'under_review']);
    } else {
      // Learner view: own submissions
      query = query.eq('user_id', user.id);
    }

    if (learnerProjectId) {
      query = query.eq('learner_project_id', learnerProjectId);
    }

    if (projectId) {
      query = query.eq('learner_projects.project_id', projectId);
    }

    if (status) {
      query = query.eq('status', status);
    }

    query = query.order('created_at', { ascending: false });

    const { data: submissions, error } = await query;

    if (error) {
      console.error('Error fetching submissions:', error);
      return NextResponse.json({ error: 'Failed to fetch submissions' }, { status: 500 });
    }

    const transformed = (submissions || []).map((s: any) => ({
      id: s.id,
      learnerProjectId: s.learner_project_id,
      userId: s.user_id,
      projectId: s.project_id,
      status: s.status,
      submissionData: s.submission_data,
      githubUrl: s.github_url,
      liveUrl: s.live_url,
      notes: s.notes,
      submittedAt: s.submitted_at,
      reviewedAt: s.reviewed_at,
      reviewerId: s.reviewer_id,
      reviewNotes: s.review_notes,
      score: s.score,
      rubricScores: s.rubric_scores || [],
      createdAt: s.created_at,
      updatedAt: s.updated_at,
      projectTitle: s.learner_projects?.projects?.title,
      projectSlug: s.learner_projects?.projects?.slug,
      reviewerName: s.profiles?.display_name,
      reviewerAvatar: s.profiles?.avatar_url,
    }));

    return NextResponse.json({ submissions: transformed });
  } catch (error) {
    console.error('GET /api/project-submissions error:', error);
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

    const body = await request.json();
    const { learnerProjectId, files, githubUrl, liveUrl, notes } = body;

    if (!learnerProjectId) {
      return NextResponse.json({ error: 'learnerProjectId is required' }, { status: 400 });
    }

    if (!files || !Array.isArray(files) || files.length === 0) {
      return NextResponse.json({ error: 'At least one file is required for submission' }, { status: 400 });
    }

    // Verify learner project belongs to user and is in submittable state
    const { data: learnerProject, error: lpError } = await supabase
      .from('learner_projects')
      .select('id, project_id, status, submission_count')
      .eq('id', learnerProjectId)
      .eq('user_id', user.id)
      .single();

    if (lpError || !learnerProject) {
      return NextResponse.json({ error: 'Learner project not found' }, { status: 404 });
    }

    if (!['in_progress', 'submitted', 'changes_requested'].includes(learnerProject.status)) {
      return NextResponse.json({ error: 'Project cannot be submitted in current state' }, { status: 403 });
    }

    // Validate all required milestones are completed
    const { data: milestones } = await supabase
      .from('project_milestones')
      .select('id, required, completed')
      .eq('project_id', learnerProject.project_id)
      .eq('user_id', user.id);

    const requiredMilestones = milestones?.filter((m: any) => m.required) || [];
    const incompleteRequired = requiredMilestones.filter((m: any) => !m.completed);

    if (incompleteRequired.length > 0) {
      return NextResponse.json({
        error: 'All required milestones must be completed before submission',
        incompleteMilestones: incompleteRequired.map((m: any) => m.id),
      }, { status: 400 });
    }

    // Validate files against project validation rules using validation library
    const validationRules = await getProjectValidationRules(learnerProject.project_id);
    const validationResult = executeValidation(files, validationRules);

    if (!validationResult.valid) {
      return NextResponse.json({
        error: 'Submission validation failed',
        validation: validationResult,
      }, { status: 400 });
    }

    // Calculate submission data
    const totalSizeBytes = files.reduce((sum, f) => sum + (f.sizeBytes || Buffer.byteLength(f.content || '', 'utf8')), 0);
    const languages = [...new Set(files.map(f => f.language).filter(Boolean))];

    // Simple hash function for file content
    function hashContent(content: string): string {
      let hash = 0;
      for (let i = 0; i < content.length; i++) {
        const char = content.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash;
      }
      return Math.abs(hash).toString(16);
    }

    const submissionData = {
      files: files.map(f => ({
        path: f.path,
        content: f.content,
        language: f.language,
        sizeBytes: f.sizeBytes || Buffer.byteLength(f.content || '', 'utf8'),
        hash: hashContent(f.content || ''),
      })),
      totalSizeBytes,
      fileCount: files.length,
      languages,
      manifestVersion: 1,
    };

    // Create submission
    const { data: submission, error } = await supabase
      .from('project_submissions')
      .insert({
        learner_project_id: learnerProjectId,
        user_id: user.id,
        project_id: learnerProject.project_id,
        status: 'submitted',
        submission_data: submissionData,
        github_url: githubUrl || null,
        live_url: liveUrl || null,
        notes: notes || null,
        submitted_at: new Date().toISOString(),
        rubric_scores: [],
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating submission:', error);
      return NextResponse.json({ error: 'Failed to create submission' }, { status: 500 });
    }

    // Record validation in project_validations table
    try {
      const validationId = await createValidationRecord(
        learnerProjectId,
        'automated',
        validationRules,
        submission.id
      );
      await updateValidationRunning(validationId);
      await updateValidationResults(validationId, validationResult, validationResult.valid ? 'passed' : 'failed');
    } catch (validationError) {
      console.error('Error recording validation:', validationError);
      // Don't fail the submission if validation recording fails
    }

    // Update learner project status and submission count
    await supabase
      .from('learner_projects')
      .update({
        status: 'submitted',
        submitted_at: new Date().toISOString(),
        submission_count: (learnerProject.submission_count || 0) + 1,
        last_activity_at: new Date().toISOString(),
      })
      .eq('id', learnerProjectId);

    return NextResponse.json({
      submission: {
        id: submission.id,
        status: submission.status,
        submittedAt: submission.submitted_at,
      }
    }, { status: 201 });
  } catch (error) {
    console.error('POST /api/project-submissions error:', error);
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
    const submissionId = searchParams.get('id');

    if (!submissionId) {
      return NextResponse.json({ error: 'Submission ID is required' }, { status: 400 });
    }

    const body = await request.json();
    const { action, reviewNotes, score, rubricScores } = body;

    // Get submission
    const { data: submission, error: fetchError } = await supabase
      .from('project_submissions')
      .select('id, user_id, status, learner_project_id, project_id')
      .eq('id', submissionId)
      .single();

    if (fetchError || !submission) {
      return NextResponse.json({ error: 'Submission not found' }, { status: 404 });
    }

    // Get learner project for status transition validation
    const { data: learnerProject } = await supabase
      .from('learner_projects')
      .select('id, status')
      .eq('id', submission.learner_project_id)
      .single();

    // Check permissions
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

    // Learner actions
    if (action === 'withdraw' && isOwner) {
      if (!['submitted', 'under_review'].includes(submission.status)) {
        return NextResponse.json({ error: 'Cannot withdraw submission in current state' }, { status: 400 });
      }

      const { error } = await supabase
        .from('project_submissions')
        .update({ status: 'draft', updated_at: new Date().toISOString() })
        .eq('id', submissionId);

      if (error) {
        return NextResponse.json({ error: 'Failed to withdraw submission' }, { status: 500 });
      }

      // Update learner project status using state machine
      if (learnerProject) {
        await supabase
          .from('learner_projects')
          .update({ status: 'in_progress', last_activity_at: new Date().toISOString() })
          .eq('id', submission.learner_project_id);
      }

      return NextResponse.json({ success: true });
    }

    // Instructor/Admin actions
    if (isInstructorOrAdmin) {
      const actor: TransitionActor = 'instructor';

      switch (action) {
        case 'start_review': {
          // Transition: submitted -> under_review
          if (submission.status !== 'submitted') {
            return NextResponse.json({ error: 'Can only start review for submitted submissions' }, { status: 400 });
          }
          if (learnerProject && !isValidTransition(learnerProject.status, 'under_review', actor)) {
            return NextResponse.json({ error: 'Invalid learner project status transition' }, { status: 400 });
          }

          const { error } = await supabase
            .from('project_submissions')
            .update({
              status: 'under_review',
              reviewer_id: user.id,
              reviewed_at: new Date().toISOString(),
              review_notes: reviewNotes || null,
              updated_at: new Date().toISOString(),
            })
            .eq('id', submissionId);

          if (error) {
            return NextResponse.json({ error: 'Failed to start review' }, { status: 500 });
          }

          // Update learner project status
          if (learnerProject) {
            await supabase
              .from('learner_projects')
              .update({ status: 'under_review', evaluator_id: user.id, last_activity_at: new Date().toISOString() })
              .eq('id', submission.learner_project_id);
          }

          return NextResponse.json({ success: true, action: 'start_review' });
        }

        case 'approve': {
          // Transition: under_review -> approved
          if (submission.status !== 'under_review') {
            return NextResponse.json({ error: 'Can only approve submissions under review' }, { status: 400 });
          }
          if (learnerProject && !isValidTransition(learnerProject.status, 'approved', actor)) {
            return NextResponse.json({ error: 'Invalid learner project status transition' }, { status: 400 });
          }

          const { error } = await supabase
            .from('project_submissions')
            .update({
              status: 'approved',
              score: score ?? null,
              rubric_scores: rubricScores || [],
              review_notes: reviewNotes || null,
              reviewed_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            })
            .eq('id', submissionId);

          if (error) {
            return NextResponse.json({ error: 'Failed to approve submission' }, { status: 500 });
          }

          // Update learner project status
          if (learnerProject) {
            await supabase
              .from('learner_projects')
              .update({
                status: 'approved',
                score: score ?? null,
                evaluator_id: user.id,
                evaluated_at: new Date().toISOString(),
                evaluation_notes: reviewNotes || null,
                last_activity_at: new Date().toISOString(),
              })
              .eq('id', submission.learner_project_id);
          }

          return NextResponse.json({ success: true, action: 'approve' });
        }

        case 'request_changes': {
          // Transition: under_review -> changes_requested
          if (submission.status !== 'under_review') {
            return NextResponse.json({ error: 'Can only request changes for submissions under review' }, { status: 400 });
          }
          if (learnerProject && !isValidTransition(learnerProject.status, 'changes_requested', actor)) {
            return NextResponse.json({ error: 'Invalid learner project status transition' }, { status: 400 });
          }

          const { error } = await supabase
            .from('project_submissions')
            .update({
              status: 'changes_requested',
              review_notes: reviewNotes || null,
              updated_at: new Date().toISOString(),
            })
            .eq('id', submissionId);

          if (error) {
            return NextResponse.json({ error: 'Failed to request changes' }, { status: 500 });
          }

          // Update learner project status
          if (learnerProject) {
            await supabase
              .from('learner_projects')
              .update({
                status: 'changes_requested',
                evaluator_id: user.id,
                evaluated_at: new Date().toISOString(),
                evaluation_notes: reviewNotes || null,
                last_activity_at: new Date().toISOString(),
              })
              .eq('id', submission.learner_project_id);
          }

          return NextResponse.json({ success: true, action: 'request_changes' });
        }

        case 'complete': {
          // Transition: approved -> completed
          if (submission.status !== 'approved') {
            return NextResponse.json({ error: 'Can only complete approved submissions' }, { status: 400 });
          }
          if (learnerProject && !isValidTransition(learnerProject.status, 'completed', actor)) {
            return NextResponse.json({ error: 'Invalid learner project status transition' }, { status: 400 });
          }

          const { error } = await supabase
            .from('project_submissions')
            .update({
              status: 'completed',
              updated_at: new Date().toISOString(),
            })
            .eq('id', submissionId);

          if (error) {
            return NextResponse.json({ error: 'Failed to complete submission' }, { status: 500 });
          }

          // Update learner project status
          if (learnerProject) {
            await supabase
              .from('learner_projects')
              .update({
                status: 'completed',
                completed_at: new Date().toISOString(),
                last_activity_at: new Date().toISOString(),
              })
              .eq('id', submission.learner_project_id);
          }

          return NextResponse.json({ success: true, action: 'complete' });
        }

        default:
          return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
      }
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error) {
    console.error('PATCH /api/project-submissions error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}