/**
 * Phase 14: Multimodal Learner Assistance Engine
 * Combines behavioral signals with optional expression estimates to offer timely assistance
 * Privacy-first: expression signals are weak supporting evidence only
 */

import { useEffect, useRef, useState, useCallback } from 'react';

import { AffectSignal } from './types';

// AIService type is imported dynamically from './service' to avoid bundling server-only modules (next/headers)
// The actual type is defined in service.ts and has these methods returning AsyncIterable<StreamChunk>:
// - streamTeachingAction(request: TeachingActionRequest): AsyncIterable<StreamChunk>
// - streamHint(request: EnhancedHintRequest): AsyncIterable<StreamChunk>
// - streamExplanation(request: EnhancedExplanationRequest): AsyncIterable<StreamChunk>
// - streamConversation(request: EnhancedConversationRequest): AsyncIterable<StreamChunk>
// We use a minimal interface here for the engine's internal usage - just needs to be callable
interface AIServiceMinimal {
  streamTeachingAction(request: {
    message: string;
    sessionId?: string;
    sessionType?: string;
    contextType: string;
    contextId: string;
  }): AsyncIterable<unknown>;
  streamHint(request: { question: string; contextType: string; contextId: string }): AsyncIterable<unknown>;
  streamExplanation(request: { concept: string; contextType: string; contextId: string }): AsyncIterable<unknown>;
  streamConversation(request: { message: string; contextType: 'exercise' | 'lesson' | 'general' | 'project' | 'portfolio'; contextId: string }): AsyncIterable<unknown>;
}

// ============================================================================
// TYPES
// ============================================================================

export interface BehavioralSignal {
  type: 'repeated_failures' | 'repeated_hints' | 'long_duration' | 'prerequisite_gap' | 'explicit_request';
  severity: 'low' | 'medium' | 'high';
  context: {
    exerciseId?: string;
    lessonId?: string;
    attemptCount?: number;
    hintCount?: number;
    durationSeconds?: number;
    missingPrerequisites?: string[];
    message?: string;
  };
  timestamp: number;
}

export interface CombinedSignal {
  behavioral: BehavioralSignal[];
  expression: AffectSignal | null;
  timestamp: number;
}

export type InterventionType =
  | 'offer_hint'
  | 'offer_explanation'
  | 'offer_worked_example'
  | 'suggest_prerequisite'
  | 'suggest_break'
  | 'change_format'
  | 'ask_assistance';

export interface Intervention {
  id: string;
  type: InterventionType;
  priority: number; // 1-10, higher = more urgent
  reason: string;
  message: string;
  actionLabel: string;
  action: () => Promise<void>;
  dismissible: boolean;
  cooldownMs: number;
  metadata: Record<string, unknown>;
  createdAt: number;
}

export interface AssistanceConfig {
  enabled: boolean;
  expressionWeight: number; // 0-1, how much expression signals contribute
  behavioralThreshold: 'low' | 'medium' | 'high';
  cooldownMs: number;
  maxInterventionsPerSession: number;
  dismissedInterventions: string[]; // intervention IDs user dismissed
  testMode?: boolean; // Enable test mode (no AI service required)
}

export interface AssistanceEngineCallbacks {
  onIntervention: (intervention: Intervention) => void;
  onInterventionDismissed: (interventionId: string) => void;
  onInterventionAccepted: (intervention: Intervention) => void;
  onError: (error: Error) => void;
}

// ============================================================================
// MULTIMODAL ASSISTANCE ENGINE
// ============================================================================

export class MultimodalAssistanceEngine {
  private config: AssistanceConfig;
  private callbacks: AssistanceEngineCallbacks;
  private aiService: AIServiceMinimal | null = null;
  private userId: string;
  private sessionId: string;
  private teachingSessionId?: string;

  // Signal buffers
  private behavioralSignals: BehavioralSignal[] = [];
  private latestExpressionSignal: AffectSignal | null = null;

  // Intervention state
  private activeInterventions: Map<string, Intervention> = new Map();
  private interventionHistory: Intervention[] = [];
  private lastInterventionAt: number = 0;
  private interventionCooldowns: Map<InterventionType, number> = new Map();

  // Default cooldowns per intervention type (ms)
  private readonly DEFAULT_COOLDOWNS: Record<InterventionType, number> = {
    offer_hint: 60000, // 1 min
    offer_explanation: 120000, // 2 min
    offer_worked_example: 180000, // 3 min
    suggest_prerequisite: 300000, // 5 min
    suggest_break: 600000, // 10 min
    change_format: 300000, // 5 min
    ask_assistance: 180000, // 3 min
  };

  constructor(
    userId: string,
    sessionId: string,
    config: Partial<AssistanceConfig>,
    callbacks: AssistanceEngineCallbacks,
    teachingSessionId?: string
  ) {
    this.userId = userId;
    this.sessionId = sessionId;
    this.teachingSessionId = teachingSessionId;
    this.config = {
      enabled: config.enabled ?? true,
      expressionWeight: config.expressionWeight ?? 0.3, // Expression is weak evidence
      behavioralThreshold: config.behavioralThreshold ?? 'medium',
      cooldownMs: config.cooldownMs ?? 60000,
      maxInterventionsPerSession: config.maxInterventionsPerSession ?? 10,
      dismissedInterventions: config.dismissedInterventions ?? [],
      testMode: config.testMode ?? false,
    };
    this.callbacks = callbacks;
  }

  async initialize(aiService: AIServiceMinimal): Promise<void> {
    this.aiService = aiService;
  }

  // ============================================================================
  // SIGNAL INGESTION
  // ============================================================================

  addBehavioralSignal(signal: BehavioralSignal): void {
    if (!this.config.enabled) return;

    this.behavioralSignals.push(signal);

    // Keep only recent signals (last 10 minutes)
    const cutoff = Date.now() - 10 * 60 * 1000;
    this.behavioralSignals = this.behavioralSignals.filter(s => s.timestamp > cutoff);

    this.evaluateInterventions();
  }

  updateExpressionSignal(signal: AffectSignal | null): void {
    this.latestExpressionSignal = signal;
    this.evaluateInterventions();
  }

  // ============================================================================
  // INTERVENTION EVALUATION
  // ============================================================================

  private evaluateInterventions(): void {
    if (!this.config.enabled) return;

    // In test mode, allow interventions without AI service
    if (!this.config.testMode && !this.aiService) return;

    // Check global cooldown (skip in test mode for immediate feedback)
    if (!this.config.testMode && Date.now() - this.lastInterventionAt < this.config.cooldownMs) return;

    // Check max interventions per session
    if (this.interventionHistory.length >= this.config.maxInterventionsPerSession) return;

    const combinedSignal = this.getCombinedSignal();
    const interventions = this.generateInterventions(combinedSignal);

    for (const intervention of interventions) {
      // Check type-specific cooldown (skip in test mode)
      if (!this.config.testMode) {
        const typeCooldown = this.interventionCooldowns.get(intervention.type) ?? 0;
        if (Date.now() - typeCooldown < this.DEFAULT_COOLDOWNS[intervention.type]) continue;
      }

      // Check if already dismissed
      if (this.config.dismissedInterventions.includes(intervention.id)) continue;

      // Check if already active
      if (this.activeInterventions.has(intervention.id)) continue;

      this.triggerIntervention(intervention);
    }
  }

  private getCombinedSignal(): CombinedSignal {
    return {
      behavioral: [...this.behavioralSignals],
      expression: this.latestExpressionSignal,
      timestamp: Date.now(),
    };
  }

  private generateInterventions(signal: CombinedSignal): Intervention[] {
    const interventions: Intervention[] = [];

    // 1. Repeated failures → offer hint or worked example
    const failureSignals = signal.behavioral.filter(s => s.type === 'repeated_failures');
    if (failureSignals.length > 0) {
      const latest = failureSignals[0];
      const attemptCount = latest.context.attemptCount ?? 0;

      if (attemptCount >= 4) {
        const exerciseId = latest.context.exerciseId;
        if (exerciseId) {
          interventions.push(this.createIntervention({
            type: 'offer_worked_example',
            priority: 8,
            reason: `Learner has ${attemptCount} failed attempts`,
            message: 'Would a worked example help clarify the approach?',
            actionLabel: 'Show Worked Example',
            action: this.createAiAction('Provide a worked example for this problem', exerciseId, 'teaching'),
          }));
        }
      } else if (attemptCount >= 2) {
        const exerciseId = latest.context.exerciseId;
        if (exerciseId) {
          interventions.push(this.createIntervention({
            type: 'offer_hint',
            priority: 7,
            reason: `Learner has ${attemptCount} failed attempts`,
            message: 'Would you like a hint to get unstuck?',
            actionLabel: 'Get Hint',
            action: this.createAiAction('I need a hint', exerciseId, 'hint'),
          }));
        }
      }
    }

    // 2. Repeated hints → offer explanation or change format
    const hintSignals = signal.behavioral.filter(s => s.type === 'repeated_hints');
    const latestHintSignal = hintSignals[0];
    const hintCount = latestHintSignal?.context?.hintCount ?? 0;
    if (hintCount >= 2) {
      const hintExerciseId = latestHintSignal.context.exerciseId;
      if (hintExerciseId) {
        interventions.push(this.createIntervention({
          type: 'offer_explanation',
          priority: 6,
          reason: 'Multiple hints requested',
          message: 'Would a step-by-step explanation help?',
          actionLabel: 'Get Explanation',
          action: this.createAiAction('current exercise concept', hintExerciseId, 'explanation'),
        }));

        interventions.push(this.createIntervention({
          type: 'change_format',
          priority: 5,
          reason: 'Multiple hints requested',
          message: 'Would you prefer a different explanation format (visual, code, analogy)?',
          actionLabel: 'Change Format',
          action: this.createAiAction('Explain this in a different format', hintExerciseId, 'teaching'),
        }));
      }
    }

    // 3. Long duration on task → suggest break or ask if assistance needed
    const durationSignals = signal.behavioral.filter(s => s.type === 'long_duration');
    if (durationSignals.length > 0) {
      const latest = durationSignals[0];
      const duration = latest.context.durationSeconds ?? 0;

      if (duration > 1800) { // 30 minutes
        interventions.push(this.createIntervention({
          type: 'suggest_break',
          priority: 6,
          reason: `Working on this for ${Math.round(duration / 60)} minutes`,
          message: 'You\'ve been working on this for a while. Would a short break help?',
          actionLabel: 'Take a Break',
          action: async () => {
            // Just dismiss - break is self-directed
          },
        }));
      } else if (duration > 600) { // 10 minutes
        const exerciseId = latest.context.exerciseId;
        if (exerciseId) {
          interventions.push(this.createIntervention({
            type: 'ask_assistance',
            priority: 4,
            reason: `Working on this for ${Math.round(duration / 60)} minutes`,
            message: 'Still working on this? Would you like some assistance?',
            actionLabel: 'Get Help',
            action: this.createAiAction('I need help with this exercise', exerciseId, 'teaching'),
          }));
        }
      }
    }

    // 4. Prerequisite gaps → suggest prerequisite review
    const prereqSignals = signal.behavioral.filter(s => s.type === 'prerequisite_gap');
    if (prereqSignals.length > 0) {
      const latest = prereqSignals[0];
      const missing = latest.context.missingPrerequisites ?? [];

      if (missing.length > 0) {
        const lessonId = latest.context.lessonId;
        if (lessonId) {
          interventions.push(this.createIntervention({
            type: 'suggest_prerequisite',
            priority: 7,
            reason: `Missing prerequisites: ${missing.join(', ')}`,
            message: `This builds on ${missing[0]}. Would you like a quick refresher?`,
            actionLabel: 'Review Prerequisite',
            action: async () => {
              if (this.config.testMode) return;
              await this.aiService?.streamExplanation({
                concept: missing[0],
                contextType: 'lesson',
                contextId: lessonId,
              });
            },
          }));
        }
      }
    }

    // 5. Explicit request → always prioritize
    const explicitSignals = signal.behavioral.filter(s => s.type === 'explicit_request');
    if (explicitSignals.length > 0) {
      const latest = explicitSignals[0];
      const contextId = latest.context.exerciseId ?? latest.context.lessonId;
      if (contextId) {
        interventions.push(this.createIntervention({
          type: 'ask_assistance',
          priority: 10,
          reason: 'Explicit learner request',
          message: 'How can I help?',
          actionLabel: 'Get Help',
          action: async () => {
            if (this.config.testMode) return;
            await this.aiService?.streamConversation({
              message: latest.context.message ?? 'I need help',
              contextType: 'exercise',
              contextId,
            });
          },
        }));
      }
    }

    // 6. Expression signals as weak supporting evidence
    // Only trigger if combined with behavioral evidence AND expression quality is sufficient
    if (signal.expression && this.config.expressionWeight > 0) {
      const exp = signal.expression;
      const hasBehavioralEvidence = signal.behavioral.length > 0;
      const expressionQuality = exp.quality ?? 0;

      // Require minimum expression quality (0.5) to use as supporting evidence
      if (hasBehavioralEvidence && expressionQuality >= 0.5) {
        // High confusion + behavioral evidence → boost explanation priority
        if (exp.confusion !== undefined && exp.confusion > 0.7) {
          const exerciseId = signal.behavioral[0]?.context?.exerciseId;
          if (exerciseId) {
            interventions.push(this.createIntervention({
              type: 'offer_explanation',
              priority: 5,
              reason: 'Expression suggests confusion (supporting evidence)',
              message: 'You seem unsure. Would another explanation help?',
              actionLabel: 'Explain Differently',
              action: this.createAiAction('Explain this concept in a simpler way', exerciseId, 'teaching'),
            }));
          }
        }

        // High frustration + behavioral evidence → suggest break
        if (exp.frustration !== undefined && exp.frustration > 0.7) {
          interventions.push(this.createIntervention({
            type: 'suggest_break',
            priority: 5,
            reason: 'Expression suggests frustration (supporting evidence)',
            message: 'This seems frustrating. Would a short break help?',
            actionLabel: 'Take a Break',
            action: async () => {
              // Self-directed
            },
          }));
        }

        // Low attention + behavioral evidence → change format
        if (exp.attention !== undefined && exp.attention < 0.3) {
          const exerciseId = signal.behavioral[0]?.context?.exerciseId;
          if (exerciseId) {
            interventions.push(this.createIntervention({
              type: 'change_format',
              priority: 4,
              reason: 'Expression suggests low attention (supporting evidence)',
              message: 'Would a different format (visual, interactive) help you focus?',
              actionLabel: 'Change Format',
              action: this.createAiAction('Present this in a more engaging format', exerciseId, 'teaching'),
            }));
          }
        }
      }
    }

    // Sort by priority (highest first)
    return interventions.sort((a, b) => b.priority - a.priority);
  }

  private createIntervention(params: {
    type: InterventionType;
    priority: number;
    reason: string;
    message: string;
    actionLabel: string;
    action: () => Promise<void>;
    dismissible?: boolean;
    cooldownMs?: number;
    metadata?: Record<string, unknown>;
  }): Intervention {
    const id = `intervention-${params.type}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

    return {
      id,
      type: params.type,
      priority: params.priority,
      reason: params.reason,
      message: params.message,
      actionLabel: params.actionLabel,
      action: params.action,
      dismissible: params.dismissible ?? true,
      cooldownMs: params.cooldownMs ?? this.DEFAULT_COOLDOWNS[params.type],
      metadata: params.metadata ?? {},
      createdAt: Date.now(),
    };
  }

  /**
   * Creates an action that calls the AI service in production mode,
   * but uses a no-op in test mode.
   */
  private createAiAction(
    message: string,
    contextId: string,
    actionType: 'teaching' | 'hint' | 'explanation' = 'teaching'
  ): () => Promise<void> {
    return async () => {
      // In test mode, skip AI service calls entirely
      if (this.config.testMode) {
        return;
      }

      // Helper to consume async iterable
      const consume = async (iterable: AsyncIterable<unknown> | undefined) => {
        if (!iterable) return;
        for await (const _ of iterable) {
          // Consume to trigger streaming
        }
      };

      switch (actionType) {
        case 'teaching':
          await consume(this.aiService?.streamTeachingAction({
            message,
            sessionId: this.teachingSessionId!,
            sessionType: 'exercise_help',
            contextType: 'exercise',
            contextId,
          }));
          break;
        case 'hint':
          await consume(this.aiService?.streamHint({
            question: message,
            contextType: 'exercise',
            contextId,
          }));
          break;
        case 'explanation':
          await consume(this.aiService?.streamExplanation({
            concept: message,
            contextType: 'exercise',
            contextId,
          }));
          break;
      }
    };
  }

  private triggerIntervention(intervention: Intervention): void {
    this.activeInterventions.set(intervention.id, intervention);
    this.interventionHistory.push(intervention);
    this.lastInterventionAt = Date.now();
    this.interventionCooldowns.set(intervention.type, Date.now());

    this.callbacks.onIntervention(intervention);
  }

  // ============================================================================
  // INTERVENTION HANDLING
  // ============================================================================

  async acceptIntervention(interventionId: string): Promise<void> {
    const intervention = this.activeInterventions.get(interventionId);
    if (!intervention) return;

    try {
      await intervention.action();
      this.callbacks.onInterventionAccepted(intervention);
    } catch (err) {
      this.callbacks.onError(err instanceof Error ? err : new Error('Intervention action failed'));
    } finally {
      this.activeInterventions.delete(interventionId);
    }
  }

  dismissIntervention(interventionId: string, permanently = false): void {
    const intervention = this.activeInterventions.get(interventionId);
    if (!intervention) return;

    if (permanently) {
      this.config.dismissedInterventions.push(interventionId);
    }

    this.activeInterventions.delete(interventionId);
    this.callbacks.onInterventionDismissed(interventionId);
  }

  // ============================================================================
  // CONFIGURATION
  // ============================================================================

  updateConfig(config: Partial<AssistanceConfig>): void {
    this.config = { ...this.config, ...config };
  }

  getConfig(): AssistanceConfig {
    return { ...this.config };
  }

  // ============================================================================
  // STATE ACCESS
  // ============================================================================

  getActiveInterventions(): Intervention[] {
    return Array.from(this.activeInterventions.values());
  }

  getInterventionHistory(): Intervention[] {
    return [...this.interventionHistory];
  }

  getBehavioralSignals(): BehavioralSignal[] {
    return [...this.behavioralSignals];
  }

  getLatestExpressionSignal(): AffectSignal | null {
    return this.latestExpressionSignal;
  }

  // ============================================================================
  // CLEANUP
  // ============================================================================

  dispose(): void {
    this.behavioralSignals = [];
    this.latestExpressionSignal = null;
    this.activeInterventions.clear();
    this.interventionHistory = [];
    this.interventionCooldowns.clear();
    this.aiService = null;
  }
}

// ============================================================================
// REACT HOOK
// ============================================================================

export interface UseMultimodalAssistanceOptions {
  userId: string;
  sessionId: string;
  teachingSessionId?: string;
  config?: Partial<AssistanceConfig>;
  enabled?: boolean;
}

export interface UseMultimodalAssistanceReturn {
  activeInterventions: Intervention[];
  interventionHistory: Intervention[];
  addBehavioralSignal: (signal: BehavioralSignal) => void;
  updateExpressionSignal: (signal: AffectSignal | null) => void;
  acceptIntervention: (id: string) => Promise<void>;
  dismissIntervention: (id: string, permanently?: boolean) => void;
  config: AssistanceConfig;
  updateConfig: (config: Partial<AssistanceConfig>) => void;
}

export function useMultimodalAssistance({
  userId,
  sessionId,
  teachingSessionId,
  config,
  enabled = true,
}: UseMultimodalAssistanceOptions): UseMultimodalAssistanceReturn {
  const engineRef = useRef<MultimodalAssistanceEngine | null>(null);
  const [activeInterventions, setActiveInterventions] = useState<Intervention[]>([]);
  const [interventionHistory, setInterventionHistory] = useState<Intervention[]>([]);
  const [currentConfig, setCurrentConfig] = useState<AssistanceConfig>({
    enabled: true,
    expressionWeight: 0.3,
    behavioralThreshold: 'medium',
    cooldownMs: 60000,
    maxInterventionsPerSession: 10,
    dismissedInterventions: [],
    ...config,
  });

  // Initialize engine
  useEffect(() => {
    if (!enabled) return;

    const engine = new MultimodalAssistanceEngine(
      userId,
      sessionId,
      config ?? {},
      {
        onIntervention: (intervention) => {
          setActiveInterventions(prev => [...prev, intervention]);
          setInterventionHistory(prev => [...prev, intervention]);
        },
        onInterventionDismissed: (id) => {
          setActiveInterventions(prev => prev.filter(i => i.id !== id));
        },
        onInterventionAccepted: (intervention) => {
          setActiveInterventions(prev => prev.filter(i => i.id !== intervention.id));
        },
        onError: (err) => console.error('Multimodal assistance error:', err),
      },
      teachingSessionId
    );

    engineRef.current = engine;

    // Initialize with AI service (skip in test mode)
    const isTestMode = config?.testMode === true;
    if (!isTestMode) {
      // Dynamic import to avoid bundling server-only modules (next/headers) in client bundle
      import('./service').then(({ createAIService }) => {
        createAIService(userId).then(aiService => {
          engine.initialize(aiService);
        });
      });
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [userId, sessionId, teachingSessionId, enabled, config]);

  const addBehavioralSignal = useCallback((signal: BehavioralSignal) => {
    engineRef.current?.addBehavioralSignal(signal);
  }, []);

  const updateExpressionSignal = useCallback((signal: AffectSignal | null) => {
    engineRef.current?.updateExpressionSignal(signal);
  }, []);

  const acceptIntervention = useCallback(async (id: string) => {
    await engineRef.current?.acceptIntervention(id);
  }, []);

  const dismissIntervention = useCallback((id: string, permanently = false) => {
    engineRef.current?.dismissIntervention(id, permanently);
  }, []);

  const updateConfig = useCallback((newConfig: Partial<AssistanceConfig>) => {
    engineRef.current?.updateConfig(newConfig);
    setCurrentConfig(prev => ({ ...prev, ...newConfig }));
  }, []);

  // Sync active interventions from engine
  useEffect(() => {
    if (!engineRef.current) return;
    const interval = setInterval(() => {
      setActiveInterventions(engineRef.current!.getActiveInterventions());
      setInterventionHistory(engineRef.current!.getInterventionHistory());
      setCurrentConfig(engineRef.current!.getConfig());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  return {
    activeInterventions,
    interventionHistory,
    addBehavioralSignal,
    updateExpressionSignal,
    acceptIntervention,
    dismissIntervention,
    config: currentConfig,
    updateConfig,
  };
}

// ============================================================================
// HELPER FUNCTIONS FOR COMMON BEHAVIORAL SIGNALS
// ============================================================================

export function createFailureSignal(
  exerciseId: string,
  attemptCount: number,
  severity: 'low' | 'medium' | 'high' = 'medium'
): BehavioralSignal {
  return {
    type: 'repeated_failures',
    severity,
    context: { exerciseId, attemptCount },
    timestamp: Date.now(),
  };
}

export function createHintSignal(
  exerciseId: string,
  hintCount: number,
  severity: 'low' | 'medium' | 'high' = 'low'
): BehavioralSignal {
  return {
    type: 'repeated_hints',
    severity,
    context: { exerciseId, hintCount },
    timestamp: Date.now(),
  };
}

export function createDurationSignal(
  contextId: string,
  contextType: 'exercise' | 'lesson',
  durationSeconds: number,
  severity: 'low' | 'medium' | 'high' = 'low'
): BehavioralSignal {
  return {
    type: 'long_duration',
    severity,
    context: {
      [contextType === 'exercise' ? 'exerciseId' : 'lessonId']: contextId,
      durationSeconds,
    },
    timestamp: Date.now(),
  };
}

export function createPrerequisiteGapSignal(
  lessonId: string,
  missingPrerequisites: string[],
  severity: 'low' | 'medium' | 'high' = 'medium'
): BehavioralSignal {
  return {
    type: 'prerequisite_gap',
    severity,
    context: { lessonId, missingPrerequisites },
    timestamp: Date.now(),
  };
}

export function createExplicitRequestSignal(
  message: string,
  contextId: string,
  contextType: 'exercise' | 'lesson' | 'general',
  severity: 'low' | 'medium' | 'high' = 'high'
): BehavioralSignal {
  return {
    type: 'explicit_request',
    severity,
    context: {
      [contextType === 'exercise' ? 'exerciseId' : contextType === 'lesson' ? 'lessonId' : '']: contextId,
      message,
    },
    timestamp: Date.now(),
  };
}