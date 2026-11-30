'use client';

import { useMemo, useEffect } from 'react';

import {
  InterventionToast,
  InterventionBanner,
  InterventionsPanel,
  FloatingInterventionIndicator,
  useInterventionsUI,
  BehavioralSignal,
  Intervention,
  AffectSignal,
} from '@/components/ai/AssistanceInterventions';

interface MultimodalAssistanceWrapperProps {
  userId: string;
  sessionId: string;
  teachingSessionId: string;
  testMode?: boolean;
  onBehavioralSignal?: (detail: {
    type: BehavioralSignal['type'];
    severity?: BehavioralSignal['severity'];
    exerciseId?: string;
    lessonId?: string;
    count?: number;
    durationMs?: number;
    prerequisiteId?: string;
    message?: string;
  }) => void;
  onExpressionSignal?: (detail: Partial<AffectSignal>) => void;
}

export function MultimodalAssistanceWrapper({
  userId,
  sessionId,
  teachingSessionId,
  testMode = false,
  onBehavioralSignal,
  onExpressionSignal,
}: MultimodalAssistanceWrapperProps) {
  const assistanceConfig = useMemo(
    () => (testMode ? { testMode: true } : undefined),
    [testMode]
  );

  const {
    activeInterventions,
    interventionHistory,
    acceptIntervention,
    dismissIntervention,
    isPanelOpen,
    setIsPanelOpen,
    addBehavioralSignal,
    updateExpressionSignal,
  } = useInterventionsUI(userId, sessionId, teachingSessionId, assistanceConfig);

  // Expose signal handlers for parent/test page
  const handleBehavioralSignal = useMemo(
    () => (detail: {
      type: BehavioralSignal['type'];
      severity?: BehavioralSignal['severity'];
      exerciseId?: string;
      lessonId?: string;
      count?: number;
      durationMs?: number;
      prerequisiteId?: string;
      message?: string;
    }) => {
      const signal: BehavioralSignal = {
        type: detail.type,
        severity: detail.severity ?? 'medium',
        context: {
          exerciseId: detail.exerciseId,
          lessonId: detail.lessonId,
          attemptCount: detail.count,
          hintCount: detail.count,
          durationSeconds: detail.durationMs ? detail.durationMs / 1000 : undefined,
          missingPrerequisites: detail.prerequisiteId ? [detail.prerequisiteId] : undefined,
          message: detail.message,
        },
        timestamp: Date.now(),
      };
      addBehavioralSignal(signal);
      onBehavioralSignal?.(detail);
    },
    [addBehavioralSignal, onBehavioralSignal]
  );

  const handleExpressionSignalEvent = useMemo(
    () => (detail: Partial<AffectSignal>) => {
      if (detail && typeof detail.attention === 'number') {
        const signal: AffectSignal = {
          attention: detail.attention ?? 0.5,
          engagement: detail.engagement ?? 0.5,
          confusion: detail.confusion ?? 0,
          frustration: detail.frustration ?? 0,
          satisfaction: detail.satisfaction ?? 0.5,
          quality: detail.quality ?? 0.9,
          timestamp: Date.now(),
          sessionId,
          userId,
          source: 'mock',
        };
        updateExpressionSignal(signal);
        onExpressionSignal?.(detail);
      }
    },
    [updateExpressionSignal, onExpressionSignal, sessionId, userId]
  );

  // Listen for mock events from E2E tests (only in test mode)
  useEffect(() => {
    if (!testMode) return;

    const handleMockBehavioralSignal = (event: CustomEvent) => {
      handleBehavioralSignal(event.detail);
    };

    const handleMockExpressionSignal = (event: CustomEvent) => {
      handleExpressionSignalEvent(event.detail);
    };

    const handleMockClearInterventions = () => {
      // Clear all interventions by calling dismiss on all active ones
      activeInterventions.forEach(intervention => {
        dismissIntervention(intervention.id, false);
      });
    };

    window.addEventListener('mock-behavioral-signal', handleMockBehavioralSignal as EventListener);
    window.addEventListener('mock-expression-signal', handleMockExpressionSignal as EventListener);
    window.addEventListener('mock-clear-interventions', handleMockClearInterventions as EventListener);

    return () => {
      window.removeEventListener('mock-behavioral-signal', handleMockBehavioralSignal as EventListener);
      window.removeEventListener('mock-expression-signal', handleMockExpressionSignal as EventListener);
      window.removeEventListener('mock-clear-interventions', handleMockClearInterventions as EventListener);
    };
  }, [testMode, handleBehavioralSignal, handleExpressionSignalEvent, activeInterventions, dismissIntervention]);

  return (
    <>
      {/* Multimodal Assistance UI - Floating Indicator and Banner in header */}
      <div className="mb-4 flex items-center justify-between">
        <div />
        <div className="flex items-center gap-4">
          <FloatingInterventionIndicator
            count={activeInterventions.length + interventionHistory.length}
            hasActive={activeInterventions.length > 0}
            onClick={() => setIsPanelOpen(true)}
          />
          {/* Intervention Banner - Always show in testMode for E2E testing */}
          <InterventionBanner
            interventions={activeInterventions}
            onAccept={acceptIntervention}
            onDismiss={dismissIntervention}
            maxVisible={2}
            compact={true}
          />
        </div>
      </div>

      {/* Intervention Toasts */}
      <div className="fixed bottom-4 right-4 z-40 flex flex-col gap-2 max-w-sm pointer-events-none" role="region" aria-label="Assistance notifications">
        {activeInterventions.map((intervention) => (
          <div key={intervention.id} className="pointer-events-auto">
            <InterventionToast
              intervention={intervention}
              onAccept={acceptIntervention}
              onDismiss={dismissIntervention}
            />
          </div>
        ))}
      </div>

      {/* Interventions Panel */}
      <InterventionsPanel
        interventions={interventionHistory}
        activeInterventions={activeInterventions}
        onAccept={acceptIntervention}
        onDismiss={dismissIntervention}
        isOpen={isPanelOpen}
        onClose={() => setIsPanelOpen(false)}
      />
    </>
  );
}