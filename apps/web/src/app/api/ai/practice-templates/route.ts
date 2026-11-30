/**
 * Phase 13: Practice Templates Discovery API
 * GET /api/ai/practice-templates - List available practice templates
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { PracticeType, PracticeDifficultyLevel } from '@/lib/ai/types';
import { createServerClient } from '@/lib/server/supabase-server';

export async function GET(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { data: { user } } = await supabase.auth.getUser();

    // Templates are publicly readable, but we still check auth for rate limiting context
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const practiceType = searchParams.get('practice_type') as PracticeType | null;
    const subjectDomain = searchParams.get('subject_domain');
    const concept = searchParams.get('concept');
    const difficulty = searchParams.get('difficulty') as PracticeDifficultyLevel | null;
    const minCompetency = searchParams.get('min_competency_score');
    const maxCompetency = searchParams.get('max_competency_score');
    const builtInOnly = searchParams.get('built_in_only') === 'true';
    const limit = parseInt(searchParams.get('limit') ?? '50', 10);
    const offset = parseInt(searchParams.get('offset') ?? '0', 10);

    let query = supabase
      .from('practice_templates')
      .select('*')
      .order('name', { ascending: true })
      .range(offset, offset + limit - 1);

    if (practiceType) {
      query = query.eq('practice_type', practiceType);
    }
    if (subjectDomain) {
      query = query.eq('subject_domain', subjectDomain);
    }
    if (concept) {
      query = query.contains('concepts', [concept]);
    }
    if (difficulty) {
      query = query.eq('difficulty', difficulty);
    }
    if (minCompetency) {
      query = query.gte('min_competency_score', parseInt(minCompetency, 10));
    }
    if (maxCompetency) {
      query = query.lte('max_competency_score', parseInt(maxCompetency, 10));
    }
    if (builtInOnly) {
      query = query.eq('is_built_in', true);
    }

    const { data: templates, error } = await query;

    if (error) {
      console.error('[Practice Templates API] Error fetching:', error);
      return NextResponse.json({ error: 'Failed to fetch practice templates' }, { status: 500 });
    }

    return NextResponse.json({ templates: templates ?? [] });
  } catch (error) {
    console.error('[Practice Templates API] Error fetching:', error);
    return NextResponse.json({ error: 'Failed to fetch practice templates' }, { status: 500 });
  }
}