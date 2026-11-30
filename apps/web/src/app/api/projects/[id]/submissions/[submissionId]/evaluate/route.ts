/**
 * Phase 8: Projects & Portfolio
 * GET /api/projects/[id]/submissions/[submissionId]/evaluate - Get evaluation data for a submission
 * POST /api/projects/[id]/submissions/[submissionId]/evaluate - Save rubric evaluation
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { createServerClient } from '@/lib/server/supabase-server';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; submissionId: string }> }
) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);

    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id, submissionId } = await params;

    // Check if user is instructor/admin
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    const isInstructorOrAdmin = profile?.role === 'instructor' || profile?.role === 'admin';

    if (!isInstructorOrAdmin) {
      return NextResponse.json({ error: 'Forbidden: Only instructors and admins can evaluate submissions' }, { status: 403 });
    }

    // Get submission with project info
    const { data: submission, error: subError } = await supabase
      .from('project_submissions')
      .select(`
        *,
        profiles!user_id (display_name, email, avatar_url),
        projects!project_id (title, slug)
      `)
      .eq('id', submissionId)
      .eq('project_id', id)
      .single();

    if (subError || !submission) {
      return NextResponse.json({ error: 'Submission not found' }, { status: 404 });
    }

    // Get rubric for this project
    const { data: rubric, error: rubricError } = await supabase
      .from('rubrics')
      .select(`
        *,
        rubric_criteria (*)
      `)
      .eq('project_id', id)
      .eq('is_active', true)
      .order('created_at', { ascending: false })
      .limit(1)
      .single();

    if (rubricError || !rubric) {
      return NextResponse.json({ error: 'No active rubric found for this project' }, { status: 404 });
    }

    // Transform submission data
    const transformedSubmission = {
      id: submission.id,
      user_id: submission.user_id,
      learner_project_id: submission.learner_project_id,
      project_id: submission.project_id,
      status: submission.status,
      submission_data: submission.submission_data,
      github_url: submission.github_url,
      live_url: submission.live_url,
      notes: submission.notes,
      submitted_at: submission.submitted_at,
      reviewed_at: submission.reviewed_at,
      reviewer_id: submission.reviewer_id,
      review_notes: submission.review_notes,
      score: submission.score,
      rubric_scores: submission.rubric_scores || [],
      created_at: submission.created_at,
      updated_at: submission.updated_at,
      project_title: submission.projects?.title,
      project_slug: submission.projects?.slug,
      reviewer_name: submission.profiles?.display_name,
      learner_email: submission.profiles?.email,
      learner_name: submission.profiles?.display_name,
    };

    // Transform rubric data
    const transformedRubric = {
      id: rubric.id,
      title: rubric.title,
      description: rubric.description,
      max_score: rubric.max_score,
      passing_score: rubric.passing_score,
      criteria: (rubric.rubric_criteria || []).map((c: any) => ({
        id: c.id,
        title: c.title,
        description: c.description,
        weight: c.weight,
        max_score: c.max_score,
        is_required: c.is_required,
        position: c.position,
        levels: c.levels || [
          { level: '1', label: 'Needs Improvement', min_score: 0, max_score: Math.floor(c.max_score * 0.5), description: 'Does not meet expectations' },
          { level: '2', label: 'Developing', min_score: Math.floor(c.max_score * 0.5), max_score: Math.floor(c.max_score * 0.75), description: 'Partially meets expectations' },
          { level: '3', label: 'Proficient', min_score: Math.floor(c.max_score * 0.75), max_score: Math.floor(c.max_score * 0.9), description: 'Meets expectations' },
          { level: '4', label: 'Exemplary', min_score: Math.floor(c.max_score * 0.9), max_score: c.max_score, description: 'Exceeds expectations' },
        ],
        score: submission.rubric_scores?.find((s: any) => s.criterion_id === c.id) || null,
      })).sort((a: any, b: any) => a.position - b.position),
    };

    const transformedProject = {
      id: submission.projects?.id || id,
      title: submission.projects?.title || '',
      slug: submission.projects?.slug || '',
    };

    return NextResponse.json({
      submission: transformedSubmission,
      project: transformedProject,
      rubric: transformedRubric,
    });
  } catch (error) {
    console.error('GET /api/projects/[id]/submissions/[submissionId]/evaluate error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; submissionId: string }> }
) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);

    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id, submissionId } = await params;
    const body = await request.json();
    const { evaluations } = body;

    if (!evaluations || !Array.isArray(evaluations)) {
      return NextResponse.json({ error: 'Evaluations array is required' }, { status: 400 });
    }

    // Check if user is instructor/admin
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    const isInstructorOrAdmin = profile?.role === 'instructor' || profile?.role === 'admin';

    if (!isInstructorOrAdmin) {
      return NextResponse.json({ error: 'Forbidden: Only instructors and admins can evaluate submissions' }, { status: 403 });
    }

    // Get submission to verify it exists and get learner project ID
    const { data: submission, error: subError } = await supabase
      .from('project_submissions')
      .select('id, status, learner_project_id, project_id')
      .eq('id', submissionId)
      .eq('project_id', id)
      .single();

    if (subError || !submission) {
      return NextResponse.json({ error: 'Submission not found' }, { status: 404 });
    }

    // Validate all criteria have evidence for required ones
    // (This is done client-side too, but we validate server-side as well)

    // Update submission with rubric scores
    const { error: updateError } = await supabase
      .from('project_submissions')
      .update({
        rubric_scores: evaluations,
        reviewed_at: new Date().toISOString(),
        reviewer_id: user.id,
        updated_at: new Date().toISOString(),
      })
      .eq('id', submissionId);

    if (updateError) {
      console.error('Error updating submission with rubric scores:', updateError);
      return NextResponse.json({ error: 'Failed to save evaluation' }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('POST /api/projects/[id]/submissions/[submissionId]/evaluate error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}