/**
 * Phase 8: Projects & Portfolio
 * GET /api/portfolio/[id] - Get portfolio project detail
 * PATCH /api/portfolio/[id] - Update portfolio project
 * DELETE /api/portfolio/[id] - Remove from portfolio
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { createServerClient } from '@/lib/server/supabase-server';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { id } = await params;

    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: portfolioProject, error } = await supabase
      .from('portfolio_projects')
      .select(`
        *,
        projects!left (id, slug, title, description, domain_slug, difficulty, technologies),
        learner_projects!left (id, status, completed_at, score, project_milestones!project_id (id, title, completed))
      `)
      .eq('id', id)
      .eq('user_id', user.id)
      .single();

    if (error || !portfolioProject) {
      return NextResponse.json({ error: 'Portfolio project not found' }, { status: 404 });
    }

    // If this has a learner project, get the submission files
    let submissionFiles: any[] = [];
    if (portfolioProject.learner_project_id) {
      const { data: latestSubmission } = await supabase
        .from('project_submissions')
        .select('submission_data')
        .eq('learner_project_id', portfolioProject.learner_project_id)
        .in('status', ['approved', 'submitted', 'under_review'])
        .order('created_at', { ascending: false })
        .limit(1)
        .single();

      if (latestSubmission?.submission_data?.files) {
        submissionFiles = latestSubmission.submission_data.files;
      }
    }

    const response = {
      id: portfolioProject.id,
      projectId: portfolioProject.project_id,
      learnerProjectId: portfolioProject.learner_project_id,
      title: portfolioProject.title,
      slug: portfolioProject.slug,
      description: portfolioProject.description,
      githubUrl: portfolioProject.github_url,
      liveUrl: portfolioProject.live_url,
      visibility: portfolioProject.visibility,
      featured: portfolioProject.featured,
      displayOrder: portfolioProject.display_order,
      tags: portfolioProject.tags || [],
      createdAt: portfolioProject.created_at,
      updatedAt: portfolioProject.updated_at,
      project: portfolioProject.projects ? {
        id: portfolioProject.projects.id,
        slug: portfolioProject.projects.slug,
        title: portfolioProject.projects.title,
        description: portfolioProject.projects.description,
        domain: portfolioProject.projects.domain_slug,
        difficulty: portfolioProject.projects.difficulty,
        technologies: portfolioProject.projects.technologies || [],
      } : null,
      learnerProject: portfolioProject.learner_projects ? {
        id: portfolioProject.learner_projects.id,
        status: portfolioProject.learner_projects.status,
        completedAt: portfolioProject.learner_projects.completed_at,
        score: portfolioProject.learner_projects.score,
        milestones: portfolioProject.learner_projects.project_milestones?.map((m: any) => ({
          id: m.id,
          title: m.title,
          completed: m.completed,
        })) || [],
      } : null,
      submissionFiles,
    };

    return NextResponse.json({ portfolioProject: response });
  } catch (error) {
    console.error('GET /api/portfolio/[id] error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { id } = await params;

    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Verify ownership
    const { data: existing } = await supabase
      .from('portfolio_projects')
      .select('id, user_id, slug')
      .eq('id', id)
      .eq('user_id', user.id)
      .single();

    if (!existing) {
      return NextResponse.json({ error: 'Portfolio project not found' }, { status: 404 });
    }

    const body = await request.json();
    const { title, description, githubUrl, liveUrl, visibility, featured, displayOrder, tags } = body;

    const updates: Record<string, any> = {};
    const allowedFields = ['title', 'description', 'github_url', 'live_url', 'visibility', 'featured', 'display_order', 'tags'];

    if (title !== undefined) updates.title = title;
    if (description !== undefined) updates.description = description;
    if (githubUrl !== undefined) updates.github_url = githubUrl;
    if (liveUrl !== undefined) updates.live_url = liveUrl;
    if (visibility !== undefined) updates.visibility = visibility;
    if (featured !== undefined) updates.featured = featured;
    if (displayOrder !== undefined) updates.display_order = displayOrder;
    if (tags !== undefined) updates.tags = tags;

    // If title changed, update slug
    if (title && title !== existing.title) {
      const newSlug = generateSlug(title);
      const { data: slugConflict } = await supabase
        .from('portfolio_projects')
        .select('id')
        .eq('user_id', user.id)
        .eq('slug', newSlug)
        .neq('id', id)
        .single();

      if (slugConflict) {
        return NextResponse.json({ error: 'Portfolio project with this title already exists' }, { status: 409 });
      }
      updates.slug = newSlug;
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: 'No valid fields to update' }, { status: 400 });
    }

    const { data: updated, error } = await supabase
      .from('portfolio_projects')
      .update(updates)
      .eq('id', id)
      .eq('user_id', user.id)
      .select()
      .single();

    if (error) {
      console.error('Error updating portfolio project:', error);
      return NextResponse.json({ error: 'Failed to update portfolio project' }, { status: 500 });
    }

    return NextResponse.json({
      portfolioProject: {
        id: updated.id,
        title: updated.title,
        slug: updated.slug,
        visibility: updated.visibility,
        featured: updated.featured,
        displayOrder: updated.display_order,
      }
    });
  } catch (error) {
    console.error('PATCH /api/portfolio/[id] error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { id } = await params;

    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Verify ownership
    const { data: existing } = await supabase
      .from('portfolio_projects')
      .select('id')
      .eq('id', id)
      .eq('user_id', user.id)
      .single();

    if (!existing) {
      return NextResponse.json({ error: 'Portfolio project not found' }, { status: 404 });
    }

    const { error } = await supabase
      .from('portfolio_projects')
      .delete()
      .eq('id', id)
      .eq('user_id', user.id);

    if (error) {
      console.error('Error deleting portfolio project:', error);
      return NextResponse.json({ error: 'Failed to remove from portfolio' }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('DELETE /api/portfolio/[id] error:', error);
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