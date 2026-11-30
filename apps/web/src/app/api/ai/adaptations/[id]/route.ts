/**
 * Phase 13: Teaching Adaptation Detail API
 * GET /api/ai/adaptations/[id] - Get a specific adaptation
 * PATCH /api/ai/adaptations/[id] - Update a specific adaptation
 * DELETE /api/ai/adaptations/[id] - Delete a specific adaptation
 */

import { SupabaseClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { createServerClient } from '@/lib/server/supabase-server';

async function getAdaptationAndVerify(supabase: SupabaseClient, userId: string, adaptationId: string) {
  const { data, error } = await supabase
    .from('teaching_adaptations')
    .select('*')
    .eq('id', adaptationId)
    .eq('user_id', userId)
    .single();

  if (error) {
    if (error.code === 'PGRST116') return null;
    throw new Error(`Failed to fetch adaptation: ${error.message}`);
  }
  return data;
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const adaptation = await getAdaptationAndVerify(supabase, user.id, id);

    if (!adaptation) {
      return NextResponse.json({ error: 'Adaptation not found' }, { status: 404 });
    }

    return NextResponse.json({ adaptation });
  } catch (error) {
    console.error('[Adaptation Detail API] Error fetching:', error);
    return NextResponse.json({ error: 'Failed to fetch adaptation' }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();
    const {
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

    // Verify ownership first
    const existing = await getAdaptationAndVerify(supabase, user.id, id);
    if (!existing) {
      return NextResponse.json({ error: 'Adaptation not found' }, { status: 404 });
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

    // Update adaptation directly in database
    const updates: Record<string, unknown> = {
      user_id: user.id,
      concept_key: existing.concept_key,
      subject_domain: existing.subject_domain,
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
    updates.evidence_count = (existing.evidence_count ?? 0) + 1;
    updates.last_updated = new Date().toISOString();

    const { data: updatedAdaptation, error } = await supabase
      .from('teaching_adaptations')
      .upsert(updates)
      .select()
      .single();

    if (error) {
      console.error('[Adaptation Detail API] Error upserting:', error);
      return NextResponse.json({ error: 'Failed to update adaptation' }, { status: 500 });
    }

    return NextResponse.json({ adaptation: updatedAdaptation });
  } catch (error) {
    console.error('[Adaptation Detail API] Error updating:', error);
    if (error instanceof Error && error.message.includes('Invalid')) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ error: 'Failed to update adaptation' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;

    // Verify ownership and delete
    const { data, error } = await supabase
      .from('teaching_adaptations')
      .delete()
      .eq('id', id)
      .eq('user_id', user.id)
      .select()
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return NextResponse.json({ error: 'Adaptation not found' }, { status: 404 });
      }
      console.error('[Adaptation Detail API] Error deleting:', error);
      return NextResponse.json({ error: 'Failed to delete adaptation' }, { status: 500 });
    }

    return NextResponse.json({ success: true, deleted: data });
  } catch (error) {
    console.error('[Adaptation Detail API] Error deleting:', error);
    return NextResponse.json({ error: 'Failed to delete adaptation' }, { status: 500 });
  }
}