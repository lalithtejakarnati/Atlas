/**
 * Phase 13: Teaching Adaptations API
 * GET /api/ai/adaptations - List user's teaching adaptations
 * POST /api/ai/adaptations - Create or update a teaching adaptation
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { createServerClient } from '@/lib/server/supabase-server';

export async function GET(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const conceptKey = searchParams.get('concept_key');
    const subjectDomain = searchParams.get('subject_domain');
    const limit = parseInt(searchParams.get('limit') ?? '50', 10);
    const offset = parseInt(searchParams.get('offset') ?? '0', 10);

    let query = supabase
      .from('teaching_adaptations')
      .select('*')
      .eq('user_id', user.id)
      .order('last_updated', { ascending: false })
      .range(offset, offset + limit - 1);

    if (conceptKey) {
      query = query.eq('concept_key', conceptKey);
    }
    if (subjectDomain) {
      query = query.eq('subject_domain', subjectDomain);
    }

    const { data: adaptations, error } = await query;

    if (error) {
      console.error('[Adaptations API] Error fetching:', error);
      return NextResponse.json({ error: 'Failed to fetch adaptations' }, { status: 500 });
    }

    return NextResponse.json({ adaptations: adaptations ?? [] });
  } catch (error) {
    console.error('[Adaptations API] Error fetching:', error);
    return NextResponse.json({ error: 'Failed to fetch adaptations' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const {
      conceptKey,
      subjectDomain,
      explanationDepth,
      vocabularyLevel,
      preferredPace,
      stepGranularity,
      exampleTypePreference,
      exampleCount,
      practiceDifficulty,
      practiceTypePreference,
      hintFrequency,
      visualPreference,
      diagramComplexity,
      guidanceStyle,
      checkUnderstandingFrequency,
      evidence,
    } = body;

    // Validate required fields
    if (!conceptKey || typeof conceptKey !== 'string') {
      return NextResponse.json({ error: 'conceptKey is required' }, { status: 400 });
    }
    if (!subjectDomain || typeof subjectDomain !== 'string') {
      return NextResponse.json({ error: 'subjectDomain is required' }, { status: 400 });
    }

    // Validate enum values
    const validDepths = ['overview', 'balanced', 'deep'];
    const validVocab = ['beginner', 'intermediate', 'advanced'];
    const validPaces = ['slower', 'normal', 'faster'];
    const validGranularity = ['fine', 'medium', 'coarse'];
    const validExampleTypes = ['code', 'analogy', 'visual', 'mixed', 'real_world'];
    const validPracticeDifficulty = ['easier', 'adaptive', 'harder'];
    const validPracticeTypes = ['guided', 'independent', 'debugging', 'completion', 'mixed'];
    const validHintFrequency = ['minimal', 'balanced', 'frequent'];
    const validVisualPref = ['disabled', 'enabled', 'interactive_only'];
    const validDiagramComplexity = ['simple', 'medium', 'complex'];
    const validGuidanceStyles = ['directive', 'socratic', 'coaching', 'discovery'];
    const validCheckFreq = ['rare', 'regular', 'frequent'];

    if (explanationDepth && !validDepths.includes(explanationDepth)) {
      return NextResponse.json({ error: 'Invalid explanationDepth' }, { status: 400 });
    }
    if (vocabularyLevel && !validVocab.includes(vocabularyLevel)) {
      return NextResponse.json({ error: 'Invalid vocabularyLevel' }, { status: 400 });
    }
    if (preferredPace && !validPaces.includes(preferredPace)) {
      return NextResponse.json({ error: 'Invalid preferredPace' }, { status: 400 });
    }
    if (stepGranularity && !validGranularity.includes(stepGranularity)) {
      return NextResponse.json({ error: 'Invalid stepGranularity' }, { status: 400 });
    }
    if (exampleTypePreference && !validExampleTypes.includes(exampleTypePreference)) {
      return NextResponse.json({ error: 'Invalid exampleTypePreference' }, { status: 400 });
    }
    if (practiceDifficulty && !validPracticeDifficulty.includes(practiceDifficulty)) {
      return NextResponse.json({ error: 'Invalid practiceDifficulty' }, { status: 400 });
    }
    if (practiceTypePreference && !validPracticeTypes.includes(practiceTypePreference)) {
      return NextResponse.json({ error: 'Invalid practiceTypePreference' }, { status: 400 });
    }
    if (hintFrequency && !validHintFrequency.includes(hintFrequency)) {
      return NextResponse.json({ error: 'Invalid hintFrequency' }, { status: 400 });
    }
    if (visualPreference && !validVisualPref.includes(visualPreference)) {
      return NextResponse.json({ error: 'Invalid visualPreference' }, { status: 400 });
    }
    if (diagramComplexity && !validDiagramComplexity.includes(diagramComplexity)) {
      return NextResponse.json({ error: 'Invalid diagramComplexity' }, { status: 400 });
    }
    if (guidanceStyle && !validGuidanceStyles.includes(guidanceStyle)) {
      return NextResponse.json({ error: 'Invalid guidanceStyle' }, { status: 400 });
    }
    if (checkUnderstandingFrequency && !validCheckFreq.includes(checkUnderstandingFrequency)) {
      return NextResponse.json({ error: 'Invalid checkUnderstandingFrequency' }, { status: 400 });
    }

    // Get current adaptation if exists
    const { data: current } = await supabase
      .from('teaching_adaptations')
      .select('*')
      .eq('user_id', user.id)
      .eq('concept_key', conceptKey)
      .single();

    const updates: Record<string, unknown> = {
      user_id: user.id,
      concept_key: conceptKey,
      subject_domain: subjectDomain,
    };

    if (explanationDepth) updates.explanation_depth = explanationDepth;
    if (vocabularyLevel) updates.vocabulary_level = vocabularyLevel;
    if (preferredPace) updates.preferred_pace = preferredPace;
    if (stepGranularity) updates.step_granularity = stepGranularity;
    if (exampleTypePreference) updates.example_type_preference = exampleTypePreference;
    if (exampleCount !== undefined) updates.example_count = exampleCount;
    if (practiceDifficulty) updates.practice_difficulty = practiceDifficulty;
    if (practiceTypePreference) updates.practice_type_preference = practiceTypePreference;
    if (hintFrequency) updates.hint_frequency = hintFrequency;
    if (visualPreference) updates.visual_preference = visualPreference;
    if (diagramComplexity) updates.diagram_complexity = diagramComplexity;
    if (guidanceStyle) updates.guidance_style = guidanceStyle;
    if (checkUnderstandingFrequency) updates.check_understanding_frequency = checkUnderstandingFrequency;
    if (evidence) updates.evidence = evidence;

    // Preserve evidence count
    updates.evidence_count = (current?.evidence_count ?? 0) + 1;
    updates.last_updated = new Date().toISOString();

    const { data: updatedAdaptation, error } = await supabase
      .from('teaching_adaptations')
      .upsert(updates)
      .select()
      .single();

    if (error) {
      console.error('[Adaptations API] Error upserting:', error);
      return NextResponse.json({ error: 'Failed to create/update adaptation' }, { status: 500 });
    }

    return NextResponse.json({ adaptation: updatedAdaptation }, { status: 201 });
  } catch (error) {
    console.error('[Adaptations API] Error creating/updating:', error);
    if (error instanceof Error && error.message.includes('Invalid')) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ error: 'Failed to create/update adaptation' }, { status: 500 });
  }
}