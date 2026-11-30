/**
 * Phase 8: Projects & Portfolio
 * GET /api/projects/[id]/milestones - List milestones with learner progress
 * PATCH /api/projects/[id]/milestones - Update milestone completion status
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

    // Verify learner project exists
    const { data: learnerProject, error: lpError } = await supabase
      .from('learner_projects')
      .select('id, status')
      .eq('user_id', user.id)
      .eq('project_id', id)
      .single();

    if (lpError || !learnerProject) {
      return NextResponse.json({ error: 'Project not started' }, { status: 404 });
    }

    // Get all milestones for this project with learner's completion status
    const { data: milestones, error } = await supabase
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
        created_at,
        updated_at,
        created_by
      `)
      .eq('project_id', id)
      .order('position', { ascending: true });

    if (error) {
      console.error('Error fetching milestones:', error);
      return NextResponse.json({ error: 'Failed to fetch milestones' }, { status: 500 });
    }

    // Get learner's milestone completions
    const { data: learnerMilestones } = await supabase
      .from('project_milestones')
      .select('id, completed, completed_at, evidence')
      .eq('project_id', id)
      .eq('user_id', user.id);

    const completionMap = new Map(
      (learnerMilestones || []).map((m: any) => [m.id, { completed: m.completed, completedAt: m.completed_at, evidence: m.evidence }])
    );

    const transformedMilestones = (milestones || []).map((m: any) => ({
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
      learnerStatus: completionMap.get(m.id) || { completed: false, completedAt: null, evidence: null },
    }));

    return NextResponse.json({ milestones: transformedMilestones });
  } catch (error) {
    console.error('GET /api/projects/[id]/milestones error:', error);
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

    // Verify learner project exists
    const { data: learnerProject, error: lpError } = await supabase
      .from('learner_projects')
      .select('id, status')
      .eq('user_id', user.id)
      .eq('project_id', id)
      .single();

    if (lpError || !learnerProject) {
      return NextResponse.json({ error: 'Project not started' }, { status: 404 });
    }

    // Check if project allows milestone updates
    if (['completed', 'abandoned', 'approved'].includes(learnerProject.status)) {
      return NextResponse.json({ error: 'Cannot update milestones in completed project' }, { status: 403 });
    }

    const body = await request.json();
    const { milestoneId, completed, evidence } = body;

    if (!milestoneId || typeof completed !== 'boolean') {
      return NextResponse.json({ error: 'milestoneId and completed (boolean) are required' }, { status: 400 });
    }

    // Verify milestone belongs to this project
    const { data: milestone, error: msError } = await supabase
      .from('project_milestones')
      .select('id, required')
      .eq('id', milestoneId)
      .eq('project_id', id)
      .single();

    if (msError || !milestone) {
      return NextResponse.json({ error: 'Milestone not found' }, { status: 404 });
    }

    // Upsert learner milestone completion
    const { data: learnerMilestone, error } = await supabase
      .from('project_milestones')
      .upsert({
        id: milestoneId,
        project_id: id,
        user_id: user.id,
        completed,
        completed_at: completed ? new Date().toISOString() : null,
        evidence: evidence || null,
      }, {
        onConflict: 'id,user_id',
      })
      .select()
      .single();

    if (error) {
      console.error('Error updating milestone:', error);
      return NextResponse.json({ error: 'Failed to update milestone' }, { status: 500 });
    }

    // Update learner project last_activity_at and potentially status
    await supabase
      .from('learner_projects')
      .update({ last_activity_at: new Date().toISOString() })
      .eq('id', learnerProject.id);

    // Check if all required milestones are completed
    if (completed) {
      const { data: allMilestones } = await supabase
        .from('project_milestones')
        .select('id, required, completed')
        .eq('project_id', id)
        .eq('user_id', user.id);

      const requiredMilestones = allMilestones?.filter((m: any) => m.required) || [];
      const allRequiredCompleted = requiredMilestones.length > 0 && requiredMilestones.every((m: any) => m.completed);

      if (allRequiredCompleted && learnerProject.status === 'in_progress') {
        // Auto-advance to submitted status when all required milestones done
        await supabase
          .from('learner_projects')
          .update({
            status: 'submitted',
            submitted_at: new Date().toISOString(),
            current_milestone_id: null,
          })
          .eq('id', learnerProject.id);
      } else if (!allRequiredCompleted && learnerProject.status === 'not_started') {
        await supabase
          .from('learner_projects')
          .update({
            status: 'in_progress',
            started_at: new Date().toISOString(),
            current_milestone_id: milestoneId,
          })
          .eq('id', learnerProject.id);
      }
    }

    return NextResponse.json({
      milestone: {
        id: learnerMilestone.id,
        completed: learnerMilestone.completed,
        completedAt: learnerMilestone.completed_at,
        evidence: learnerMilestone.evidence,
      }
    });
  } catch (error) {
    console.error('PATCH /api/projects/[id]/milestones error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}