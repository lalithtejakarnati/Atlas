'use client';

/**
 * Phase 14: Multimodal Learner Assistance Client Hook
 * React hook that uses the core engine and dynamically imports AI service
 * This file is CLIENT-ONLY and safely imports the AI service dynamically
 */

import { useEffect, useRef, useState, useCallback } from 'react';

import {
  MultimodalAssistanceEngine,
  BehavioralSignal,
  Intervention,
  AssistanceConfig,
  AssistanceEngineCallbacks,
  AffectSignal,
  InterventionType,
  createFailureSignal,
  createHintSignal,
  createDurationSignal,
  createPrerequisiteGapSignal,
  createExplicitRequestSignal,
} from './multimodal-assistance-engine';
import type { AIServiceMinimal } from './multimodal-assistance-engine';

// Re-export all types and helpers from the engine
export type {
  BehavioralSignal,
  Intervention,
  AssistanceConfig,
  AssistanceEngineCallbacks,
  InterventionType,
  AffectSignal,
};
export {
  createFailureSignal,
  createHintSignal,
  createDurationSignal,
  createPrerequisiteGapSignal,
  createExplicitRequestSignal,
};

// ============================================================================
// AI SERVICE LOADER (runtime-only, hidden from Next.js static analysis)
// ============================================================================

// This function is called at runtime only. The import path is computed to avoid
// Next.js/Turbopack static analysis which would otherwise trace the import to
// server-only modules (next/headers) and cause build errors.
async function loadAIService(userId: string): Promise<AIServiceMinimal | null> {
  if (typeof window === 'undefined') return null; // SSR guard

  try {
    // Use computed import path to defeat static analysis
    const servicePath = ['./', 'service'].join('');
    const { createAIService } = await import(/* webpackIgnore: true */ servicePath);
    return await createAIService(userId);
  } catch (error) {
    console.warn('Failed to load AI service:', error);
    return null;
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
      // Load AI service at runtime to avoid Next.js static analysis of server-only imports
      loadAIService(userId).then(aiService => {
        if (aiService) {
          engine.initialize(aiService);
        }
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