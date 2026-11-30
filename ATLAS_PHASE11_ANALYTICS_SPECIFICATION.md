# Atlas Phase 11 Analytics Specification

**Version:** 1.0  
**Date:** 2026-11-22  
**Status:** DRAFT - For Implementation

---

## 1. Design Principles

1. **Minimal & Purposeful** - Only events needed for pilot measurement
2. **Privacy by Design** - No PII in events; user_id only; cohort isolation via RLS
3. **Resilient** - Client queues events; server validates; failures don't break learning
4. **Verifiable** - Schema validation server-side; duplicate prevention
5. **Reusable** - Extends existing Supabase infrastructure; no external dependencies

---

## 2. Event Schema

### 2.1 Core Event Structure

```typescript
interface AnalyticsEvent {
  // Required
  event_type: string;                    // From approved event types list
  timestamp: string;                     // ISO 8601, client-generated
  session_id: string;                    // UUID v4, generated per browser session
  
  // Context (auto-attached server-side from auth)
  user_id: string;                       // Supabase auth.uid()
  cohort_id: string | null;              // From pilot_participants, if enrolled
  
  // Page context (auto-attached client-side)
  page_url: string;                      // window.location.href
  page_path: string;                     // window.location.pathname
  
  // Event-specific payload
  payload: Record<string, unknown>;      // Defined per event_type
  
  // Client metadata (optional)
  client_info?: {
    user_agent: string;
    viewport_width: number;
    viewport_height: number;
    timezone: string;
    language: string;
  };
}
```

### 2.2 Approved Event Types

| Event Type | Category | Payload Schema | Trigger |
|---|---|---|---|
| `pilot_started` | Pilot | `{ cohort_id: string }` | Cohort enrollment |
| `onboarding_started` | Onboarding | `{}` | Onboarding page load |
| `onboarding_step_completed` | Onboarding | `{ step: 'preferences' \| 'tour' \| 'baseline' \| 'first_lesson'; step_index: number; total_steps: number }` | Each onboarding step |
| `onboarding_completed` | Onboarding | `{ duration_seconds: number }` | All steps done |
| `journey_selected` | Navigation | `{ journey_slug: string; journey_name: string }` | Click journey card |
| `lesson_started` | Learning | `{ lesson_id: string; lesson_slug: string; journey_slug: string; course_slug: string }` | Lesson page load |
| `lesson_completed` | Learning | `{ lesson_id: string; duration_seconds: number; prerequisite_met: boolean }` | Mark Complete click |
| `exercise_started` | Exercise | `{ exercise_id: string; exercise_type: 'coding' \| 'sql' \| 'debugging'; lesson_id: string; starter_code_length: number }` | Exercise component mount |
| `exercise_completed` | Exercise | `{ exercise_id: string; tests_passed: boolean; tests_total: number; tests_passed_count: number; duration_seconds: number; hints_used: number; final_code_length: number }` | All tests pass OR submit |
| `code_execution_started` | Execution | `{ exercise_id: string; language: 'python'; code_length: number }` | Run button click |
| `code_execution_succeeded` | Execution | `{ exercise_id: string; language: 'python'; execution_time_ms: number; stdout_length: number }` | Pyodide returns success |
| `code_execution_failed` | Execution | `{ exercise_id: string; language: 'python'; execution_time_ms: number; error_type: 'syntax' \| 'runtime' \| 'timeout'; error_message: string }` | Pyodide returns error |
| `sql_execution_started` | Execution | `{ exercise_id: string; query_length: number }` | Run button click |
| `sql_execution_succeeded` | Execution | `{ exercise_id: string; execution_time_ms: number; row_count: number }` | PGlite returns results |
| `sql_execution_failed` | Execution | `{ exercise_id: string; execution_time_ms: number; error_type: 'syntax' \| 'runtime' \| 'schema'; error_message: string }` | PGlite returns error |
| `hint_requested` | Exercise | `{ exercise_id: string; hint_index: number; hint_type: 'progressive' \| 'solution' }` | Hint button click |
| `project_started` | Project | `{ project_id: string; project_slug: string }` | Project workspace open |
| `project_submitted` | Project | `{ project_id: string; github_url?: string; file_count: number; total_lines: number }` | Submit project |
| `assessment_started` | Assessment | `{ assessment_id: string; assessment_type: 'baseline' \| 'final' \| 'practice' }` | Assessment page load |
| `assessment_submitted` | Assessment | `{ assessment_id: string; score: number; max_score: number; duration_seconds: number }` | Submit assessment |
| `feedback_submitted` | Feedback | `{ context_type: 'lesson' \| 'exercise' \| 'general' \| 'onboarding' \| 'week1' \| 'final'; context_id?: string; rating: number; category?: string; text_length: number }` | Feedback form submit |
| `error_boundary_caught` | Error | `{ error_message: string; error_stack?: string; component_stack?: string; route: string }` | ErrorBoundary.componentDidCatch |
| `session_returned` | Session | `{ days_since_last_session: number }` | First event after 4h inactivity |

---

## 3. Database Schema

### 3.1 Migration: `20261122000000_pilot_analytics.sql`

```sql
-- Pilot Analytics & Feedback Schema
-- Additive migration only - no existing table modifications

-- Pilot cohorts
CREATE TABLE pilot_cohorts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  description TEXT,
  start_date DATE,
  end_date DATE,
  status TEXT CHECK (status IN ('draft', 'active', 'completed', 'archived')) DEFAULT 'draft',
  created_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Participant enrollment
CREATE TABLE pilot_participants (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  cohort_id UUID REFERENCES pilot_cohorts(id) ON DELETE CASCADE,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  enrolled_at TIMESTAMPTZ DEFAULT NOW(),
  baseline_completed BOOLEAN DEFAULT FALSE,
  final_completed BOOLEAN DEFAULT FALSE,
  consent_given BOOLEAN DEFAULT FALSE,
  UNIQUE(cohort_id, user_id)
);

-- Analytics events (immutable append-only)
CREATE TABLE analytics_events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  cohort_id UUID REFERENCES pilot_cohorts(id) ON DELETE SET NULL,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  session_id UUID NOT NULL,
  event_type TEXT NOT NULL,
  payload JSONB DEFAULT '{}',
  page_url TEXT,
  page_path TEXT,
  client_info JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for common queries
CREATE INDEX idx_analytics_cohort_created ON analytics_events(cohort_id, created_at);
CREATE INDEX idx_analytics_user_created ON analytics_events(user_id, created_at);
CREATE INDEX idx_analytics_type_created ON analytics_events(event_type, created_at);
CREATE INDEX idx_analytics_session ON analytics_events(session_id);
CREATE INDEX idx_analytics_event_type ON analytics_events(event_type);

-- Learner feedback
CREATE TABLE learner_feedback (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  cohort_id UUID REFERENCES pilot_cohorts(id) ON DELETE SET NULL,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  context_type TEXT CHECK (context_type IN ('lesson', 'exercise', 'general', 'onboarding', 'week1', 'final')),
  context_id UUID,
  rating INTEGER CHECK (rating BETWEEN 1 AND 5),
  feedback_text TEXT,
  category TEXT CHECK (category IN ('confusing', 'broken', 'missing', 'suggestion', 'praise', 'other')),
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_feedback_cohort ON learner_feedback(cohort_id);
CREATE INDEX idx_feedback_user ON learner_feedback(user_id);
CREATE INDEX idx_feedback_context ON learner_feedback(context_type, context_id);
CREATE INDEX idx_feedback_created ON learner_feedback(created_at);

-- Updated_at trigger
CREATE TRIGGER update_pilot_cohorts_updated_at
  BEFORE UPDATE ON pilot_cohorts
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- RLS Policies
ALTER TABLE pilot_cohorts ENABLE ROW LEVEL SECURITY;
ALTER TABLE pilot_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE analytics_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE learner_feedback ENABLE ROW LEVEL SECURITY;

-- Pilot cohorts: admins manage; participants read own cohort
CREATE POLICY "pilot_cohorts_admin_all" ON pilot_cohorts FOR ALL USING (
  EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin')
);
CREATE POLICY "pilot_cohorts_participant_read" ON pilot_cohorts FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM pilot_participants 
    WHERE pilot_participants.cohort_id = pilot_cohorts.id 
    AND pilot_participants.user_id = auth.uid()
  )
);

-- Participants: users see own; admins see all
CREATE POLICY "pilot_participants_own_select" ON pilot_participants FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "pilot_participants_admin_all" ON pilot_participants FOR ALL USING (
  EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin')
);
CREATE POLICY "pilot_participants_self_enroll" ON pilot_participants FOR INSERT WITH CHECK (
  auth.uid() = user_id
  AND EXISTS (SELECT 1 FROM pilot_cohorts WHERE id = cohort_id AND status = 'active')
);

-- Analytics events: users insert own; users read own; admins read all; instructors read cohort
CREATE POLICY "analytics_events_insert_own" ON analytics_events FOR INSERT WITH CHECK (
  auth.uid() = user_id
  AND (cohort_id IS NULL OR EXISTS (
    SELECT 1 FROM pilot_participants 
    WHERE cohort_id = analytics_events.cohort_id 
    AND user_id = auth.uid()
  ))
);
CREATE POLICY "analytics_events_select_own" ON analytics_events FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "analytics_events_admin_all" ON analytics_events FOR ALL USING (
  EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin')
);
CREATE POLICY "analytics_events_instructor_cohort" ON analytics_events FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM pilot_participants pp
    JOIN profiles p ON p.id = pp.user_id
    WHERE pp.cohort_id = analytics_events.cohort_id
    AND p.id = auth.uid()
    AND p.role IN ('admin', 'instructor')
  )
);

-- Feedback: users manage own; admins read all
CREATE POLICY "learner_feedback_own_all" ON learner_feedback FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "learner_feedback_admin_select" ON learner_feedback FOR SELECT USING (
  EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin')
);
CREATE POLICY "learner_feedback_instructor_cohort" ON learner_feedback FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM pilot_participants pp
    JOIN profiles p ON p.id = pp.user_id
    WHERE pp.cohort_id = learner_feedback.cohort_id
    AND p.id = auth.uid()
    AND p.role IN ('admin', 'instructor')
  )
);
```

---

## 4. Client-Side Implementation

### 4.1 Event Emitter: `apps/web/src/lib/analytics.ts`

```typescript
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

  constructor() {
    this.sessionId = this.generateSessionId();
    this.initOnlineListener();
    this.startPeriodicFlush();
    
    // Flush on page unload
    if (typeof window !== 'undefined') {
      window.addEventListener('beforeunload', () => this.flush());
      window.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') this.flush();
      });
    }
  }

  private generateSessionId(): string {
    // Try to restore from sessionStorage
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

    this.queue.push(queued);

    // Prevent unbounded growth
    if (this.queue.length > this.maxQueueSize) {
      this.queue = this.queue.slice(-this.maxQueueSize);
    }

    // Flush immediately for critical events
    const criticalEvents = ['error_boundary_caught', 'assessment_submitted', 'feedback_submitted'];
    if (criticalEvents.includes(event.event_type)) {
      this.flush();
    }
  }

  async flush() {
    if (this.queue.length === 0 || !this.isOnline) return;

    const batch = this.queue.splice(0, this.flushBatchSize);
    
    try {
      const { error } = await supabase.functions.invoke('analytics-ingest', {
        body: { events: batch },
      });

      if (error) {
        // Re-queue on failure (prepend to maintain order)
        this.queue = [...batch, ...this.queue];
        console.warn('[Analytics] Flush failed, re-queued:', error.message);
      }
    } catch (err) {
      // Network error - re-queue
      this.queue = [...batch, ...this.queue];
      console.warn('[Analytics] Network error, re-queued:', err);
    }
  }

  // Convenience methods for common events
  trackOnboardingStep(step: string, stepIndex: number, totalSteps: number) {
    this.track({ event_type: 'onboarding_step_completed', payload: { step, step_index: stepIndex, total_steps: totalSteps } });
  }

  trackLessonStarted(lessonId: string, lessonSlug: string, journeySlug: string, courseSlug: string) {
    this.track({ event_type: 'lesson_started', payload: { lesson_id: lessonId, lesson_slug: lessonSlug, journey_slug: journeySlug, course_slug: courseSlug } });
  }

  trackLessonCompleted(lessonId: string, durationSeconds: number, prerequisiteMet: boolean) {
    this.track({ event_type: 'lesson_completed', payload: { lesson_id: lessonId, duration_seconds: durationSeconds, prerequisite_met: prerequisiteMet } });
  }

  trackExerciseStarted(exerciseId: string, exerciseType: string, lessonId: string, starterCodeLength: number) {
    this.track({ event_type: 'exercise_started', payload: { exercise_id: exerciseId, exercise_type: exerciseType, lesson_id: lessonId, starter_code_length: starterCodeLength } });
  }

  trackExerciseCompleted(exerciseId: string, testsPassed: boolean, testsTotal: number, testsPassedCount: number, durationSeconds: number, hintsUsed: number, finalCodeLength: number) {
    this.track({ event_type: 'exercise_completed', payload: { exercise_id: exerciseId, tests_passed: testsPassed, tests_total: testsTotal, tests_passed_count: testsPassedCount, duration_seconds: durationSeconds, hints_used: hintsUsed, final_code_length: finalCodeLength } });
  }

  trackCodeExecutionStarted(exerciseId: string, language: string, codeLength: number) {
    this.track({ event_type: 'code_execution_started', payload: { exercise_id: exerciseId, language, code_length: codeLength } });
  }

  trackCodeExecutionSucceeded(exerciseId: string, language: string, executionTimeMs: number, stdoutLength: number) {
    this.track({ event_type: 'code_execution_succeeded', payload: { exercise_id: exerciseId, language, execution_time_ms: executionTimeMs, stdout_length: stdoutLength } });
  }

  trackCodeExecutionFailed(exerciseId: string, language: string, executionTimeMs: number, errorType: string, errorMessage: string) {
    this.track({ event_type: 'code_execution_failed', payload: { exercise_id: exerciseId, language, execution_time_ms: executionTimeMs, error_type: errorType, error_message: errorMessage } });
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
}

// Singleton
export const analytics = new AnalyticsClient();

// React hook for component usage
export function useAnalytics() {
  return analytics;
}

// Auto-track page views (optional - can be enabled per page)
export function trackPageView() {
  analytics.track({ event_type: 'page_view', payload: {} });
}
```

### 4.2 Integration Points

| Location | Events to Track |
|---|---|
| `apps/web/src/app/onboarding/page.tsx` | `onboarding_started`, `onboarding_step_completed`, `onboarding_completed` |
| `apps/web/src/app/learning/page.tsx` | `journey_selected` |
| `apps/web/src/app/learning/[journey]/[course]/[lesson]/page.tsx` | `lesson_started`, `lesson_completed` (via MarkCompleteButton) |
| `apps/web/src/components/coding-exercise/CodingExercise.tsx` | `exercise_started`, `exercise_completed`, `code_execution_started`, `code_execution_succeeded/failed`, `hint_requested` |
| `apps/web/src/components/SQLEditor.tsx` | `sql_execution_started`, `sql_execution_succeeded/failed` |
| `apps/web/src/app/projects/[id]/page.tsx` | `project_started`, `project_submitted` |
| `apps/web/src/app/assessments/[id]/attempt/[attemptId]/page.tsx` | `assessment_started`, `assessment_submitted` |
| `apps/web/src/components/feedback/FeedbackWidget.tsx` | `feedback_submitted` |
| `apps/web/src/components/ErrorBoundary.tsx` | `error_boundary_caught` (in componentDidCatch) |

---

## 5. Server-Side Ingestion API

### 5.1 Edge Function: `supabase/functions/analytics-ingest/index.ts`

```typescript
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

interface IngestRequest {
  events: Array<{
    event_type: string;
    payload: Record<string, unknown>;
    timestamp: string;
    session_id: string;
    page_url: string;
    page_path: string;
    client_info: Record<string, unknown>;
    context_type?: string;
    context_id?: string;
  }>;
}

const ALLOWED_EVENT_TYPES = new Set([
  'pilot_started',
  'onboarding_started',
  'onboarding_step_completed',
  'onboarding_completed',
  'journey_selected',
  'lesson_started',
  'lesson_completed',
  'exercise_started',
  'exercise_completed',
  'code_execution_started',
  'code_execution_succeeded',
  'code_execution_failed',
  'sql_execution_started',
  'sql_execution_succeeded',
  'sql_execution_failed',
  'hint_requested',
  'project_started',
  'project_submitted',
  'assessment_started',
  'assessment_submitted',
  'feedback_submitted',
  'error_boundary_caught',
  'session_returned',
  'page_view',
]);

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), { 
      status: 405, 
      headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
    });
  }

  // Verify auth
  const authHeader = req.headers.get('Authorization');
  if (!authHeader) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), { 
      status: 401, 
      headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
    });
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    { global: { headers: { Authorization: authHeader } } }
  );

  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return new Response(JSON.stringify({ error: 'Invalid token' }), { 
      status: 401, 
      headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
    });
  }

  try {
    const body: IngestRequest = await req.json();
    const { events } = body;

    if (!Array.isArray(events) || events.length === 0) {
      return new Response(JSON.stringify({ error: 'No events provided' }), { 
        status: 400, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      });
    }

    // Validate each event
    const validEvents = [];
    const now = new Date().toISOString();

    for (const event of events) {
      // Validate event type
      if (!ALLOWED_EVENT_TYPES.has(event.event_type)) {
        console.warn('[Analytics Ingest] Rejected unknown event_type:', event.event_type);
        continue;
      }

      // Validate timestamp (not too far in past/future)
      const eventTime = new Date(event.timestamp).getTime();
      const nowTime = new Date(now).getTime();
      if (Math.abs(nowTime - eventTime) > 24 * 60 * 60 * 1000) {
        console.warn('[Analytics Ingest] Rejected event with suspicious timestamp:', event.timestamp);
        continue;
      }

      // Validate required fields
      if (!event.session_id || !event.page_url || !event.page_path) {
        console.warn('[Analytics Ingest] Rejected event missing required fields');
        continue;
      }

      // Check user's cohort membership for cohort_id
      let cohortId: string | null = null;
      if (event.context_type && event.context_id) {
        // Could infer cohort from context, but safer to look up
        const { data: participant } = await supabase
          .from('pilot_participants')
          .select('cohort_id')
          .eq('user_id', user.id)
          .maybeSingle();
        cohortId = participant?.cohort_id || null;
      }

      validEvents.push({
        user_id: user.id,
        cohort_id: cohortId,
        session_id: event.session_id,
        event_type: event.event_type,
        payload: event.payload,
        page_url: event.page_url,
        page_path: event.page_path,
        client_info: event.client_info,
        created_at: event.timestamp, // Use client timestamp for ordering
      });
    }

    if (validEvents.length === 0) {
      return new Response(JSON.stringify({ error: 'No valid events' }), { 
        status: 400, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      });
    }

    // Batch insert
    const { error: insertError } = await supabase
      .from('analytics_events')
      .insert(validEvents);

    if (insertError) {
      console.error('[Analytics Ingest] Insert error:', insertError);
      return new Response(JSON.stringify({ error: 'Failed to store events' }), { 
        status: 500, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      });
    }

    return new Response(JSON.stringify({ 
      success: true, 
      stored: validEvents.length,
      rejected: events.length - validEvents.length 
    }), { 
      status: 200, 
      headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
    });

  } catch (err) {
    console.error('[Analytics Ingest] Unexpected error:', err);
    return new Response(JSON.stringify({ error: 'Internal server error' }), { 
      status: 500, 
      headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
    });
  }
});
```

### 5.2 Alternative: Next.js API Route (if Edge Functions unavailable)

```typescript
// apps/web/src/app/api/analytics/events/route.ts
import { createServerClient } from '@supabase/ssr';
import { NextRequest, NextResponse } from 'next/server';

const ALLOWED_EVENT_TYPES = new Set([/* same as above */]);

export async function POST(request: NextRequest) {
  const supabaseResponse = NextResponse.next({ request: { headers: request.headers } });
  
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() { return request.cookies.getAll(); },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => 
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
      cookieOptions: { name: 'sb-127-auth-token' },
    }
  );

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { events } = await request.json();
    // Same validation & insert logic as Edge Function
    // ...
    return NextResponse.json({ success: true, stored: validEvents.length });
  } catch (err) {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }
}
```

---

## 6. Duplicate Prevention

### 6.1 Client-Side Deduplication
- Each event includes `session_id` + `timestamp` + `event_type` + `payload` hash
- Client maintains in-memory set of recently sent event signatures (5 min TTL)
- Skip tracking if signature exists

### 6.2 Server-Side Deduplication (Optional)
```sql
-- Add unique constraint for critical events
ALTER TABLE analytics_events 
ADD CONSTRAINT unique_assessment_submission 
UNIQUE (user_id, event_type, payload->>'assessment_id', created_at);
-- Note: Only for events where duplicates are impossible (e.g., assessment submit)
```

---

## 7. Resilience Requirements

| Requirement | Implementation |
|---|---|
| **Offline queue** | `sessionStorage` persists queue across reloads; flush on `online` event |
| **Batch flush** | Every 10s + on `beforeunload` + `visibilitychange: hidden` |
| **Max queue size** | 50 events (oldest dropped if exceeded) |
| **Critical event priority** | Immediate flush for: assessment, feedback, error_boundary |
| **Server validation** | Event type allowlist; timestamp sanity; required fields |
| **Graceful degradation** | Failed ingestion → re-queue; never blocks learning UI |
| **No PII in events** | Only `user_id` (UUID); no email, name, code content in payload |

---

## 8. Verification Tests

### 8.1 Unit Tests
```typescript
// apps/web/src/lib/__tests__/analytics.test.ts
import { analytics } from '@/lib/analytics';

describe('AnalyticsClient', () => {
  it('queues events and flushes', async () => {
    // Mock supabase.functions.invoke
    // Verify queue behavior
  });

  it('generates stable session_id per session', () => {
    // sessionStorage persistence
  });

  it('deduplicates critical events', () => {
    // Same signature not sent twice
  });

  it('handles offline gracefully', () => {
    // Queue persists, flushes on online
  });
});
```

### 8.2 Integration Tests
```typescript
// apps/web/e2e/tests/analytics.spec.ts
test('analytics events recorded for lesson completion', async ({ page }) => {
  await signIn(page, USER_A.email, USER_A.password);
  await page.goto('/learning/backend/python-basics/functions');
  await page.click('button:has-text("Mark Complete")');
  await page.waitForLoadState('networkidle');
  
  // Verify event in database
  const events = await page.request.get('/api/analytics/events', {
    params: { event_type: 'lesson_completed', user_id: USER_A.id }
  });
  expect(events.length).toBeGreaterThan(0);
});
```

### 8.3 RLS Verification
```sql
-- Test: User A cannot read User B's events
SET ROLE user_a;
SELECT * FROM analytics_events WHERE user_id = 'user_b_id'; -- Should return 0 rows

-- Test: Admin can read all
SET ROLE admin_user;
SELECT * FROM analytics_events; -- Should return all

-- Test: Instructor can read cohort events
SET ROLE instructor_user;
SELECT * FROM analytics_events WHERE cohort_id = 'cohort_1'; -- Should return cohort events
```

---

## 9. Data Export for Analysis

### 9.1 Admin Export API
```typescript
// apps/web/src/app/api/admin/pilot/export/route.ts
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const cohortId = searchParams.get('cohort_id');
  const format = searchParams.get('format') || 'json'; // json, csv
  
  // Verify admin/instructor access to cohort
  // Export analytics_events + learner_feedback joined with pilot_participants
  // Anonymize user_id -> participant_1, participant_2, etc.
  // Return file download
}
```

### 9.2 Export Schema (Anonymized)
```json
{
  "cohort_id": "uuid",
  "exported_at": "2026-11-22T...",
  "participants": [
    {
      "participant_id": "participant_1",
      "enrolled_at": "...",
      "baseline_score": 3,
      "final_score": 6,
      "lessons_completed": 8,
      "exercises_completed": 5,
      "return_days": 5,
      "feedback_count": 3
    }
  ],
  "events": [
    { "participant_id": "participant_1", "event_type": "lesson_completed", "timestamp": "...", "payload": {...} }
  ],
  "feedback": [
    { "participant_id": "participant_1", "context_type": "final", "rating": 4, "text": "..." }
  ]
}
```

---

## 10. Implementation Checklist

- [ ] Run migration `20261122000000_pilot_analytics.sql`
- [ ] Create `apps/web/src/lib/analytics.ts`
- [ ] Create Edge Function `supabase/functions/analytics-ingest/`
- [ ] Integrate analytics calls in onboarding, lesson, exercise, project, assessment pages
- [ ] Add `trackErrorBoundary` to ErrorBoundary component
- [ ] Create unit tests for analytics client
- [ ] Create integration tests for event flow
- [ ] Verify RLS policies with test users
- [ ] Test offline queue behavior
- [ ] Create admin export API
- [ ] Document event schema for analysts

---

*This specification is ready for implementation. All event types map directly to the Measurement Framework metrics.*