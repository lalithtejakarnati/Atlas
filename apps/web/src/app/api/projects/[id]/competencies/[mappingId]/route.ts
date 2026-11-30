/**
 * Phase 8: Projects & Portfolio - Curriculum/Competency Integration
 * PATCH /api/projects/[id]/competencies/[mappingId] - Update competency mapping
 * DELETE /api/projects/[id]/competencies/[mappingId] - Delete competency mapping
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { createAdminClient } from '@/lib/server/supabase-admin';
import { createServerClient } from '@/lib/server/supabase-server';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; mappingId: string }> }
) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { id: projectId, mappingId } = await params;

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

    const body = await request.json();
    const { min_score_threshold, weight, milestone_id, submission_required } = body;

    // Verify mapping exists and belongs to this project
    const { data: mapping, error: fetchError } = await supabase
      .from('competency_evidence')
      .select('id, project_id')
      .eq('id', mappingId)
      .eq('project_id', projectId)
      .single();

    if (fetchError || !mapping) {
      return NextResponse.json({ error: 'Competency mapping not found' }, { status: 404 });
    }

    const adminClient = await createAdminClient();
    const updates: Record<string, any> = {};
    if (min_score_threshold !== undefined) updates.min_score_threshold = min_score_threshold;
    if (weight !== undefined) updates.weight = weight;
    if (milestone_id !== undefined) updates.milestone_id = milestone_id;

    const { data: updated, error } = await adminClient
      .from('competency_evidence')
      .update(updates)
      .eq('id', mappingId)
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
      console.error('Error updating competency mapping:', error);
      return NextResponse.json({ error: 'Failed to update competency mapping' }, { status: 500 });
    }

    return NextResponse.json({ mapping: updated });
  } catch (error) {
    console.error('PATCH /api/projects/[id]/competencies/[mappingId] error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; mappingId: string }> }
) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { id: projectId, mappingId } = await params;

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

    // Verify mapping exists and belongs to this project
    const { data: mapping, error: fetchError } = await supabase
      .from('competency_evidence')
      .select('id, project_id')
      .eq('id', mappingId)
      .eq('project_id', projectId)
      .single();

    if (fetchError || !mapping) {
      return NextResponse.json({ error: 'Competency mapping not found' }, { status: 404 });
    }

    const adminClient = await createAdminClient();
    const { error } = await adminClient
      .from('competency_evidence')
      .delete()
      .eq('id', mappingId);

    if (error) {
      console.error('Error deleting competency mapping:', error);
      return NextResponse.json({ error: 'Failed to delete competency mapping' }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('DELETE /api/projects/[id]/competencies/[mappingId] error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}