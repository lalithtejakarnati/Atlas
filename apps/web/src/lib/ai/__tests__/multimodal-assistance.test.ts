/**
 * Phase 14: Multimodal Assistance Engine Unit Tests
 * Tests for behavioral signal processing, expression signal fusion, and intervention generation
 *
 * Module under test: @/lib/ai/multimodal-assistance
 * Existing test files in same directory: voice-service.test.ts, expression-service.test.ts, ai.integration.test.ts, personalization.test.ts, prompts.test.ts, safety.test.ts
 * User instruction: Complete Phase 14 implementation with comprehensive testing
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

import { useMultimodalAssistance } from '@/lib/ai/multimodal-assistance-client';
import {
  MultimodalAssistanceEngine,
  BehavioralSignal,
  Intervention,
  InterventionType,
  AssistanceConfig,
  createFailureSignal,
  createHintSignal,
  createDurationSignal,
  createPrerequisiteGapSignal,
  createExplicitRequestSignal,
} from '@/lib/ai/multimodal-assistance-engine';
import { AffectSignal } from '@/lib/ai/types';

describe('MultimodalAssistanceEngine', () => {
  let engine: MultimodalAssistanceEngine;
  const userId = 'user-123';
  const sessionId = 'session-456';
  const teachingSessionId = 'teaching-789';

  const mockCallbacks = {
    onIntervention: vi.fn(),
    onInterventionDismissed: vi.fn(),
    onInterventionAccepted: vi.fn(),
    onError: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    engine = new MultimodalAssistanceEngine(
      userId,
      sessionId,
      {
        expressionWeight: 0.3,
        behavioralThreshold: 'medium',
        maxInterventionsPerSession: 5,
        testMode: true,
      },
      mockCallbacks,
      teachingSessionId
    );
  });

  afterEach(() => {
    engine.dispose();
  });

  describe('Behavioral Signal Processing', () => {
    it('should process repeated failure signals (>= 3 attempts triggers worked example)', () => {
      const signal = createFailureSignal('exercise-1', 3);

      engine.addBehavioralSignal(signal);

      const interventions = engine.getActiveInterventions();
      expect(interventions.length).toBeGreaterThan(0);

      // Should offer worked example after 3+ failed attempts
      const workedExampleIntervention = interventions.find(i => i.type === 'offer_worked_example');
      expect(workedExampleIntervention).toBeDefined();
      expect(workedExampleIntervention?.actionLabel).toBe('Show Worked Example');
    });

    it('should process repeated failure signals (>= 2 attempts triggers hint)', () => {
      const signal = createFailureSignal('exercise-1', 2);

      engine.addBehavioralSignal(signal);

      const interventions = engine.getActiveInterventions();
      const hintIntervention = interventions.find(i => i.type === 'offer_hint');
      expect(hintIntervention).toBeDefined();
      expect(hintIntervention?.actionLabel).toBe('Get Hint');
    });

    it('should process repeated hint signals (need 2+ hint signals)', () => {
      // Need TWO hint signals to trigger explanation/format change
      engine.addBehavioralSignal(createHintSignal('exercise-1', 1));
      engine.addBehavioralSignal(createHintSignal('exercise-1', 2));

      const interventions = engine.getActiveInterventions();
      const explanationIntervention = interventions.find(i => i.type === 'offer_explanation');
      expect(explanationIntervention).toBeDefined();
      expect(explanationIntervention?.actionLabel).toBe('Get Explanation');
    });

    it('should process long duration signals (> 1800s triggers break)', () => {
      const signal = createDurationSignal('exercise-1', 'exercise', 1801); // > 30 minutes

      engine.addBehavioralSignal(signal);

      const interventions = engine.getActiveInterventions();
      const breakIntervention = interventions.find(i => i.type === 'suggest_break');
      expect(breakIntervention).toBeDefined();
      expect(breakIntervention?.actionLabel).toBe('Take a Break');
    });

    it('should process long duration signals (> 600s triggers assistance offer)', () => {
      const signal = createDurationSignal('exercise-1', 'exercise', 900); // 15 minutes

      engine.addBehavioralSignal(signal);

      const interventions = engine.getActiveInterventions();
      const assistanceIntervention = interventions.find(i => i.type === 'ask_assistance');
      expect(assistanceIntervention).toBeDefined();
      expect(assistanceIntervention?.actionLabel).toBe('Get Help');
    });

    it('should process prerequisite gap signals', () => {
      const signal = createPrerequisiteGapSignal('lesson-1', ['prereq-1']);

      engine.addBehavioralSignal(signal);

      const interventions = engine.getActiveInterventions();
      const prereqIntervention = interventions.find(i => i.type === 'suggest_prerequisite');
      expect(prereqIntervention).toBeDefined();
      expect(prereqIntervention?.actionLabel).toBe('Review Prerequisite');
    });

    it('should process explicit request signals', () => {
      const signal = createExplicitRequestSignal('I need help', 'exercise-1', 'exercise');

      engine.addBehavioralSignal(signal);

      const interventions = engine.getActiveInterventions();
      const assistanceIntervention = interventions.find(i => i.type === 'ask_assistance');
      expect(assistanceIntervention).toBeDefined();
      expect(assistanceIntervention?.priority).toBe(10); // Highest priority
    });

    it('should not generate interventions for low-severity signals when threshold is high', () => {
      const highThresholdEngine = new MultimodalAssistanceEngine(
        userId,
        sessionId,
        { behavioralThreshold: 'high' },
        mockCallbacks
      );

      const signal = createFailureSignal('exercise-1', 1, 'low');
      highThresholdEngine.addBehavioralSignal(signal);

      const interventions = highThresholdEngine.getActiveInterventions();
      expect(interventions.length).toBe(0);

      highThresholdEngine.dispose();
    });

    it('should respect max interventions per session', async () => {
      const limitedEngine = new MultimodalAssistanceEngine(
        userId,
        sessionId,
        { maxInterventionsPerSession: 2, testMode: true },
        mockCallbacks
      );

      // Add multiple signals to trigger multiple interventions
      limitedEngine.addBehavioralSignal(createFailureSignal('exercise-1', 5));
      limitedEngine.addBehavioralSignal(createFailureSignal('exercise-2', 5));
      limitedEngine.addBehavioralSignal(createFailureSignal('exercise-3', 5));

      const interventions = limitedEngine.getActiveInterventions();
      expect(interventions.length).toBeLessThanOrEqual(2);

      limitedEngine.dispose();
    });
  });

  describe('Expression Signal Fusion', () => {
    it('should fuse expression signals with behavioral signals', () => {
      engine.addBehavioralSignal(createFailureSignal('exercise-1', 3));
      engine.updateExpressionSignal({
        attention: 0.3,
        engagement: 0.3,
        confusion: 0.8,
        frustration: 0.7,
        satisfaction: 0.2,
        quality: 0.9,
        timestamp: Date.now(),
      });

      const interventions = engine.getActiveInterventions();
      expect(interventions.length).toBeGreaterThan(0);
    });

    it('should weight expression signals by configured weight', async () => {
      const highWeightEngine = new MultimodalAssistanceEngine(
        userId,
        sessionId,
        { expressionWeight: 0.8, behavioralThreshold: 'low', testMode: true },
        mockCallbacks
      );

      const lowWeightEngine = new MultimodalAssistanceEngine(
        userId,
        sessionId,
        { expressionWeight: 0.1, behavioralThreshold: 'low', testMode: true },
        mockCallbacks
      );

      // Same behavioral signal
      highWeightEngine.addBehavioralSignal(createFailureSignal('exercise-1', 1));
      lowWeightEngine.addBehavioralSignal(createFailureSignal('exercise-1', 1));

      // Same high confusion expression signal
      const highConfusionSignal: AffectSignal = {
        attention: 0.3,
        engagement: 0.3,
        confusion: 0.9,
        frustration: 0.8,
        satisfaction: 0.1,
        quality: 0.9,
        timestamp: Date.now(),
      };

      highWeightEngine.updateExpressionSignal(highConfusionSignal);
      lowWeightEngine.updateExpressionSignal(highConfusionSignal);

      const highInterventions = highWeightEngine.getActiveInterventions();
      const lowInterventions = lowWeightEngine.getActiveInterventions();

      const maxPriorityHigh = Math.max(...highInterventions.map(i => i.priority), 0);
      const maxPriorityLow = Math.max(...lowInterventions.map(i => i.priority), 0);

      // High expression weight should result in higher priority interventions
      expect(maxPriorityHigh).toBeGreaterThanOrEqual(maxPriorityLow);

      highWeightEngine.dispose();
      lowWeightEngine.dispose();
    });

    it('should not boost priority significantly for low-quality expression signals', () => {
      // Add a low-severity behavioral signal (1 failure)
      engine.addBehavioralSignal(createFailureSignal('exercise-1', 1));
      // Add low quality expression signal
      engine.updateExpressionSignal({
        attention: 0.3,
        engagement: 0.3,
        confusion: 0.9,
        frustration: 0.8,
        satisfaction: 0.1,
        quality: 0.2, // Low quality - should be ignored
        timestamp: Date.now(),
      });

      const interventions = engine.getActiveInterventions();

      // With only 1 failure (low severity), the behavioral signal alone shouldn't trigger
      // And low quality expression shouldn't boost it
      const highPriority = interventions.filter(i => i.priority > 4);
      expect(highPriority.length).toBe(0);
    });
  });

  describe('Intervention Generation', () => {
    it('should generate offer_hint intervention for 2 failures', () => {
      engine.addBehavioralSignal(createFailureSignal('exercise-1', 2));

      const interventions = engine.getActiveInterventions();
      const hint = interventions.find(i => i.type === 'offer_hint');

      expect(hint).toBeDefined();
      expect(hint?.actionLabel).toBe('Get Hint');
      expect(hint?.dismissible).toBe(true);
    });

    it('should generate offer_worked_example intervention for 3+ failures', () => {
      engine.addBehavioralSignal(createFailureSignal('exercise-1', 4));

      const interventions = engine.getActiveInterventions();
      const workedExample = interventions.find(i => i.type === 'offer_worked_example');

      expect(workedExample).toBeDefined();
      expect(workedExample?.actionLabel).toBe('Show Worked Example');
    });

    it('should generate offer_explanation intervention for 2+ hints', () => {
      engine.addBehavioralSignal(createHintSignal('exercise-1', 1));
      engine.addBehavioralSignal(createHintSignal('exercise-1', 2));

      const interventions = engine.getActiveInterventions();
      const explanation = interventions.find(i => i.type === 'offer_explanation');

      expect(explanation).toBeDefined();
      expect(explanation?.actionLabel).toBe('Get Explanation');
    });

    it('should generate change_format intervention for 2+ hints', () => {
      engine.addBehavioralSignal(createHintSignal('exercise-1', 1));
      engine.addBehavioralSignal(createHintSignal('exercise-1', 2));

      const interventions = engine.getActiveInterventions();
      const formatChange = interventions.find(i => i.type === 'change_format');

      expect(formatChange).toBeDefined();
      expect(formatChange?.actionLabel).toBe('Change Format');
    });

    it('should generate suggest_prerequisite intervention', () => {
      engine.addBehavioralSignal(createPrerequisiteGapSignal('lesson-1', ['prereq-1']));

      const interventions = engine.getActiveInterventions();
      const prereq = interventions.find(i => i.type === 'suggest_prerequisite');

      expect(prereq).toBeDefined();
      expect(prereq?.actionLabel).toBe('Review Prerequisite');
    });

    it('should generate suggest_break intervention for > 1800s duration', () => {
      engine.addBehavioralSignal(createDurationSignal('exercise-1', 'exercise', 1801));

      const interventions = engine.getActiveInterventions();
      const breakSuggestion = interventions.find(i => i.type === 'suggest_break');

      expect(breakSuggestion).toBeDefined();
      expect(breakSuggestion?.actionLabel).toBe('Take a Break');
    });

    it('should generate ask_assistance intervention for > 600s duration', () => {
      engine.addBehavioralSignal(createDurationSignal('exercise-1', 'exercise', 900));

      const interventions = engine.getActiveInterventions();
      const assistance = interventions.find(i => i.type === 'ask_assistance');

      expect(assistance).toBeDefined();
      expect(assistance?.actionLabel).toBe('Get Help');
    });

    it('should generate ask_assistance intervention for explicit request', () => {
      engine.addBehavioralSignal(createExplicitRequestSignal('I need help', 'exercise-1', 'exercise'));

      const interventions = engine.getActiveInterventions();
      const assistance = interventions.find(i => i.type === 'ask_assistance');

      expect(assistance).toBeDefined();
      expect(assistance.actionLabel).toBe('Get Help');
      expect(assistance.priority).toBe(10); // Highest priority
    });
  });

  describe('Intervention Lifecycle', () => {
    it('should accept intervention', async () => {
      engine.addBehavioralSignal(createFailureSignal('exercise-1', 3));

      const interventions = engine.getActiveInterventions();
      const intervention = interventions[0];

      await engine.acceptIntervention(intervention.id);

      expect(mockCallbacks.onInterventionAccepted).toHaveBeenCalledWith(
        expect.objectContaining({ id: intervention.id })
      );
      expect(engine.getActiveInterventions().find(i => i.id === intervention.id)).toBeUndefined();
    });

    it('should dismiss intervention temporarily', () => {
      engine.addBehavioralSignal(createFailureSignal('exercise-1', 3));

      const interventions = engine.getActiveInterventions();
      const intervention = interventions[0];

      engine.dismissIntervention(intervention.id, false);

      expect(mockCallbacks.onInterventionDismissed).toHaveBeenCalledWith(intervention.id);
      // Should still be in history but not active
      expect(engine.getActiveInterventions().find(i => i.id === intervention.id)).toBeUndefined();
      expect(engine.getInterventionHistory().find(i => i.id === intervention.id)).toBeDefined();
    });

    it('should dismiss intervention permanently', () => {
      engine.addBehavioralSignal(createFailureSignal('exercise-1', 3));

      const interventions = engine.getActiveInterventions();
      const intervention = interventions[0];

      engine.dismissIntervention(intervention.id, true);

      expect(mockCallbacks.onInterventionDismissed).toHaveBeenCalledWith(intervention.id);
      expect(engine.getConfig().dismissedInterventions).toContain(intervention.id);
    });
  });

  describe('Configuration', () => {
    it('should respect expressionWeight config', () => {
      const config = engine.getConfig();
      expect(config.expressionWeight).toBe(0.3);
    });

    it('should respect behavioralThreshold config', () => {
      const config = engine.getConfig();
      expect(config.behavioralThreshold).toBe('medium');
    });

    it('should respect maxInterventionsPerSession config', () => {
      const config = engine.getConfig();
      expect(config.maxInterventionsPerSession).toBe(5);
    });

    it('should allow config updates', () => {
      engine.updateConfig({ expressionWeight: 0.5, maxInterventionsPerSession: 3 });

      const config = engine.getConfig();
      expect(config.expressionWeight).toBe(0.5);
      expect(config.maxInterventionsPerSession).toBe(3);
    });
  });

  describe('Signal Helper Functions', () => {
    it('should create failure signal with correct structure', () => {
      const signal = createFailureSignal('exercise-1', 3, 'high');

      expect(signal.type).toBe('repeated_failures');
      expect(signal.severity).toBe('high');
      expect(signal.context.exerciseId).toBe('exercise-1');
      expect(signal.context.attemptCount).toBe(3);
      expect(signal.timestamp).toBeDefined();
    });

    it('should create hint signal with correct structure', () => {
      const signal = createHintSignal('exercise-1', 2, 'medium');

      expect(signal.type).toBe('repeated_hints');
      expect(signal.severity).toBe('medium');
      expect(signal.context.exerciseId).toBe('exercise-1');
      expect(signal.context.hintCount).toBe(2);
    });

    it('should create duration signal with correct structure', () => {
      const signal = createDurationSignal('exercise-1', 'exercise', 1800, 'low');

      expect(signal.type).toBe('long_duration');
      expect(signal.severity).toBe('low');
      expect(signal.context.exerciseId).toBe('exercise-1');
      expect(signal.context.durationSeconds).toBe(1800);
    });

    it('should create prerequisite gap signal with correct structure', () => {
      const signal = createPrerequisiteGapSignal('lesson-1', ['prereq-1', 'prereq-2'], 'high');

      expect(signal.type).toBe('prerequisite_gap');
      expect(signal.severity).toBe('high');
      expect(signal.context.lessonId).toBe('lesson-1');
      expect(signal.context.missingPrerequisites).toEqual(['prereq-1', 'prereq-2']);
    });

    it('should create explicit request signal with correct structure', () => {
      const signal = createExplicitRequestSignal('Help me', 'exercise-1', 'exercise', 'high');

      expect(signal.type).toBe('explicit_request');
      expect(signal.severity).toBe('high');
      expect(signal.context.exerciseId).toBe('exercise-1');
      expect(signal.context.message).toBe('Help me');
    });
  });

  describe('Cleanup', () => {
    it('should dispose resources', () => {
      engine.addBehavioralSignal(createFailureSignal('exercise-1', 3));
      engine.dispose();

      expect(engine.getActiveInterventions()).toEqual([]);
      expect(engine.getInterventionHistory()).toEqual([]);
    });

    it('should clear signals on dispose', () => {
      engine.addBehavioralSignal(createFailureSignal('exercise-1', 3));
      engine.updateExpressionSignal({
        attention: 0.5,
        engagement: 0.5,
        confusion: 0.1,
        frustration: 0.1,
        satisfaction: 0.8,
        quality: 0.9,
        timestamp: Date.now(),
      });

      engine.dispose();

      // After dispose, adding signals should not work (engine is disabled)
      engine.addBehavioralSignal(createFailureSignal('exercise-2', 3));
      expect(engine.getActiveInterventions()).toEqual([]);
    });
  });
});

describe('useMultimodalAssistance Hook', () => {
  it('exports the hook', () => {
    // The hook is tested through component integration tests
    expect(typeof useMultimodalAssistance).toBe('function');
  });
});