/**
 * Phase 8: Projects & Portfolio
 * GET /api/project-milestones - List project milestones with filtering
 * POST /api/project-milestones - Create new milestone (instructor/admin only)
 * Called from: Admin milestones page (src/app/admin/projects/[id]/milestones/page.tsx)
 * Reads/Writes: project_milestones table
 * User instruction: Complete WS9 - admin project/milestone/submission management
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { createServerClient } from '@/lib/server/supabase-server';

interface MilestoneFilters {
  projectId?: string;
  page?: number;
  pageSize?: number;
  search?: string;
}

export async function GET(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);

    const { data: { user } } = await supabase.auth.getUser();

    const { searchParams } = new URL(request.url);
    const filters: MilestoneFilters = {
      projectId: searchParams.get('projectId') || undefined,
      search: searchParams.get('search') || undefined,
      page: parseInt(searchParams.get('page') || '1'),
      pageSize: Math.min(parseInt(searchParams.get('pageSize') || '20'), 50),
    };

    if (!filters.projectId) {
      return NextResponse.json({ error: 'projectId is required' }, { status: 400 });
    }

    // Check if user has access to project (instructor/admin can see all)
    const isAdminOrInstructor = user ? await checkAdminOrInstructor(supabase, user.id) : false;
    let projectAccessible = false;

    if (isAdminOrInstructor) {
      projectAccessible = true;
    } else {
      // Check if project is published
      const { data: project } = await supabase
        .from('projects')
        .select('published, status')
        .eq('id', filters.projectId)
        .single();
      projectAccessible = project?.published && project?.status === 'published';
    }

    if (!projectAccessible) {
      return NextResponse.json({ error: 'Project not found or not accessible' }, { status: 404 });
    }

    // Build query
    let query = supabase
      .from('project_milestones')
      .select(`
        id,
        project_id,
        title,
        description,
        requirements,
        position,
        required,
        due_date,
        created_by,
        created_at,
        updated_at
      `, { count: 'exact' })
      .eq('project_id', filters.projectId);

    if (filters.search) {
      query = query.or(`title.ilike.%${filters.search}%,description.ilike.%${filters.search}%`);
    }

    // Pagination
    const page = filters.page || 1;
    const pageSize = filters.pageSize || 20;
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;

    query = query.range(from, to).order('position', { ascending: true });

    const { data: milestones, error, count } = await query;

    if (error) {
      console.error('Error fetching milestones:', error);
      return NextResponse.json({ error: 'Failed to fetch milestones' }, { status: 500 });
    }

    // Transform for response
    const transformedMilestones = milestones?.map((milestone: any) => ({
      id: milestone.id,
      project_id: milestone.project_id,
      title: milestone.title,
      description: milestone.description,
      requirements: milestone.requirements || [],
      position: milestone.position,
      required: milestone.required,
      due_date: milestone.due_date,
      created_by: milestone.created_by,
      created_at: milestone.created_at,
      updated_at: milestone.updated_at,
    })) || [];

    return NextResponse.json({
      milestones: transformedMilestones,
      total: count || 0,
      page,
      pageSize,
    });
  } catch (error) {
    console.error('GET /api/project-milestones error:', error);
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

    // Check admin/instructor role
    const isAdminOrInstructor = await checkAdminOrInstructor(supabase, user.id);
    if (!isAdminOrInstructor) {
      return NextResponse.json({ error: 'Forbidden - Instructor or Admin required' }, { status: 403 });
    }

    const body = await request.json();

    // Validate required fields
    if (!body.project_id) {
      return NextResponse.json({ error: 'Missing required field: project_id' }, { status: 400 });
    }
    if (!body.title) {
      return NextResponse.json({ error: 'Missing required field: title' }, { status: 400 });
    }

    // Verify project exists and user has access
    const { data: project, error: projectError } = await supabase
      .from('projects')
      .select('id')
      .eq('id', body.project_id)
      .single();

    if (projectError || !project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }

    // Create milestone
    const { data: milestone, error } = await supabase
      .from('project_milestones')
      .insert({
        project_id: body.project_id,
        title: body.title,
        description: body.description || '',
        requirements: body.requirements || [],
        position: body.position ?? 0,
        required: body.required ?? true,
        due_date: body.due_date || null,
        created_by: user.id,
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating milestone:', error);
      return NextResponse.json({ error: 'Failed to create milestone' }, { status: 500 });
    }

    return NextResponse.json({ milestone }, { status: 201 });
  } catch (error) {
    console.error('POST /api/project-milestones error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

async function checkAdminOrInstructor(supabase: any, userId: string): Promise<boolean> {
  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', userId)
    .single();
  return profile?.role === 'admin' || profile?.role === 'instructor';
}