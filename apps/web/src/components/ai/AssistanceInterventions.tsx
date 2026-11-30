/**
 * Phase 14: Multimodal Assistance Intervention UI
 * Toast/banner components for displaying assistance suggestions
 */

'use client';

import { Button } from '@atlas/ui';
import { Card, CardContent } from '@atlas/ui';
import {
  Lightbulb,
  Coffee,
  BookOpen,
  RefreshCw,
  HelpCircle,
  X,
  Zap,
  Brain,
  CheckCircle,
} from 'lucide-react';
import { useState, useMemo } from 'react';

import {
  Intervention,
  InterventionType,
  BehavioralSignal,
  useMultimodalAssistance,
  AssistanceConfig,
} from '@/lib/ai/multimodal-assistance-client';
import { AffectSignal } from '@/lib/ai/types';

// Re-export types for consumers
export type { Intervention, BehavioralSignal, AffectSignal };
export type { InterventionType } from '@/lib/ai/multimodal-assistance';

// ============================================================================
// INTERVENTION ICONS & COLORS
// ============================================================================

const INTERVENTION_CONFIG: Record<InterventionType, {
  icon: React.ComponentType<{ size?: number; className?: string }>;
  color: string;
  bgColor: string;
  borderColor: string;
  title: string;
}> = {
  offer_hint: {
    icon: Lightbulb,
    color: 'text-amber-700 dark:text-amber-300',
    bgColor: 'bg-amber-50 dark:bg-amber-900/20',
    borderColor: 'border-amber-200 dark:border-amber-800',
    title: 'Hint Available',
  },
  offer_explanation: {
    icon: BookOpen,
    color: 'text-blue-700 dark:text-blue-300',
    bgColor: 'bg-blue-50 dark:bg-blue-900/20',
    borderColor: 'border-blue-200 dark:border-blue-800',
    title: 'Explanation Offered',
  },
  offer_worked_example: {
    icon: Zap,
    color: 'text-purple-700 dark:text-purple-300',
    bgColor: 'bg-purple-50 dark:bg-purple-900/20',
    borderColor: 'border-purple-200 dark:border-purple-800',
    title: 'Worked Example',
  },
  suggest_prerequisite: {
    icon: Brain,
    color: 'text-indigo-700 dark:text-indigo-300',
    bgColor: 'bg-indigo-50 dark:bg-indigo-900/20',
    borderColor: 'border-indigo-200 dark:border-indigo-800',
    title: 'Prerequisite Review',
  },
  suggest_break: {
    icon: Coffee,
    color: 'text-emerald-700 dark:text-emerald-300',
    bgColor: 'bg-emerald-50 dark:bg-emerald-900/20',
    borderColor: 'border-emerald-200 dark:border-emerald-800',
    title: 'Break Suggested',
  },
  change_format: {
    icon: RefreshCw,
    color: 'text-teal-700 dark:text-teal-300',
    bgColor: 'bg-teal-50 dark:bg-teal-900/20',
    borderColor: 'border-teal-200 dark:border-teal-800',
    title: 'Format Change',
  },
  ask_assistance: {
    icon: HelpCircle,
    color: 'text-orange-700 dark:text-orange-300',
    bgColor: 'bg-orange-50 dark:bg-orange-900/20',
    borderColor: 'border-orange-200 dark:border-orange-800',
    title: 'Assistance Offered',
  },
};

// ============================================================================
// INTERVENTION TOAST (Individual)
// ============================================================================

export interface InterventionToastProps {
  intervention: Intervention;
  onAccept: (id: string) => Promise<void>;
  onDismiss: (id: string, permanently?: boolean) => void;
  isAnimating?: boolean;
}

export function InterventionToast({
  intervention,
  onAccept,
  onDismiss,
  isAnimating = true,
}: InterventionToastProps) {
  const [visible, setVisible] = useState(true);
  const config = INTERVENTION_CONFIG[intervention.type];
  const Icon = config.icon;

  const handleAccept = async () => {
    setVisible(false);
    await onAccept(intervention.id);
  };

  const handleDismiss = (permanently = false) => {
    setVisible(false);
    onDismiss(intervention.id, permanently);
  };

  if (!visible) return null;

  return (
    <div
      className={`intervention-toast ${config.bgColor} ${config.borderColor} border-l-4 rounded-r-lg shadow-lg transition-all duration-300 ${isAnimating ? 'animate-slide-in' : ''}`}
      role="alert"
      aria-live="polite"
      data-intervention-id={intervention.id}
      data-intervention-type={intervention.type}
    >
      <div className="flex items-start gap-3 p-4">
        {/* Icon */}
        <div className={`flex-shrink-0 ${config.color}`}>
          <Icon size={24} aria-hidden="true" />
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h4 className={`font-semibold ${config.color}`}>
                {config.title}
              </h4>
              <p className="text-sm text-muted-foreground mt-1">
                {intervention.message}
              </p>
              <p className="text-xs text-muted-foreground/70 mt-2">
                {intervention.reason}
              </p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => handleDismiss(false)}
              aria-label="Dismiss this suggestion"
              className="flex-shrink-0"
            >
              <X size={16} aria-hidden="true" />
            </Button>
          </div>

          {/* Action Button */}
          <div className="mt-3 flex items-center gap-2">
            <Button
              onClick={handleAccept}
              variant="default"
              size="sm"
              className={`gap-1 ${config.borderColor}`}
            >
              <CheckCircle size={14} aria-hidden="true" />
              {intervention.actionLabel}
            </Button>

            {intervention.dismissible && (
              <Button
                onClick={() => handleDismiss(true)}
                variant="ghost"
                size="sm"
                className="text-xs"
              >
                Don't show again
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Priority indicator */}
      <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-current to-transparent opacity-20" />
    </div>
  );
}

// ============================================================================
// INTERVENTION BANNER (Inline, for lesson header)
// ============================================================================

export interface InterventionBannerProps {
  interventions: Intervention[];
  onAccept: (id: string) => Promise<void>;
  onDismiss: (id: string, permanently?: boolean) => void;
  maxVisible?: number;
  compact?: boolean;
}

export function InterventionBanner({
  interventions,
  onAccept,
  onDismiss,
  maxVisible = 2,
  compact = false,
}: InterventionBannerProps) {
  const visibleInterventions = interventions.slice(0, maxVisible);

  if (visibleInterventions.length === 0) return null;

  return (
    <div className="intervention-banner space-y-2" role="region" aria-label="Assistance suggestions">
      {visibleInterventions.map((intervention) => {
        const config = INTERVENTION_CONFIG[intervention.type];
        const Icon = config.icon;

        return (
          <div
            key={intervention.id}
            className={`intervention-banner-item ${config.bgColor} ${config.borderColor} border rounded-lg transition-all duration-300 animate-slide-down`}
            data-intervention-id={intervention.id}
          >
            <div className={`p-3 ${compact ? 'py-2' : ''}`}>
              <div className="flex items-start gap-3">
                <div className={`flex-shrink-0 ${config.color}`}>
                  <Icon size={compact ? 18 : 20} aria-hidden="true" />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h5 className={`font-medium ${config.color} ${compact ? 'text-sm' : ''}`}>
                        {config.title}
                      </h5>
                      <p className={`text-sm text-muted-foreground mt-0.5 ${compact ? 'text-xs' : ''}`}>
                        {intervention.message}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <Button
                        onClick={() => onAccept(intervention.id)}
                        variant="outline"
                        size={compact ? 'sm' : 'default'}
                        className={`gap-1 ${config.borderColor}`}
                      >
                        <CheckCircle size={14} aria-hidden="true" />
                        {intervention.actionLabel}
                      </Button>
                      <Button
                        variant="ghost"
                        size={compact ? 'sm' : 'default'}
                        onClick={() => onDismiss(intervention.id, false)}
                        aria-label="Dismiss"
                        className="text-muted-foreground hover:text-foreground"
                      >
                        <X size={14} aria-hidden="true" />
                      </Button>
                    </div>
                  </div>

                  {!compact && intervention.reason && (
                    <p className="text-xs text-muted-foreground/70 mt-1">
                      {intervention.reason}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })}

      {interventions.length > maxVisible && (
        <div className="text-center text-sm text-muted-foreground py-2">
          +{interventions.length - maxVisible} more suggestions
        </div>
      )}
    </div>
  );
}

// ============================================================================
// INTERVENTIONS PANEL (Slide-over / Sidebar)
// ============================================================================

export interface InterventionsPanelProps {
  interventions: Intervention[];
  activeInterventions: Intervention[];
  onAccept: (id: string) => Promise<void>;
  onDismiss: (id: string, permanently?: boolean) => void;
  isOpen: boolean;
  onClose: () => void;
  title?: string;
}

export function InterventionsPanel({
  interventions,
  activeInterventions,
  onAccept,
  onDismiss,
  isOpen,
  onClose,
  title = 'Assistance Suggestions',
}: InterventionsPanelProps) {
  const allInterventions = useMemo(
    () => [...activeInterventions, ...interventions.filter(i => !activeInterventions.some(a => a.id === i.id))],
    [activeInterventions, interventions]
  );

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex" role="dialog" aria-modal="true" aria-labelledby="interventions-panel-title">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/30 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Panel */}
      <div className="w-full max-w-md bg-background shadow-xl flex flex-col animate-slide-in-right h-full">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b sticky top-0 bg-background/95 backdrop-blur z-10">
          <h2 id="interventions-panel-title" className="text-lg font-semibold">
            {title}
          </h2>
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Close panel"
          >
            <X size={20} aria-hidden="true" />
          </Button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {allInterventions.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Lightbulb className="mx-auto mb-3 text-muted-foreground/30" size={48} aria-hidden="true" />
              <p className="text-sm">No assistance suggestions at this time</p>
              <p className="text-xs mt-1">
                Suggestions appear based on your learning activity
              </p>
            </div>
          ) : (
            <>
              {activeInterventions.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                    Active Suggestions
                  </h3>
                  {activeInterventions.map((intervention) => (
                    <InterventionPanelItem
                      key={intervention.id}
                      intervention={intervention}
                      onAccept={onAccept}
                      onDismiss={onDismiss}
                      isActive={true}
                    />
                  ))}
                </div>
              )}

              {interventions.filter(i => !activeInterventions.some(a => a.id === i.id)).length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 mt-4">
                    Previous Suggestions
                  </h3>
                  {interventions
                    .filter(i => !activeInterventions.some(a => a.id === i.id))
                    .map((intervention) => (
                      <InterventionPanelItem
                        key={intervention.id}
                        intervention={intervention}
                        onAccept={onAccept}
                        onDismiss={onDismiss}
                        isActive={false}
                      />
                    ))}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t bg-background/50">
          <p className="text-xs text-muted-foreground text-center">
            Suggestions are based on your learning patterns. Expression analysis signals
            are used only as weak supporting evidence.
          </p>
        </div>
      </div>
    </div>
  );
}

interface InterventionPanelItemProps {
  intervention: Intervention;
  onAccept: (id: string) => Promise<void>;
  onDismiss: (id: string, permanently?: boolean) => void;
  isActive: boolean;
}

function InterventionPanelItem({
  intervention,
  onAccept,
  onDismiss,
  isActive,
}: InterventionPanelItemProps) {
  const config = INTERVENTION_CONFIG[intervention.type];
  const Icon = config.icon;

  return (
    <Card
      className={`${config.bgColor} ${config.borderColor} border ${isActive ? 'ring-2' : ''} ${isActive ? config.color.replace('text-', 'ring-') : ''}`}
      data-intervention-id={intervention.id}
    >
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          <div className={`flex-shrink-0 ${config.color}`}>
            <Icon size={22} aria-hidden="true" />
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h4 className={`font-medium ${config.color}`}>
                  {config.title}
                </h4>
                <p className="text-sm text-muted-foreground mt-1">
                  {intervention.message}
                </p>
                <p className="text-xs text-muted-foreground/70 mt-1">
                  {intervention.reason}
                </p>
              </div>
              <span className={`px-2 py-0.5 text-xs rounded-full ${isActive ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'}`}>
                {isActive ? 'Active' : 'Dismissed'}
              </span>
            </div>

            <div className="mt-3 flex items-center gap-2">
              <Button
                onClick={() => onAccept(intervention.id)}
                variant="default"
                size="sm"
                className={`gap-1 ${config.borderColor}`}
                disabled={!isActive}
              >
                <CheckCircle size={14} aria-hidden="true" />
                {intervention.actionLabel}
              </Button>

              {intervention.dismissible && (
                <Button
                  onClick={() => onDismiss(intervention.id, true)}
                  variant="ghost"
                  size="sm"
                  className="text-xs"
                >
                  Don't show again
                </Button>
              )}

              <Button
                variant="ghost"
                size="sm"
                onClick={() => onDismiss(intervention.id, false)}
                aria-label="Dismiss"
                className="ml-auto text-muted-foreground hover:text-foreground"
              >
                <X size={14} aria-hidden="true" />
              </Button>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// ============================================================================
// FLOATING INTERVENTION INDICATOR (Minimal, for lesson header)
// ============================================================================

export interface FloatingInterventionIndicatorProps {
  count: number;
  hasActive: boolean;
  onClick: () => void;
  ariaLabel?: string;
}

export function FloatingInterventionIndicator({
  count,
  hasActive,
  onClick,
  ariaLabel = 'View assistance suggestions',
}: FloatingInterventionIndicatorProps) {
  if (count === 0) return null;

  return (
    <button
      onClick={onClick}
      className={`floating-intervention-indicator relative flex items-center justify-center w-10 h-10 rounded-full shadow-lg transition-all duration-200 hover:scale-105 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 ${hasActive ? 'bg-primary text-primary-foreground animate-pulse-subtle' : 'bg-muted text-muted-foreground'}`}
      aria-label={ariaLabel}
      aria-expanded={false}
    >
      <Lightbulb className="h-5 w-5" aria-hidden="true" />
      <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs font-bold w-5 h-5 rounded-full flex items-center justify-center">
        {count > 9 ? '9+' : count}
      </span>
    </button>
  );
}

// ============================================================================
// HOOK FOR MANAGING INTERVENTIONS STATE
// ============================================================================

export interface UseInterventionsUIReturn {
  // State
  activeInterventions: Intervention[];
  interventionHistory: Intervention[];
  // Actions
  acceptIntervention: (id: string) => Promise<void>;
  dismissIntervention: (id: string, permanently?: boolean) => void;
  // UI State
  isPanelOpen: boolean;
  setIsPanelOpen: (open: boolean) => void;
  // Signal helpers
  addBehavioralSignal: (signal: BehavioralSignal) => void;
  updateExpressionSignal: (signal: AffectSignal | null) => void;
}

export function useInterventionsUI(
  userId: string,
  sessionId: string,
  teachingSessionId?: string,
  config?: Partial<AssistanceConfig>
): UseInterventionsUIReturn {
  const {
    activeInterventions,
    interventionHistory,
    acceptIntervention,
    dismissIntervention,
    addBehavioralSignal,
    updateExpressionSignal,
  } = useMultimodalAssistance({
    userId,
    sessionId,
    teachingSessionId,
    config,
  });

  const [isPanelOpen, setIsPanelOpen] = useState(false);

  return {
    activeInterventions,
    interventionHistory,
    acceptIntervention,
    dismissIntervention,
    isPanelOpen,
    setIsPanelOpen,
    addBehavioralSignal,
    updateExpressionSignal,
  };
}