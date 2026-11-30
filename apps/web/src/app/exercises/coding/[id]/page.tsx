/**
 * Phase 14: Coding Exercise Page with Voice & Expression Analysis
 * Test page for E2E testing of VoiceConversation, ExpressionAnalysisPanel, and Multimodal Assistance components
 */

'use client';

import dynamic from 'next/dynamic';
import { useState, useEffect, useCallback, useMemo } from 'react';

import { ExpressionAnalysisPanel } from '@/components/ai/ExpressionAnalysisPanel';
import { VoiceConversation } from '@/components/ai/VoiceConversation';
import { ExpressionAnalysisService } from '@/lib/ai/expression-service';

// Dynamically import the multimodal assistance wrapper to avoid bundling server-only modules (next/headers)
// This prevents the build error: "You're importing a module that depends on next/headers"
const MultimodalAssistanceWrapper = dynamic(
  () => import('@/components/ai/MultimodalAssistanceWrapper').then(m => m.MultimodalAssistanceWrapper),
  { ssr: false, loading: () => null }
);

// Extend Window interface for E2E test access
declare global {
  interface Window {
    ExpressionAnalysisService: typeof ExpressionAnalysisService;
  }
}

// Expose service on window for E2E test access
if (typeof window !== 'undefined') {
  window.ExpressionAnalysisService = ExpressionAnalysisService;
}

export default function CodingExercisePage() {
  const [sessionId] = useState('test-session-1');
  const [userId] = useState('test-user-1');
  const [teachingSessionId] = useState('test-teaching-1');

  // Enable mock mode for E2E testing (runs on client side after hydration)
  useEffect(() => {
    const isTestMode = window.location.search.includes('testMode=true');
    console.log('[TestPage] testMode:', isTestMode, 'window.ExpressionAnalysisService:', typeof window.ExpressionAnalysisService);
    if (isTestMode && window.ExpressionAnalysisService) {
      console.log('[TestPage] Enabling mock mode');
      ExpressionAnalysisService.enableMockMode(true);
      console.log('[TestPage] Mock mode enabled:', ExpressionAnalysisService.isMockMode());
    }
  }, []);

  const isTestMode = window.location.search.includes('testMode=true');

  const handleVoiceConsentChange = (consentGiven: boolean, log: any) => {
    console.log('Voice consent changed:', consentGiven, log);
  };

  const handleExpressionConsentChange = (consentGiven: boolean, log: any) => {
    console.log('Expression consent changed:', consentGiven, log);
  };

  const handleExpressionSignal = (signal: any) => {
    console.log('Expression signal:', signal);
  };

  const handleError = (error: Error) => {
    console.error('Error:', error);
  };

  const handleBehavioralSignal = useCallback((detail: {
    type: 'repeated_failures' | 'repeated_hints' | 'long_duration' | 'prerequisite_gap' | 'explicit_request';
    severity?: 'low' | 'medium' | 'high';
    exerciseId?: string;
    lessonId?: string;
    count?: number;
    durationMs?: number;
    prerequisiteId?: string;
    message?: string;
  }) => {
    console.log('Behavioral signal received:', detail);
  }, []);

  const handleExpressionSignalEvent = useCallback((detail: {
    attention?: number;
    engagement?: number;
    confusion?: number;
    frustration?: number;
    satisfaction?: number;
    quality?: number;
  }) => {
    console.log('Expression signal event received:', detail);
  }, []);

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <header className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Coding Exercise</h1>
          <p className="mt-2 text-gray-600">Test page for Phase 14 Voice & Expression Analysis components</p>
        </header>

        {/* Multimodal Assistance UI Wrapper - dynamically loaded to avoid server-only imports */}
        <MultimodalAssistanceWrapper
          userId={userId}
          sessionId={sessionId}
          teachingSessionId={teachingSessionId}
          testMode={isTestMode}
          onBehavioralSignal={handleBehavioralSignal}
          onExpressionSignal={handleExpressionSignalEvent}
        />

        <div className="grid lg:grid-cols-2 gap-8">
          {/* Voice Conversation Panel */}
          <section>
            <h2 className="text-xl font-semibold text-gray-900 mb-4">Voice Conversation</h2>
            <VoiceConversation
              sessionId={sessionId}
              userId={userId}
              teachingSessionId={teachingSessionId}
              onConsentChange={handleVoiceConsentChange}
              onError={handleError}
              autoStart={false}
            />
          </section>

          {/* Expression Analysis Panel */}
          <section>
            <h2 className="text-xl font-semibold text-gray-900 mb-4">Expression Analysis</h2>
            <ExpressionAnalysisPanel
              sessionId={sessionId}
              userId={userId}
              teachingSessionId={teachingSessionId}
              onSignal={handleExpressionSignal}
              onConsentChange={handleExpressionConsentChange}
              onError={handleError}
              autoStart={false}
            />
          </section>
        </div>
      </div>
    </div>
  );
}