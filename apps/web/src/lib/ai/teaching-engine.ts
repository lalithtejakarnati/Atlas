/**
 * Phase 13: Adaptive Teaching Engine
 * Core teaching logic with structured strategies, adaptive parameters, and multimodal support
 */

import { cookies } from 'next/headers';

import { createServerClient } from '@/lib/server/supabase-server';

import {
  TeachingStrategy,
  TeachingAdaptation,
  TeachingActivityType,
  TeachingSessionType,
  TeachingSessionStatus,
  VisualArtifactType,
  VisualRenderFormat,
  VisualLearningArtifact,
  TeachingSession,
  TeachingActivity,
  PracticeTemplate,
  PracticeInstance,
  TeachingDoubt,
} from './types';

// Re-export types
export type {
  TeachingStrategy,
  TeachingAdaptation,
  TeachingActivityType,
  TeachingSessionType,
  TeachingSessionStatus,
  VisualArtifactType,
  VisualRenderFormat,
  VisualLearningArtifact,
  TeachingSession,
  TeachingActivity,
  PracticeTemplate,
  PracticeInstance,
  TeachingDoubt,
};

export interface TeachingContext {
  userId: string;
  sessionId: string;
  currentConcept: string;
  subjectDomain: string;
  teachingMode: 'teaching' | 'doubt' | 'practice' | 'review';
  learningObjective?: string;
  conceptsCovered: string[];
  studentLevel: 'beginner' | 'intermediate' | 'advanced';
  recentFeedback?: 'helpful' | 'confusing' | 'too_fast' | 'too_slow' | 'just_right';
  recentUnderstood?: boolean;
  activeDoubt?: string;
}

export interface TeachingAction {
  activityType: TeachingActivityType;
  concept: string;
  explanation?: string;
  visualArtifact?: VisualArtifactSpec;
  exerciseId?: string;
  codeDemo?: string;
  question?: string;
  expectedResponseType?: 'code' | 'text' | 'choice' | 'debug';
  adaptationTriggered?: boolean;
  adaptationType?: 'slowed_down' | 'added_example' | 'changed_analogy' | 'simplified' | 'deepened';
  metadata?: Record<string, unknown>;
}

export interface VisualArtifactSpec {
  artifactType: VisualArtifactType;
  renderFormat: VisualRenderFormat;
  title: string;
  description?: string;
  templateName?: string;
  templateVariables?: Record<string, unknown>;
  sourceCode?: string;
  config?: Record<string, unknown>;
}

export interface PracticeSpec {
  practiceType: 'guided_exercise' | 'debugging' | 'code_completion' | 'concept_check' | 'sql_query' | 'mini_project';
  subjectDomain: string;
  concepts: string[];
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  estimatedMinutes: number;
  templateData: Record<string, unknown>;
  validationSpec: Record<string, unknown>;
}

export interface AdaptedParameters {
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

/**
 * Main Teaching Engine Class
 */
export class TeachingEngine {
  private userId: string;
  private sessionId: string;

  constructor(userId: string, sessionId: string) {
    this.userId = userId;
    this.sessionId = sessionId;
  }

  /**
   * Get adapted teaching parameters for a concept
   */
  async getAdaptedParameters(conceptKey: string, subjectDomain: string): Promise<AdaptedParameters> {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);

    const { data, error } = await supabase
      .from('teaching_adaptations')
      .select('*')
      .eq('user_id', this.userId)
      .eq('concept_key', conceptKey)
      .single();

    if (error && error.code !== 'PGRST116') {
      throw new Error(`Failed to get teaching adaptation: ${error.message}`);
    }

    if (!data) {
      // Return defaults for new concept
      return this.getDefaultParameters(subjectDomain);
    }

    return this.mapRowToAdaptedParameters(data);
  }

  /**
   * Update teaching adaptation based on student feedback/evidence
   */
  async updateAdaptation(
    conceptKey: string,
    subjectDomain: string,
    evidence: {
      understood?: boolean;
      feedback?: 'helpful' | 'confusing' | 'too_fast' | 'too_slow' | 'just_right';
      timeSpent?: number;
      exerciseScore?: number;
      hintUsed?: boolean;
      visualInteraction?: boolean;
    }
  ): Promise<TeachingAdaptation> {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);

    // Get current adaptation
    const { data: current } = await supabase
      .from('teaching_adaptations')
      .select('*')
      .eq('user_id', this.userId)
      .eq('concept_key', conceptKey)
      .single();

    const updates = this.calculateAdaptationUpdates(current, evidence);
    (updates as Record<string, unknown>).evidence_count = (current?.evidence_count ?? 0) + 1;
    (updates as Record<string, unknown>).last_updated = new Date().toISOString();

    const { data, error } = await supabase
      .from('teaching_adaptations')
      .upsert({
        user_id: this.userId,
        concept_key: conceptKey,
        subject_domain: subjectDomain,
        ...updates,
      })
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to update teaching adaptation: ${error.message}`);
    }

    return this.mapRowToTeachingAdaptation(data);
  }

  /**
   * Determine next teaching action based on context and adaptations
   */
  async determineNextAction(context: TeachingContext): Promise<TeachingAction> {
    const adaptations = await this.getAdaptedParameters(context.currentConcept, context.subjectDomain);
    const strategy = await this.selectStrategy(context, adaptations);

    return this.buildTeachingAction(strategy, context, adaptations);
  }

  /**
   * Handle student doubt with targeted explanation
   */
  async handleDoubt(
    doubtText: string,
    context: TeachingContext,
    doubtType: 'clarification' | 'confusion' | 'error' | 'curiosity' | 'extension' = 'clarification'
  ): Promise<{ action: TeachingAction; doubtId: string }> {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);

    // Record the doubt
    const { data: doubt, error: doubtError } = await supabase
      .from('teaching_doubts')
      .insert({
        user_id: this.userId,
        teaching_session_id: this.sessionId,
        doubt_text: doubtText,
        doubt_type: doubtType,
        context_concept: context.currentConcept,
        context_lesson_id: context.learningObjective ? null : null, // Would link to lesson
        status: 'in_progress',
      })
      .select()
      .single();

    if (doubtError) {
      throw new Error(`Failed to record doubt: ${doubtError.message}`);
    }

    // Create doubt context
    const doubtContext: TeachingContext = {
      ...context,
      teachingMode: 'doubt',
      activeDoubt: doubtText,
    };

    // Get adapted parameters for doubt handling
    const adaptations = await this.getAdaptedParameters(context.currentConcept, context.subjectDomain);
    const action = this.buildDoubtResolutionAction(doubtText, doubtType, doubtContext, adaptations);

    return { action, doubtId: doubt.id };
  }

  /**
   * Resolve a doubt
   */
  async resolveDoubt(
    doubtId: string,
    resolutionExplanation: string,
    resolutionActivities: string[],
    resolutionArtifacts: string[],
    studentSatisfaction: 'satisfied' | 'partial' | 'unsatisfied'
  ): Promise<void> {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);

    const { error } = await supabase
      .from('teaching_doubts')
      .update({
        status: 'resolved',
        resolution_explanation: resolutionExplanation,
        resolution_activities: resolutionActivities,
        resolution_artifacts: resolutionArtifacts,
        student_satisfaction: studentSatisfaction,
        resolved_at: new Date().toISOString(),
      })
      .eq('id', doubtId);

    if (error) {
      throw new Error(`Failed to resolve doubt: ${error.message}`);
    }
  }

  /**
   * Generate practice exercise adapted to student
   */
  async generatePractice(
    conceptKey: string,
    subjectDomain: string,
    practiceType?: PracticeSpec['practiceType']
  ): Promise<PracticeInstance> {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);

    const adaptations = await this.getAdaptedParameters(conceptKey, subjectDomain);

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
      // Prefer adapted practice type
      const prefMap: Record<string, PracticeSpec['practiceType']> = {
        guided: 'guided_exercise',
        independent: 'guided_exercise',
        debugging: 'debugging',
        completion: 'code_completion',
        mixed: 'guided_exercise',
      };
      query = query.eq('practice_type', prefMap[adaptations.practiceTypePreference] ?? 'guided_exercise');
    }

    const { data: templates, error } = await query.limit(1);

    if (error) {
      throw new Error(`Failed to find practice template: ${error.message}`);
    }

    if (!templates || templates.length === 0) {
      throw new Error('No suitable practice template found');
    }

    const template = templates[0];
    const instance = await this.instantiatePracticeTemplate(template, adaptations, conceptKey);

    return instance;
  }

  /**
   * Create visual learning artifact from template
   */
  async createVisualArtifact(spec: VisualArtifactSpec): Promise<VisualLearningArtifact> {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);

    let sourceCode = spec.sourceCode;
    let config = spec.config ?? {};

    // If using template, render it
    if (spec.templateName) {
      const { data: template } = await supabase
        .from('visual_artifact_templates')
        .select('*')
        .eq('name', spec.templateName)
        .single();

      if (template) {
        sourceCode = this.renderTemplate(template.source_template, spec.templateVariables ?? {});
        config = { ...template.default_config, ...config };
      }
    }

    const { data, error } = await supabase
      .from('visual_learning_artifacts')
      .insert({
        user_id: this.userId,
        session_id: this.sessionId,
        artifact_type: spec.artifactType,
        render_format: spec.renderFormat,
        title: spec.title,
        description: spec.description,
        source_code: sourceCode,
        config,
        validated: false,
      })
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to create visual artifact: ${error.message}`);
    }

    return this.mapRowToVisualArtifact(data);
  }

  /**
   * Validate visual artifact
   */
  async validateVisualArtifact(artifactId: string): Promise<{ valid: boolean; errors?: Record<string, unknown> }> {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);

    const { data: artifact } = await supabase
      .from('visual_learning_artifacts')
      .select('*')
      .eq('id', artifactId)
      .single();

    if (!artifact) {
      return { valid: false, errors: { artifact: 'Not found' } };
    }

    // Validate based on render format
    let valid = true;
    const errors: Record<string, unknown> = {};

    switch (artifact.render_format) {
      case 'mermaid':
        valid = this.validateMermaid(artifact.source_code);
        if (!valid) errors.mermaid = 'Invalid Mermaid syntax';
        break;
      case 'katex':
        valid = this.validateKaTeX(artifact.source_code);
        if (!valid) errors.katex = 'Invalid KaTeX formula';
        break;
      case 'react_flow':
        valid = this.validateReactFlow(artifact.source_code);
        if (!valid) errors.react_flow = 'Invalid React Flow JSON';
        break;
      case 'pyodide':
      case 'pglite':
        // These are runtime validated
        valid = true;
        break;
    }

    await supabase
      .from('visual_learning_artifacts')
      .update({ validated: valid, validation_errors: valid ? null : errors })
      .eq('id', artifactId);

    return { valid, errors: valid ? undefined : errors };
  }

  /**
   * Create session snapshot for continuity
   */
  async createSnapshot(snapshotType: 'auto' | 'manual' | 'pre_doubt' | 'post_doubt' = 'auto'): Promise<string> {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);

    const { data, error } = await supabase.rpc('create_teaching_session_snapshot', {
      p_session_id: this.sessionId,
      p_user_id: this.userId,
      p_snapshot_type: snapshotType,
    });

    if (error) {
      throw new Error(`Failed to create snapshot: ${error.message}`);
    }

    return data;
  }

  /**
   * Restore session from snapshot
   */
  async restoreFromSnapshot(snapshotId: string): Promise<{ sessionId: string; restored: boolean }> {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);

    const { data, error } = await supabase.rpc('restore_teaching_session_from_snapshot', {
      p_snapshot_id: snapshotId,
      p_user_id: this.userId,
    });

    if (error) {
      throw new Error(`Failed to restore snapshot: ${error.message}`);
    }

    return data as { sessionId: string; restored: boolean };
  }

  // ============================================================================
  // PRIVATE METHODS
  // ============================================================================

  private getDefaultParameters(_subjectDomain: string): AdaptedParameters {
    return {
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
  }

  private mapRowToAdaptedParameters(row: Record<string, unknown>): AdaptedParameters {
    return {
      explanationDepth: row.explanation_depth as AdaptedParameters['explanationDepth'],
      vocabularyLevel: row.vocabulary_level as AdaptedParameters['vocabularyLevel'],
      preferredPace: row.preferred_pace as AdaptedParameters['preferredPace'],
      stepGranularity: row.step_granularity as AdaptedParameters['stepGranularity'],
      exampleTypePreference: row.example_type_preference as AdaptedParameters['exampleTypePreference'],
      exampleCount: row.example_count as number,
      practiceDifficulty: row.practice_difficulty as AdaptedParameters['practiceDifficulty'],
      practiceTypePreference: row.practice_type_preference as AdaptedParameters['practiceTypePreference'],
      hintFrequency: row.hint_frequency as AdaptedParameters['hintFrequency'],
      visualPreference: row.visual_preference as AdaptedParameters['visualPreference'],
      diagramComplexity: row.diagram_complexity as AdaptedParameters['diagramComplexity'],
      guidanceStyle: row.guidance_style as AdaptedParameters['guidanceStyle'],
      checkUnderstandingFrequency: row.check_understanding_frequency as AdaptedParameters['checkUnderstandingFrequency'],
      confidenceScore: row.confidence_score as number,
    };
  }

  private mapRowToTeachingAdaptation(row: Record<string, unknown>): TeachingAdaptation {
    return {
      id: row.id as string,
      userId: row.user_id as string,
      conceptKey: row.concept_key as string,
      subjectDomain: row.subject_domain as string,
      explanationDepth: row.explanation_depth as TeachingAdaptation['explanationDepth'],
      vocabularyLevel: row.vocabulary_level as TeachingAdaptation['vocabularyLevel'],
      preferredPace: row.preferred_pace as TeachingAdaptation['preferredPace'],
      stepGranularity: row.step_granularity as TeachingAdaptation['stepGranularity'],
      exampleTypePreference: row.example_type_preference as TeachingAdaptation['exampleTypePreference'],
      exampleCount: row.example_count as number,
      practiceDifficulty: row.practice_difficulty as TeachingAdaptation['practiceDifficulty'],
      practiceTypePreference: row.practice_type_preference as TeachingAdaptation['practiceTypePreference'],
      hintFrequency: row.hint_frequency as TeachingAdaptation['hintFrequency'],
      visualPreference: row.visual_preference as TeachingAdaptation['visualPreference'],
      diagramComplexity: row.diagram_complexity as TeachingAdaptation['diagramComplexity'],
      guidanceStyle: row.guidance_style as TeachingAdaptation['guidanceStyle'],
      checkUnderstandingFrequency: row.check_understanding_frequency as TeachingAdaptation['checkUnderstandingFrequency'],
      confidenceScore: row.confidence_score as number,
      evidenceCount: row.evidence_count as number,
      lastUpdated: row.last_updated as string,
      createdAt: row.created_at as string,
    };
  }

  private mapRowToVisualArtifact(row: Record<string, unknown>): VisualLearningArtifact {
    return {
      id: row.id as string,
      userId: row.user_id as string,
      sessionId: row.session_id as string | undefined,
      activityId: row.activity_id as string | undefined,
      artifactType: row.artifact_type as VisualArtifactType,
      renderFormat: row.render_format as VisualRenderFormat,
      title: row.title as string,
      description: row.description as string | undefined,
      sourceCode: row.source_code as string,
      validated: row.validated as boolean,
      validationErrors: row.validation_errors as Record<string, unknown> | undefined,
      config: row.config as Record<string, unknown>,
      viewCount: row.view_count as number,
      lastViewedAt: row.last_viewed_at as string | undefined,
      createdAt: row.created_at as string,
      updatedAt: row.updated_at as string,
    };
  }

  private calculateAdaptationUpdates(
    current: Record<string, unknown> | null,
    evidence: {
      understood?: boolean;
      feedback?: 'helpful' | 'confusing' | 'too_fast' | 'too_slow' | 'just_right';
      timeSpent?: number;
      exerciseScore?: number;
      hintUsed?: boolean;
      visualInteraction?: boolean;
    }
  ): Partial<TeachingAdaptation> {
    const updates: Partial<TeachingAdaptation> = {};
    const currentAdaptation = current ? this.mapRowToAdaptedParameters(current) : this.getDefaultParameters('');

    // Adjust based on understanding
    if (evidence.understood === false) {
      // Student didn't understand - slow down, add depth, more examples
      updates.explanationDepth = currentAdaptation.explanationDepth === 'overview' ? 'balanced' : 'deep';
      updates.stepGranularity = 'fine';
      updates.exampleCount = Math.min(currentAdaptation.exampleCount + 1, 4);
      updates.practiceDifficulty = 'easier';
      updates.hintFrequency = 'frequent';
      updates.guidanceStyle = 'directive';
      updates.checkUnderstandingFrequency = 'frequent';
    } else if (evidence.understood === true) {
      // Student understood - can go faster, less hand-holding
      if (currentAdaptation.confidenceScore > 0.7) {
        updates.preferredPace = 'faster';
        updates.stepGranularity = 'coarse';
        updates.hintFrequency = 'minimal';
        updates.guidanceStyle = 'discovery';
      }
    }

    // Adjust based on feedback
    if (evidence.feedback) {
      switch (evidence.feedback) {
        case 'too_fast':
          updates.preferredPace = 'slower';
          updates.stepGranularity = 'fine';
          break;
        case 'too_slow':
          if (currentAdaptation.confidenceScore > 0.6) {
            updates.preferredPace = 'faster';
            updates.stepGranularity = 'coarse';
          }
          break;
        case 'confusing':
          updates.explanationDepth = 'deep';
          updates.exampleTypePreference = 'visual';
          updates.visualPreference = 'enabled';
          updates.guidanceStyle = 'socratic';
          break;
        case 'helpful':
          // Reinforce current approach
          updates.confidenceScore = Math.min(currentAdaptation.confidenceScore + 0.1, 1.0);
          break;
      }
    }

    // Adjust based on exercise score
    if (evidence.exerciseScore !== undefined) {
      if (evidence.exerciseScore < 60) {
        updates.practiceDifficulty = 'easier';
        updates.hintFrequency = 'frequent';
      } else if (evidence.exerciseScore > 90 && currentAdaptation.confidenceScore > 0.7) {
        updates.practiceDifficulty = 'harder';
      }
    }

    // Adjust based on hint usage
    if (evidence.hintUsed) {
      updates.hintFrequency = 'frequent';
    }

    // Adjust based on visual interaction
    if (evidence.visualInteraction) {
      updates.visualPreference = 'enabled';
      updates.exampleTypePreference = 'visual';
    }

    return updates;
  }

  private async selectStrategy(
    context: TeachingContext,
    adaptations: AdaptedParameters
  ): Promise<TeachingStrategy> {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);

    // Get applicable strategies for current mode
    const { data: strategies } = await supabase
      .from('teaching_strategies')
      .select('*')
      .contains('applicable_modes', [context.teachingMode])
      .order('category');

    if (!strategies || strategies.length === 0) {
      // Fallback
      return {
        id: '',
        name: 'explain_fundamentals',
        description: 'Explain fundamental principles',
        category: 'explain',
        requiredModalities: ['text'],
        applicableModes: ['teaching', 'review'],
        defaultParameters: {},
        createdAt: '',
        updatedAt: '',
      };
    }

    // Select strategy based on context and adaptations
    // Priority: doubt handling > practice > review > teaching
    if (context.teachingMode === 'doubt') {
      return strategies.find((s: TeachingStrategy) => s.name === 'handle_doubt') ?? strategies[0];
    }
    if (context.teachingMode === 'practice') {
      return strategies.find((s: TeachingStrategy) => s.name === 'provide_exercise') ?? strategies[0];
    }
    if (context.teachingMode === 'review') {
      return strategies.find((s: TeachingStrategy) => s.name === 'summarize') ?? strategies[0];
    }

    // Teaching mode: select based on where we are in the concept
    if (context.conceptsCovered.includes(context.currentConcept)) {
      // Revisiting - check understanding or summarize
      return strategies.find((s: TeachingStrategy) => s.name === 'check_understanding') ?? strategies[0];
    }

    // New concept - introduce or explain
    if (adaptations.explanationDepth === 'overview') {
      return strategies.find((s: TeachingStrategy) => s.name === 'introduce_concept') ?? strategies[0];
    }

    return strategies.find((s: TeachingStrategy) => s.name === 'explain_fundamentals') ?? strategies[0];
  }

  private buildTeachingAction(
    strategy: TeachingStrategy,
    context: TeachingContext,
    adaptations: AdaptedParameters
  ): TeachingAction {
    const baseAction: TeachingAction = {
      activityType: strategy.name as TeachingActivityType,
      concept: context.currentConcept,
      adaptationTriggered: false,
    };

    // Customize based on strategy and adaptations
    switch (strategy.name) {
      case 'introduce_concept':
        return {
          ...baseAction,
          explanation: `Let's explore ${context.currentConcept}. This is important because...`,
          visualArtifact: adaptations.visualPreference !== 'disabled' ? {
            artifactType: 'flowchart',
            renderFormat: 'mermaid',
            title: `${context.currentConcept} Overview`,
            templateName: 'control_flow_mermaid',
            templateVariables: {
              start: 'Problem',
              condition: `Understand ${context.currentConcept}?`,
              true_branch: 'Apply it',
              false_branch: 'Learn fundamentals',
              end: 'Mastery',
            },
          } : undefined,
        };

      case 'explain_fundamentals':
        return {
          ...baseAction,
          explanation: this.generateExplanation(context.currentConcept, adaptations),
          visualArtifact: adaptations.visualPreference !== 'disabled' && adaptations.diagramComplexity !== 'simple' ? {
            artifactType: 'process_diagram',
            renderFormat: adaptations.diagramComplexity === 'complex' ? 'react_flow' : 'mermaid',
            title: `${context.currentConcept} Fundamentals`,
            templateName: this.selectDiagramTemplate(context.currentConcept, context.subjectDomain),
          } : undefined,
        };

      case 'break_down_topic':
        return {
          ...baseAction,
          explanation: `Let's break down ${context.currentConcept} into smaller parts...`,
          visualArtifact: {
            artifactType: 'flowchart',
            renderFormat: 'mermaid',
            title: `${context.currentConcept} Breakdown`,
            templateName: 'control_flow_mermaid',
          },
        };

      case 'give_example':
        return {
          ...baseAction,
          explanation: this.generateExample(context.currentConcept, adaptations),
          codeDemo: adaptations.exampleTypePreference === 'code' ? this.generateCodeExample(context.currentConcept, context.subjectDomain) : undefined,
          visualArtifact: adaptations.exampleTypePreference === 'visual' ? {
            artifactType: 'data_structure',
            renderFormat: 'react_flow',
            title: `${context.currentConcept} Example`,
          } : undefined,
        };

      case 'use_analogy':
        return {
          ...baseAction,
          explanation: this.generateAnalogy(context.currentConcept, adaptations),
        };

      case 'demonstrate_code':
        return {
          ...baseAction,
          explanation: `Let me demonstrate how to implement ${context.currentConcept}...`,
          codeDemo: this.generateCodeDemo(context.currentConcept, context.subjectDomain),
        };

      case 'ask_question':
      case 'check_understanding':
        return {
          ...baseAction,
          question: this.generateCheckQuestion(context.currentConcept, adaptations),
          expectedResponseType: 'text',
        };

      case 'give_hint':
        return {
          ...baseAction,
          explanation: this.generateHint(context.currentConcept, adaptations),
        };

      case 'provide_exercise':
        return {
          ...baseAction,
          exerciseId: 'generated', // Will be filled by practice generation
        };

      case 'summarize':
        return {
          ...baseAction,
          explanation: this.generateSummary(context.conceptsCovered, adaptations),
        };

      default:
        return baseAction;
    }
  }

  private buildDoubtResolutionAction(
    doubtText: string,
    doubtType: string,
    context: TeachingContext,
    adaptations: AdaptedParameters
  ): TeachingAction {
    switch (doubtType) {
      case 'clarification':
        return {
          activityType: 'handle_doubt',
          concept: context.currentConcept,
          explanation: `Let me clarify: ${this.generateClarification(doubtText, context.currentConcept)}`,
          visualArtifact: adaptations.visualPreference !== 'disabled' ? {
            artifactType: 'process_diagram',
            renderFormat: 'mermaid',
            title: 'Clarification',
          } : undefined,
        };
      case 'confusion':
        return {
          activityType: 'handle_doubt',
          concept: context.currentConcept,
          explanation: `I see where the confusion is. Let's break this down differently...`,
          visualArtifact: {
            artifactType: 'flowchart',
            renderFormat: 'mermaid',
            title: 'Step-by-step breakdown',
          },
          adaptationTriggered: true,
          adaptationType: 'slowed_down',
        };
      case 'error':
        return {
          activityType: 'explain_mistake',
          concept: context.currentConcept,
          explanation: `This is a common mistake. Here's why it happens and how to fix it...`,
          codeDemo: this.generateErrorFix(doubtText, context.subjectDomain),
        };
      case 'curiosity':
        return {
          activityType: 'handle_doubt',
          concept: context.currentConcept,
          explanation: `Great question! ${this.generateExtension(doubtText, context.currentConcept)}`,
        };
      case 'extension':
        return {
          activityType: 'handle_doubt',
          concept: context.currentConcept,
          explanation: `That's an advanced topic. Here's how it connects...`,
          visualArtifact: {
            artifactType: 'architecture_diagram',
            renderFormat: 'mermaid',
            title: 'Extended concept',
          },
        };
      default:
        return {
          activityType: 'handle_doubt',
          concept: context.currentConcept,
          explanation: `Let me help with that: ${doubtText}`,
        };
    }
  }

  private async instantiatePracticeTemplate(
    template: Record<string, unknown>,
    _adaptations: AdaptedParameters,
    _conceptKey: string
  ): Promise<PracticeInstance> {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);

    const templateData = template.template_data as Record<string, unknown>;
    const validationSpec = template.validation_spec as Record<string, unknown>;

    // Adapt template based on adaptations
    const prompt = templateData.prompt as string;
    const starterCode = templateData.starter_code as string;

    const { data, error } = await supabase
      .from('practice_instances')
      .insert({
        user_id: this.userId,
        template_id: template.id,
        teaching_session_id: this.sessionId,
        prompt,
        starter_code: starterCode,
        expected_solution: templateData.solution,
        validation_config: validationSpec,
        status: 'pending',
        difficulty_adjustment: _adaptations.practiceDifficulty === 'easier' ? -1 : _adaptations.practiceDifficulty === 'harder' ? 1 : 0,
        adapted_for: [
          _adaptations.practiceDifficulty !== 'adaptive' ? 'difficulty' : '',
          _adaptations.hintFrequency !== 'balanced' ? 'hints' : '',
        ].filter(Boolean),
      })
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to create practice instance: ${error.message}`);
    }

    return this.mapRowToPracticeInstance(data);
  }

  private mapRowToPracticeInstance(row: Record<string, unknown>): PracticeInstance {
    return {
      id: row.id as string,
      userId: row.user_id as string,
      templateId: row.template_id as string,
      teachingSessionId: row.teaching_session_id as string | undefined,
      prompt: row.prompt as string,
      starterCode: row.starter_code as string | undefined,
      expectedSolution: row.expected_solution as string | undefined,
      validationConfig: row.validation_config as Record<string, unknown>,
      status: row.status as PracticeInstance['status'],
      studentResponse: row.student_response as string | undefined,
      validationResult: row.validation_result as Record<string, unknown> | undefined,
      score: row.score as number | undefined,
      feedback: row.feedback as string | undefined,
      difficultyAdjustment: row.difficulty_adjustment as number,
      adaptedFor: row.adapted_for as string[],
      startedAt: row.started_at as string | undefined,
      completedAt: row.completed_at as string | undefined,
      createdAt: row.created_at as string,
      updatedAt: row.updated_at as string,
    };
  }

  private renderTemplate(template: string, variables: Record<string, unknown>): string {
    let result = template;
    for (const [key, value] of Object.entries(variables)) {
      const placeholder = `{{${key}}}`;
      const strValue = typeof value === 'object' ? JSON.stringify(value) : String(value);
      result = result.replace(new RegExp(placeholder, 'g'), strValue);
    }
    // Handle Handlebars-style loops (simplified)
    result = result.replace(/\{\{#each (\w+)\}\}([\s\S]*?)\{\{\/each\}\}/g, (match, arrKey, content) => {
      const arr = variables[arrKey] as unknown[];
      if (!Array.isArray(arr)) return '';
      return arr.map(item => {
        let itemContent = content;
        if (typeof item === 'object' && item !== null) {
          for (const [k, v] of Object.entries(item)) {
            itemContent = itemContent.replace(new RegExp(`{{${k}}}`, 'g'), String(v));
          }
        }
        return itemContent;
      }).join('');
    });
    return result;
  }

  private validateMermaid(code: string): boolean {
    // Basic Mermaid validation - check for common patterns
    const mermaidPatterns = [
      /^(graph|flowchart|sequenceDiagram|classDiagram|stateDiagram|erDiagram|journey|gantt|pie|gitgraph)/m,
    ];
    return mermaidPatterns.some(p => p.test(code.trim()));
  }

  private validateKaTeX(code: string): boolean {
    // Basic KaTeX validation
    try {
      // Check for balanced braces and common commands
      let braceCount = 0;
      for (const char of code) {
        if (char === '{') braceCount++;
        if (char === '}') braceCount--;
        if (braceCount < 0) return false;
      }
      return braceCount === 0 && code.length > 0;
    } catch {
      return false;
    }
  }

  private validateReactFlow(code: string): boolean {
    try {
      const parsed = JSON.parse(code);
      return parsed.nodes && Array.isArray(parsed.nodes) && parsed.edges && Array.isArray(parsed.edges);
    } catch {
      return false;
    }
  }

  private selectDiagramTemplate(concept: string, _domain: string): string {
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

  private generateExplanation(concept: string, adaptations: AdaptedParameters): string {
    const depthPrefix = {
      overview: 'Here\'s a high-level overview of ',
      balanced: 'Let me explain ',
      deep: 'Let\'s dive deep into ',
    };
    return `${depthPrefix[adaptations.explanationDepth]}${concept}. ${adaptations.stepGranularity === 'fine' ? 'I\'ll break this down step by step.' : ''}`;
  }

  private generateExample(concept: string, adaptations: AdaptedParameters): string {
    const typePrefix = {
      code: 'Here\'s a code example:',
      analogy: 'Think of it like this:',
      visual: 'Here\'s a visual representation:',
      mixed: 'Let me show you with code and a diagram:',
      real_world: 'In the real world, this is like:',
    };
    return typePrefix[adaptations.exampleTypePreference];
  }

  private generateCodeExample(concept: string, _domain: string): string {
    // Would be more sophisticated in production
    return `// Example implementation of ${concept}\nfunction example() {\n  // TODO\n}`;
  }

  private generateAnalogy(concept: string, adaptations: AdaptedParameters): string {
    return `Think of ${concept} like a recipe - you have ingredients (inputs), steps (process), and a result (output).`;
  }

  private generateCodeDemo(concept: string, _domain: string): string {
    return `// Live demonstration of ${concept}\nconsole.log("Demo: ${concept}");`;
  }

  private generateCheckQuestion(concept: string, _adaptations: AdaptedParameters): string {
    return `Can you explain in your own words what ${concept} does?`;
  }

  private generateHint(concept: string, _adaptations: AdaptedParameters): string {
    return `Hint: Think about what happens when you...`;
  }

  private generateSummary(concepts: string[], adaptations: AdaptedParameters): string {
    return `To summarize, we covered: ${concepts.join(', ')}. Key takeaway: each concept builds on the previous one.`;
  }

  private generateClarification(doubt: string, concept: string): string {
    return `Regarding "${doubt}" - in the context of ${concept}, this means...`;
  }

  private generateErrorFix(doubt: string, _domain: string): string {
    return `// Common error fix for ${_domain}\n// The issue was...\n// Correct approach:`;
  }

  private generateExtension(_doubt: string, _concept: string): string {
    return `This connects to ${_concept} because...`;
  }
}

/**
 * Factory function to create teaching engine
 */
export async function createTeachingEngine(userId: string, sessionId: string): Promise<TeachingEngine> {
  return new TeachingEngine(userId, sessionId);
}

/**
 * Get all teaching strategies
 */
export async function getTeachingStrategies(): Promise<TeachingStrategy[]> {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  const { data, error } = await supabase
    .from('teaching_strategies')
    .select('*')
    .order('category');

  if (error) {
    throw new Error(`Failed to get teaching strategies: ${error.message}`);
  }

  return (data ?? []).map(mapRowToTeachingStrategy);
}

/**
 * Get teaching adaptation for a concept
 */
export async function getTeachingAdaptation(userId: string, conceptKey: string): Promise<TeachingAdaptation | null> {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  const { data, error } = await supabase
    .from('teaching_adaptations')
    .select('*')
    .eq('user_id', userId)
    .eq('concept_key', conceptKey)
    .single();

  if (error) {
    if (error.code === 'PGRST116') return null;
    throw new Error(`Failed to get teaching adaptation: ${error.message}`);
  }

  return mapRowToTeachingAdaptation(data);
}

function mapRowToTeachingStrategy(row: Record<string, unknown>): TeachingStrategy {
  return {
    id: row.id as string,
    name: row.name as string,
    description: row.description as string,
    category: row.category as string,
    requiredModalities: row.required_modalities as string[],
    applicableModes: row.applicable_modes as string[],
    defaultParameters: row.default_parameters as Record<string, unknown>,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
}

function mapRowToTeachingAdaptation(row: Record<string, unknown>): TeachingAdaptation {
  return {
    id: row.id as string,
    userId: row.user_id as string,
    conceptKey: row.concept_key as string,
    subjectDomain: row.subject_domain as string,
    explanationDepth: row.explanation_depth as TeachingAdaptation['explanationDepth'],
    vocabularyLevel: row.vocabulary_level as TeachingAdaptation['vocabularyLevel'],
    preferredPace: row.preferred_pace as TeachingAdaptation['preferredPace'],
    stepGranularity: row.step_granularity as TeachingAdaptation['stepGranularity'],
    exampleTypePreference: row.example_type_preference as TeachingAdaptation['exampleTypePreference'],
    exampleCount: row.example_count as number,
    practiceDifficulty: row.practice_difficulty as TeachingAdaptation['practiceDifficulty'],
    practiceTypePreference: row.practice_type_preference as TeachingAdaptation['practiceTypePreference'],
    hintFrequency: row.hint_frequency as TeachingAdaptation['hintFrequency'],
    visualPreference: row.visual_preference as TeachingAdaptation['visualPreference'],
    diagramComplexity: row.diagram_complexity as TeachingAdaptation['diagramComplexity'],
    guidanceStyle: row.guidance_style as TeachingAdaptation['guidanceStyle'],
    checkUnderstandingFrequency: row.check_understanding_frequency as TeachingAdaptation['checkUnderstandingFrequency'],
    confidenceScore: row.confidence_score as number,
    evidenceCount: row.evidence_count as number,
    lastUpdated: row.last_updated as string,
    createdAt: row.created_at as string,
  };
}