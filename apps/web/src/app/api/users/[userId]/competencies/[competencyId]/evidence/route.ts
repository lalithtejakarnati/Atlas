/**
 * Phase 7: Assessment & Competency Tracking
 * GET /api/users/[userId]/competencies/[competencyId]/evidence - Get evidence history
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { createServerClient } from '@/lib/server/supabase-server';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ userId: string; competencyId: string }> }
) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { userId, competencyId } = await params;

    // Get current user
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Check if user is requesting their own data or is admin
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    const isAdmin = profile?.role === 'admin';
    if (!isAdmin && user.id !== userId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Fetch user competency
    const { data: userCompetency, error: ucError } = await supabase
      .from('user_competencies')
      .select(`
        *,
        competencies (
          id,
          code,
          name,
          description,
          level,
          domain_slug
        )
      `)
      .eq('user_id', userId)
      .eq('competency_id', competencyId)
      .single();

    if (ucError || !userCompetency) {
      return NextResponse.json({ error: 'Competency not found for user' }, { status: 404 });
    }

    // Fetch evidence
    const { data: evidence, error: evError } = await supabase
      .from('user_competency_evidence')
      .select(`
        *,
        assessment_attempts!inner(
          id,
          assessment_id,
          score,
          submitted_at,
          assessments(title, assessment_type)
        )
      `)
      .eq('user_competency_id', userCompetency.id)
      .order('awarded_at', { ascending: false });

    if (evError) {
      console.error('Error fetching evidence:', evError);
      return NextResponse.json({ error: 'Failed to fetch evidence' }, { status: 500 });
    }

    // Fetch competency evidence mappings to show what assessments contribute
    const { data: mappings } = await supabase
      .from('competency_evidence')
      .select(`
        *,
        assessments (id, title, assessment_type, passing_score)
      `)
      .eq('competency_id', competencyId);

    return NextResponse.json({
      competency: userCompetency.competencies,
      user_competency: {
        status: userCompetency.status,
        score: userCompetency.score,
        evidence_count: userCompetency.evidence_count,
        last_assessed_at: userCompetency.last_assessed_at,
      },
      evidence: evidence || [],
      mappings: mappings || [],
    });
  } catch (error) {
    console.error('Competency evidence GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}