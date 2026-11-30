# Atlas Phase 11 Feedback Plan

**Version:** 1.0  
**Date:** 2026-11-22  
**Status:** DRAFT - For Implementation

---

## 1. Feedback Collection Strategy

### 1.1 Dual-Channel Approach

| Channel | Type | Timing | Purpose |
|---|---|---|---|
| **In-Context Widget** | Behavioral + Qualitative | Continuous | Capture friction at moment of occurrence |
| **Structured Questionnaires** | Self-Reported | Week 1 & Final | Measure satisfaction, perceived value, intent |

### 1.2 Feedback Widget Specification

#### UI Component: `apps/web/src/components/feedback/FeedbackWidget.tsx`

```typescript
// Trigger conditions
const TRIGGERS = {
  // Proactive triggers (auto-open after condition)
  after_failed_execution: { 
    condition: (ctx) => ctx.consecutiveFailures >= 3,
    delayMs: 2000 
  },
  after_lesson_complete: { 
    condition: (ctx) => ctx.lessonJustCompleted,
    delayMs: 3000 
  },
  on_error_boundary: { 
    condition: (ctx) => ctx.errorCaught,
    delayMs: 1000 
  },
  
  // Always available (floating button)
  floating_button: { always: true }
};
```

#### Widget Fields
```typescript
interface FeedbackSubmission {
  // Required
  rating: 1 | 2 | 3 | 4 | 5;
  category: 'confusing' | 'broken' | 'missing' | 'suggestion' | 'praise' | 'other';
  
  // Optional
  text?: string;                    // Free-form (max 2000 chars)
  
  // Auto-attached context
  context_type: 'lesson' | 'exercise' | 'general' | 'onboarding' | 'week1' | 'final';
  context_id?: string;              // lesson_id, exercise_id, assessment_id
  page_url: string;
  user_agent: string;
  
  // Metadata (server-attached)
  user_id: string;                  // From auth
  cohort_id?: string;               // From pilot_participants
  timestamp: string;                // Server timestamp
}
```

#### Widget Behavior
- **Floating action button** bottom-right on lesson/exercise/dashboard pages
- **Auto-prompt** after 3 consecutive code execution failures (dismissible)
- **Auto-prompt** after lesson completion (once per lesson, dismissible)
- **Auto-prompt** on error boundary catch (once per session)
- **Persistence**: Dismissed prompts don't reappear for 24h (localStorage)
- **Accessibility**: Keyboard accessible, ARIA labels, focus management

---

## 2. Questionnaire Instruments

### 2.1 Week 1 Questionnaire (Day 7)

**Delivery:** In-app modal + email link (redundant)
**Target:** All active participants
**Questions:**

| # | Question | Type | Analytics Event |
|---|---|---|---|
| 1 | Was onboarding understandable? | 1-5 Likert + optional text | `feedback_submitted` (context: week1) |
| 2 | Could you find the learning content you wanted? | 1-5 Likert + optional text | `feedback_submitted` |
| 3 | Were the lesson instructions clear? | 1-5 Likert + optional text | `feedback_submitted` |
| 4 | Did the coding environment work reliably? | 1-5 Likert + optional text | `feedback_submitted` |
| 5 | What was the most confusing part? | Open text (required) | `feedback_submitted` |
| 6 | What did you find most useful? | Open text (required) | `feedback_submitted` |

### 2.2 Final Questionnaire (Day 14)

**Delivery:** In-app modal + email link
**Target:** All participants (including those who dropped off - send email)
**Questions:**

| # | Question | Type | Analytics Event |
|---|---|---|---|
| 1 | Did Atlas help you practice actual engineering skills? | 1-5 Likert + optional text | `feedback_submitted` (context: final) |
| 2 | Did your ability to debug code improve? | 1-5 Likert + optional text | `feedback_submitted` |
| 3 | Which feature provided the most value? | Select: [Lessons, Exercises, Debugging Challenges, Projects, Dashboard, AI Help, Other] + text | `feedback_submitted` |
| 4 | Which feature frustrated you most? | Select: [Navigation, Coding Environment, Instructions, Errors, Performance, Other] + text | `feedback_submitted` |
| 5 | What prevented you from continuing? | Open text | `feedback_submitted` |
| 6 | Would you continue using Atlas? | Yes / No / Maybe + optional text | `feedback_submitted` |
| 7 | Would you recommend it to another engineering student? | 0-10 (NPS) | `feedback_submitted` |
| 8 | What is the single most important improvement Atlas needs? | Open text (required) | `feedback_submitted` |

### 2.3 Optional Exit Interview (Day 14-15)

**Format:** 15-min video call (audio recorded with consent)
**Questions:**
1. "Walk me through a moment you felt stuck this week"
2. "What would make you come back tomorrow?"
3. "If you could change one thing about Atlas, what would it be?"
4. "How does Atlas compare to other learning tools you've used?"

---

## 3. Database Schema (Shared with Analytics)

```sql
-- Already defined in analytics specification migration
-- learner_feedback table with:
-- context_type CHECK ('lesson', 'exercise', 'general', 'onboarding', 'week1', 'final')
-- rating 1-5, category, feedback_text, metadata JSONB
-- RLS: users manage own; admins/instructors read cohort
```

---

## 4. API Endpoints

### 4.1 Submit Feedback
```
POST /api/feedback
Content-Type: application/json
Authorization: Bearer <token>

{
  "rating": 4,
  "category": "suggestion",
  "text": "The error messages could be clearer",
  "context_type": "exercise",
  "context_id": "exercise-uuid"
}

Response: 201 { "id": "uuid", "created_at": "..." }
```

### 4.2 Get Feedback (Admin/Instructor)
```
GET /api/admin/pilot/feedback?cohort_id=<uuid>&context_type=final
Authorization: Bearer <admin_token>

Response: 200 { "feedback": [...] }
```

### 4.3 Get Feedback Summary (Admin)
```
GET /api/admin/pilot/feedback/summary?cohort_id=<uuid>
Response: 200 {
  "by_context": { "week1": 8, "final": 7, "exercise": 23 },
  "by_category": { "confusing": 12, "broken": 5, "suggestion": 18 },
  "avg_rating": 3.7,
  "nps": 25
}
```

---

## 5. Implementation Tasks

### 5.1 Frontend Components
- [ ] `FeedbackWidget.tsx` - Floating button + modal form
- [ ] `Week1Questionnaire.tsx` - 6-question modal
- [ ] `FinalQuestionnaire.tsx` - 8-question modal
- [ ] `FeedbackTriggerProvider.tsx` - Context for trigger logic
- [ ] `useFeedback()` hook - Submit function + local state

### 5.2 Backend
- [ ] `POST /api/feedback/route.ts` - Validation + insert
- [ ] `GET /api/admin/pilot/feedback/route.ts` - Admin read
- [ ] `GET /api/admin/pilot/feedback/summary/route.ts` - Aggregates

### 5.3 Integration Points
- [ ] Add `FeedbackWidget` to lesson page layout
- [ ] Add `FeedbackWidget` to exercise page layout
- [ ] Add `FeedbackWidget` to dashboard
- [ ] Add `FeedbackWidget` to onboarding pages
- [ ] Trigger Week 1 questionnaire on Day 7 (cron or login check)
- [ ] Trigger Final questionnaire on Day 14
- [ ] Track `feedback_submitted` analytics event on submit

### 5.4 Trigger Logic
```typescript
// In FeedbackTriggerProvider
const checkTriggers = () => {
  const now = Date.now();
  const dismissed = JSON.parse(localStorage.getItem('feedback_dismissed') || '{}');
  
  // After 3 failed executions
  if (consecutiveFailures >= 3 && !dismissed.after_failed_execution) {
    showPrompt('after_failed_execution');
  }
  
  // After lesson complete (once per lesson)
  if (lessonJustCompleted && !dismissed[`lesson_${lessonId}`]) {
    showPrompt('after_lesson_complete');
  }
  
  // Day 7 check (Week 1 questionnaire)
  if (daysSinceOnboarding === 7 && !dismissed.week1_questionnaire) {
    showQuestionnaire('week1');
  }
  
  // Day 14 check (Final questionnaire)
  if (daysSinceOnboarding === 14 && !dismissed.final_questionnaire) {
    showQuestionnaire('final');
  }
};
```

---

## 6. Data Analysis Plan

### 6.1 Quantitative Analysis
- **Rating distributions** by context_type (lesson vs exercise vs week1 vs final)
- **Category frequencies** (confusing, broken, missing, suggestion, praise)
- **NPS calculation** from final questionnaire Q7
- **Correlation**: Low ratings → high error rates in same context

### 6.2 Qualitative Analysis
- **Thematic coding** of open-text responses
- **Priority matrix**: Frequency × Severity (from category)
- **Journey mapping**: Feedback clustered by user journey stage

### 6.3 Reporting
- **Week 1 Summary** (Day 8): Quick wins for Week 2
- **Final Report** (Day 15): Complete thematic analysis + priorities

---

## 7. Privacy & Consent

- Feedback linked to `user_id` (UUID only) + `cohort_id`
- No PII in feedback text (participants instructed not to include)
- Export anonymizes `user_id` → `participant_N`
- Right to withdraw: DELETE `/api/feedback/:id` (own feedback)
- Retention: 30 days post-pilot, then purge

---

## 8. Success Metrics for Feedback System

| Metric | Target |
|---|---|
| Feedback widget visibility | 100% of lesson/exercise pages |
| Week 1 questionnaire response rate | ≥ 70% of active participants |
| Final questionnaire response rate | ≥ 70% of all enrolled |
| In-context feedback submissions | ≥ 2 per participant (avg) |
| Feedback → actionable issue conversion | Track & report |

---

*This plan integrates with the Analytics Specification (event_type: `feedback_submitted`) and Measurement Framework (F-category metrics). Ready for implementation alongside P0 database migration.*