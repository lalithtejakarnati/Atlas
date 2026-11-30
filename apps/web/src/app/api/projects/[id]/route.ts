/**
 * Phase 8: Projects & Portfolio
 * GET /api/projects/[id] - Get project detail
 * PATCH /api/projects/[id] - Update project (instructor/admin/author)
 * DELETE /api/projects/[id] - Delete project (instructor/admin/author)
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

    const { data: { user } } = await supabase.auth.getUser();

    // Fetch project with all related data
    const { data: project, error } = await supabase
      .from('projects')
      .select(`
        *,
        project_milestones (
          id,
          project_id,
          title,
          description,
          requirements,
          position,
          required,
          due_date,
          created_at,
          updated_at,
          created_by
        )
      `)
      .eq('id', id)
      .single();

    if (error || !project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }

    // Check access: published projects are public, draft/archived require auth + permission
    const isPublished = project.published && project.status === 'published';
    const isAuthor = project.created_by === user?.id;
    const isAdminOrInstructor = user ? await checkAdminOrInstructor(supabase, user.id) : false;

    if (!isPublished && !isAuthor && !isAdminOrInstructor) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }

    // Get learner progress if authenticated
    let learnerProgress = null;
    let learnerProject = null;
    let learnerMilestones: any[] = [];

    if (user) {
      // Get learner project instance
      const { data: lp } = await supabase
        .from('learner_projects')
        .select('*')
        .eq('user_id', user.id)
        .eq('project_id', id)
        .single();

      learnerProject = lp;

      if (lp) {
        // Get user's milestone completions
        const { data: userMilestones } = await supabase
          .from('project_milestones')
          .select('id, completed, completed_at')
          .eq('project_id', id)
          .eq('user_id', user.id);

        learnerMilestones = userMilestones || [];

        // Calculate progress
        const requiredMilestones = project.project_milestones?.filter((m: any) => m.required) || [];
        const completedRequired = learnerMilestones.filter((m: any) => m.completed && requiredMilestones.some((rm: any) => rm.id === m.id)).length;
        const totalRequired = requiredMilestones.length;

        learnerProgress = {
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

    // Transform response
    const response = {
      id: project.id,
      slug: project.slug,
      title: project.title,
      description: project.description,
      domain: project.domain_slug,
      difficulty: project.difficulty,
      estimatedHours: project.estimated_hours,
      learningObjectives: project.learning_objectives || [],
      requirements: project.requirements || [],
      completionCriteria: project.completion_criteria || [],
      validationRules: project.validation_rules || {},
      starterFiles: project.starter_files || {},
      technologies: project.technologies || [],
      prerequisites: project.prerequisites || [],
      published: project.published,
      status: project.status,
      createdBy: project.created_by,
      createdAt: project.created_at,
      updatedAt: project.updated_at,
      milestones: project.project_milestones?.map((m: any) => ({
        id: m.id,
        projectId: m.project_id,
        title: m.title,
        description: m.description,
        requirements: m.requirements || [],
        position: m.position,
        required: m.required,
        dueDate: m.due_date,
        createdAt: m.created_at,
        updatedAt: m.updated_at,
        learnerStatus: learnerMilestones.find((lm: any) => lm.id === m.id) ? {
          completed: learnerMilestones.find((lm: any) => lm.id === m.id)?.completed,
          completedAt: learnerMilestones.find((lm: any) => lm.id === m.id)?.completed_at,
        } : undefined,
      })) || [],
      learnerProgress,
      learnerProject: learnerProject ? {
        id: learnerProject.id,
        status: learnerProject.status,
        startedAt: learnerProject.started_at,
        lastActivityAt: learnerProject.last_activity_at,
        completedAt: learnerProject.completed_at,
        submittedAt: learnerProject.submitted_at,
        submissionCount: learnerProject.submission_count,
      } : null,
    };

    return NextResponse.json({ project: response });
  } catch (error) {
    console.error('GET /api/projects/[id] error:', error);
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

    // Get project to check permissions
    const { data: project, error: projectError } = await supabase
      .from('projects')
      .select('created_by, status')
      .eq('id', id)
      .single();

    if (projectError || !project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }

    const isAuthor = project.created_by === user.id;
    const isAdminOrInstructor = await checkAdminOrInstructor(supabase, user.id);

    if (!isAuthor && !isAdminOrInstructor) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();

    // Fields that can be updated
    const allowedFields = [
      'title', 'description', 'domain_slug', 'difficulty', 'estimated_hours',
      'learning_objectives', 'requirements', 'completion_criteria', 'validation_rules',
      'starter_files', 'technologies', 'prerequisites', 'status', 'published'
    ];

    const updates: Record<string, any> = {};
    for (const field of allowedFields) {
      if (body[field] !== undefined) {
        updates[field] = body[field];
      }
    }

    // If title changed, update slug
    if (body.title && body.title !== project.title) {
      updates.slug = generateSlug(body.title);
      // Check uniqueness
      const { data: existing } = await supabase
        .from('projects')
        .select('id')
        .eq('slug', updates.slug)
        .neq('id', id)
        .single();

      if (existing) {
        return NextResponse.json({ error: 'Project with this title already exists' }, { status: 409 });
      }
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: 'No valid fields to update' }, { status: 400 });
    }

    const { data: updatedProject, error } = await supabase
      .from('projects')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('Error updating project:', error);
      return NextResponse.json({ error: 'Failed to update project' }, { status: 500 });
    }

    // Update milestones if provided
    if (body.milestones && Array.isArray(body.milestones)) {
      // Upsert milestones
      for (const milestone of body.milestones) {
        if (milestone.id) {
          // Update existing
          await supabase
            .from('project_milestones')
            .update({
              title: milestone.title,
              description: milestone.description,
              requirements: milestone.requirements,
              position: milestone.position,
              required: milestone.required,
              due_date: milestone.due_date,
            })
            .eq('id', milestone.id)
            .eq('project_id', id);
        } else {
          // Create new
          await supabase
            .from('project_milestones')
            .insert({
              project_id: id,
              title: milestone.title,
              description: milestone.description,
              requirements: milestone.requirements || [],
              position: milestone.position,
              required: milestone.required ?? true,
              due_date: milestone.due_date,
              created_by: user.id,
            });
        }
      }
    }

    return NextResponse.json({ project: updatedProject });
  } catch (error) {
    console.error('PATCH /api/projects/[id] error:', error);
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

    // Get project to check permissions
    const { data: project, error: projectError } = await supabase
      .from('projects')
      .select('created_by')
      .eq('id', id)
      .single();

    if (projectError || !project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }

    const isAuthor = project.created_by === user.id;
    const isAdminOrInstructor = await checkAdminOrInstructor(supabase, user.id);

    if (!isAuthor && !isAdminOrInstructor) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Soft delete by setting status to archived
    const { error } = await supabase
      .from('projects')
      .update({ status: 'archived', published: false })
      .eq('id', id);

    if (error) {
      console.error('Error deleting project:', error);
      return NextResponse.json({ error: 'Failed to delete project' }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('DELETE /api/projects/[id] error:', error);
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