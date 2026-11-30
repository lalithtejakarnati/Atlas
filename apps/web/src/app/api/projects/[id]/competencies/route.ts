/**
 * Phase 8: Projects & Portfolio - Curriculum/Competency Integration
 * GET /api/projects/[id]/competencies - List competency mappings for a project
 * POST /api/projects/[id]/competencies - Create competency mapping (admin/instructor)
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
    const { id: projectId } = await params;

    // Get current user
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Check if user has access to this project
    const { data: project, error: projectError } = await supabase
      .from('projects')
      .select('id, published, status')
      .eq('id', projectId)
      .single();

    if (projectError || !project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }

    // Check if user is admin/instructor or has learner project for this project
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    const isAdminOrInstructor = profile?.role === 'admin' || profile?.role === 'instructor';
    const hasLearnerProject = !isAdminOrInstructor ? await checkLearnerProject(supabase, user.id, projectId) : true;

    if (!isAdminOrInstructor && !hasLearnerProject && !project.published) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Fetch competency mappings for this project
    const { data: mappings, error } = await supabase
      .from('competency_evidence')
      .select(`
        *,
        competencies (
          id,
          code,
          name,
          description,
          level,
          domain_slug,
          domains (name)
        )
      `)
      .eq('project_id', projectId)
      .order('created_at', { ascending: true });

    if (error) {
      console.error('Error fetching project competency mappings:', error);
      return NextResponse.json({ error: 'Failed to fetch competency mappings' }, { status: 500 });
    }

    return NextResponse.json({
      projectId,
      mappings: mappings || [],
    });
  } catch (error) {
    console.error('GET /api/projects/[id]/competencies error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { id: projectId } = await params;

    // Get current user
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Check admin/instructor role
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    if (profile?.role !== 'admin' && profile?.role !== 'instructor') {
      return NextResponse.json({ error: 'Forbidden - Instructor or Admin required' }, { status: 403 });
    }

    // Verify project exists
    const { data: project, error: projectError } = await supabase
      .from('projects')
      .select('id')
      .eq('id', projectId)
      .single();

    if (projectError || !project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }

    const body = await request.json();
    const { competency_id, min_score_threshold = 70, weight = 1, milestone_id, submission_required = true } = body;

    if (!competency_id) {
      return NextResponse.json({ error: 'competency_id is required' }, { status: 400 });
    }

    // Verify competency exists
    const { data: competency, error: competencyError } = await supabase
      .from('competencies')
      .select('id')
      .eq('id', competency_id)
      .single();

    if (competencyError || !competency) {
      return NextResponse.json({ error: 'Competency not found' }, { status: 404 });
    }

    // Check if mapping already exists
    const { data: existing } = await supabase
      .from('competency_evidence')
      .select('id')
      .eq('project_id', projectId)
      .eq('competency_id', competency_id)
      .single();

    if (existing) {
      return NextResponse.json({ error: 'Competency mapping already exists for this project' }, { status: 409 });
    }

    const adminClient = await createAdminClient();
    const { data: mapping, error } = await adminClient
      .from('competency_evidence')
      .insert({
        competency_id,
        project_id: projectId,
        milestone_id: milestone_id || null,
        min_score_threshold,
        weight,
        question_ids: [], // Not applicable for projects
      })
      .select(`
        *,
        competencies (
          id,
          code,
          name,
          description,
          level,
          domain_slug,
          domains (name)
        )
      `)
      .single();

    if (error) {
      console.error('Error creating competency mapping:', error);
      return NextResponse.json({ error: 'Failed to create competency mapping' }, { status: 500 });
    }

    return NextResponse.json({ mapping }, { status: 201 });
  } catch (error) {
    console.error('POST /api/projects/[id]/competencies error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

async function checkLearnerProject(supabase: any, userId: string, projectId: string): Promise<boolean> {
  const { data } = await supabase
    .from('learner_projects')
    .select('id')
    .eq('user_id', userId)
    .eq('project_id', projectId)
    .single();
  return !!data;
}