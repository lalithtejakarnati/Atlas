/**
 * Phase 8: Projects & Portfolio
 * GET /api/rubrics/[id] - Get single rubric with criteria
 * PATCH /api/rubrics/[id] - Update rubric (instructor/admin only)
 * DELETE /api/rubrics/[id] - Delete rubric (instructor/admin only)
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

    const { searchParams } = new URL(request.url);
    const includeCriteria = searchParams.get('includeCriteria') !== 'false';

    // Check if user is instructor/admin
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    const isInstructorOrAdmin = profile?.role === 'instructor' || profile?.role === 'admin';

    const query = supabase
      .from('rubrics')
      .select(`
        *,
        profiles!created_by (display_name, avatar_url)
        ${includeCriteria ? ', rubric_criteria (*)' : ''}
      `)
      .eq('id', id)
      .single();

    const { data: rubric, error } = await query;

    if (error || !rubric) {
      return NextResponse.json({ error: 'Rubric not found' }, { status: 404 });
    }

    // Check access for learners
    if (!isInstructorOrAdmin) {
      const { data: learnerProject } = await supabase
        .from('learner_projects')
        .select('id')
        .eq('user_id', user.id)
        .eq('project_id', rubric.project_id)
        .single();

      if (!learnerProject) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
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
        creatorName: rubric.profiles?.display_name,
        creatorAvatar: rubric.profiles?.avatar_url,
        createdAt: rubric.created_at,
        updatedAt: rubric.updated_at,
        criteria: rubric.rubric_criteria?.map((c: any) => ({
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
      }
    });
  } catch (error) {
    console.error('GET /api/rubrics/[id] error:', error);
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

    // Check if user is instructor/admin
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    if (profile?.role !== 'instructor' && profile?.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden: Only instructors and admins can update rubrics' }, { status: 403 });
    }

    const body = await request.json();
    const { title, description, maxScore, passingScore, isActive, criteria } = body;

    // Update rubric
    const updates: Record<string, any> = { updated_at: new Date().toISOString() };
    if (title !== undefined) updates.title = title;
    if (description !== undefined) updates.description = description;
    if (maxScore !== undefined) updates.max_score = maxScore;
    if (passingScore !== undefined) updates.passing_score = passingScore;
    if (isActive !== undefined) updates.is_active = isActive;

    const { data: rubric, error } = await supabase
      .from('rubrics')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('Error updating rubric:', error);
      return NextResponse.json({ error: 'Failed to update rubric' }, { status: 500 });
    }

    // Update criteria if provided
    if (criteria && Array.isArray(criteria)) {
      for (const criterion of criteria) {
        if (criterion.id) {
          // Update existing criterion
          const criterionUpdates: Record<string, any> = { updated_at: new Date().toISOString() };
          if (criterion.title !== undefined) criterionUpdates.title = criterion.title;
          if (criterion.description !== undefined) criterionUpdates.description = criterion.description;
          if (criterion.maxScore !== undefined) criterionUpdates.max_score = criterion.maxScore;
          if (criterion.weight !== undefined) criterionUpdates.weight = criterion.weight;
          if (criterion.isRequired !== undefined) criterionUpdates.is_required = criterion.isRequired;
          if (criterion.position !== undefined) criterionUpdates.position = criterion.position;

          await supabase
            .from('rubric_criteria')
            .update(criterionUpdates)
            .eq('id', criterion.id);
        } else {
          // Create new criterion
          await supabase
            .from('rubric_criteria')
            .insert({
              rubric_id: id,
              title: criterion.title,
              description: criterion.description || null,
              max_score: criterion.maxScore || criterion.max_score || 0,
              weight: criterion.weight || 1.0,
              is_required: criterion.isRequired !== false && criterion.is_required !== false,
              position: criterion.position !== undefined ? criterion.position : 0,
            });
        }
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
    });
  } catch (error) {
    console.error('PATCH /api/rubrics/[id] error:', error);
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

    // Check if user is instructor/admin
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    if (profile?.role !== 'instructor' && profile?.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden: Only instructors and admins can delete rubrics' }, { status: 403 });
    }

    // Soft delete by setting is_active to false
    const { error } = await supabase
      .from('rubrics')
      .update({ is_active: false, updated_at: new Date().toISOString() })
      .eq('id', id);

    if (error) {
      console.error('Error deleting rubric:', error);
      return NextResponse.json({ error: 'Failed to delete rubric' }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('DELETE /api/rubrics/[id] error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}