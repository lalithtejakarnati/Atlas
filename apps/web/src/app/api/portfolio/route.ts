/**
 * Phase 8: Projects & Portfolio
 * GET /api/portfolio - List user's portfolio projects
 * POST /api/portfolio - Add project to portfolio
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
    const visibility = searchParams.get('visibility');
    const featured = searchParams.get('featured');

    let query = supabase
      .from('portfolio_projects')
      .select(`
        *,
        projects!left (id, slug, title, domain_slug, difficulty),
        learner_projects!left (id, status, completed_at, score)
      `)
      .eq('user_id', user.id)
      .order('display_order', { ascending: true })
      .order('created_at', { ascending: false });

    if (visibility) {
      query = query.eq('visibility', visibility);
    }

    if (featured === 'true') {
      query = query.eq('featured', true);
    }

    const { data: portfolioProjects, error } = await query;

    if (error) {
      console.error('Error fetching portfolio:', error);
      return NextResponse.json({ error: 'Failed to fetch portfolio' }, { status: 500 });
    }

    const transformed = (portfolioProjects || []).map((pp: any) => ({
      id: pp.id,
      projectId: pp.project_id,
      learnerProjectId: pp.learner_project_id,
      title: pp.title,
      slug: pp.slug,
      description: pp.description,
      githubUrl: pp.github_url,
      liveUrl: pp.live_url,
      visibility: pp.visibility,
      featured: pp.featured,
      displayOrder: pp.display_order,
      tags: pp.tags || [],
      createdAt: pp.created_at,
      updatedAt: pp.updated_at,
      project: pp.projects ? {
        id: pp.projects.id,
        slug: pp.projects.slug,
        title: pp.projects.title,
        domain: pp.projects.domain_slug,
        difficulty: pp.projects.difficulty,
      } : null,
      learnerProject: pp.learner_projects ? {
        id: pp.learner_projects.id,
        status: pp.learner_projects.status,
        completedAt: pp.learner_projects.completed_at,
        score: pp.learner_projects.score,
      } : null,
    }));

    return NextResponse.json({ portfolioProjects: transformed });
  } catch (error) {
    console.error('GET /api/portfolio error:', error);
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
    const { learnerProjectId, projectId, title, description, githubUrl, liveUrl, visibility, tags } = body;

    if (!title || !description) {
      return NextResponse.json({ error: 'Title and description are required' }, { status: 400 });
    }

    if (!learnerProjectId && !projectId) {
      return NextResponse.json({ error: 'Either learnerProjectId or projectId is required' }, { status: 400 });
    }

    // Validate learner project if provided
    let projectData: any = {};
    if (learnerProjectId) {
      const { data: lp, error: lpError } = await supabase
        .from('learner_projects')
        .select('id, project_id, status, projects!inner (title, slug, domain_slug, difficulty)')
        .eq('id', learnerProjectId)
        .eq('user_id', user.id)
        .single();

      if (lpError || !lp) {
        return NextResponse.json({ error: 'Learner project not found' }, { status: 404 });
      }

      if (lp.status !== 'completed' && lp.status !== 'approved') {
        return NextResponse.json({ error: 'Can only add completed projects to portfolio' }, { status: 400 });
      }

      projectData = {
        projectId: lp.project_id,
        learnerProjectId: lp.id,
        defaultTitle: lp.projects?.title,
        defaultDescription: `Completed project: ${lp.projects?.title}`,
      };
    }

    // Validate project if provided (for free-build projects)
    if (projectId && !learnerProjectId) {
      const { data: project } = await supabase
        .from('projects')
        .select('id, title, slug, domain_slug, difficulty')
        .eq('id', projectId)
        .single();

      if (project) {
        projectData = {
          projectId: project.id,
          defaultTitle: project.title,
          defaultDescription: `Project: ${project.title}`,
        };
      }
    }

    // Generate slug from title
    const slug = generateSlug(title);

    // Check slug uniqueness for this user
    const { data: existing } = await supabase
      .from('portfolio_projects')
      .select('id')
      .eq('user_id', user.id)
      .eq('slug', slug)
      .single();

    if (existing) {
      return NextResponse.json({ error: 'Portfolio project with this title already exists' }, { status: 409 });
    }

    // Get next display order
    const { data: lastProject } = await supabase
      .from('portfolio_projects')
      .select('display_order')
      .eq('user_id', user.id)
      .order('display_order', { ascending: false })
      .limit(1)
      .single();

    const displayOrder = (lastProject?.display_order || 0) + 1;

    // Create portfolio project
    const { data: portfolioProject, error } = await supabase
      .from('portfolio_projects')
      .insert({
        user_id: user.id,
        project_id: projectData.projectId || null,
        learner_project_id: projectData.learnerProjectId || null,
        title: title || projectData.defaultTitle,
        slug,
        description: description || projectData.defaultDescription,
        github_url: githubUrl || null,
        live_url: liveUrl || null,
        visibility: visibility || 'public',
        featured: false,
        display_order: displayOrder,
        tags: tags || [],
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating portfolio project:', error);
      return NextResponse.json({ error: 'Failed to add to portfolio' }, { status: 500 });
    }

    return NextResponse.json({
      portfolioProject: {
        id: portfolioProject.id,
        title: portfolioProject.title,
        slug: portfolioProject.slug,
        visibility: portfolioProject.visibility,
      }
    }, { status: 201 });
  } catch (error) {
    console.error('POST /api/portfolio error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

function generateSlug(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .substring(0, 100);
}