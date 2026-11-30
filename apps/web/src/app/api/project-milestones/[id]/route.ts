/**
 * Phase 8: Projects & Portfolio
 * GET /api/project-milestones/[id] - Get single milestone
 * PATCH /api/project-milestones/[id] - Update milestone (instructor/admin only)
 * DELETE /api/project-milestones/[id] - Delete milestone (instructor/admin only)
 * Called from: Admin milestones page (src/app/admin/projects/[id]/milestones/page.tsx)
 * Reads/Writes: project_milestones table
 * User instruction: Complete WS9 - admin project/milestone/submission management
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

    const { data: milestone, error } = await supabase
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
        updated_at,
        projects!project_id (
          id,
          published,
          status
        )
      `)
      .eq('id', id)
      .single();

    if (error || !milestone) {
      return NextResponse.json({ error: 'Milestone not found' }, { status: 404 });
    }

    // Check access
    const isAdminOrInstructor = user ? await checkAdminOrInstructor(supabase, user.id) : false;
    const project = (milestone as any).projects;

    if (!isAdminOrInstructor) {
      if (!project?.published || project?.status !== 'published') {
        return NextResponse.json({ error: 'Milestone not found' }, { status: 404 });
      }
    }

    return NextResponse.json({
      milestone: {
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
      }
    });
  } catch (error) {
    console.error('GET /api/project-milestones/[id] error:', error);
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

    // Check admin/instructor role
    const isAdminOrInstructor = await checkAdminOrInstructor(supabase, user.id);
    if (!isAdminOrInstructor) {
      return NextResponse.json({ error: 'Forbidden - Instructor or Admin required' }, { status: 403 });
    }

    const body = await request.json();

    // Check milestone exists
    const { data: existing, error: existingError } = await supabase
      .from('project_milestones')
      .select('id')
      .eq('id', id)
      .single();

    if (existingError || !existing) {
      return NextResponse.json({ error: 'Milestone not found' }, { status: 404 });
    }

    // Update milestone
    const { data: milestone, error } = await supabase
      .from('project_milestones')
      .update({
        title: body.title,
        description: body.description,
        requirements: body.requirements || [],
        position: body.position,
        required: body.required,
        due_date: body.due_date,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('Error updating milestone:', error);
      return NextResponse.json({ error: 'Failed to update milestone' }, { status: 500 });
    }

    return NextResponse.json({ milestone });
  } catch (error) {
    console.error('PATCH /api/project-milestones/[id] error:', error);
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

    // Check admin/instructor role
    const isAdminOrInstructor = await checkAdminOrInstructor(supabase, user.id);
    if (!isAdminOrInstructor) {
      return NextResponse.json({ error: 'Forbidden - Instructor or Admin required' }, { status: 403 });
    }

    // Check milestone exists
    const { data: existing, error: existingError } = await supabase
      .from('project_milestones')
      .select('id')
      .eq('id', id)
      .single();

    if (existingError || !existing) {
      return NextResponse.json({ error: 'Milestone not found' }, { status: 404 });
    }

    // Delete milestone
    const { error } = await supabase
      .from('project_milestones')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Error deleting milestone:', error);
      return NextResponse.json({ error: 'Failed to delete milestone' }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('DELETE /api/project-milestones/[id] error:', error);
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