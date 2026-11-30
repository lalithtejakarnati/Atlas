'use client';

import { supabase } from '@/lib/supabase';

interface AnalyticsEventInput {
  event_type: string;
  payload?: Record<string, unknown>;
  context_type?: string;
  context_id?: string;
}

interface QueuedEvent extends AnalyticsEventInput {
  timestamp: string;
  session_id: string;
  page_url: string;
  page_path: string;
  client_info: {
    user_agent: string;
    viewport_width: number;
    viewport_height: number;
    timezone: string;
    language: string;
  };
}

class AnalyticsClient {
  private queue: QueuedEvent[] = [];
  private sessionId: string;
  private flushInterval: NodeJS.Timeout | null = null;
  private isOnline = true;
  private maxQueueSize = 50;
  private flushBatchSize = 10;
  private sentSignatures = new Set<string>();
  private signatureTtlMs = 5 * 60 * 1000; // 5 minutes

  constructor() {
    this.sessionId = this.generateSessionId();
    this.initOnlineListener();
    this.startPeriodicFlush();
    this.loadQueueFromStorage();

    // Flush on page unload
    if (typeof window !== 'undefined') {
      window.addEventListener('beforeunload', () => this.flush());
      window.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') this.flush();
      });
    }
  }

  private generateSessionId(): string {
    if (typeof window !== 'undefined') {
      const stored = sessionStorage.getItem('analytics_session_id');
      if (stored) return stored;
      const newId = crypto.randomUUID();
      sessionStorage.setItem('analytics_session_id', newId);
      return newId;
    }
    return crypto.randomUUID();
  }

  private initOnlineListener() {
    if (typeof window === 'undefined') return;
    window.addEventListener('online', () => {
      this.isOnline = true;
      this.flush();
    });
    window.addEventListener('offline', () => {
      this.isOnline = false;
    });
  }

  private startPeriodicFlush() {
    if (typeof window === 'undefined') return;
    this.flushInterval = setInterval(() => this.flush(), 10000); // Every 10s
  }

  private loadQueueFromStorage() {
    if (typeof window === 'undefined') return;
    try {
      const stored = sessionStorage.getItem('analytics_queue');
      if (stored) {
        const parsed = JSON.parse(stored);
        // Only restore events from current session
        if (parsed.session_id === this.sessionId) {
          this.queue = parsed.events || [];
        }
      }
    } catch {
      // Ignore parse errors
    }
  }

  private saveQueueToStorage() {
    if (typeof window === 'undefined') return;
    try {
      sessionStorage.setItem('analytics_queue', JSON.stringify({
        session_id: this.sessionId,
        events: this.queue,
      }));
    } catch {
      // Ignore quota errors
    }
  }

  private generateSignature(event: QueuedEvent): string {
    const payloadStr = JSON.stringify(event.payload || {});
    return `${event.session_id}:${event.event_type}:${event.timestamp}:${payloadStr}`;
  }

  private isDuplicate(event: QueuedEvent): boolean {
    const sig = this.generateSignature(event);
    return this.sentSignatures.has(sig);
  }

  private markSent(event: QueuedEvent) {
    const sig = this.generateSignature(event);
    this.sentSignatures.add(sig);
    // Clean up old signatures periodically
    if (this.sentSignatures.size > 100) {
      // Simple cleanup - in practice we'd use a Map with timestamps
      const arr = Array.from(this.sentSignatures);
      this.sentSignatures = new Set(arr.slice(-50));
    }
  }

  track(event: AnalyticsEventInput) {
    const queued: QueuedEvent = {
      ...event,
      timestamp: new Date().toISOString(),
      session_id: this.sessionId,
      page_url: typeof window !== 'undefined' ? window.location.href : '',
      page_path: typeof window !== 'undefined' ? window.location.pathname : '',
      client_info: {
        user_agent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
        viewport_width: typeof window !== 'undefined' ? window.innerWidth : 0,
        viewport_height: typeof window !== 'undefined' ? window.innerHeight : 0,
        timezone: typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : '',
        language: typeof navigator !== 'undefined' ? navigator.language : '',
      },
      payload: event.payload || {},
    };

    // Deduplication
    if (this.isDuplicate(queued)) {
      return;
    }

    this.queue.push(queued);
    this.markSent(queued);

    // Prevent unbounded growth
    if (this.queue.length > this.maxQueueSize) {
      this.queue = this.queue.slice(-this.maxQueueSize);
    }

    this.saveQueueToStorage();

    // Flush immediately for critical events
    const criticalEvents = ['error_boundary_caught', 'assessment_submitted', 'feedback_submitted'];
    if (criticalEvents.includes(event.event_type)) {
      this.flush();
    }
  }

  async flush() {
    if (this.queue.length === 0 || !this.isOnline) return;
    if (!supabase) return; // Skip if supabase client not available (build time)

    const batch = this.queue.splice(0, this.flushBatchSize);
    this.saveQueueToStorage();

    try {
      const { error } = await supabase.functions.invoke('analytics-ingest', {
        body: { events: batch },
      });

      if (error) {
        // Re-queue on failure (prepend to maintain order)
        this.queue = [...batch, ...this.queue];
        this.saveQueueToStorage();
        console.warn('[Analytics] Flush failed, re-queued:', error.message);
      }
    } catch (err) {
      // Network error - re-queue
      this.queue = [...batch, ...this.queue];
      this.saveQueueToStorage();
      console.warn('[Analytics] Network error, re-queued:', err);
    }
  }

  // Convenience methods for common events
  trackOnboardingStep(step: string, stepIndex: number, totalSteps: number) {
    this.track({ event_type: 'onboarding_step_completed', payload: { step, step_index: stepIndex, total_steps: totalSteps } });
  }

  trackOnboardingCompleted(durationSeconds: number) {
    this.track({ event_type: 'onboarding_completed', payload: { duration_seconds: durationSeconds } });
  }

  trackJourneySelected(journeySlug: string, journeyName: string) {
    this.track({ event_type: 'journey_selected', payload: { journey_slug: journeySlug, journey_name: journeyName } });
  }

  trackLessonStarted(lessonId: string, lessonSlug: string, journeySlug: string, courseSlug: string) {
    this.track({ event_type: 'lesson_started', payload: { lesson_id: lessonId, lesson_slug: lessonSlug, journey_slug: journeySlug, course_slug: courseSlug } });
  }

  trackLessonCompleted(lessonId: string, durationSeconds: number, prerequisiteMet: boolean) {
    this.track({ event_type: 'lesson_completed', payload: { lesson_id: lessonId, duration_seconds: durationSeconds, prerequisite_met: prerequisiteMet } });
  }

  trackExerciseStarted(exerciseId: string, exerciseType: 'coding' | 'sql' | 'debugging', lessonId: string, starterCodeLength: number) {
    this.track({ event_type: 'exercise_started', payload: { exercise_id: exerciseId, exercise_type: exerciseType, lesson_id: lessonId, starter_code_length: starterCodeLength } });
  }

  trackExerciseCompleted(
    exerciseId: string,
    testsPassed: boolean,
    testsTotal: number,
    testsPassedCount: number,
    durationSeconds: number,
    hintsUsed: number,
    finalCodeLength: number
  ) {
    this.track({
      event_type: 'exercise_completed',
      payload: {
        exercise_id: exerciseId,
        tests_passed: testsPassed,
        tests_total: testsTotal,
        tests_passed_count: testsPassedCount,
        duration_seconds: durationSeconds,
        hints_used: hintsUsed,
        final_code_length: finalCodeLength
      }
    });
  }

  trackCodeExecutionStarted(exerciseId: string, language: 'python' | 'sql', codeLength: number) {
    this.track({ event_type: 'code_execution_started', payload: { exercise_id: exerciseId, language, code_length: codeLength } });
  }

  trackCodeExecutionSucceeded(exerciseId: string, language: 'python' | 'sql', executionTimeMs: number, stdoutLength: number) {
    this.track({ event_type: 'code_execution_succeeded', payload: { exercise_id: exerciseId, language, execution_time_ms: executionTimeMs, stdout_length: stdoutLength } });
  }

  trackCodeExecutionFailed(exerciseId: string, language: 'python' | 'sql', executionTimeMs: number, errorType: 'syntax' | 'runtime' | 'timeout', errorMessage: string) {
    this.track({ event_type: 'code_execution_failed', payload: { exercise_id: exerciseId, language, execution_time_ms: executionTimeMs, error_type: errorType, error_message: errorMessage } });
  }

  trackSqlExecutionStarted(exerciseId: string, queryLength: number) {
    this.track({ event_type: 'sql_execution_started', payload: { exercise_id: exerciseId, query_length: queryLength } });
  }

  trackSqlExecutionSucceeded(exerciseId: string, executionTimeMs: number, rowCount: number) {
    this.track({ event_type: 'sql_execution_succeeded', payload: { exercise_id: exerciseId, execution_time_ms: executionTimeMs, row_count: rowCount } });
  }

  trackSqlExecutionFailed(exerciseId: string, executionTimeMs: number, errorType: 'syntax' | 'runtime' | 'schema', errorMessage: string) {
    this.track({ event_type: 'sql_execution_failed', payload: { exercise_id: exerciseId, execution_time_ms: executionTimeMs, error_type: errorType, error_message: errorMessage } });
  }

  trackHintRequested(exerciseId: string, hintIndex: number, hintType: 'progressive' | 'solution') {
    this.track({ event_type: 'hint_requested', payload: { exercise_id: exerciseId, hint_index: hintIndex, hint_type: hintType } });
  }

  trackProjectStarted(projectId: string, projectSlug: string) {
    this.track({ event_type: 'project_started', payload: { project_id: projectId, project_slug: projectSlug } });
  }

  trackProjectSubmitted(projectId: string, githubUrl: string | undefined, fileCount: number, totalLines: number) {
    this.track({ event_type: 'project_submitted', payload: { project_id: projectId, github_url: githubUrl, file_count: fileCount, total_lines: totalLines } });
  }

  trackAssessmentStarted(assessmentId: string, assessmentType: 'baseline' | 'final' | 'practice') {
    this.track({ event_type: 'assessment_started', payload: { assessment_id: assessmentId, assessment_type: assessmentType } });
  }

  trackAssessmentSubmitted(assessmentId: string, score: number, maxScore: number, durationSeconds: number) {
    this.track({ event_type: 'assessment_submitted', payload: { assessment_id: assessmentId, score, max_score: maxScore, duration_seconds: durationSeconds } });
  }

  trackFeedbackSubmitted(contextType: string, contextId: string | undefined, rating: number, category: string | undefined, textLength: number) {
    this.track({ event_type: 'feedback_submitted', payload: { context_type: contextType, context_id: contextId, rating, category, text_length: textLength } });
  }

  trackErrorBoundary(error: Error, componentStack?: string) {
    this.track({
      event_type: 'error_boundary_caught',
      payload: {
        error_message: error.message,
        error_stack: error.stack,
        component_stack: componentStack,
        route: typeof window !== 'undefined' ? window.location.pathname : ''
      }
    });
  }

  trackPageView() {
    this.track({ event_type: 'page_view', payload: {} });
  }

  // ============================================================================
  // PHASE 14: VOICE, CAMERA, EXPRESSION, ASSISTANCE EVENTS
  // ============================================================================

  trackVoiceOpened(contextType: string, contextId: string) {
    this.track({ event_type: 'voice_opened', payload: { context_type: contextType, context_id: contextId } });
  }

  trackVoiceClosed(contextType: string, contextId: string, durationSeconds: number) {
    this.track({ event_type: 'voice_closed', payload: { context_type: contextType, context_id: contextId, duration_seconds: durationSeconds } });
  }

  trackVoiceMicPermissionGranted(provider: 'browser' | 'whisper' | 'auto') {
    this.track({ event_type: 'voice_mic_permission_granted', payload: { provider } });
  }

  trackVoiceMicPermissionDenied() {
    this.track({ event_type: 'voice_mic_permission_denied', payload: {} });
  }

  trackVoiceSTTStarted(exerciseId: string, provider: 'browser' | 'whisper' | 'auto', language: string) {
    this.track({ event_type: 'voice_stt_started', payload: { exercise_id: exerciseId, provider, language } });
  }

  trackVoiceSTTCompleted(exerciseId: string, provider: 'browser' | 'whisper' | 'auto', durationMs: number, transcriptLength: number, confidence?: number) {
    this.track({ event_type: 'voice_stt_completed', payload: { exercise_id: exerciseId, provider, duration_ms: durationMs, transcript_length: transcriptLength, confidence } });
  }

  trackVoiceSTTFailed(exerciseId: string, provider: 'browser' | 'whisper' | 'auto', errorType: 'permission' | 'network' | 'timeout' | 'unsupported', errorMessage: string) {
    this.track({ event_type: 'voice_stt_failed', payload: { exercise_id: exerciseId, provider, error_type: errorType, error_message: errorMessage } });
  }

  trackVoiceTTSStarted(exerciseId: string, provider: 'browser' | 'piper' | 'kokoro' | 'auto', textLength: number, voiceId?: string) {
    this.track({ event_type: 'voice_tts_started', payload: { exercise_id: exerciseId, provider, text_length: textLength, voice_id: voiceId } });
  }

  trackVoiceTTSCompleted(exerciseId: string, provider: 'browser' | 'piper' | 'kokoro' | 'auto', durationMs: number, audioLengthBytes: number) {
    this.track({ event_type: 'voice_tts_completed', payload: { exercise_id: exerciseId, provider, duration_ms: durationMs, audio_length_bytes: audioLengthBytes } });
  }

  trackVoiceTTSFailed(exerciseId: string, provider: 'browser' | 'piper' | 'kokoro' | 'auto', errorType: 'permission' | 'network' | 'unsupported' | 'synthesis', errorMessage: string) {
    this.track({ event_type: 'voice_tts_failed', payload: { exercise_id: exerciseId, provider, error_type: errorType, error_message: errorMessage } });
  }

  trackVoiceConversationTurn(exerciseId: string, turnIndex: number, userTranscriptLength: number, aiResponseLength: number, totalDurationMs: number) {
    this.track({ event_type: 'voice_conversation_turn', payload: { exercise_id: exerciseId, turn_index: turnIndex, user_transcript_length: userTranscriptLength, ai_response_length: aiResponseLength, total_duration_ms: totalDurationMs } });
  }

  trackCameraPermissionGranted(contextType: string, contextId: string) {
    this.track({ event_type: 'camera_permission_granted', payload: { context_type: contextType, context_id: contextId } });
  }

  trackCameraPermissionDenied(contextType: string, contextId: string) {
    this.track({ event_type: 'camera_permission_denied', payload: { context_type: contextType, context_id: contextId } });
  }

  trackExpressionAnalysisStarted(exerciseId: string, model: string) {
    this.track({ event_type: 'expression_analysis_started', payload: { exercise_id: exerciseId, model } });
  }

  trackExpressionAnalysisStopped(exerciseId: string, durationSeconds: number, signalsCaptured: number) {
    this.track({ event_type: 'expression_analysis_stopped', payload: { exercise_id: exerciseId, duration_seconds: durationSeconds, signals_captured: signalsCaptured } });
  }

  trackExpressionSignalCaptured(exerciseId: string, signalType: 'attention' | 'engagement' | 'confusion' | 'frustration' | 'satisfaction', value: number, quality: number) {
    this.track({ event_type: 'expression_signal_captured', payload: { exercise_id: exerciseId, signal_type: signalType, value, quality } });
  }

  trackLearnerAssistanceOffered(exerciseId: string, interventionType: string, reason: string, priority: number) {
    this.track({ event_type: 'learner_assistance_offered', payload: { exercise_id: exerciseId, intervention_type: interventionType, reason, priority } });
  }

  trackLearnerAssistanceAccepted(exerciseId: string, interventionType: string, interventionId: string) {
    this.track({ event_type: 'learner_assistance_accepted', payload: { exercise_id: exerciseId, intervention_type: interventionType, intervention_id: interventionId } });
  }

  trackLearnerAssistanceDismissed(exerciseId: string, interventionType: string, interventionId: string, permanently: boolean) {
    this.track({ event_type: 'learner_assistance_dismissed', payload: { exercise_id: exerciseId, intervention_type: interventionType, intervention_id: interventionId, permanently } });
  }

  trackMultimodalAssistanceConfigChanged(config: Record<string, unknown>) {
    this.track({ event_type: 'multimodal_assistance_config_changed', payload: config });
  }
}

// Singleton
export const analytics = new AnalyticsClient();

// React hook for component usage
export function useAnalytics() {
  return analytics;
}