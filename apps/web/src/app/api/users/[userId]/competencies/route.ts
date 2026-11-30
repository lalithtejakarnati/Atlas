/**
 * Phase 7: Assessment & Competency Tracking
 * GET /api/users/[userId]/competencies - Get user's competency profile
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { createServerClient } from '@/lib/server/supabase-server';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { userId } = await params;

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

    // Fetch user competencies with competency details
    const { data: userCompetencies, error } = await supabase
      .from('user_competencies')
      .select(`
        *,
        competencies (
          id,
          code,
          name,
          description,
          level,
          domain_slug,
          domains(name)
        )
      `)
      .eq('user_id', userId)
      .order('updated_at', { ascending: false });

    if (error) {
      console.error('Error fetching user competencies:', error);
      return NextResponse.json({ error: 'Failed to fetch competencies' }, { status: 500 });
    }

    // Fetch evidence for each competency
    const competencyIds = (userCompetencies || []).map((uc: any) => uc.competency_id);
    const evidenceMap: Record<string, any[]> = {};

    if (competencyIds.length > 0) {
      const { data: evidence } = await supabase
        .from('user_competency_evidence')
        .select(`
          *,
          assessment_attempts!inner(
            id,
            assessment_id,
            score,
            submitted_at,
            assessments(title)
          )
        `)
        .in('user_competency_id', (userCompetencies || []).map((uc: any) => uc.id));

      if (evidence) {
        for (const e of evidence) {
          const userComp = (userCompetencies || []).find((uc: any) => uc.id === e.user_competency_id);
          if (userComp) {
            if (!evidenceMap[userComp.competency_id]) {
              evidenceMap[userComp.competency_id] = [];
            }
            evidenceMap[userComp.competency_id].push(e);
          }
        }
      }
    }

    // Format response
    const formattedCompetencies = (userCompetencies || []).map((uc: any) => ({
      ...uc,
      competency: uc.competencies,
      domain_name: uc.competencies?.domains?.name || '',
      evidence: evidenceMap[uc.competency_id] || [],
    }));

    // Calculate summary
    const total = formattedCompetencies.length;
    const demonstrated = formattedCompetencies.filter((c: any) => c.status === 'demonstrated').length;
    const developing = formattedCompetencies.filter((c: any) => c.status === 'developing').length;
    const needsPractice = formattedCompetencies.filter((c: any) => c.status === 'needs-practice').length;
    const notAssessed = formattedCompetencies.filter((c: any) => c.status === 'not-assessed').length;

    return NextResponse.json({
      user_id: userId,
      competencies: formattedCompetencies,
      summary: {
        total,
        demonstrated,
        developing,
        needs_practice: needsPractice,
        not_assessed: notAssessed,
        overall_progress: total > 0 ? Math.round(((demonstrated + developing + needsPractice) / total) * 100) : 0,
      },
    });
  } catch (error) {
    console.error('User competencies GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}