/**
 * Phase 8: Projects & Portfolio
 * GET /api/learner-projects - List learner's projects with progress
 * POST /api/learner-projects - Start a new project (create learner project instance)
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import {
  isValidTransition,
  getValidNextStates,
  assertValidTransition,
  LearnerProjectStatus,
  TransitionActor,
  TransitionMetadata
} from '@/lib/project-lifecycle';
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
    const status = searchParams.get('status');
    const projectId = searchParams.get('projectId');

    let query = supabase
      .from('learner_projects')
      .select(`
        *,
        projects!inner (
          id,
          slug,
          title,
          description,
          domain_slug,
          difficulty,
          estimated_hours,
          technologies,
          published,
          status
        ),
        project_milestones!project_id (id, title, required, completed, completed_at)
      `)
      .eq('user_id', user.id)
      .order('last_activity_at', { ascending: false });

    if (status) {
      query = query.eq('status', status);
    }

    if (projectId) {
      query = query.eq('project_id', projectId);
    }

    const { data: learnerProjects, error } = await query;

    if (error) {
      console.error('Error fetching learner projects:', error);
      return NextResponse.json({ error: 'Failed to fetch learner projects' }, { status: 500 });
    }

    // Transform with progress calculation
    const transformed = (learnerProjects || []).map((lp: any) => {
      const milestones = lp.project_milestones || [];
      const requiredMilestones = milestones.filter((m: any) => m.required);
      const completedRequired = requiredMilestones.filter((m: any) => m.completed).length;
      const totalRequired = requiredMilestones.length;

      return {
        id: lp.id,
        projectId: lp.project_id,
        status: lp.status,
        startedAt: lp.started_at,
        lastActivityAt: lp.last_activity_at,
        completedAt: lp.completed_at,
        submittedAt: lp.submitted_at,
        submissionCount: lp.submission_count,
        currentMilestoneId: lp.current_milestone_id,
        score: lp.score,
        evaluatorId: lp.evaluator_id,
        evaluatedAt: lp.evaluated_at,
        evaluationNotes: lp.evaluation_notes,
        createdAt: lp.created_at,
        updatedAt: lp.updated_at,
        project: lp.projects ? {
          id: lp.projects.id,
          slug: lp.projects.slug,
          title: lp.projects.title,
          description: lp.projects.description,
          domain: lp.projects.domain_slug,
          difficulty: lp.projects.difficulty,
          estimatedHours: lp.projects.estimated_hours,
          technologies: lp.projects.technologies || [],
          published: lp.projects.published,
          status: lp.projects.status,
        } : null,
        progress: {
          milestonesCompleted: completedRequired,
          milestonesTotal: totalRequired,
          milestoneProgress: totalRequired > 0 ? Math.round((completedRequired / totalRequired) * 100) : 0,
        },
      };
    });

    return NextResponse.json({ learnerProjects: transformed });
  } catch (error) {
    console.error('GET /api/learner-projects error:', error);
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
    const { projectId } = body;

    if (!projectId) {
      return NextResponse.json({ error: 'projectId is required' }, { status: 400 });
    }

    // Verify project exists and is published
    const { data: project, error: projectError } = await supabase
      .from('projects')
      .select('id, status, published, starter_files')
      .eq('id', projectId)
      .eq('published', true)
      .eq('status', 'published')
      .single();

    if (projectError || !project) {
      return NextResponse.json({ error: 'Project not found or not available' }, { status: 404 });
    }

    // Check if learner project already exists
    const { data: existing } = await supabase
      .from('learner_projects')
      .select('id')
      .eq('user_id', user.id)
      .eq('project_id', projectId)
      .single();

    if (existing) {
      return NextResponse.json({ error: 'Project already started', learnerProjectId: existing.id }, { status: 409 });
    }

    // Get first milestone to set as current
    const { data: firstMilestone } = await supabase
      .from('project_milestones')
      .select('id')
      .eq('project_id', projectId)
      .order('position', { ascending: true })
      .limit(1)
      .single();

    // Create learner project instance
    const { data: learnerProject, error } = await supabase
      .from('learner_projects')
      .insert({
        user_id: user.id,
        project_id: projectId,
        status: 'in_progress',
        started_at: new Date().toISOString(),
        last_activity_at: new Date().toISOString(),
        current_milestone_id: firstMilestone?.id || null,
        submission_count: 0,
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating learner project:', error);
      return NextResponse.json({ error: 'Failed to start project' }, { status: 500 });
    }

    // Copy starter files to learner's workspace
    if (project.starter_files && Object.keys(project.starter_files).length > 0) {
      const starterFiles = Object.entries(project.starter_files).map(([path, file]: [string, any]) => ({
        learner_project_id: learnerProject.id,
        user_id: user.id,
        project_id: projectId,
        path,
        content: file.content || '',
        language: file.language || detectLanguage(path),
        size_bytes: Buffer.byteLength(file.content || '', 'utf8'),
      }));

      if (starterFiles.length > 0) {
        const { error: filesError } = await supabase
          .from('project_files')
          .insert(starterFiles);

        if (filesError) {
          console.error('Error copying starter files:', filesError);
        }
      }
    }

    // Initialize milestone tracking for this user
    const { data: milestones } = await supabase
      .from('project_milestones')
      .select('id')
      .eq('project_id', projectId);

    if (milestones && milestones.length > 0) {
      const milestoneRecords = milestones.map((m: any) => ({
        id: m.id,
        project_id: projectId,
        user_id: user.id,
        completed: false,
      }));

      const { error: milestoneError } = await supabase
        .from('project_milestones')
        .upsert(milestoneRecords, { onConflict: 'id,user_id' });

      if (milestoneError) {
        console.error('Error initializing milestones:', milestoneError);
      }
    }

    return NextResponse.json({
      learnerProject: {
        id: learnerProject.id,
        projectId: learnerProject.project_id,
        status: learnerProject.status,
        startedAt: learnerProject.started_at,
        lastActivityAt: learnerProject.last_activity_at,
        currentMilestoneId: learnerProject.current_milestone_id,
        createdAt: learnerProject.created_at,
      }
    }, { status: 201 });
  } catch (error) {
    console.error('POST /api/learner-projects error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

async function getUserRole(supabase: any, userId: string): Promise<'learner' | 'instructor' | 'admin'> {
  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', userId)
    .single();

  const role = profile?.role || 'learner';
  if (role === 'instructor' || role === 'admin') {
    return role;
  }
  return 'learner';
}

async function recordStatusTransition(
  supabase: any,
  learnerProjectId: string,
  userId: string,
  fromStatus: LearnerProjectStatus,
  toStatus: LearnerProjectStatus,
  metadata: TransitionMetadata
): Promise<void> {
  await supabase
    .from('learner_project_status_history')
    .insert({
      learner_project_id: learnerProjectId,
      user_id: userId,
      from_status: fromStatus,
      to_status: toStatus,
      changed_by: metadata.actorId,
      change_reason: metadata.reason,
      metadata: {
        submissionId: metadata.submissionId,
        evaluationId: metadata.evaluationId,
        milestoneId: metadata.milestoneId,
        autoTriggered: metadata.autoTriggered,
        ...metadata,
      },
    });
}

function detectLanguage(path: string): string {
  const ext = path.split('.').pop()?.toLowerCase();
  const languageMap: Record<string, string> = {
    'js': 'javascript', 'jsx': 'javascript', 'ts': 'typescript', 'tsx': 'typescript',
    'py': 'python', 'sql': 'sql', 'html': 'html', 'htm': 'html', 'css': 'css',
    'json': 'json', 'md': 'markdown', 'txt': 'text', 'yaml': 'yaml', 'yml': 'yaml',
    'sh': 'bash', 'dockerfile': 'dockerfile',
  };
  return languageMap[ext || ''] || 'text';
}

export async function PATCH(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);

    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { learnerProjectId, newStatus, reason, metadata = {} } = body;

    if (!learnerProjectId || !newStatus) {
      return NextResponse.json({ error: 'learnerProjectId and newStatus are required' }, { status: 400 });
    }

    // Validate status is a valid LearnerProjectStatus
    const validStatuses: LearnerProjectStatus[] = [
      'not_started', 'in_progress', 'submitted', 'under_review',
      'changes_requested', 'approved', 'completed', 'abandoned'
    ];
    if (!validStatuses.includes(newStatus)) {
      return NextResponse.json({ error: `Invalid status: ${newStatus}` }, { status: 400 });
    }

    // Get current learner project
    const { data: learnerProject, error: fetchError } = await supabase
      .from('learner_projects')
      .select('id, user_id, status, project_id')
      .eq('id', learnerProjectId)
      .single();

    if (fetchError || !learnerProject) {
      return NextResponse.json({ error: 'Learner project not found' }, { status: 404 });
    }

    // Authorization: learner can only modify their own projects
    // Instructors/admins can modify any
    const userRole = await getUserRole(supabase, user.id);
    const isOwner = learnerProject.user_id === user.id;
    const canModify = isOwner || userRole === 'instructor' || userRole === 'admin';

    if (!canModify) {
      return NextResponse.json({ error: 'Forbidden: cannot modify this project' }, { status: 403 });
    }

    // Validate transition using server-enforced state machine
    try {
      assertValidTransition(
        learnerProject.status,
        newStatus,
        userRole,
        `PATCH /api/learner-projects - learnerProjectId: ${learnerProjectId}`
      );
    } catch (transitionError) {
      return NextResponse.json(
        { error: transitionError instanceof Error ? transitionError.message : 'Invalid transition' },
        { status: 400 }
      );
    }

    // Update learner project status
    const updates: Record<string, any> = {
      status: newStatus,
      last_activity_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    // Set timestamps based on status
    if (newStatus === 'completed') {
      updates.completed_at = new Date().toISOString();
    }
    if (newStatus === 'submitted') {
      updates.submitted_at = new Date().toISOString();
    }

    const { data: updated, error: updateError } = await supabase
      .from('learner_projects')
      .update(updates)
      .eq('id', learnerProjectId)
      .select()
      .single();

    if (updateError) {
      console.error('Error updating learner project status:', updateError);
      return NextResponse.json({ error: 'Failed to update status' }, { status: 500 });
    }

    // Record status transition in audit table
    await recordStatusTransition(
      supabase,
      learnerProjectId,
      user.id,
      learnerProject.status,
      newStatus,
      {
        actorId: user.id,
        actorRole: userRole,
        reason: reason || `Status changed from ${learnerProject.status} to ${newStatus}`,
        autoTriggered: metadata.autoTriggered || false,
        submissionId: metadata.submissionId,
        evaluationId: metadata.evaluationId,
        milestoneId: metadata.milestoneId,
        ...metadata,
      }
    );

    // If transitioning to in_progress and no current milestone, set first milestone
    if (newStatus === 'in_progress' && !learnerProject.current_milestone_id) {
      const { data: firstMilestone } = await supabase
        .from('project_milestones')
        .select('id')
        .eq('project_id', learnerProject.project_id)
        .order('position', { ascending: true })
        .limit(1)
        .single();

      if (firstMilestone) {
        await supabase
          .from('learner_projects')
          .update({ current_milestone_id: firstMilestone.id })
          .eq('id', learnerProjectId);
      }
    }

    // Auto-advance milestone if completed
    if (newStatus === 'submitted' && metadata.milestoneId) {
      await supabase
        .from('project_milestones')
        .update({ completed: true, completed_at: new Date().toISOString() })
        .eq('id', metadata.milestoneId)
        .eq('user_id', user.id);
    }

    return NextResponse.json({
      learnerProject: {
        id: updated.id,
        projectId: updated.project_id,
        status: updated.status,
        startedAt: updated.started_at,
        lastActivityAt: updated.last_activity_at,
        completedAt: updated.completed_at,
        submittedAt: updated.submitted_at,
        currentMilestoneId: updated.current_milestone_id,
      }
    });
  } catch (error) {
    console.error('PATCH /api/learner-projects error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}