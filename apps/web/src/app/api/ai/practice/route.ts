/**
 * Phase 13: Practice Generation API
 * POST /api/ai/practice - Generate a new practice instance
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { PracticeType, PracticeDifficultyLevel } from '@/lib/ai/types';
import { createServerClient } from '@/lib/server/supabase-server';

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
      teachingSessionId,
      conceptKey,
      subjectDomain,
      practiceType,
      difficulty,
      preferences,
    } = body;

    // Validate required fields
    if (!conceptKey || typeof conceptKey !== 'string') {
      return NextResponse.json({ error: 'conceptKey is required' }, { status: 400 });
    }
    if (!subjectDomain || typeof subjectDomain !== 'string') {
      return NextResponse.json({ error: 'subjectDomain is required' }, { status: 400 });
    }

    // Validate practice type if provided
    const validPracticeTypes: PracticeType[] = ['guided_exercise', 'debugging', 'code_completion', 'concept_check', 'sql_query', 'mini_project'];
    if (practiceType && !validPracticeTypes.includes(practiceType)) {
      return NextResponse.json({ error: 'Invalid practiceType' }, { status: 400 });
    }

    // Validate difficulty if provided
    const validDifficulties: PracticeDifficultyLevel[] = ['beginner', 'intermediate', 'advanced'];
    if (difficulty && !validDifficulties.includes(difficulty)) {
      return NextResponse.json({ error: 'Invalid difficulty' }, { status: 400 });
    }

    // Verify session belongs to user if provided
    if (teachingSessionId) {
      const { data: session } = await supabase
        .from('teaching_sessions')
        .select('id')
        .eq('id', teachingSessionId)
        .eq('user_id', user.id)
        .single();

      if (!session) {
        return NextResponse.json({ error: 'Teaching session not found or access denied' }, { status: 404 });
      }
    }

    // Find suitable practice template
    let query = supabase
      .from('practice_templates')
      .select('*')
      .eq('subject_domain', subjectDomain)
      .contains('concepts', [conceptKey])
      .gte('min_competency_score', 0)
      .lte('max_competency_score', 100)
      .order('difficulty', { ascending: true });

    if (practiceType) {
      query = query.eq('practice_type', practiceType);
    } else {
      // Default to guided_exercise if no preference
      query = query.eq('practice_type', 'guided_exercise');
    }

    const { data: templates, error: templateError } = await query.limit(1);

    if (templateError) {
      console.error('[Practice API] Error finding template:', templateError);
      return NextResponse.json({ error: 'Failed to find practice template' }, { status: 500 });
    }

    if (!templates || templates.length === 0) {
      return NextResponse.json({ error: 'No suitable practice template found' }, { status: 404 });
    }

    const template = templates[0];
    const templateData = template.template_data as Record<string, unknown>;
    const validationSpec = template.validation_spec as Record<string, unknown>;

    // Adapt template based on preferences
    const prompt = templateData.prompt as string;
    const starterCode = templateData.starter_code as string;
    let hints = templateData.hints as string[];

    if (preferences?.practiceDifficulty === 'easier') {
      // Add more scaffolding
      hints = [...hints, 'Additional hint: break the problem into smaller steps'];
    } else if (preferences?.practiceDifficulty === 'harder') {
      // Remove some hints
      hints = hints.slice(0, Math.max(1, hints.length - 1));
    }

    if (preferences?.hintFrequency === 'minimal') {
      hints = hints.slice(0, 1);
    }

    // Create practice instance
    const { data: practiceInstance, error } = await supabase
      .from('practice_instances')
      .insert({
        user_id: user.id,
        template_id: template.id,
        teaching_session_id: teachingSessionId ?? null,
        prompt,
        starter_code: starterCode,
        expected_solution: templateData.solution,
        validation_config: validationSpec,
        status: 'pending',
        difficulty_adjustment: preferences?.practiceDifficulty === 'easier' ? -1 : preferences?.practiceDifficulty === 'harder' ? 1 : 0,
        adapted_for: [
          preferences?.practiceDifficulty && preferences.practiceDifficulty !== 'adaptive' ? 'difficulty' : '',
          preferences?.hintFrequency && preferences.hintFrequency !== 'balanced' ? 'hints' : '',
        ].filter(Boolean),
      })
      .select()
      .single();

    if (error) {
      console.error('[Practice API] Error creating:', error);
      return NextResponse.json({ error: 'Failed to create practice instance' }, { status: 500 });
    }

    return NextResponse.json({ practiceInstance }, { status: 201 });
  } catch (error) {
    console.error('[Practice API] Error generating:', error);
    if (error instanceof Error && error.message.includes('Invalid')) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ error: 'Failed to generate practice' }, { status: 500 });
  }
}