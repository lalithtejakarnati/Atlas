/**
 * Phase 13: Teaching Actions API
 * POST /api/ai/teaching-actions - Determine next adaptive teaching action
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { TeachingSessionType } from '@/lib/ai/types';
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
    const { sessionId, currentConcept, sessionType } = body;

    if (!sessionId || typeof sessionId !== 'string') {
      return NextResponse.json({ error: 'sessionId is required' }, { status: 400 });
    }
    if (!currentConcept || typeof currentConcept !== 'string') {
      return NextResponse.json({ error: 'currentConcept is required' }, { status: 400 });
    }
    if (!sessionType || typeof sessionType !== 'string') {
      return NextResponse.json({ error: 'sessionType is required' }, { status: 400 });
    }

    // Validate session type
    const validSessionTypes: TeachingSessionType[] = [
      'lesson_teaching', 'doubt_resolution', 'practice_guidance',
      'concept_explanation', 'review_session', 'project_guidance'
    ];
    if (!validSessionTypes.includes(sessionType as TeachingSessionType)) {
      return NextResponse.json({ error: 'Invalid sessionType' }, { status: 400 });
    }

    // Verify session belongs to user
    const { data: session } = await supabase
      .from('teaching_sessions')
      .select('id, conversation_id, lesson_id, exercise_id, project_id, learning_objective, current_concept, concepts_covered, difficulty_adjustment, pace_adjustment')
      .eq('id', sessionId)
      .eq('user_id', user.id)
      .single();

    if (!session) {
      return NextResponse.json({ error: 'Teaching session not found or access denied' }, { status: 404 });
    }

    // Get adaptation for current concept
    const { data: adaptation } = await supabase
      .from('teaching_adaptations')
      .select('*')
      .eq('user_id', user.id)
      .eq('concept_key', currentConcept)
      .single();

    // Determine teaching mode from session type
    let teachingMode: 'teaching' | 'doubt' | 'practice' | 'review' = 'teaching';
    switch (sessionType) {
      case 'doubt_resolution':
        teachingMode = 'doubt';
        break;
      case 'practice_guidance':
        teachingMode = 'practice';
        break;
      case 'review_session':
        teachingMode = 'review';
        break;
    }

    // Get applicable strategies for current mode
    const { data: strategies } = await supabase
      .from('teaching_strategies')
      .select('*')
      .contains('applicable_modes', [teachingMode])
      .order('category');

    // Select strategy based on context and adaptations
    let selectedStrategy = strategies?.[0] || {
      id: '',
      name: 'explain_fundamentals',
      description: 'Explain fundamental principles',
      category: 'explain',
      required_modalities: ['text'],
      applicable_modes: ['teaching', 'review'],
      default_parameters: {},
      created_at: '',
      updated_at: '',
    };

    if (strategies && strategies.length > 0) {
      // Priority: doubt handling > practice > review > teaching
      if (teachingMode === 'doubt') {
        selectedStrategy = strategies.find((s: any) => s.name === 'handle_doubt') ?? strategies[0];
      } else if (teachingMode === 'practice') {
        selectedStrategy = strategies.find((s: any) => s.name === 'provide_exercise') ?? strategies[0];
      } else if (teachingMode === 'review') {
        selectedStrategy = strategies.find((s: any) => s.name === 'summarize') ?? strategies[0];
      } else {
        // Teaching mode: select based on where we are in the concept
        const conceptsCovered = session.concepts_covered || [];
        if (conceptsCovered.includes(currentConcept)) {
          // Revisiting - check understanding or summarize
          selectedStrategy = strategies.find((s: any) => s.name === 'check_understanding') ?? strategies[0];
        } else {
          // New concept - introduce or explain
          const explanationDepth = adaptation?.explanation_depth || 'balanced';
          if (explanationDepth === 'overview') {
            selectedStrategy = strategies.find((s: any) => s.name === 'introduce_concept') ?? strategies[0];
          } else {
            selectedStrategy = strategies.find((s: any) => s.name === 'explain_fundamentals') ?? strategies[0];
          }
        }
      }
    }

    // Build teaching action based on strategy
    const adaptationParams = adaptation ? {
      explanationDepth: adaptation.explanation_depth,
      vocabularyLevel: adaptation.vocabulary_level,
      preferredPace: adaptation.preferred_pace,
      stepGranularity: adaptation.step_granularity,
      exampleTypePreference: adaptation.example_type_preference,
      exampleCount: adaptation.example_count,
      practiceDifficulty: adaptation.practice_difficulty,
      practiceTypePreference: adaptation.practice_type_preference,
      hintFrequency: adaptation.hint_frequency,
      visualPreference: adaptation.visual_preference,
      diagramComplexity: adaptation.diagram_complexity,
      guidanceStyle: adaptation.guidance_style,
      checkUnderstandingFrequency: adaptation.check_understanding_frequency,
      confidenceScore: adaptation.confidence_score,
    } : {
      explanationDepth: 'balanced',
      vocabularyLevel: 'intermediate',
      preferredPace: 'normal',
      stepGranularity: 'medium',
      exampleTypePreference: 'mixed',
      exampleCount: 2,
      practiceDifficulty: 'adaptive',
      practiceTypePreference: 'mixed',
      hintFrequency: 'balanced',
      visualPreference: 'enabled',
      diagramComplexity: 'medium',
      guidanceStyle: 'socratic',
      checkUnderstandingFrequency: 'regular',
      confidenceScore: 0.5,
    };

    const nextAction = buildTeachingAction(selectedStrategy, currentConcept, teachingMode, adaptationParams, session);

    return NextResponse.json({ nextAction });
  } catch (error) {
    console.error('[Teaching Actions API] Error:', error);
    if (error instanceof Error && error.message.includes('Invalid')) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ error: 'Failed to determine next teaching action' }, { status: 500 });
  }
}

function buildTeachingAction(
  strategy: any,
  concept: string,
  teachingMode: string,
  adaptations: any,
  session: any
) {
  const baseAction = {
    activityType: strategy.name,
    concept: concept,
    adaptationTriggered: false,
  };

  switch (strategy.name) {
    case 'introduce_concept':
      return {
        ...baseAction,
        explanation: `Let's explore ${concept}. This is important because...`,
        visualArtifact: adaptations.visualPreference !== 'disabled' ? {
          artifactType: 'flowchart',
          renderFormat: 'mermaid',
          title: `${concept} Overview`,
          templateName: 'control_flow_mermaid',
          templateVariables: {
            start: 'Problem',
            condition: `Understand ${concept}?`,
            true_branch: 'Apply it',
            false_branch: 'Learn fundamentals',
            end: 'Mastery',
          },
        } : undefined,
      };

    case 'explain_fundamentals':
      return {
        ...baseAction,
        explanation: generateExplanation(concept, adaptations),
        visualArtifact: adaptations.visualPreference !== 'disabled' && adaptations.diagramComplexity !== 'simple' ? {
          artifactType: 'process_diagram',
          renderFormat: adaptations.diagramComplexity === 'complex' ? 'react_flow' : 'mermaid',
          title: `${concept} Fundamentals`,
          templateName: selectDiagramTemplate(concept, session.lesson_id ? 'general' : 'general'),
        } : undefined,
      };

    case 'break_down_topic':
      return {
        ...baseAction,
        explanation: `Let's break down ${concept} into smaller parts...`,
        visualArtifact: {
          artifactType: 'flowchart',
          renderFormat: 'mermaid',
          title: `${concept} Breakdown`,
          templateName: 'control_flow_mermaid',
        },
      };

    case 'give_example':
      return {
        ...baseAction,
        explanation: generateExample(concept, adaptations),
        codeDemo: adaptations.exampleTypePreference === 'code' ? generateCodeExample(concept, 'general') : undefined,
        visualArtifact: adaptations.exampleTypePreference === 'visual' ? {
          artifactType: 'data_structure',
          renderFormat: 'react_flow',
          title: `${concept} Example`,
        } : undefined,
      };

    case 'use_analogy':
      return {
        ...baseAction,
        explanation: generateAnalogy(concept, adaptations),
      };

    case 'demonstrate_code':
      return {
        ...baseAction,
        explanation: `Let me demonstrate how to implement ${concept}...`,
        codeDemo: generateCodeDemo(concept, 'general'),
      };

    case 'ask_question':
    case 'check_understanding':
      return {
        ...baseAction,
        question: generateCheckQuestion(concept, adaptations),
        expectedResponseType: 'text',
      };

    case 'give_hint':
      return {
        ...baseAction,
        explanation: generateHint(concept, adaptations),
      };

    case 'provide_exercise':
      return {
        ...baseAction,
        exerciseId: 'generated',
      };

    case 'summarize':
      return {
        ...baseAction,
        explanation: generateSummary(session.concepts_covered || [], adaptations),
      };

    case 'handle_doubt':
      return {
        ...baseAction,
        explanation: 'Let me help clarify that for you...',
        visualArtifact: adaptations.visualPreference !== 'disabled' ? {
          artifactType: 'process_diagram',
          renderFormat: 'mermaid',
          title: 'Clarification',
        } : undefined,
      };

    case 'explain_mistake':
      return {
        ...baseAction,
        explanation: 'This is a common mistake. Here\'s why it happens and how to fix it...',
        codeDemo: '// Common error fix\n// The issue was...\n// Correct approach:',
      };

    case 'adapt_approach':
      return {
        ...baseAction,
        explanation: 'Let me adjust my teaching approach based on your feedback...',
        adaptationTriggered: true,
        adaptationType: 'slowed_down',
      };

    default:
      return baseAction;
  }
}

interface AdaptationParams {
  explanationDepth: 'overview' | 'balanced' | 'deep';
  vocabularyLevel: 'beginner' | 'intermediate' | 'advanced';
  preferredPace: 'slower' | 'normal' | 'faster';
  stepGranularity: 'fine' | 'medium' | 'coarse';
  exampleTypePreference: 'code' | 'analogy' | 'visual' | 'mixed' | 'real_world';
  exampleCount: number;
  practiceDifficulty: 'easier' | 'adaptive' | 'harder';
  practiceTypePreference: 'guided' | 'independent' | 'debugging' | 'completion' | 'mixed';
  hintFrequency: 'minimal' | 'balanced' | 'frequent';
  visualPreference: 'disabled' | 'enabled' | 'interactive_only';
  diagramComplexity: 'simple' | 'medium' | 'complex';
  guidanceStyle: 'directive' | 'socratic' | 'coaching' | 'discovery';
  checkUnderstandingFrequency: 'rare' | 'regular' | 'frequent';
  confidenceScore: number;
}

function generateExplanation(concept: string, adaptations: AdaptationParams): string {
  const depthPrefix: Record<AdaptationParams['explanationDepth'], string> = {
    overview: 'Here\'s a high-level overview of ',
    balanced: 'Let me explain ',
    deep: 'Let\'s dive deep into ',
  };
  return `${depthPrefix[adaptations.explanationDepth] || depthPrefix.balanced}${concept}. ${adaptations.stepGranularity === 'fine' ? 'I\'ll break this down step by step.' : ''}`;
}

function generateExample(concept: string, adaptations: AdaptationParams): string {
  const typePrefix: Record<AdaptationParams['exampleTypePreference'], string> = {
    code: 'Here\'s a code example:',
    analogy: 'Think of it like this:',
    visual: 'Here\'s a visual representation:',
    mixed: 'Let me show you with code and a diagram:',
    real_world: 'In the real world, this is like:',
  };
  return typePrefix[adaptations.exampleTypePreference] || typePrefix.mixed;
}

function generateCodeExample(concept: string, domain: string): string {
  return `// Example implementation of ${concept}\nfunction example() {\n  // TODO\n}`;
}

function generateAnalogy(concept: string, _adaptations: AdaptationParams): string {
  return `Think of ${concept} like a recipe - you have ingredients (inputs), steps (process), and a result (output).`;
}

function generateCodeDemo(concept: string, domain: string): string {
  return `// Live demonstration of ${concept}\nconsole.log("Demo: ${concept}");`;
}

function generateCheckQuestion(concept: string, adaptations: any): string {
  return `Can you explain in your own words what ${concept} does?`;
}

function generateHint(concept: string, adaptations: any): string {
  return `Hint: Think about what happens when you...`;
}

function generateSummary(concepts: string[], adaptations: any): string {
  return `To summarize, we covered: ${concepts.join(', ')}. Key takeaway: each concept builds on the previous one.`;
}

function selectDiagramTemplate(concept: string, domain: string): string {
  const templateMap: Record<string, string> = {
    'control_flow': 'control_flow_mermaid',
    'function_calls': 'function_call_stack',
    'data_structure': 'data_structure_visualization',
    'architecture': 'architecture_diagram',
    'algorithm': 'algorithm_steps',
    'math': 'math_formula_katex',
    'sorting': 'interactive_sorting',
    'sql': 'sql_query_plan',
  };
  for (const [key, template] of Object.entries(templateMap)) {
    if (concept.toLowerCase().includes(key)) return template;
  }
  return 'control_flow_mermaid';
}