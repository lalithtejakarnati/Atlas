/**
 * Phase 9/12: AI Service Layer
 * Orchestrates provider, safety, prompts, context building, curriculum grounding, teacher identity, and learner memory
 *
 * This module uses next/headers (cookies) and createServerClient - it is SERVER-ONLY.
 * Call sites: API routes (assessments, preferences, progress, teaching sessions), server components.
 * Client components (multimodal-assistance hook) import createAIService but skip initialization in testMode.
 * Data schemas: reads/writes ai_interactions, learner_memory, teaching_sessions, user_competencies, lesson_progress, learning_preferences via Supabase.
 */

import "server-only";

import { cookies } from 'next/headers';

import { createServerClient } from '@/lib/server/supabase-server';

import {
  queryMemories,
  getConversationalContext,
  getAllActiveContext,
  setConversationalContext,
  MemoryType,
} from './learner-memory';
import { renderPrompt, getPrompt, registerBuiltInPrompts } from './prompts';
import { MockProvider } from './providers/mock-provider';
import { getProviderRegistry, getDefaultProvider, initializeProviders } from './providers/provider-factory';
import {
  runSafetyChecks,
  checkAssessmentIntegrity,
  hasActiveAssessmentAttempt,
  calculateCost,
  recordUsage,
  redactPII,
  detectPromptInjection,
} from './safety';
import {
  getOrCreateTeacherIdentity,
  buildTeacherSystemPrompt,
} from './teacher-identity';
import { TeachingEngine, TeachingContext as TEContext, TeachingAction, VisualArtifactSpec, AdaptedParameters, PracticeInstance, VisualLearningArtifact, TeachingAdaptation } from './teaching-engine';
import {
  createTeachingSession,
  updateTeachingSession,
  recordTeachingActivity,
  getActiveTeachingSession,
  resumeTeachingSession,
} from './teaching-session';
import {
  AIProvider,
  AIProviderType,
  CompletionRequest,
  CompletionResponse,
  StreamChunk,
  ContextPackage,
  AIConversation,
  AIMessage,
  AIInteraction,
  AIRecommendation,
  AIUsageTracking,
  TokenUsage,
  TeacherIdentity,
  LearnerMemory,
  TeachingSessionType,
  TeachingActivityType,
  VisualArtifactType,
  VisualRenderFormat,
  TeachingContext,
} from './types';

// Re-export types for convenience
export type {
  AIProvider,
  AIProviderType,
  CompletionRequest,
  CompletionResponse,
  StreamChunk,
  ContextPackage,
  AIConversation,
  AIMessage,
  AIInteraction,
  AIRecommendation,
  AIUsageTracking,
  TokenUsage,
  TeacherIdentity,
  LearnerMemory,
  TeachingContext,
} from './types';

// ============================================================================
// ENHANCED CONTEXT BUILDING (Phase 12)
// ============================================================================

/**
 * Enhanced context package with teacher identity and learner memory
 */
export interface EnhancedContextPackage extends ContextPackage {
  teacherIdentity?: TeacherIdentity;
  learnerMemory?: LearnerMemory[];
  teachingContext?: TeachingContext;
  activeContext?: LearnerMemory[];
}

/**
 * Build enhanced context package for AI requests
 * Includes teacher identity, learner memory, and teaching context
 */
export async function buildEnhancedContextPackage(
  userId: string,
  contextType: 'lesson' | 'exercise' | 'project' | 'portfolio' | 'general',
  contextId: string | null,
  conversationId?: string
): Promise<EnhancedContextPackage> {
  // Fetch all context in parallel
  const [baseContext, teacherIdentity, learnerMemory, activeContext, teachingContext] = await Promise.all([
    buildBaseContextPackage(userId, contextType, contextId),
    getOrCreateTeacherIdentity(userId),
    queryMemories({ userId, limit: 100, includeExpired: false }),
    getAllActiveContext(userId),
    conversationId ? getActiveTeachingSession(userId) : Promise.resolve(null),
  ]);

  return {
    ...baseContext,
    teacherIdentity,
    learnerMemory,
    teachingContext: teachingContext ? {
      currentLessonId: teachingContext.lessonId,
      currentObjective: teachingContext.learningObjective,
      activeDoubt: teachingContext.currentConcept,
      teachingMode: 'teaching',
      sessionId: teachingContext.id,
    } : undefined,
    activeContext,
  };
}

/**
 * Build base context package (database-backed)
 */
async function buildBaseContextPackage(
  userId: string,
  contextType: 'lesson' | 'exercise' | 'project' | 'portfolio' | 'general',
  contextId: string | null
): Promise<ContextPackage> {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  const context: ContextPackage = {
    lesson: undefined,
    exercise: undefined,
    project: undefined,
    competencies: undefined,
    progress: undefined,
    preferences: undefined,
  };

  try {
    switch (contextType) {
      case 'lesson': {
        if (contextId) {
          const { data: lesson } = await supabase
            .from('lessons')
            .select(`
              id, title, description, position,
              module:modules!inner(id, title, position, course:courses!inner(id, title)),
              content_blocks:content_blocks(id, type, title, content, metadata, position)
            `)
            .eq('id', contextId)
            .single();

          if (lesson) {
            context.lesson = {
              id: lesson.id,
              title: lesson.title,
              description: lesson.description,
              contentBlocks: (lesson.content_blocks ?? []).map((b: any) => ({
                id: b.id,
                type: b.type,
                title: b.title,
                content: b.content,
                metadata: b.metadata ?? {},
                position: b.position,
              })),
              courseTitle: lesson.module?.course?.title ?? '',
              moduleTitle: lesson.module?.title ?? '',
            };
          }
        }
        break;
      }

      case 'exercise': {
        if (contextId) {
          const { data: challenge } = await supabase
            .from('challenges')
            .select(`
              id, title, description, difficulty, language, starter_code, validation, type,
              lesson:lessons!inner(id, title, module:modules!inner(course:courses!inner(title)))
            `)
            .eq('id', contextId)
            .single();

          if (challenge) {
            context.exercise = {
              id: challenge.id,
              title: challenge.title,
              type: challenge.type ?? 'coding',
              difficulty: challenge.difficulty,
              description: challenge.description,
              starterCode: challenge.starter_code ?? '',
              language: challenge.language,
              validation: challenge.validation ?? {},
            };
          }
        }
        break;
      }

      case 'project': {
        if (contextId) {
          const { data: project } = await supabase
            .from('projects')
            .select(`
              id, title, description, slug, difficulty, estimated_hours,
              learning_objectives, requirements, technologies,
              milestones:project_milestones(id, title, description, requirements, position, required),
              files:project_files(path, content, language)
            `)
            .eq('id', contextId)
            .single();

          if (project) {
            context.project = {
              id: project.id,
              title: project.title,
              description: project.description,
              slug: project.slug,
              difficulty: project.difficulty,
              estimatedHours: project.estimated_hours,
              learningObjectives: project.learning_objectives ?? [],
              requirements: project.requirements ?? [],
              technologies: project.technologies ?? [],
              milestones: (project.milestones ?? []).map((m: any) => ({
                id: m.id,
                title: m.title,
                description: m.description,
                requirements: m.requirements ?? [],
                position: m.position,
                required: m.required,
                completed: false,
              })),
              files: (project.files ?? []).map((f: any) => ({
                path: f.path,
                content: f.content,
                language: f.language,
              })),
            };
          }
        }
        break;
      }
    }

    // Fetch competencies and progress for all context types
    const [{ data: competencies }, { data: progress }, { data: preferences }] = await Promise.all([
      supabase
        .from('user_competencies')
        .select(`
          competency:competencies!inner(id, code, name, description, level, domain:domains!inner(name)),
          status, score, evidence_count
        `)
        .eq('user_id', userId),
      supabase
        .from('lesson_progress')
        .select('lesson_id, completed, time_spent_seconds')
        .eq('user_id', userId),
      supabase
        .from('learning_preferences')
        .select('*')
        .eq('user_id', userId)
        .single(),
    ]);

    if (competencies) {
      context.competencies = {
        competencies: competencies.map((c: any) => ({
          id: c.competency.id,
          code: c.competency.code,
          name: c.competency.name,
          description: c.competency.description,
          level: c.competency.level,
          status: c.status,
          score: c.score,
          evidenceCount: c.evidence_count,
        })),
      };
    }

    if (progress) {
      context.progress = {
        lessonProgress: progress.map((p: any) => ({
          lessonId: p.lesson_id,
          completed: p.completed,
          timeSpent: p.time_spent_seconds,
        })),
        courseProgress: [], // Would need aggregation
      };
    }

    if (preferences) {
      context.preferences = {
        preferredFormat: preferences.preferred_format,
        sessionLength: preferences.session_length_minutes,
        learningPace: preferences.learning_pace,
        difficulty: preferences.difficulty_preference,
        aiAssistanceLevel: preferences.ai_assistance_level,
        aiOptIn: preferences.ai_opt_in,
      };
    }
  } catch (error) {
    console.error('[buildBaseContextPackage] Error:', error);
  }

  return context;
}

/**
 * Build context string for prompt injection (enhanced with teacher identity and memory)
 */
export function buildEnhancedContextString(context: EnhancedContextPackage): string {
  const parts: string[] = [];

  // Teacher Identity
  if (context.teacherIdentity) {
    parts.push('=== TEACHER IDENTITY ===');
    parts.push(buildTeacherSystemPrompt(context.teacherIdentity));
    parts.push('');
  }

  // Teaching Context
  if (context.teachingContext) {
    parts.push('=== TEACHING CONTEXT ===');
    if (context.teachingContext.currentLessonId) {
      parts.push(`Current Lesson: ${context.teachingContext.currentLessonId}`);
    }
    if (context.teachingContext.currentObjective) {
      parts.push(`Current Objective: ${context.teachingContext.currentObjective}`);
    }
    if (context.teachingContext.activeDoubt) {
      parts.push(`Active Doubt: ${context.teachingContext.activeDoubt}`);
    }
    if (context.teachingContext.teachingMode) {
      parts.push(`Teaching Mode: ${context.teachingContext.teachingMode}`);
    }
    parts.push('');
  }

  // Active Conversational Context
  if (context.activeContext && context.activeContext.length > 0) {
    parts.push('=== ACTIVE CONTEXT ===');
    for (const mem of context.activeContext) {
      parts.push(`${mem.key}: ${JSON.stringify(mem.value)}`);
    }
    parts.push('');
  }

  // Learner Memory (relevant facts)
  if (context.learnerMemory && context.learnerMemory.length > 0) {
    const relevantMemory = context.learnerMemory
      .filter(m => m.memoryType !== 'conversational_context')
      .slice(0, 20);

    if (relevantMemory.length > 0) {
      parts.push('=== LEARNER MEMORY ===');
      for (const mem of relevantMemory) {
        const confidenceMarker = mem.confidence === 'verified' ? '✓' : mem.confidence === 'high' ? '★' : '';
        parts.push(`[${mem.memoryType}] ${mem.category}.${mem.key} ${confidenceMarker}: ${JSON.stringify(mem.value)}`);
      }
      parts.push('');
    }
  }

  // Base context (lesson, exercise, project, competencies, progress, preferences)
  const baseParts: string[] = [];

  if (context.lesson) {
    baseParts.push(`Lesson: ${context.lesson.title}`);
    baseParts.push(`Course: ${context.lesson.courseTitle}`);
    baseParts.push(`Module: ${context.lesson.moduleTitle}`);
    if (context.lesson.description) {
      baseParts.push(`Description: ${context.lesson.description}`);
    }
    if (context.lesson.contentBlocks.length > 0) {
      baseParts.push('Content:');
      for (const block of context.lesson.contentBlocks.slice(0, 5)) {
        baseParts.push(`- ${block.title || 'Block'}: ${block.content.slice(0, 500)}`);
      }
    }
  }

  if (context.exercise) {
    baseParts.push(`Exercise: ${context.exercise.title}`);
    baseParts.push(`Type: ${context.exercise.type}`);
    baseParts.push(`Difficulty: ${context.exercise.difficulty}`);
    baseParts.push(`Language: ${context.exercise.language}`);
    baseParts.push(`Starter Code: ${context.exercise.starterCode.slice(0, 1000)}`);
  }

  if (context.project) {
    baseParts.push(`Project: ${context.project.title}`);
    baseParts.push(`Description: ${context.project.description}`);
    baseParts.push(`Difficulty: ${context.project.difficulty}`);
    baseParts.push(`Objectives: ${context.project.learningObjectives.join(', ')}`);
  }

  if (context.competencies?.competencies.length) {
    baseParts.push('Competencies:');
    for (const c of context.competencies.competencies.slice(0, 5)) {
      baseParts.push(`- ${c.code}: ${c.name} (Level: ${c.level}, Score: ${c.score})`);
    }
  }

  if (context.preferences) {
    baseParts.push(`Preferences: ${JSON.stringify(context.preferences)}`);
  }

  if (baseParts.length > 0) {
    parts.push('=== LEARNING CONTEXT ===');
    parts.push(...baseParts);
  }

  return parts.join('\n');
}

/**
 * Store conversational context for continuity
 */
export async function storeConversationalContext(
  userId: string,
  key: string,
  value: Record<string, unknown>,
  source: string,
  sourceId: string,
  ttlMinutes: number = 60
): Promise<void> {
  await setConversationalContext(userId, key, value, source, sourceId, ttlMinutes);
}

/**
 * @deprecated Use buildEnhancedContextPackage instead
 * Backward compatibility wrapper
 */
export async function buildContextPackage(
  userId: string,
  contextType: 'lesson' | 'exercise' | 'project' | 'portfolio' | 'general',
  contextId: string | null
): Promise<ContextPackage> {
  const enhanced = await buildEnhancedContextPackage(userId, contextType, contextId);
  // Return just the base ContextPackage part
  const { teacherIdentity, learnerMemory, teachingContext, activeContext, ...baseContext } = enhanced;
  return baseContext;
}

/**
 * @deprecated Use buildEnhancedContextString instead
 * Backward compatibility wrapper
 */
export function buildContextString(context: ContextPackage): string {
  // Convert to EnhancedContextPackage with empty extras
  const enhanced: EnhancedContextPackage = {
    ...context,
    teacherIdentity: undefined,
    learnerMemory: [],
    teachingContext: undefined,
    activeContext: [],
  };
  return buildEnhancedContextString(enhanced);
}

// ============================================================================
// AI SERVICE CLASS
// ============================================================================

export interface AIServiceOptions {
  userId: string;
  provider?: AIProviderType;
  conversationId?: string;
}

export interface HintRequest {
  question: string;
  code?: string;
  contextType: 'lesson' | 'exercise' | 'project';
  contextId: string;
}

export interface ExplanationRequest {
  concept: string;
  contextType: 'lesson' | 'exercise' | 'project';
  contextId: string;
  level?: 'beginner' | 'intermediate' | 'advanced';
  language?: string;
}

export interface DebugRequest {
  code: string;
  error: string;
  expected: string;
  contextType: 'lesson' | 'exercise' | 'project';
  contextId: string;
}

export interface RecommendationRequest {
  contextType: 'lesson' | 'exercise' | 'project' | 'general';
  contextId: string;
}

export interface ConversationRequest {
  message: string;
  contextType: 'lesson' | 'exercise' | 'project' | 'portfolio' | 'general';
  contextId: string | null;
  conversationId?: string;
  enhancedContext?: EnhancedContextPackage;
}

export interface TeachingActionRequest {
  message: string;
  sessionId?: string;
  sessionType?: TeachingSessionType;
  currentConcept?: string;
  learningObjective?: string;
  conceptsCovered?: string[];
  contextType: 'lesson' | 'exercise' | 'project' | 'portfolio' | 'general';
  contextId: string;
  enhancedContext?: EnhancedContextPackage;
}

export interface EnhancedHintRequest extends HintRequest {
  enhancedContext?: EnhancedContextPackage;
}

export interface EnhancedExplanationRequest extends ExplanationRequest {
  enhancedContext?: EnhancedContextPackage;
}

export interface EnhancedDebugRequest extends DebugRequest {
  enhancedContext?: EnhancedContextPackage;
}

export interface EnhancedRecommendationRequest extends RecommendationRequest {
  enhancedContext?: EnhancedContextPackage;
}

export interface EnhancedConversationRequest extends ConversationRequest {
  enhancedContext?: EnhancedContextPackage;
}

export class AIService {
  private userId: string;
  private provider: AIProvider;
  private conversationId?: string;
  private teachingEngine?: TeachingEngine;
  private currentSessionId?: string;

  constructor(options: AIServiceOptions) {
    this.userId = options.userId;
    this.provider = options.provider
      ? getProviderRegistry().getProvider(options.provider)
      : getDefaultProviderSync();
    this.conversationId = options.conversationId;
  }

  /**
   * Initialize TeachingEngine for a specific session
   */
  async initializeTeachingEngine(sessionId: string): Promise<void> {
    this.currentSessionId = sessionId;
    this.teachingEngine = new TeachingEngine(this.userId, sessionId);
  }

  /**
   * Get the TeachingEngine instance
   */
  getTeachingEngine(): TeachingEngine | undefined {
    return this.teachingEngine;
  }

  /**
   * Get a hint for the current problem
   */
  async getHint(request: HintRequest): Promise<CompletionResponse> {
    return this.executeWithSafety('hint', async () => {
      const enhancedContext = await buildEnhancedContextPackage(this.userId, request.contextType, request.contextId);
      const contextStr = buildEnhancedContextString(enhancedContext);

      // Add teacher system prompt
      const teacherIdentity = enhancedContext.teacherIdentity;
      const baseSystemPrompt = renderPrompt('hint', {
        context: contextStr,
        code: request.code ?? '',
        question: request.question,
      }).systemPrompt;
      const systemPrompt = teacherIdentity ? `${buildTeacherSystemPrompt(teacherIdentity)}\n\n${baseSystemPrompt}` : baseSystemPrompt;

      const rendered = renderPrompt('hint', {
        context: contextStr,
        code: request.code ?? '',
        question: request.question,
      });

      const completionRequest: CompletionRequest = {
        prompt: rendered.userPrompt,
        options: {
          systemPrompt,
          temperature: 0.5,
          maxTokens: 500,
        },
      };

      return this.provider.complete(completionRequest);
    }, request.contextType, request.contextId);
  }

  /**
   * Get an explanation of a concept
   */
  async getExplanation(request: ExplanationRequest): Promise<CompletionResponse> {
    return this.executeWithSafety('explanation', async () => {
      const enhancedContext = await buildEnhancedContextPackage(this.userId, request.contextType, request.contextId);
      const contextStr = buildEnhancedContextString(enhancedContext);

      // Add teacher system prompt
      const teacherIdentity = enhancedContext.teacherIdentity;
      const baseSystemPrompt = renderPrompt('explanation', {
        context: contextStr,
        concept: request.concept,
        level: request.level ?? 'beginner',
        language: request.language ?? 'python',
      }).systemPrompt;
      const systemPrompt = teacherIdentity ? `${buildTeacherSystemPrompt(teacherIdentity)}\n\n${baseSystemPrompt}` : baseSystemPrompt;

      const rendered = renderPrompt('explanation', {
        context: contextStr,
        concept: request.concept,
        level: request.level ?? 'beginner',
        language: request.language ?? 'python',
      });

      const completionRequest: CompletionRequest = {
        prompt: rendered.userPrompt,
        options: {
          systemPrompt,
          temperature: 0.4,
          maxTokens: 1000,
        },
      };

      return this.provider.complete(completionRequest);
    }, request.contextType, request.contextId);
  }

  /**
   * Get debugging assistance
   */
  async getDebugHelp(request: DebugRequest): Promise<CompletionResponse> {
    return this.executeWithSafety('debug', async () => {
      const enhancedContext = await buildEnhancedContextPackage(this.userId, request.contextType, request.contextId);
      const contextStr = buildEnhancedContextString(enhancedContext);

      // Add teacher system prompt
      const teacherIdentity = enhancedContext.teacherIdentity;
      const baseSystemPrompt = renderPrompt('debug', {
        context: contextStr,
        code: request.code,
        error: request.error,
        expected: request.expected,
      }).systemPrompt;
      const systemPrompt = teacherIdentity ? `${buildTeacherSystemPrompt(teacherIdentity)}\n\n${baseSystemPrompt}` : baseSystemPrompt;

      const rendered = renderPrompt('debug', {
        context: contextStr,
        code: request.code,
        error: request.error,
        expected: request.expected,
      });

      const completionRequest: CompletionRequest = {
        prompt: rendered.userPrompt,
        options: {
          systemPrompt,
          temperature: 0.3,
          maxTokens: 1000,
        },
      };

      return this.provider.complete(completionRequest);
    }, request.contextType, request.contextId);
  }

  /**
   * Get personalized recommendations
   */
  async getRecommendations(request: RecommendationRequest): Promise<CompletionResponse> {
    return this.executeWithSafety('recommendation', async () => {
      const enhancedContext = await buildEnhancedContextPackage(this.userId, request.contextType, request.contextId);
      const contextStr = buildEnhancedContextString(enhancedContext);

      // Add teacher system prompt
      const teacherIdentity = enhancedContext.teacherIdentity;
      const baseSystemPrompt = renderPrompt('recommendation', {
        context: contextStr,
        competencies: 'None available',
        progress: 'No progress data',
        preferences: 'Default preferences',
        goals: 'Complete current course',
        weakAreas: 'None identified',
      }).systemPrompt;
      const systemPrompt = teacherIdentity ? `${buildTeacherSystemPrompt(teacherIdentity)}\n\n${baseSystemPrompt}` : baseSystemPrompt;

      // In production, fetch actual competency data
      const competencies = enhancedContext.competencies?.competencies.map(c =>
        `${c.code}: ${c.name} (${c.level}, score: ${c.score})`
      ).join(', ') ?? 'None available';

      const progress = enhancedContext.progress?.lessonProgress.map(p =>
        `${p.lessonId}: ${p.completed ? 'completed' : 'in progress'}`
      ).join(', ') ?? 'No progress data';

      const preferences = enhancedContext.preferences
        ? JSON.stringify(enhancedContext.preferences)
        : 'Default preferences';

      const rendered = renderPrompt('recommendation', {
        context: contextStr,
        competencies,
        progress,
        preferences,
        goals: 'Complete current course',
        weakAreas: enhancedContext.competencies?.competencies
          .filter(c => c.score < 70)
          .map(c => c.name)
          .join(', ') ?? 'None identified',
      });

      const completionRequest: CompletionRequest = {
        prompt: rendered.userPrompt,
        options: {
          systemPrompt,
          temperature: 0.6,
          maxTokens: 1500,
        },
      };

      return this.provider.complete(completionRequest);
    }, request.contextType, request.contextId);
  }

  /**
   * Continue a conversation
   */
  async continueConversation(request: ConversationRequest): Promise<CompletionResponse> {
    return this.executeWithSafety('conversation', async () => {
      const enhancedContext = await buildEnhancedContextPackage(this.userId, request.contextType, request.contextId);
      const contextStr = buildEnhancedContextString(enhancedContext);

      // Add teacher system prompt
      const teacherIdentity = enhancedContext.teacherIdentity;
      const baseSystemPrompt = renderPrompt('conversation', {
        context: contextStr,
        message: request.message,
        history: 'No previous messages',
      }).systemPrompt;
      const systemPrompt = teacherIdentity ? `${buildTeacherSystemPrompt(teacherIdentity)}\n\n${baseSystemPrompt}` : baseSystemPrompt;

      // In production, fetch conversation history
      const history = 'No previous messages';

      const rendered = renderPrompt('conversation', {
        context: contextStr,
        message: request.message,
        history,
      });

      const completionRequest: CompletionRequest = {
        prompt: rendered.userPrompt,
        options: {
          systemPrompt,
          temperature: 0.7,
          maxTokens: 1000,
        },
      };

      return this.provider.complete(completionRequest);
    }, request.contextType, request.contextId);
  }

  /**
   * Stream a response
   */
  async *streamResponse(request: CompletionRequest): AsyncIterable<StreamChunk> {
    // Run safety checks first
    const enhancedContext = await buildEnhancedContextPackage(this.userId, 'general', null);
    // Extract base ContextPackage for safety checks
    const { teacherIdentity, learnerMemory, teachingContext, activeContext, ...baseContext } = enhancedContext;
    const safetyResult = runSafetyChecks(
      request.prompt,
      baseContext,
      this.userId,
      this.provider.type,
      this.provider.config.model,
      await this.provider.countTokens(request.prompt)
    );

    if (!safetyResult.allowed) {
      throw new Error(safetyResult.reason ?? 'Request blocked by safety checks');
    }

    // Use sanitized content if provided
    const safeRequest = safetyResult.sanitizedContent
      ? { ...request, prompt: safetyResult.sanitizedContent }
      : request;

    for await (const chunk of this.provider.streamComplete(safeRequest)) {
      yield chunk;
    }
  }

  /**
   * Execute an AI request with safety checks and logging
   */
  private async executeWithSafety(
    type: AIInteraction['type'],
    fn: () => Promise<CompletionResponse>,
    contextType: 'lesson' | 'exercise' | 'project' | 'portfolio' | 'general',
    contextId: string | null
  ): Promise<CompletionResponse> {
    const startTime = Date.now();

    try {
      // Build enhanced context for safety checks
      const enhancedContext = await buildEnhancedContextPackage(this.userId, contextType, contextId);
      const contextStr = buildEnhancedContextString(enhancedContext);

      // Check assessment integrity
      const hasActiveAttempt = await hasActiveAssessmentAttempt(this.userId);
      const integrityCheck = checkAssessmentIntegrity(enhancedContext, hasActiveAttempt);
      if (!integrityCheck.allowed) {
        throw new Error(integrityCheck.reason);
      }

      // Execute the request
      const response = await fn();

      // Record successful interaction
      await this.recordInteraction({
        type,
        contextType,
        contextId: contextId ?? 'general',
        request: {}, // Would include actual request in production
        response: { content: response.content },
        tokensInput: response.usage.inputTokens,
        tokensOutput: response.usage.outputTokens,
        latencyMs: Date.now() - startTime,
        status: 'success',
      });

      // Record usage for billing
      recordUsage(
        this.userId,
        this.provider.type,
        this.provider.config.model,
        response.usage.inputTokens,
        response.usage.outputTokens
      );

      return response;
    } catch (error) {
      // Record failed interaction
      await this.recordInteraction({
        type,
        contextType,
        contextId: contextId ?? 'general',
        request: {},
        response: {},
        tokensInput: 0,
        tokensOutput: 0,
        latencyMs: Date.now() - startTime,
        status: 'error',
        errorMessage: error instanceof Error ? error.message : 'Unknown error',
      });

      throw error;
    }
  }

  /**
   * Record an AI interaction (stub - would write to database)
   */
  private async recordInteraction(data: Partial<AIInteraction> & {
    type: AIInteraction['type'];
    contextType: AIInteraction['contextType'];
    contextId: string;
    tokensInput: number;
    tokensOutput: number;
    latencyMs: number;
    status: AIInteraction['status'];
    errorMessage?: string;
  }): Promise<void> {
    // In production, insert into ai_interactions table
    console.log('[AIService] Interaction recorded:', {
      userId: this.userId,
      ...data,
    });
  }

  /**
   * Get the current provider
   */
  getProvider(): AIProvider {
    return this.provider;
  }

  /**
   * Switch provider
   */
  setProvider(type: AIProviderType): void {
    this.provider = getProviderRegistry().getProvider(type);
  }

  /**
   * Get teacher identity for session
   */
  async getTeacherIdentityForSession(userId: string, sessionId: string): Promise<TeacherIdentity | undefined> {
    return getOrCreateTeacherIdentity(userId);
  }

  /**
   * Get learner memory for session
   */
  async getLearnerMemoryForSession(userId: string, sessionId: string): Promise<LearnerMemory[]> {
    return queryMemories({ userId, limit: 100, includeExpired: false });
  }

  /**
   * Stream a hint response
   */
  async *streamHint(request: EnhancedHintRequest): AsyncIterable<StreamChunk> {
    const enhancedContext = request.enhancedContext ?? await buildEnhancedContextPackage(this.userId, request.contextType, request.contextId);
    const contextStr = buildEnhancedContextString(enhancedContext);

    const teacherIdentity = enhancedContext.teacherIdentity;
    const baseSystemPrompt = renderPrompt('hint', {
      context: contextStr,
      code: request.code ?? '',
      question: request.question,
    }).systemPrompt;
    const systemPrompt = teacherIdentity ? `${buildTeacherSystemPrompt(teacherIdentity)}\n\n${baseSystemPrompt}` : baseSystemPrompt;

    const rendered = renderPrompt('hint', {
      context: contextStr,
      code: request.code ?? '',
      question: request.question,
    });

    const completionRequest: CompletionRequest = {
      prompt: rendered.userPrompt,
      options: {
        systemPrompt,
        temperature: 0.5,
        maxTokens: 500,
        stream: true,
      },
    };

    yield* this.streamResponse(completionRequest);
  }

  /**
   * Stream an explanation response
   */
  async *streamExplanation(request: EnhancedExplanationRequest): AsyncIterable<StreamChunk> {
    const enhancedContext = request.enhancedContext ?? await buildEnhancedContextPackage(this.userId, request.contextType, request.contextId);
    const contextStr = buildEnhancedContextString(enhancedContext);

    const teacherIdentity = enhancedContext.teacherIdentity;
    const baseSystemPrompt = renderPrompt('explanation', {
      context: contextStr,
      concept: request.concept,
      level: request.level ?? 'beginner',
      language: request.language ?? 'python',
    }).systemPrompt;
    const systemPrompt = teacherIdentity ? `${buildTeacherSystemPrompt(teacherIdentity)}\n\n${baseSystemPrompt}` : baseSystemPrompt;

    const rendered = renderPrompt('explanation', {
      context: contextStr,
      concept: request.concept,
      level: request.level ?? 'beginner',
      language: request.language ?? 'python',
    });

    const completionRequest: CompletionRequest = {
      prompt: rendered.userPrompt,
      options: {
        systemPrompt,
        temperature: 0.4,
        maxTokens: 1000,
        stream: true,
      },
    };

    yield* this.streamResponse(completionRequest);
  }

  /**
   * Stream a debug help response
   */
  async *streamDebugHelp(request: EnhancedDebugRequest): AsyncIterable<StreamChunk> {
    const enhancedContext = request.enhancedContext ?? await buildEnhancedContextPackage(this.userId, request.contextType, request.contextId);
    const contextStr = buildEnhancedContextString(enhancedContext);

    const teacherIdentity = enhancedContext.teacherIdentity;
    const baseSystemPrompt = renderPrompt('debug', {
      context: contextStr,
      code: request.code,
      error: request.error,
      expected: request.expected,
    }).systemPrompt;
    const systemPrompt = teacherIdentity ? `${buildTeacherSystemPrompt(teacherIdentity)}\n\n${baseSystemPrompt}` : baseSystemPrompt;

    const rendered = renderPrompt('debug', {
      context: contextStr,
      code: request.code,
      error: request.error,
      expected: request.expected,
    });

    const completionRequest: CompletionRequest = {
      prompt: rendered.userPrompt,
      options: {
        systemPrompt,
        temperature: 0.3,
        maxTokens: 1000,
        stream: true,
      },
    };

    yield* this.streamResponse(completionRequest);
  }

  /**
   * Stream a recommendation response
   */
  async *streamRecommendation(request: EnhancedRecommendationRequest): AsyncIterable<StreamChunk> {
    const enhancedContext = request.enhancedContext ?? await buildEnhancedContextPackage(this.userId, request.contextType, request.contextId);
    const contextStr = buildEnhancedContextString(enhancedContext);

    const teacherIdentity = enhancedContext.teacherIdentity;
    const baseSystemPrompt = renderPrompt('recommendation', {
      context: contextStr,
      competencies: 'None available',
      progress: 'No progress data',
      preferences: 'Default preferences',
      goals: 'Complete current course',
      weakAreas: 'None identified',
    }).systemPrompt;
    const systemPrompt = teacherIdentity ? `${buildTeacherSystemPrompt(teacherIdentity)}\n\n${baseSystemPrompt}` : baseSystemPrompt;

    const competencies = enhancedContext.competencies?.competencies.map(c =>
      `${c.code}: ${c.name} (${c.level}, score: ${c.score})`
    ).join(', ') ?? 'None available';

    const progress = enhancedContext.progress?.lessonProgress.map(p =>
      `${p.lessonId}: ${p.completed ? 'completed' : 'in progress'}`
    ).join(', ') ?? 'No progress data';

    const preferences = enhancedContext.preferences
      ? JSON.stringify(enhancedContext.preferences)
      : 'Default preferences';

    const rendered = renderPrompt('recommendation', {
      context: contextStr,
      competencies,
      progress,
      preferences,
      goals: 'Complete current course',
      weakAreas: enhancedContext.competencies?.competencies
        .filter(c => c.score < 70)
        .map(c => c.name)
        .join(', ') ?? 'None identified',
    });

    const completionRequest: CompletionRequest = {
      prompt: rendered.userPrompt,
      options: {
        systemPrompt,
        temperature: 0.6,
        maxTokens: 1500,
        stream: true,
      },
    };

    yield* this.streamResponse(completionRequest);
  }

  /**
   * Stream a conversation response
   */
  async *streamConversation(request: EnhancedConversationRequest): AsyncIterable<StreamChunk> {
    const enhancedContext = request.enhancedContext ?? await buildEnhancedContextPackage(this.userId, request.contextType, request.contextId);
    const contextStr = buildEnhancedContextString(enhancedContext);

    const teacherIdentity = enhancedContext.teacherIdentity;
    const baseSystemPrompt = renderPrompt('conversation', {
      context: contextStr,
      message: request.message,
      history: 'No previous messages',
    }).systemPrompt;
    const systemPrompt = teacherIdentity ? `${buildTeacherSystemPrompt(teacherIdentity)}\n\n${baseSystemPrompt}` : baseSystemPrompt;

    const rendered = renderPrompt('conversation', {
      context: contextStr,
      message: request.message,
      history: 'No previous messages',
    });

    const completionRequest: CompletionRequest = {
      prompt: rendered.userPrompt,
      options: {
        systemPrompt,
        temperature: 0.7,
        maxTokens: 1000,
        stream: true,
      },
    };

    yield* this.streamResponse(completionRequest);
  }

  /**
   * Stream a teaching action response (structured teaching) with adaptive decision-making
   */
  async *streamTeachingAction(request: TeachingActionRequest): AsyncIterable<StreamChunk> {
    // Initialize TeachingEngine if session ID provided
    if (request.sessionId && !this.teachingEngine) {
      await this.initializeTeachingEngine(request.sessionId);
    }

    const enhancedContext = request.enhancedContext ?? await buildEnhancedContextPackage(this.userId, request.contextType, request.contextId);
    const contextStr = buildEnhancedContextString(enhancedContext);

    // Get adaptive teaching decision if TeachingEngine is available
    let teachingAction: import('@/lib/ai/teaching-engine').TeachingAction | undefined;
    let adaptedParams: import('@/lib/ai/teaching-engine').AdaptedParameters | undefined;

    if (this.teachingEngine && request.currentConcept) {
      try {
        // Get adapted parameters for this concept
        adaptedParams = await this.teachingEngine.getAdaptedParameters(
          request.currentConcept,
          request.contextType === 'lesson' ? 'frontend' : request.contextType // Map context to subject domain
        );

        // Determine next teaching action
        const teachingContext: TEContext = {
          userId: this.userId,
          sessionId: request.sessionId ?? '',
          currentConcept: request.currentConcept,
          subjectDomain: request.contextType === 'lesson' ? 'frontend' : request.contextType,
          teachingMode: this.mapSessionTypeToMode(request.sessionType),
          learningObjective: request.learningObjective,
          conceptsCovered: request.conceptsCovered ?? [],
          studentLevel: this.inferStudentLevel(enhancedContext),
          recentFeedback: undefined,
          recentUnderstood: undefined,
          activeDoubt: undefined,
        };

        teachingAction = await this.teachingEngine.determineNextAction(teachingContext);

        // Record the teaching activity
        if (request.sessionId) {
          await this.recordTeachingActivity({
            sessionId: request.sessionId,
            activityType: teachingAction.activityType,
            concept: teachingAction.concept,
            explanation: teachingAction.explanation,
            questionAsked: request.message,
            metadata: {
              strategy: teachingAction.activityType,
              adaptedParams: adaptedParams,
              teachingMode: teachingContext.teachingMode,
            },
          });
        }
      } catch (engineError) {
        console.error('[AIService] TeachingEngine error, falling back:', engineError);
      }
    }

    // Build teaching-specific system prompt with adaptive parameters
    const teacherIdentity = enhancedContext.teacherIdentity;
    let teachingSystemPrompt = teacherIdentity
      ? `${buildTeacherSystemPrompt(teacherIdentity)}\n\nYou are in a structured teaching session. ${request.sessionType ? `Session type: ${request.sessionType}` : ''}${request.currentConcept ? `\nCurrent concept: ${request.currentConcept}` : ''}${request.learningObjective ? `\nLearning objective: ${request.learningObjective}` : ''}${request.conceptsCovered?.length ? `\nConcepts covered: ${request.conceptsCovered.join(', ')}` : ''}`
      : `You are an expert programming teacher. ${request.sessionType ? `Session type: ${request.sessionType}` : ''}${request.currentConcept ? `\nCurrent concept: ${request.currentConcept}` : ''}${request.learningObjective ? `\nLearning objective: ${request.learningObjective}` : ''}${request.conceptsCovered?.length ? `\nConcepts covered: ${request.conceptsCovered.join(', ')}` : ''}`;

    // Enhance system prompt with adaptive parameters and teaching action
    if (adaptedParams && teachingAction) {
      teachingSystemPrompt += `\n\n=== ADAPTIVE TEACHING PARAMETERS ===`;
      teachingSystemPrompt += `\nExplanation depth: ${adaptedParams.explanationDepth}`;
      teachingSystemPrompt += `\nVocabulary level: ${adaptedParams.vocabularyLevel}`;
      teachingSystemPrompt += `\nPreferred pace: ${adaptedParams.preferredPace}`;
      teachingSystemPrompt += `\nStep granularity: ${adaptedParams.stepGranularity}`;
      teachingSystemPrompt += `\nExample type: ${adaptedParams.exampleTypePreference} (count: ${adaptedParams.exampleCount})`;
      teachingSystemPrompt += `\nVisual preference: ${adaptedParams.visualPreference}`;
      teachingSystemPrompt += `\nGuidance style: ${adaptedParams.guidanceStyle}`;
      teachingSystemPrompt += `\nCheck understanding: ${adaptedParams.checkUnderstandingFrequency}`;
      teachingSystemPrompt += `\n\n=== SELECTED TEACHING STRATEGY ===`;
      teachingSystemPrompt += `\nStrategy: ${teachingAction.activityType}`;
      if (teachingAction.explanation) teachingSystemPrompt += `\nSuggested explanation approach: ${teachingAction.explanation}`;
      if (teachingAction.visualArtifact) teachingSystemPrompt += `\nVisual artifact needed: ${teachingAction.visualArtifact.artifactType} (${teachingAction.visualArtifact.renderFormat})`;
      if (teachingAction.codeDemo) teachingSystemPrompt += `\nCode demonstration suggested`;
      if (teachingAction.question) teachingSystemPrompt += `\nCheck understanding question: ${teachingAction.question}`;
    }

    // Use conversation prompt but with enhanced teaching context
    const rendered = renderPrompt('conversation', {
      context: contextStr,
      message: request.message,
      history: 'Teaching session in progress',
    });

    const completionRequest: CompletionRequest = {
      prompt: rendered.userPrompt,
      options: {
        systemPrompt: teachingSystemPrompt,
        temperature: 0.6,
        maxTokens: 2000,
        stream: true,
      },
    };

    // Track response for adaptation update
    let accumulatedContent = '';
    const stream = this.streamResponse(completionRequest);

    for await (const chunk of stream) {
      accumulatedContent += chunk.content ?? '';
      yield chunk;
    }

    // Update adaptation based on response (placeholder - would need student feedback)
    // This would be called after student responds with feedback
  }

  /**
   * Get a teaching action response (non-streaming) with adaptive decision-making
   */
  async getTeachingAction(request: TeachingActionRequest): Promise<CompletionResponse> {
    // Initialize TeachingEngine if session ID provided
    if (request.sessionId && !this.teachingEngine) {
      await this.initializeTeachingEngine(request.sessionId);
    }

    return this.executeWithSafety('conversation', async () => {
      const enhancedContext = request.enhancedContext ?? await buildEnhancedContextPackage(this.userId, request.contextType, request.contextId);
      const contextStr = buildEnhancedContextString(enhancedContext);

      // Get adaptive teaching decision if TeachingEngine is available
      let teachingAction: import('@/lib/ai/teaching-engine').TeachingAction | undefined;
      let adaptedParams: import('@/lib/ai/teaching-engine').AdaptedParameters | undefined;

      if (this.teachingEngine && request.currentConcept) {
        try {
          adaptedParams = await this.teachingEngine.getAdaptedParameters(
            request.currentConcept,
            request.contextType === 'lesson' ? 'frontend' : request.contextType
          );

          const teachingContext: TEContext = {
            userId: this.userId,
            sessionId: request.sessionId ?? '',
            currentConcept: request.currentConcept,
            subjectDomain: request.contextType === 'lesson' ? 'frontend' : request.contextType,
            teachingMode: this.mapSessionTypeToMode(request.sessionType),
            learningObjective: request.learningObjective,
            conceptsCovered: request.conceptsCovered ?? [],
            studentLevel: this.inferStudentLevel(enhancedContext),
            recentFeedback: undefined,
            recentUnderstood: undefined,
            activeDoubt: undefined,
          };

          teachingAction = await this.teachingEngine.determineNextAction(teachingContext);

          if (request.sessionId) {
            await this.recordTeachingActivity({
              sessionId: request.sessionId,
              activityType: teachingAction.activityType,
              concept: teachingAction.concept,
              explanation: teachingAction.explanation,
              questionAsked: request.message,
              metadata: {
                strategy: teachingAction.activityType,
                adaptedParams: adaptedParams,
                teachingMode: teachingContext.teachingMode,
              },
            });
          }
        } catch (engineError) {
          console.error('[AIService] TeachingEngine error, falling back:', engineError);
        }
      }

      // Build teaching-specific system prompt with adaptive parameters
      const teacherIdentity = enhancedContext.teacherIdentity;
      let teachingSystemPrompt = teacherIdentity
        ? `${buildTeacherSystemPrompt(teacherIdentity)}\n\nYou are in a structured teaching session. ${request.sessionType ? `Session type: ${request.sessionType}` : ''}${request.currentConcept ? `\nCurrent concept: ${request.currentConcept}` : ''}${request.learningObjective ? `\nLearning objective: ${request.learningObjective}` : ''}${request.conceptsCovered?.length ? `\nConcepts covered: ${request.conceptsCovered.join(', ')}` : ''}`
        : `You are an expert programming teacher. ${request.sessionType ? `Session type: ${request.sessionType}` : ''}${request.currentConcept ? `\nCurrent concept: ${request.currentConcept}` : ''}${request.learningObjective ? `\nLearning objective: ${request.learningObjective}` : ''}${request.conceptsCovered?.length ? `\nConcepts covered: ${request.conceptsCovered.join(', ')}` : ''}`;

      if (adaptedParams && teachingAction) {
        teachingSystemPrompt += `\n\n=== ADAPTIVE TEACHING PARAMETERS ===`;
        teachingSystemPrompt += `\nExplanation depth: ${adaptedParams.explanationDepth}`;
        teachingSystemPrompt += `\nVocabulary level: ${adaptedParams.vocabularyLevel}`;
        teachingSystemPrompt += `\nPreferred pace: ${adaptedParams.preferredPace}`;
        teachingSystemPrompt += `\nStep granularity: ${adaptedParams.stepGranularity}`;
        teachingSystemPrompt += `\nExample type: ${adaptedParams.exampleTypePreference} (count: ${adaptedParams.exampleCount})`;
        teachingSystemPrompt += `\nVisual preference: ${adaptedParams.visualPreference}`;
        teachingSystemPrompt += `\nGuidance style: ${adaptedParams.guidanceStyle}`;
        teachingSystemPrompt += `\nCheck understanding: ${adaptedParams.checkUnderstandingFrequency}`;
        teachingSystemPrompt += `\n\n=== SELECTED TEACHING STRATEGY ===`;
        teachingSystemPrompt += `\nStrategy: ${teachingAction.activityType}`;
        if (teachingAction.explanation) teachingSystemPrompt += `\nSuggested explanation approach: ${teachingAction.explanation}`;
        if (teachingAction.visualArtifact) teachingSystemPrompt += `\nVisual artifact needed: ${teachingAction.visualArtifact.artifactType} (${teachingAction.visualArtifact.renderFormat})`;
        if (teachingAction.codeDemo) teachingSystemPrompt += `\nCode demonstration suggested`;
        if (teachingAction.question) teachingSystemPrompt += `\nCheck understanding question: ${teachingAction.question}`;
      }

      const rendered = renderPrompt('conversation', {
        context: contextStr,
        message: request.message,
        history: 'Teaching session in progress',
      });

      const completionRequest: CompletionRequest = {
        prompt: rendered.userPrompt,
        options: {
          systemPrompt: teachingSystemPrompt,
          temperature: 0.6,
          maxTokens: 2000,
        },
      };

      return this.provider.complete(completionRequest);
    }, request.contextType, request.contextId);
  }

  /**
   * Map session type to teaching mode
   */
  private mapSessionTypeToMode(sessionType?: string): 'teaching' | 'doubt' | 'practice' | 'review' {
    switch (sessionType) {
      case 'doubt_resolution':
        return 'doubt';
      case 'practice_guidance':
        return 'practice';
      case 'review_session':
        return 'review';
      default:
        return 'teaching';
    }
  }

  /**
   * Infer student level from context
   */
  private inferStudentLevel(enhancedContext: EnhancedContextPackage): 'beginner' | 'intermediate' | 'advanced' {
    const competencies = enhancedContext.competencies?.competencies ?? [];
    if (competencies.length === 0) return 'beginner';
    const avgScore = competencies.reduce((sum, c) => sum + (c.score ?? 0), 0) / competencies.length;
    if (avgScore < 40) return 'beginner';
    if (avgScore < 70) return 'intermediate';
    return 'advanced';
  }

  /**
   * Record a teaching activity
   */
  async recordTeachingActivity(data: {
    sessionId: string;
    activityType: TeachingActivityType;
    concept?: string;
    explanation?: string;
    visualArtifactId?: string;
    exerciseId?: string;
    codeDemonstrated?: string;
    questionAsked?: string;
    studentResponse?: string;
    understood?: boolean;
    studentFeedback?: 'helpful' | 'confusing' | 'too_fast' | 'too_slow' | 'just_right';
    adaptationTriggered?: boolean;
    adaptationType?: 'slowed_down' | 'added_example' | 'changed_analogy' | 'simplified' | 'deepened';
    metadata?: Record<string, unknown>;
  }): Promise<void> {
    await recordTeachingActivity({
      sessionId: data.sessionId,
      userId: this.userId,
      activityType: data.activityType,
      concept: data.concept,
      explanation: data.explanation,
      visualArtifactId: data.visualArtifactId,
      exerciseId: data.exerciseId,
      codeDemonstrated: data.codeDemonstrated,
      questionAsked: data.questionAsked,
      studentResponse: data.studentResponse,
      understood: data.understood,
      studentFeedback: data.studentFeedback,
      adaptationTriggered: data.adaptationTriggered,
      adaptationType: data.adaptationType,
      metadata: data.metadata,
    });
  }

  // ============================================================================
  // PHASE 13: DOUBT RESOLUTION
  // ============================================================================

  /**
   * Handle a student doubt - stream the resolution
   */
  async *streamDoubtResolution(request: {
    sessionId: string;
    doubtText: string;
    currentConcept: string;
    subjectDomain: string;
    contextType: 'lesson' | 'exercise' | 'project' | 'portfolio' | 'general';
    contextId: string;
    enhancedContext?: EnhancedContextPackage;
  }): AsyncIterable<StreamChunk> {
    if (request.sessionId && !this.teachingEngine) {
      await this.initializeTeachingEngine(request.sessionId);
    }

    const enhancedContext = request.enhancedContext ?? await buildEnhancedContextPackage(this.userId, request.contextType, request.contextId);
    const contextStr = buildEnhancedContextString(enhancedContext);

    // Use TeachingEngine to handle the doubt
    let doubtResult: { action: TeachingAction; doubtId: string } | undefined;
    let adaptedParams: AdaptedParameters | undefined;

    if (this.teachingEngine) {
      try {
        // Get adapted parameters for this concept
        adaptedParams = await this.teachingEngine.getAdaptedParameters(
          request.currentConcept,
          request.subjectDomain
        );

        // Handle the doubt through TeachingEngine
        const teachingContext: TEContext = {
          userId: this.userId,
          sessionId: request.sessionId,
          currentConcept: request.currentConcept,
          subjectDomain: request.subjectDomain,
          teachingMode: 'doubt',
          learningObjective: undefined,
          conceptsCovered: [],
          studentLevel: this.inferStudentLevel(enhancedContext),
          recentFeedback: undefined,
          recentUnderstood: undefined,
          activeDoubt: request.doubtText,
        };

        doubtResult = await this.teachingEngine.handleDoubt(request.doubtText, teachingContext);

        // Record the doubt activity
        await this.recordTeachingActivity({
          sessionId: request.sessionId,
          activityType: 'handle_doubt',
          concept: request.currentConcept,
          questionAsked: request.doubtText,
          explanation: doubtResult?.action.explanation,
          metadata: {
            doubtId: doubtResult?.doubtId,
            activityType: doubtResult?.action.activityType,
            strategy: doubtResult?.action.explanation,
            adaptedParams: adaptedParams,
            teachingMode: 'doubt',
          },
        });
      } catch (engineError) {
        console.error('[AIService] TeachingEngine doubt handling error, falling back:', engineError);
      }
    }

    // Build system prompt for doubt resolution
    const teacherIdentity = enhancedContext.teacherIdentity;
    let systemPrompt = teacherIdentity
      ? `${buildTeacherSystemPrompt(teacherIdentity)}\n\nYou are helping a student resolve a doubt/confusion. Current concept: ${request.currentConcept}. Subject: ${request.subjectDomain}.`
      : `You are an expert programming teacher helping a student resolve a doubt. Current concept: ${request.currentConcept}. Subject: ${request.subjectDomain}.`;

    if (adaptedParams && doubtResult) {
      systemPrompt += `\n\n=== ADAPTIVE PARAMETERS FOR DOUBT RESOLUTION ===`;
      systemPrompt += `\nExplanation depth: ${adaptedParams.explanationDepth}`;
      systemPrompt += `\nVocabulary level: ${adaptedParams.vocabularyLevel}`;
      systemPrompt += `\nPreferred pace: ${adaptedParams.preferredPace}`;
      systemPrompt += `\nStep granularity: ${adaptedParams.stepGranularity}`;
      systemPrompt += `\nExample type: ${adaptedParams.exampleTypePreference} (count: ${adaptedParams.exampleCount})`;
      systemPrompt += `\nVisual preference: ${adaptedParams.visualPreference}`;
      systemPrompt += `\nGuidance style: ${adaptedParams.guidanceStyle}`;
      systemPrompt += `\n\n=== DOUBT ANALYSIS ===`;
      systemPrompt += `\nActivity type: ${doubtResult.action.activityType}`;
      systemPrompt += `\nResolution strategy: ${doubtResult.action.explanation ?? 'Targeted explanation'}`;
      if (doubtResult.action.visualArtifact) {
        systemPrompt += `\nVisual artifact recommended: ${doubtResult.action.visualArtifact.artifactType} (${doubtResult.action.visualArtifact.renderFormat})`;
      }
      if (doubtResult.action.codeDemo) {
        systemPrompt += `\nCode example recommended`;
      }
      if (doubtResult.action.question) {
        systemPrompt += `\nFollow-up question to check understanding: ${doubtResult.action.question}`;
      }
    }

    const rendered = renderPrompt('conversation', {
      context: contextStr,
      message: request.doubtText,
      history: 'Doubt resolution session in progress',
    });

    const completionRequest: CompletionRequest = {
      prompt: rendered.userPrompt,
      options: {
        systemPrompt,
        temperature: 0.5,
        maxTokens: 2000,
        stream: true,
      },
    };

    yield* this.streamResponse(completionRequest);
  }

  /**
   * Get doubt resolution (non-streaming)
   */
  async getDoubtResolution(request: {
    sessionId: string;
    doubtText: string;
    currentConcept: string;
    subjectDomain: string;
    contextType: 'lesson' | 'exercise' | 'project' | 'portfolio' | 'general';
    contextId: string;
    enhancedContext?: EnhancedContextPackage;
  }): Promise<CompletionResponse> {
    if (request.sessionId && !this.teachingEngine) {
      await this.initializeTeachingEngine(request.sessionId);
    }

    return this.executeWithSafety('conversation', async () => {
      const enhancedContext = request.enhancedContext ?? await buildEnhancedContextPackage(this.userId, request.contextType, request.contextId);
      const contextStr = buildEnhancedContextString(enhancedContext);

      let doubtResult: { action: TeachingAction; doubtId: string } | undefined;
      let adaptedParams: AdaptedParameters | undefined;

      if (this.teachingEngine) {
        try {
          adaptedParams = await this.teachingEngine.getAdaptedParameters(
            request.currentConcept,
            request.subjectDomain
          );

          const teachingContext: TEContext = {
            userId: this.userId,
            sessionId: request.sessionId,
            currentConcept: request.currentConcept,
            subjectDomain: request.subjectDomain,
            teachingMode: 'doubt',
            learningObjective: undefined,
            conceptsCovered: [],
            studentLevel: this.inferStudentLevel(enhancedContext),
            recentFeedback: undefined,
            recentUnderstood: undefined,
            activeDoubt: request.doubtText,
          };

          doubtResult = await this.teachingEngine.handleDoubt(request.doubtText, teachingContext);

          await this.recordTeachingActivity({
            sessionId: request.sessionId,
            activityType: 'handle_doubt',
            concept: request.currentConcept,
            questionAsked: request.doubtText,
            explanation: doubtResult?.action.explanation,
            metadata: {
              doubtId: doubtResult?.doubtId,
              activityType: doubtResult?.action.activityType,
              strategy: doubtResult?.action.explanation,
              adaptedParams: adaptedParams,
              teachingMode: 'doubt',
            },
          });
        } catch (engineError) {
          console.error('[AIService] TeachingEngine doubt handling error, falling back:', engineError);
        }
      }

      const teacherIdentity = enhancedContext.teacherIdentity;
      let systemPrompt = teacherIdentity
        ? `${buildTeacherSystemPrompt(teacherIdentity)}\n\nYou are helping a student resolve a doubt/confusion. Current concept: ${request.currentConcept}. Subject: ${request.subjectDomain}.`
        : `You are an expert programming teacher helping a student resolve a doubt. Current concept: ${request.currentConcept}. Subject: ${request.subjectDomain}.`;

      if (adaptedParams && doubtResult) {
        systemPrompt += `\n\n=== ADAPTIVE PARAMETERS FOR DOUBT RESOLUTION ===`;
        systemPrompt += `\nExplanation depth: ${adaptedParams.explanationDepth}`;
        systemPrompt += `\nVocabulary level: ${adaptedParams.vocabularyLevel}`;
        systemPrompt += `\nPreferred pace: ${adaptedParams.preferredPace}`;
        systemPrompt += `\nStep granularity: ${adaptedParams.stepGranularity}`;
        systemPrompt += `\nExample type: ${adaptedParams.exampleTypePreference} (count: ${adaptedParams.exampleCount})`;
        systemPrompt += `\nVisual preference: ${adaptedParams.visualPreference}`;
        systemPrompt += `\nGuidance style: ${adaptedParams.guidanceStyle}`;
        systemPrompt += `\n\n=== DOUBT ANALYSIS ===`;
        systemPrompt += `\nActivity type: ${doubtResult.action.activityType}`;
        systemPrompt += `\nResolution strategy: ${doubtResult.action.explanation ?? 'Targeted explanation'}`;
        if (doubtResult.action.visualArtifact) {
          systemPrompt += `\nVisual artifact recommended: ${doubtResult.action.visualArtifact.artifactType} (${doubtResult.action.visualArtifact.renderFormat})`;
        }
        if (doubtResult.action.codeDemo) {
          systemPrompt += `\nCode example recommended`;
        }
        if (doubtResult.action.question) {
          systemPrompt += `\nFollow-up question to check understanding: ${doubtResult.action.question}`;
        }
      }

      const rendered = renderPrompt('conversation', {
        context: contextStr,
        message: request.doubtText,
        history: 'Doubt resolution session in progress',
      });

      const completionRequest: CompletionRequest = {
        prompt: rendered.userPrompt,
        options: {
          systemPrompt,
          temperature: 0.5,
          maxTokens: 2000,
        },
      };

      return this.provider.complete(completionRequest);
    }, request.contextType, request.contextId);
  }

  // ============================================================================
  // PHASE 13: PRACTICE GENERATION & VALIDATION
  // ============================================================================

  /**
   * Generate a practice exercise - stream the generation
   */
  async *streamPracticeGeneration(request: {
    sessionId: string;
    practiceType: import('@/lib/ai/types').PracticeType;
    concept: string;
    subjectDomain: string;
    difficulty?: import('@/lib/ai/types').PracticeDifficultyLevel;
    learningObjective?: string;
    contextType: 'lesson' | 'exercise' | 'project' | 'portfolio' | 'general';
    contextId: string;
    enhancedContext?: EnhancedContextPackage;
  }): AsyncIterable<StreamChunk> {
    if (request.sessionId && !this.teachingEngine) {
      await this.initializeTeachingEngine(request.sessionId);
    }

    const enhancedContext = request.enhancedContext ?? await buildEnhancedContextPackage(this.userId, request.contextType, request.contextId);
    const contextStr = buildEnhancedContextString(enhancedContext);

    // Use TeachingEngine to generate practice
    let practice: PracticeInstance | undefined;
    let adaptedParams: AdaptedParameters | undefined;

    if (this.teachingEngine) {
      try {
        adaptedParams = await this.teachingEngine.getAdaptedParameters(
          request.concept,
          request.subjectDomain
        );

        // request.practiceType is already compatible with PracticeSpec['practiceType']
        practice = await this.teachingEngine.generatePractice(
          request.concept,
          request.subjectDomain,
          request.practiceType
        );

        await this.recordTeachingActivity({
          sessionId: request.sessionId,
          activityType: 'provide_exercise',
          concept: request.concept,
          metadata: {
            practiceType: request.practiceType,
            practiceId: practice?.id,
            difficulty: request.difficulty,
            adaptedParams: adaptedParams,
            teachingMode: 'practice',
          },
        });
      } catch (engineError) {
        console.error('[AIService] TeachingEngine practice generation error, falling back:', engineError);
      }
    }

    // Build system prompt for practice generation
    const teacherIdentity = enhancedContext.teacherIdentity;
    let systemPrompt = teacherIdentity
      ? `${buildTeacherSystemPrompt(teacherIdentity)}\n\nYou are generating a practice exercise. Type: ${request.practiceType}. Concept: ${request.concept}. Subject: ${request.subjectDomain}. Difficulty: ${request.difficulty ?? 'adaptive'}.`
      : `You are an expert programming teacher generating a practice exercise. Type: ${request.practiceType}. Concept: ${request.concept}. Subject: ${request.subjectDomain}. Difficulty: ${request.difficulty ?? 'adaptive'}.`;

    if (adaptedParams && practice) {
      systemPrompt += `\n\n=== ADAPTIVE PARAMETERS FOR PRACTICE ===`;
      systemPrompt += `\nExplanation depth: ${adaptedParams.explanationDepth}`;
      systemPrompt += `\nVocabulary level: ${adaptedParams.vocabularyLevel}`;
      systemPrompt += `\nPreferred pace: ${adaptedParams.preferredPace}`;
      systemPrompt += `\nStep granularity: ${adaptedParams.stepGranularity}`;
      systemPrompt += `\nExample type: ${adaptedParams.exampleTypePreference} (count: ${adaptedParams.exampleCount})`;
      systemPrompt += `\nVisual preference: ${adaptedParams.visualPreference}`;
      systemPrompt += `\nGuidance style: ${adaptedParams.guidanceStyle}`;
      systemPrompt += `\n\n=== PRACTICE EXERCISE ===`;
      systemPrompt += `\nPrompt: ${practice.prompt}`;
      if (practice.starterCode) systemPrompt += `\nStarter code: ${practice.starterCode}`;
      if (practice.expectedSolution) systemPrompt += `\nExpected solution approach: ${practice.expectedSolution}`;
      systemPrompt += `\n\nGenerate a clear, well-structured practice exercise following the adaptive parameters above.`;
    } else {
      systemPrompt += `\n\nGenerate a ${request.practiceType} practice exercise for the concept "${request.concept}" in ${request.subjectDomain}. Include clear instructions, starter code if applicable, and expected solution approach.`;
    }

    const message = `Generate a ${request.practiceType} practice exercise for "${request.concept}" in ${request.subjectDomain}${request.learningObjective ? ` with objective: ${request.learningObjective}` : ''}.`;

    const rendered = renderPrompt('conversation', {
      context: contextStr,
      message,
      history: 'Practice generation session in progress',
    });

    const completionRequest: CompletionRequest = {
      prompt: rendered.userPrompt,
      options: {
        systemPrompt,
        temperature: 0.6,
        maxTokens: 2500,
        stream: true,
      },
    };

    yield* this.streamResponse(completionRequest);
  }

  /**
   * Get practice generation (non-streaming)
   */
  async getPracticeGeneration(request: {
    sessionId: string;
    practiceType: import('@/lib/ai/types').PracticeType;
    concept: string;
    subjectDomain: string;
    difficulty?: import('@/lib/ai/types').PracticeDifficultyLevel;
    learningObjective?: string;
    contextType: 'lesson' | 'exercise' | 'project' | 'portfolio' | 'general';
    contextId: string;
    enhancedContext?: EnhancedContextPackage;
  }): Promise<CompletionResponse> {
    if (request.sessionId && !this.teachingEngine) {
      await this.initializeTeachingEngine(request.sessionId);
    }

    return this.executeWithSafety('conversation', async () => {
      const enhancedContext = request.enhancedContext ?? await buildEnhancedContextPackage(this.userId, request.contextType, request.contextId);
      const contextStr = buildEnhancedContextString(enhancedContext);

      let practice: PracticeInstance | undefined;
      let adaptedParams: AdaptedParameters | undefined;

      if (this.teachingEngine) {
        try {
          adaptedParams = await this.teachingEngine.getAdaptedParameters(
            request.concept,
            request.subjectDomain
          );

          // request.practiceType is already compatible with PracticeSpec['practiceType']
          practice = await this.teachingEngine.generatePractice(
            request.concept,
            request.subjectDomain,
            request.practiceType
          );

          await this.recordTeachingActivity({
            sessionId: request.sessionId,
            activityType: 'provide_exercise',
            concept: request.concept,
            metadata: {
              practiceType: request.practiceType,
              practiceId: practice?.id,
              difficulty: request.difficulty,
              adaptedParams: adaptedParams,
              teachingMode: 'practice',
            },
          });
        } catch (engineError) {
          console.error('[AIService] TeachingEngine practice generation error, falling back:', engineError);
        }
      }

      const teacherIdentity = enhancedContext.teacherIdentity;
      let systemPrompt = teacherIdentity
        ? `${buildTeacherSystemPrompt(teacherIdentity)}\n\nYou are generating a practice exercise. Type: ${request.practiceType}. Concept: ${request.concept}. Subject: ${request.subjectDomain}. Difficulty: ${request.difficulty ?? 'adaptive'}.`
        : `You are an expert programming teacher generating a practice exercise. Type: ${request.practiceType}. Concept: ${request.concept}. Subject: ${request.subjectDomain}. Difficulty: ${request.difficulty ?? 'adaptive'}.`;

      if (adaptedParams && practice) {
        systemPrompt += `\n\n=== ADAPTIVE PARAMETERS FOR PRACTICE ===`;
        systemPrompt += `\nExplanation depth: ${adaptedParams.explanationDepth}`;
        systemPrompt += `\nVocabulary level: ${adaptedParams.vocabularyLevel}`;
        systemPrompt += `\nPreferred pace: ${adaptedParams.preferredPace}`;
        systemPrompt += `\nStep granularity: ${adaptedParams.stepGranularity}`;
        systemPrompt += `\nExample type: ${adaptedParams.exampleTypePreference} (count: ${adaptedParams.exampleCount})`;
        systemPrompt += `\nVisual preference: ${adaptedParams.visualPreference}`;
        systemPrompt += `\nGuidance style: ${adaptedParams.guidanceStyle}`;
        systemPrompt += `\n\n=== PRACTICE EXERCISE ===`;
        systemPrompt += `\nPrompt: ${practice.prompt}`;
        if (practice.starterCode) systemPrompt += `\nStarter code: ${practice.starterCode}`;
        if (practice.expectedSolution) systemPrompt += `\nExpected solution approach: ${practice.expectedSolution}`;
        systemPrompt += `\n\nGenerate a clear, well-structured practice exercise following the adaptive parameters above.`;
      } else {
        systemPrompt += `\n\nGenerate a ${request.practiceType} practice exercise for the concept "${request.concept}" in ${request.subjectDomain}. Include clear instructions, starter code if applicable, and expected solution approach.`;
      }

      const message = `Generate a ${request.practiceType} practice exercise for "${request.concept}" in ${request.subjectDomain}${request.learningObjective ? ` with objective: ${request.learningObjective}` : ''}.`;

      const rendered = renderPrompt('conversation', {
        context: contextStr,
        message,
        history: 'Practice generation session in progress',
      });

      const completionRequest: CompletionRequest = {
        prompt: rendered.userPrompt,
        options: {
          systemPrompt,
          temperature: 0.6,
          maxTokens: 2500,
        },
      };

      return this.provider.complete(completionRequest);
    }, request.contextType, request.contextId);
  }

  /**
   * Validate a student's practice attempt
   */
  async validatePractice(request: {
    sessionId: string;
    practiceId: string;
    studentAnswer: string;
    practiceType: import('@/lib/ai/types').PracticeType;
    concept: string;
    subjectDomain: string;
    contextType: 'lesson' | 'exercise' | 'project' | 'portfolio' | 'general';
    contextId: string;
    enhancedContext?: EnhancedContextPackage;
  }): Promise<{
    correct: boolean;
    score: number;
    feedback: string;
    hints: string[];
    misconceptions: string[];
    nextSteps: string[];
    needsRetry: boolean;
  }> {
    if (request.sessionId && !this.teachingEngine) {
      await this.initializeTeachingEngine(request.sessionId);
    }

    // TeachingEngine doesn't have validatePractice method, use fallback
    // In a full implementation, this would call an AI model to validate the answer
    const fallbackValidation = {
      correct: false,
      score: 0,
      feedback: 'Practice validation requires AI evaluation. This feature will be fully implemented in a future update.',
      hints: ['Review the concept and try again', 'Check the provided starter code'],
      misconceptions: [],
      nextSteps: ['Retry the practice', 'Ask for a hint'],
      needsRetry: true,
    };

    if (!this.teachingEngine) {
      return fallbackValidation;
    }

    try {
      // Record the validation attempt
      await this.recordTeachingActivity({
        sessionId: request.sessionId,
        activityType: 'check_understanding',
        concept: request.concept,
        studentResponse: request.studentAnswer,
        understood: false,
        studentFeedback: 'confusing',
        metadata: {
          practiceType: request.practiceType,
          practiceId: request.practiceId,
          teachingMode: 'practice',
        },
      });

      return fallbackValidation;
    } catch (error) {
      console.error('[AIService] Practice validation error:', error);
      return fallbackValidation;
    }
  }

  // ============================================================================
  // PHASE 13: VISUAL ARTIFACT CREATION
  // ============================================================================

  /**
   * Create a visual artifact for teaching
   */
  async createVisualArtifact(request: {
    sessionId: string;
    concept: string;
    subjectDomain: string;
    artifactType: import('@/lib/ai/types').VisualArtifactType;
    renderFormat: import('@/lib/ai/types').VisualRenderFormat;
    teachingGoal: string;
    contextType: 'lesson' | 'exercise' | 'project' | 'portfolio' | 'general';
    contextId: string;
    enhancedContext?: EnhancedContextPackage;
  }): Promise<VisualLearningArtifact> {
    if (request.sessionId && !this.teachingEngine) {
      await this.initializeTeachingEngine(request.sessionId);
    }

    if (!this.teachingEngine) {
      throw new Error('TeachingEngine not initialized. Cannot create visual artifact.');
    }

    try {
      const spec: VisualArtifactSpec = {
        artifactType: request.artifactType,
        renderFormat: request.renderFormat,
        title: `Visual for ${request.concept}`,
        description: request.teachingGoal,
      };

      const artifact = await this.teachingEngine.createVisualArtifact(spec);

      await this.recordTeachingActivity({
        sessionId: request.sessionId,
        activityType: 'demonstrate_code',
        concept: request.concept,
        visualArtifactId: artifact.id,
        metadata: {
          artifactType: request.artifactType,
          renderFormat: request.renderFormat,
          teachingGoal: request.teachingGoal,
        },
      });

      return artifact;
    } catch (error) {
      console.error('[AIService] Visual artifact creation error:', error);
      throw error;
    }
  }

  // ============================================================================
  // PHASE 13: SESSION SNAPSHOTS
  // ============================================================================

  /**
   * Create a session snapshot
   */
  async createSnapshot(request: {
    sessionId: string;
    label?: string;
    contextType: 'lesson' | 'exercise' | 'project' | 'portfolio' | 'general';
    contextId: string;
    enhancedContext?: EnhancedContextPackage;
  }): Promise<string> {
    if (request.sessionId && !this.teachingEngine) {
      await this.initializeTeachingEngine(request.sessionId);
    }

    if (!this.teachingEngine) {
      throw new Error('TeachingEngine not initialized. Cannot create snapshot.');
    }

    try {
      const snapshotId = await this.teachingEngine.createSnapshot('manual');

      await this.recordTeachingActivity({
        sessionId: request.sessionId,
        activityType: 'summarize',
        concept: 'session_snapshot',
        metadata: {
          snapshotId,
          label: request.label,
        },
      });

      return snapshotId;
    } catch (error) {
      console.error('[AIService] Snapshot creation error:', error);
      throw error;
    }
  }

  /**
   * Restore from a session snapshot
   */
  async restoreFromSnapshot(request: {
    snapshotId: string;
    contextType: 'lesson' | 'exercise' | 'project' | 'portfolio' | 'general';
    contextId: string;
    enhancedContext?: EnhancedContextPackage;
  }): Promise<{ sessionId: string; restored: boolean }> {
    // Note: restoreFromSnapshot doesn't need a sessionId to start, it restores TO a session
    // We don't initialize TeachingEngine with a sessionId here

    if (!this.teachingEngine) {
      // Initialize with a temporary session or just use the method directly
      // The TeachingEngine constructor requires sessionId, but restoreFromSnapshot is static-like
      // We'll create a minimal TeachingEngine instance
      this.teachingEngine = new TeachingEngine(this.userId, 'restore-temp');
    }

    try {
      const result = await this.teachingEngine.restoreFromSnapshot(request.snapshotId);

      // Record the restoration
      await this.recordTeachingActivity({
        sessionId: result.sessionId,
        activityType: 'revisit_prerequisite',
        concept: 'session_snapshot',
        metadata: {
          snapshotId: request.snapshotId,
          restored: result.restored,
        },
      });

      return result;
    } catch (error) {
      console.error('[AIService] Snapshot restoration error:', error);
      throw error;
    }
  }
}

/**
 * Get default provider synchronously (for initialization)
 */
function getDefaultProviderSync(): AIProvider {
  const registry = getProviderRegistry();
  return registry.getProvider(registry.getProvider('mock').type);
}

/**
 * Initialize AI service for a user
 */
export async function createAIService(userId: string, provider?: AIProviderType): Promise<AIService> {
  // Ensure providers are initialized
  await initializeProviders();

  const registry = getProviderRegistry();
  // Use specified provider, or get the default with fallback (handles env var)
  const effectiveProvider = provider ?? registry.getDefaultProvider().type;

  return new AIService({ userId, provider: effectiveProvider });
}

/**
 * Quick helper functions for common operations
 */
export async function getHint(
  userId: string,
  question: string,
  contextType: 'lesson' | 'exercise' | 'project',
  contextId: string,
  code?: string
): Promise<string> {
  const service = await createAIService(userId);
  const response = await service.getHint({ question, code, contextType, contextId });
  return response.content;
}

export async function getExplanation(
  userId: string,
  concept: string,
  contextType: 'lesson' | 'exercise' | 'project',
  contextId: string,
  level?: 'beginner' | 'intermediate' | 'advanced',
  language?: string
): Promise<string> {
  const service = await createAIService(userId);
  const response = await service.getExplanation({ concept, contextType, contextId, level, language });
  return response.content;
}

export async function getDebugHelp(
  userId: string,
  code: string,
  error: string,
  expected: string,
  contextType: 'lesson' | 'exercise' | 'project',
  contextId: string
): Promise<string> {
  const service = await createAIService(userId);
  const response = await service.getDebugHelp({ code, error, expected, contextType, contextId });
  return response.content;
}

export async function getRecommendations(
  userId: string,
  contextType: 'lesson' | 'exercise' | 'project' | 'general',
  contextId: string
): Promise<string> {
  const service = await createAIService(userId);
  const response = await service.getRecommendations({ contextType, contextId });
  return response.content;
}

// ============================================================================
// TESTING UTILITIES
// ============================================================================

/**
 * Create an AI service with MockProvider for testing
 */
export function createTestAIService(userId: string, mockOptions?: {
  delay?: number;
  failWith?: Error;
  customResponses?: Record<string, string>;
}): AIService {
  const mockProvider = new MockProvider();

  if (mockOptions?.delay) {
    mockProvider.setResponseDelay(mockOptions.delay);
  }

  if (mockOptions?.failWith) {
    mockProvider.setFailure(mockOptions.failWith);
  }

  if (mockOptions?.customResponses) {
    for (const [pattern, response] of Object.entries(mockOptions.customResponses)) {
      mockProvider.setCustomResponse(pattern, response);
    }
  }

  // Override the provider in the service
  const service = new AIService({ userId, provider: 'mock' });
  // Access private provider via type assertion for testing
  (service as unknown as { provider: MockProvider }).provider = mockProvider;

  return service;
}