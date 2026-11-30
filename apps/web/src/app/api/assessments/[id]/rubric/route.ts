/**
 * Phase 7: Assessment & Competency Tracking
 * GET /api/assessments/[id]/rubric - Get rubric
 * POST /api/assessments/[id]/rubric - Create/update rubric (admin)
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { createAdminClient } from '@/lib/server/supabase-admin';
import { createServerClient } from '@/lib/server/supabase-server';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { id } = await params;

    // Get current user
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Check if user is admin
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    const isAdmin = profile?.role === 'admin';

    // Fetch assessment to check status
    const { data: assessment } = await supabase
      .from('assessments')
      .select('status')
      .eq('id', id)
      .single();

    if (!assessment) {
      return NextResponse.json({ error: 'Assessment not found' }, { status: 404 });
    }

    if (!isAdmin && assessment.status !== 'published') {
      return NextResponse.json({ error: 'Assessment not published' }, { status: 403 });
    }

    // Fetch rubric
    const { data: rubric, error } = await supabase
      .from('rubrics')
      .select(`
        *,
        rubric_criteria (*)
      `)
      .eq('assessment_id', id)
      .single();

    if (error || !rubric) {
      return NextResponse.json({ error: 'Rubric not found' }, { status: 404 });
    }

    return NextResponse.json({ rubric });
  } catch (error) {
    console.error('Get rubric error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { id } = await params;

    // Get current user
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Check admin role
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    if (profile?.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden - Admin required' }, { status: 403 });
    }

    const body = await request.json();
    const {
      title,
      description,
      total_points = 100,
      passing_score = 70,
      criteria,
    } = body;

    if (!title || !criteria || !Array.isArray(criteria)) {
      return NextResponse.json({ error: 'Title and criteria array are required' }, { status: 400 });
    }

    // Validate criteria weights sum to 100
    const totalWeight = criteria.reduce((sum: number, c: any) => sum + (c.weight || 0), 0);
    if (Math.abs(totalWeight - 100) > 0.01) {
      return NextResponse.json({ error: 'Criteria weights must sum to 100%' }, { status: 400 });
    }

    const adminClient = await createAdminClient();

    // Upsert rubric
    const { data: rubric, error: rubricError } = await adminClient
      .from('rubrics')
      .upsert({
        assessment_id: id,
        title,
        description,
        total_points,
        passing_score,
        updated_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (rubricError) {
      console.error('Error upserting rubric:', rubricError);
      return NextResponse.json({ error: 'Failed to create/update rubric' }, { status: 500 });
    }

    // Delete existing criteria and insert new ones
    await adminClient.from('rubric_criteria').delete().eq('rubric_id', rubric.id);

    const criteriaToInsert = criteria.map((c: any, index: number) => ({
      rubric_id: rubric.id,
      name: c.name,
      description: c.description,
      weight: c.weight,
      levels: c.levels,
      position: index,
    }));

    const { data: insertedCriteria, error: criteriaError } = await adminClient
      .from('rubric_criteria')
      .insert(criteriaToInsert)
      .select();

    if (criteriaError) {
      console.error('Error inserting criteria:', criteriaError);
      return NextResponse.json({ error: 'Failed to create rubric criteria' }, { status: 500 });
    }

    return NextResponse.json({
      rubric: {
        ...rubric,
        criteria: insertedCriteria,
      },
    });
  } catch (error) {
    console.error('Create rubric error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}