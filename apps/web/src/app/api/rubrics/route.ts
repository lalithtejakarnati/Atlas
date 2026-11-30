/**
 * Phase 8: Projects & Portfolio
 * GET /api/rubrics - List rubrics (instructor/admin for management, learner for their projects)
 * POST /api/rubrics - Create new rubric (instructor/admin only)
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
    const projectId = searchParams.get('projectId');
    const rubricId = searchParams.get('rubricId');
    const includeCriteria = searchParams.get('includeCriteria') === 'true';

    // Check if user is instructor/admin
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    const isInstructorOrAdmin = profile?.role === 'instructor' || profile?.role === 'admin';

    let query = supabase
      .from('rubrics')
      .select(`
        *,
        profiles!created_by (display_name, avatar_url)
        ${includeCriteria ? ', rubric_criteria (*)' : ''}
      `)
      .eq('is_active', true);

    if (rubricId) {
      query = query.eq('id', rubricId);
    }

    if (projectId) {
      query = query.eq('project_id', projectId);
    }

    if (!isInstructorOrAdmin) {
      // Learners can only see rubrics for projects they're enrolled in
      query = query.in('project_id',
        supabase
          .from('learner_projects')
          .select('project_id')
          .eq('user_id', user.id)
      );
    }

    query = query.order('created_at', { ascending: false });

    const { data: rubrics, error } = await query;

    if (error) {
      console.error('Error fetching rubrics:', error);
      return NextResponse.json({ error: 'Failed to fetch rubrics' }, { status: 500 });
    }

    const transformed = (rubrics || []).map((r: any) => ({
      id: r.id,
      projectId: r.project_id,
      title: r.title,
      description: r.description,
      maxScore: r.max_score,
      passingScore: r.passing_score,
      isActive: r.is_active,
      createdBy: r.created_by,
      creatorName: r.profiles?.display_name,
      creatorAvatar: r.profiles?.avatar_url,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      criteria: r.rubric_criteria?.map((c: any) => ({
        id: c.id,
        title: c.title,
        description: c.description,
        maxScore: c.max_score,
        weight: c.weight,
        isRequired: c.is_required,
        position: c.position,
        createdAt: c.created_at,
        updatedAt: c.updated_at,
      })) || [],
    }));

    return NextResponse.json({ rubrics: transformed });
  } catch (error) {
    console.error('GET /api/rubrics error:', error);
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
      return NextResponse.json({ error: 'Forbidden: Only instructors and admins can create rubrics' }, { status: 403 });
    }

    const body = await request.json();
    const { projectId, title, description, maxScore, passingScore, criteria } = body;

    if (!projectId || !title) {
      return NextResponse.json({ error: 'projectId and title are required' }, { status: 400 });
    }

    // Verify project exists
    const { data: project } = await supabase
      .from('projects')
      .select('id')
      .eq('id', projectId)
      .single();

    if (!project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }

    // Create rubric
    const { data: rubric, error } = await supabase
      .from('rubrics')
      .insert({
        project_id: projectId,
        title,
        description: description || null,
        max_score: maxScore || 100,
        passing_score: passingScore || 70,
        is_active: true,
        created_by: user.id,
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating rubric:', error);
      return NextResponse.json({ error: 'Failed to create rubric' }, { status: 500 });
    }

    // Create criteria if provided
    if (criteria && Array.isArray(criteria) && criteria.length > 0) {
      const criteriaData = criteria.map((c: any, index: number) => ({
        rubric_id: rubric.id,
        title: c.title,
        description: c.description || null,
        max_score: c.maxScore || c.max_score || 0,
        weight: c.weight || 1.0,
        is_required: c.isRequired !== false && c.is_required !== false,
        position: c.position !== undefined ? c.position : index,
      }));

      const { error: criteriaError } = await supabase
        .from('rubric_criteria')
        .insert(criteriaData);

      if (criteriaError) {
        console.error('Error creating criteria:', criteriaError);
        // Don't fail the rubric creation if criteria fail
      }
    }

    return NextResponse.json({
      rubric: {
        id: rubric.id,
        projectId: rubric.project_id,
        title: rubric.title,
        description: rubric.description,
        maxScore: rubric.max_score,
        passingScore: rubric.passing_score,
        isActive: rubric.is_active,
        createdBy: rubric.created_by,
        createdAt: rubric.created_at,
        updatedAt: rubric.updated_at,
      }
    }, { status: 201 });
  } catch (error) {
    console.error('POST /api/rubrics error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}