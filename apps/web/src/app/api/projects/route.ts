/**
 * Phase 8: Projects & Portfolio
 * GET /api/projects - List projects with filtering
 * POST /api/projects - Create new project (instructor/admin only)
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { createServerClient } from '@/lib/server/supabase-server';

interface ProjectFilters {
  domain?: string;
  difficulty?: string;
  status?: string;
  published?: boolean;
  search?: string;
  page?: number;
  pageSize?: number;
}

export async function GET(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);

    // Get current user (optional for public catalogue)
    const { data: { user } } = await supabase.auth.getUser();

    const { searchParams } = new URL(request.url);
    const filters: ProjectFilters = {
      domain: searchParams.get('domain') || undefined,
      difficulty: searchParams.get('difficulty') || undefined,
      status: searchParams.get('status') || undefined,
      published: searchParams.get('published') ? searchParams.get('published') === 'true' : undefined,
      search: searchParams.get('search') || undefined,
      page: parseInt(searchParams.get('page') || '1'),
      pageSize: Math.min(parseInt(searchParams.get('pageSize') || '20'), 50),
    };

    // Build query
    let query = supabase
      .from('projects')
      .select(`
        id,
        slug,
        title,
        description,
        domain_slug,
        difficulty,
        estimated_hours,
        technologies,
        prerequisites,
        published,
        status,
        created_by,
        created_at,
        updated_at,
        project_milestones!project_id (id, title, required, position)
      `, { count: 'exact' });

    // Default to published projects for non-authenticated or non-admin users
    const isAdminOrInstructor = user ? await checkAdminOrInstructor(supabase, user.id) : false;

    if (!isAdminOrInstructor) {
      query = query.eq('published', true).eq('status', 'published');
    } else if (filters.published !== undefined) {
      query = query.eq('published', filters.published);
    }

    if (filters.status && isAdminOrInstructor) {
      query = query.eq('status', filters.status);
    }

    if (filters.domain) {
      query = query.eq('domain_slug', filters.domain);
    }

    if (filters.difficulty) {
      query = query.eq('difficulty', filters.difficulty);
    }

    if (filters.search) {
      query = query.or(`title.ilike.%${filters.search}%,description.ilike.%${filters.search}%`);
    }

    // Pagination
    const page = filters.page || 1;
    const pageSize = filters.pageSize || 20;
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;

    query = query.range(from, to).order('created_at', { ascending: false });

    const { data: projects, error, count } = await query;

    if (error) {
      console.error('Error fetching projects:', error);
      return NextResponse.json({ error: 'Failed to fetch projects' }, { status: 500 });
    }

    // Get learner progress for authenticated users
    const learnerProgressMap: Record<string, any> = {};
    if (user) {
      const projectIds = projects?.map((p: any) => p.id) || [];
      if (projectIds.length > 0) {
        const { data: learnerProjects } = await supabase
          .from('learner_projects')
          .select(`
            id,
            project_id,
            status,
            started_at,
            last_activity_at,
            submission_count,
            project_milestones!project_id (id, required)
          `)
          .eq('user_id', user.id)
          .in('project_id', projectIds);

        if (learnerProjects) {
          for (const lp of learnerProjects) {
            const milestones = lp.project_milestones || [];
            const requiredMilestones = milestones.filter((m: any) => m.required);
            const completedMilestones = requiredMilestones.filter((m: any) => {
              // Check if learner has completed this milestone
              return false; // We'll compute this from project_milestones user_id
            });

            // Get actual milestone completion from project_milestones with user_id
            const { data: userMilestones } = await supabase
              .from('project_milestones')
              .select('id, completed')
              .eq('project_id', lp.project_id)
              .eq('user_id', user.id);

            const completedRequired = userMilestones?.filter((m: any) => m.completed && requiredMilestones.some((rm: any) => rm.id === m.id)).length || 0;
            const totalRequired = requiredMilestones.length;

            learnerProgressMap[lp.project_id] = {
              learnerProjectId: lp.id,
              status: lp.status,
              milestonesCompleted: completedRequired,
              milestonesTotal: totalRequired,
              milestoneProgress: totalRequired > 0 ? Math.round((completedRequired / totalRequired) * 100) : 0,
              lastActivityAt: lp.last_activity_at,
              submissionCount: lp.submission_count,
            };
          }
        }
      }
    }

    // Transform projects for response
    const transformedProjects = projects?.map((project: any) => ({
      id: project.id,
      slug: project.slug,
      title: project.title,
      description: project.description,
      domain: project.domain_slug,
      difficulty: project.difficulty,
      estimatedHours: project.estimated_hours,
      technologies: project.technologies || [],
      prerequisites: project.prerequisites || [],
      published: project.published,
      status: project.status,
      createdBy: project.created_by,
      createdAt: project.created_at,
      updatedAt: project.updated_at,
      milestones: project.project_milestones?.map((m: any) => ({
        id: m.id,
        title: m.title,
        required: m.required,
        position: m.position,
      })) || [],
      learnerProgress: learnerProgressMap[project.id],
    })) || [];

    return NextResponse.json({
      projects: transformedProjects,
      total: count || 0,
      page,
      pageSize,
    });
  } catch (error) {
    console.error('GET /api/projects error:', error);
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
    const requiredFields = ['title', 'description', 'domain_slug', 'difficulty'];
    for (const field of requiredFields) {
      if (!body[field]) {
        return NextResponse.json({ error: `Missing required field: ${field}` }, { status: 400 });
      }
    }

    // Generate slug from title
    const slug = body.slug || generateSlug(body.title);

    // Check slug uniqueness
    const { data: existing } = await supabase
      .from('projects')
      .select('id')
      .eq('slug', slug)
      .single();

    if (existing) {
      return NextResponse.json({ error: 'Project with this slug already exists' }, { status: 409 });
    }

    // Create project
    const { data: project, error } = await supabase
      .from('projects')
      .insert({
        title: body.title,
        slug,
        description: body.description,
        domain_slug: body.domain_slug,
        difficulty: body.difficulty,
        estimated_hours: body.estimated_hours || 0,
        learning_objectives: body.learning_objectives || [],
        requirements: body.requirements || [],
        technologies: body.technologies || [],
        prerequisites: body.prerequisites || [],
        completion_criteria: body.completion_criteria || [],
        validation_rules: body.validation_rules || {},
        starter_files: body.starter_files || {},
        status: body.status || 'draft',
        published: body.published || false,
        created_by: user.id,
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating project:', error);
      return NextResponse.json({ error: 'Failed to create project' }, { status: 500 });
    }

    // Create milestones if provided
    if (body.milestones && Array.isArray(body.milestones)) {
      const milestones = body.milestones.map((m: any, index: number) => ({
        project_id: project.id,
        title: m.title,
        description: m.description || '',
        requirements: m.requirements || [],
        position: m.position ?? index,
        required: m.required ?? true,
        due_date: m.due_date || null,
        created_by: user.id,
      }));

      const { error: milestoneError } = await supabase
        .from('project_milestones')
        .insert(milestones);

      if (milestoneError) {
        console.error('Error creating milestones:', milestoneError);
      }
    }

    return NextResponse.json({ project }, { status: 201 });
  } catch (error) {
    console.error('POST /api/projects error:', error);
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

function generateSlug(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .substring(0, 100);
}