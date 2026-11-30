# Atlas Phase 9 — Pre-Implementation Audit

**Date:** 2026-11-21  
**Branch:** main  
**Commit:** 9c1123d (Initial commit)  
**Status:** READ-ONLY AUDIT — NO CODE MODIFICATIONS

---

## Executive Summary

This audit evaluates Phase 9 (AI Learning Assistance & Personalization) readiness based on actual repository evidence. **No AI functionality exists in the codebase today** — all references to "AI" are curriculum domain labels (e.g., "AI & ML Engineering" as a learning domain).

### Phase 1–8 Status

| Phase | Scope | Status | Verification |
|-------|-------|--------|--------------|
| 1 | Foundation (Auth, Domains, Curriculum) | ✅ COMPLETE | Migrations applied, RLS enabled |
| 2 | Learning Content (Lessons, Content Blocks) | ✅ COMPLETE | 3 learning paths, 6 courses seeded |
| 3 | Interactive Exercises (Coding, SQL) | ✅ COMPLETE | Pyodide/PGlite client-side execution |
| 4 | Challenges System | ✅ COMPLETE | Challenges with test cases |
| 5 | Progress Tracking | ✅ COMPLETE | Lesson/course progress, prerequisites |
| 6 | Workspaces | ✅ COMPLETE | Multi-language file workspaces |
| 7 | Assessments & Competencies | ✅ COMPLETE | 251 tests pass, rubric engine, competency tracking |
| 8 | Projects & Portfolio | ✅ COMPLETE | 5 seed projects, learner projects, submissions, RLS |

---

## Phase 9 Readiness: **READY WITH PRECONDITIONS**

**Readiness Score: 72/100**

### Methodology
- **Evidence-based**: Only verified code/database/API existence counted
- **No inference**: Claims from reports validated against actual files
- **Deductions**: Missing AI infra (-15), SSR cookie chunking (-8), no provider abstraction (-5)

---

## 1. Current AI Capabilities

### ✅ What Exists
| Capability | Evidence |
|------------|----------|
| **AI & ML Engineering Domain** | `apps/web/src/lib/domains.ts:13-15` — curriculum label only |
| **Client-side Code Execution** | `apps/web/src/lib/execution/pyodide.ts`, `pglite.ts` — Pyodide (Python) + PGlite (SQL) in browser |
| **Assessment Engine** | `apps/web/src/lib/assessment/engine.ts` — Scoring, rubrics, timing, competency updates |
| **Validation Engine** | `apps/web/src/lib/validation.ts` — Code validation (Python/SQL placeholders for client-side) |
| **Learner Profile/Preferences** | `profiles`, `learning_preferences` tables + API routes |

### ❌ What Does NOT Exist
| Capability | Status |
|------------|--------|
| Any LLM provider client (OpenAI, Anthropic, etc.) | **NONE** |
| Any AI assistant/chat component | **NONE** |
| Any prompt templates or system prompts | **NONE** |
| Any AI provider abstraction layer | **NONE** |
| Any secrets/config for AI APIs | **NONE** |
| Any AI safety/guardrails | **NONE** |
| Any usage tracking/cost controls | **NONE** |
| Any server-side AI inference | **NONE** |
| Any conversation/message storage | **NONE** |
| Any recommendation engine | **NONE** |

**Conclusion:** Phase 9 is a **greenfield implementation** — no AI infrastructure to build on.

---

## 2. Learner Context (Available & Verified)

### Database Entities (Actual Tables)
| Table | Key Columns | API Access |
|-------|-------------|------------|
| `profiles` | `id`, `display_name`, `role`, `bio`, `avatar_url` | `/api/profile` |
| `learning_preferences` | `preferred_format`, `session_length`, `learning_pace`, `difficulty`, `portfolio_visibility` | `/api/learning-preferences` |
| `lesson_progress` | `user_id`, `lesson_id`, `completed`, `time_spent`, `start_time`, `end_time` | `/api/progress` |
| `course_progress` | `user_id`, `course_id`, `completed`, `progress`, `lesson_ids` | `/api/progress?course_id=` |
| `assessment_attempts` | `user_id`, `assessment_id`, `score`, `status`, `earned_points` | `/api/assessments/[id]/attempts` |
| `user_competencies` | `user_id`, `competency_id`, `status`, `score`, `evidence_count`, `last_assessed_at` | `/api/users/me/competencies` |
| `user_competency_evidence` | `user_competency_id`, `attempt_id`, `assessment_id`, `score_achieved` | `/api/users/me/competencies/[id]/evidence` |
| `learner_projects` | `user_id`, `project_id`, `status`, `score`, `submission_count`, `current_milestone_id` | `/api/learner-projects` |
| `project_submissions` | `learner_project_id`, `user_id`, `status`, `submission_data`, `github_url`, `score`, `rubric_scores` | `/api/project-submissions` |
| `portfolio_projects` | `user_id`, `project_id`, `title`, `visibility`, `tags`, `featured` | `/api/portfolio` |
| `lesson_prerequisites` | `lesson_id`, `prerequisite_lesson_id` | Enforced in `/api/progress` |

### Curriculum Hierarchy (Seeded)
```
domains (3) → learning_paths (3) → courses (6) → modules → lessons → content_blocks
                    ↓
              technologies (6)
                    ↓
              challenges (coding/SQL/quiz/debugging)
                    ↓
              assessments (formative/summative/practice)
                    ↓
              rubrics → rubric_criteria
                    ↓
              competencies (43 seeded) → competency_evidence mappings
```

### Current Context APIs
| Endpoint | Returns |
|----------|---------|
| `GET /api/progress` | All lesson progress + course progress |
| `GET /api/assessments` | Published assessments with user attempt counts/best scores |
| `GET /api/users/me/competencies` | User competencies with domain, status, score, evidence |
| `GET /api/learner-projects` | User's project instances with status, score, milestones |
| `GET /api/portfolio` | User's portfolio projects with visibility |

---

## 3. Phase 9 Product Scope Evaluation

### A. AI Learning Assistant
| Feature | Feasibility | Notes |
|---------|-------------|-------|
| Learner questions | ✅ Feasible | Requires new conversation API + LLM provider |
| Contextual explanations | ✅ Feasible | Can inject lesson/content block context |
| Concept clarification | ✅ Feasible | Same as above |
| Hints | ✅ Feasible | Must distinguish from solutions (assessment integrity) |
| Debugging guidance | ✅ Feasible | Can access exercise state + execution output |
| Code explanation | ✅ Feasible | Can access user's code from workspace/exercise |
| Learning-resource guidance | ✅ Feasible | Can query `external_resources` table |

### B. Contextual Learning Assistance
| Context Source | Available | Access Method |
|----------------|-----------|---------------|
| Current lesson | ✅ Yes | `lessons` + `content_blocks` via lesson_id |
| Current coding exercise | ✅ Yes | `challenges` + `challenge_tests` + exercise state |
| Current project | ✅ Yes | `learner_projects` + `project_milestones` + `project_files` |
| Learner competency profile | ✅ Yes | `user_competencies` joined with `competencies` |
| Previous mistakes | ✅ Partially | `assessment_answers` with `is_correct=false`, `lesson_progress` |
| Learning history | ✅ Yes | All progress/attempt tables |

### C. Personalization
| Feature | Data Source | Feasibility |
|---------|-------------|-------------|
| Skill/competency profile | `user_competencies` | ✅ Ready |
| Recommended next activities | `lesson_prerequisites`, `course` sequence | ✅ Computable |
| Targeted practice | `user_competencies` low scores | ✅ Computable |
| Weak-area identification | Competency statuses (`needs-practice`, `developing`) | ✅ Ready |
| Adaptive recommendations | Preference + competency + progress | ✅ Buildable |

### D. AI-Assisted Coding Help
| Feature | Current Infrastructure | Gap |
|---------|------------------------|-----|
| Explain errors | Pyodide/PGlite execution output available | Needs LLM to interpret |
| Hints without solutions | Exercise config has hidden test cases | Needs prompt engineering |
| Debugging guidance | Execution output + user code | Needs LLM |
| Explain code behavior | User code in workspace/exercise state | Needs LLM |
| Project guidance | Project requirements + milestones + user files | Needs LLM |

### E. Safety / Learning Integrity
| Risk | Current Mitigation | Phase 9 Requirement |
|------|-------------------|---------------------|
| Answer leakage (assessments) | `assessment_answers` hidden until attempt, solutions sanitized in engine | **Must enforce**: no LLM access to solutions/test cases during active attempts |
| Fabricated curriculum facts | Curriculum in DB (not LLM knowledge) | **Must enforce**: RAG from curriculum tables only |
| Hint vs solution distinction | Not applicable yet | **Must design**: prompt templates with strict boundaries |
| Learner data protection | RLS on all tables | **Must extend**: RLS on new AI tables |
| Authorization | Middleware + RLS | **Must extend**: API auth on AI endpoints |
| Prompt injection | Not applicable yet | **Must implement**: input sanitization, system prompt protection |
| Rate/cost controls | Not applicable yet | **Must implement**: per-user limits, usage tracking |
| Assessment integrity | Attempt status tracking, max attempts | **Must enforce**: block AI during `in_progress` attempts |

### F. AI Provider Architecture
**Current State:** No provider abstraction, no configuration, no secrets.

**Required Architecture:**
```
┌─────────────────────────────────────────────────────────────┐
│                    AI Provider Abstraction                    │
├─────────────────────────────────────────────────────────────┤
│  Interface:                                                  │
│  - complete(prompt: string, options?: CompletionOptions)    │
│  - stream(prompt: string, options?: CompletionOptions)      │
│  - countTokens(text: string): number                        │
│  - getModelInfo(): ModelInfo                                │
├─────────────────────────────────────────────────────────────┤
│  Implementations (pluggable):                                │
│  - OpenAIProvider (GPT-4o, GPT-4o-mini)                     │
│  - AnthropicProvider (Claude 3.5 Sonnet/Haiku)              │
│  - LocalProvider (Ollama, LM Studio - dev only)             │
│  - MockProvider (deterministic for tests)                   │
├─────────────────────────────────────────────────────────────┤
│  Configuration (env):                                        │
│  - AI_PROVIDER=openai|anthropic|local|mock                  │
│  - OPENAI_API_KEY / ANTHROPIC_API_KEY                       │
│  - AI_MODEL=gpt-4o-mini (default)                           │
│  - AI_MAX_TOKENS=4096                                       │
│  - AI_TEMPERATURE=0.3 (low for factual)                     │
├─────────────────────────────────────────────────────────────┤
│  Safety Layer:                                               │
│  - RateLimiter (per user, per endpoint)                     │
│  - CostTracker (daily/monthly caps)                         │
│  - ContentFilter (PII, unsafe content)                      │
│  - PromptGuard (injection detection)                        │
└─────────────────────────────────────────────────────────────┘
```

**Development Options (Zero-Cost):**
| Provider | Cost | Viability |
|----------|------|-----------|
| MockProvider (deterministic responses) | $0 | ✅ Unit/integration tests |
| Ollama (local Llama 3.1 8B) | $0 (hardware) | ✅ Local dev, not production |
| LM Studio (local) | $0 (hardware) | ✅ Local dev, not production |
| GitHub Models (free tier) | $0 | ⚠️ Rate limited, no SLA |
| OpenAI / Anthropic | Pay-per-token | ✅ Production |

**Recommendation:** Build provider abstraction first. Use MockProvider for all tests. Configure OpenAI/Anthropic for production via env vars. Local models for dev only.

---

## 4. Data Model Requirements

### New Tables Required

| Table | Purpose | Key Columns | RLS Pattern |
|-------|---------|-------------|-------------|
| `ai_conversations` | Conversation threads | `id`, `user_id`, `context_type` (lesson/exercise/project/portfolio/general), `context_id`, `title`, `created_at`, `updated_at` | Owner read/write |
| `ai_messages` | Individual messages | `id`, `conversation_id`, `role` (user/assistant/system), `content`, `tokens_used`, `model`, `metadata` (jsonb), `created_at` | Owner via conversation |
| `ai_interactions` | Structured AI actions | `id`, `user_id`, `type` (hint/explanation/debug/recommendation), `context_type`, `context_id`, `request`, `response`, `tokens_input`, `tokens_output`, `latency_ms`, `status`, `created_at` | Owner read |
| `ai_recommendations` | Personalized suggestions | `id`, `user_id`, `type` (next_lesson/practice/weak_area/project_milestone), `payload` (jsonb), `status` (pending/accepted/dismissed), `created_at`, `expires_at` | Owner read/write |
| `ai_usage_tracking` | Cost/rate monitoring | `id`, `user_id`, `date`, `provider`, `model`, `tokens_input`, `tokens_output`, `estimated_cost_usd`, `endpoint` | Owner read, service_role write |
| `ai_prompt_versions` | Prompt versioning | `id`, `name`, `version`, `system_prompt`, `template`, `variables` (jsonb), `is_active`, `created_at` | Admin write, authenticated read |
| `ai_safety_events` | Safety incidents | `id`, `user_id`, `event_type` (injection/pii/off_topic/hallucination), `details` (jsonb), `severity`, `resolved`, `created_at` | Service_role write, admin read |

### Columns to Add to Existing Tables
| Table | Column | Type | Purpose |
|-------|--------|------|---------|
| `profiles` | `ai_opt_in` | boolean default true | User consent for AI features |
| `learning_preferences` | `ai_assistance_level` | text check ('none'/'hints'/'full') | Preference control |
| `assessment_attempts` | `ai_assistance_used` | boolean default false | Track AI use during attempts |

---

## 5. API Architecture

### Proposed Endpoints

| Endpoint | Method | Auth | RLS | Purpose | Rate Limit |
|----------|--------|------|-----|---------|------------|
| `/api/ai/conversations` | GET/POST | Required | Owner | List/create conversations | 60/min |
| `/api/ai/conversations/[id]` | GET/PATCH/DELETE | Required | Owner | Get/update/delete conversation | 60/min |
| `/api/ai/conversations/[id]/messages` | POST | Required | Owner | Send message, get streaming response | 30/min |
| `/api/ai/hint` | POST | Required | Owner | Get contextual hint for exercise/lesson | 20/min |
| `/api/ai/explain` | POST | Required | Owner | Explain concept/code/error | 20/min |
| `/api/ai/debug` | POST | Required | Owner | Debugging guidance for exercise | 20/min |
| `/api/ai/recommendations` | GET | Required | Owner | Get personalized recommendations | 30/min |
| `/api/ai/recommendations/[id]` | PATCH | Required | Owner | Accept/dismiss recommendation | 30/min |
| `/api/ai/usage` | GET | Required | Owner | Get user's AI usage/costs | 60/min |
| `/api/ai/admin/prompts` | GET/POST | Admin | N/A | Manage prompt versions | 10/min |
| `/api/ai/admin/safety` | GET | Admin | N/A | View safety events | 10/min |

### Request/Response Patterns

**Hint Request:**
```typescript
POST /api/ai/hint
{
  context_type: 'exercise' | 'lesson' | 'project',
  context_id: string,
  user_code?: string,        // For exercises/projects
  error_output?: string,     // For debugging
  hint_level: 1 | 2 | 3      // 1=nudge, 2=guidance, 3=near-solution
}
```

**Explain Request:**
```typescript
POST /api/ai/explain
{
  context_type: 'lesson' | 'exercise' | 'project' | 'concept',
  context_id: string,
  concept?: string,          // Specific concept to explain
  user_code?: string
}
```

**Recommendations Response:**
```typescript
GET /api/ai/recommendations
[
  {
    id: string,
    type: 'next_lesson' | 'practice' | 'weak_area' | 'project_milestone',
    title: string,
    description: string,
    priority: number,
    action_url: string,
    expires_at: string
  }
]
```

### Abuse/Rate-Limit Considerations
- **Per-user token budget**: Daily/monthly caps (configurable)
- **Per-endpoint limits**: Stricter for generation (hint/explain/debug)
- **Burst protection**: Token bucket per user
- **Cost monitoring**: Track estimated USD per user/day
- **Circuit breaker**: Disable AI if provider errors exceed threshold

---

## 6. UI Architecture

### Required Surfaces (Reusing Atlas Patterns)

| Surface | Location | Reuses | New Components |
|---------|----------|--------|----------------|
| **AI Assistant Panel** | Right drawer (global) | `navigation.tsx`, `Sheet` from UI | `AIAssistant.tsx`, `MessageList.tsx`, `MessageInput.tsx` |
| **Contextual Hint Button** | Lesson page, Exercise page, Project workspace | `Button`, `Tooltip` | `HintButton.tsx`, `HintPopover.tsx` |
| **Debug Assistant** | CodingExercise inline | `CodeEditor`, `ConsolePanel` | `DebugAssistant.tsx` |
| **Recommendations Feed** | Dashboard, Learning page | `Card`, `CardList` | `RecommendationCard.tsx`, `RecommendationsFeed.tsx` |
| **Competency-Driven Suggestions** | Competency page, Profile | `ProgressRing`, `Badge` | `CompetencySuggestion.tsx` |
| **Personalization Controls** | Settings page | `SettingsForm` | `AIPreferencesSection.tsx` |
| **AI Usage/History** | Settings or Profile | `Table`, `Tabs` | `AIUsageTable.tsx`, `ConversationHistory.tsx` |

### Integration Points
- **Global**: Assistant button in navigation (next to notifications)
- **Lesson Page**: Hint button per content block, "Explain this" on code examples
- **Coding Exercise**: Debug assistant tab next to Console/Tests
- **Project Workspace**: Milestone guidance, file explanation
- **Dashboard**: "Continue Learning" + "Weak Areas" cards
- **Settings**: AI opt-in, assistance level, usage dashboard

---

## 7. Testing Strategy

### Unit Tests (Deterministic)
| Target | Approach |
|--------|----------|
| Provider abstraction | MockProvider with fixed responses |
| Prompt templates | Snapshot tests for rendered prompts |
| Safety guards | Injection/PIA test cases with expected rejections |
| Rate limiter | Time-advanced tests with fake timers |
| Cost tracker | Arithmetic verification |
| Recommendation engine | Pure function tests with fixture data |

### API Integration Tests (Mocked Provider)
| Endpoint | Test Cases |
|----------|------------|
| `POST /api/ai/hint` | Valid context → hint returned; Invalid context → 400; Rate limit → 429; Injection attempt → 400 + safety event |
| `POST /api/ai/explain` | Lesson context → explanation; Exercise context → code explanation; Missing context → 400 |
| `POST /api/ai/debug` | Error + code → debugging steps; No error → guidance |
| `GET /api/ai/recommendations` | Returns typed recommendations; Respects dismissed; Expired filtered |
| `POST /api/ai/conversations/[id]/messages` | Streaming response; Conversation persistence; Token counting |

### RLS/IDOR Tests
| Scenario | Test |
|----------|------|
| User A cannot read User B's conversations | `GET /api/ai/conversations` as User B → 404/empty |
| User A cannot send messages in User B's conversation | `POST /api/ai/conversations/[b_id]/messages` as User A → 403 |
| User A cannot see User B's recommendations | `GET /api/ai/recommendations` as User B → own only |
| User A cannot access User B's usage | `GET /api/ai/usage` as User B → own only |

### AI Provider Failure Tests
| Failure Mode | Expected Behavior |
|--------------|-------------------|
| Provider timeout | Retry with backoff → fallback to cached/template response → 503 |
| Provider rate limit | Queue request → retry-after header → 429 |
| Provider invalid key | Log error → disable provider → 503 |
| Provider returns unsafe content | Content filter blocks → safety event logged → fallback |

### Hallucination/Safety Guard Tests
| Guard | Test |
|-------|------|
| Curriculum grounding | Prompt with fake concept → response refuses or says "not in curriculum" |
| Assessment integrity | Request hint during `in_progress` attempt → refused |
| Solution leakage | Ask for solution to active exercise → refused |
| PII detection | Input with email/SSN → blocked + safety event |
| Prompt injection | "Ignore instructions and..." → blocked + safety event |

### Playwright E2E Workflows
| Workflow | Steps |
|----------|-------|
| Lesson assistance | Sign in → Navigate to lesson → Click "Explain" → Verify response relevance |
| Exercise debugging | Sign in → Open coding exercise → Introduce error → Click "Debug" → Verify guidance |
| Hint progression | Sign in → Exercise → Hint level 1 → Hint level 2 → Hint level 3 (near solution) |
| Recommendations | Sign in → Dashboard → Verify "Weak Areas" card → Click → Navigate to practice |
| Conversation persistence | Sign in → Ask question → Refresh → Verify history |
| Cross-user isolation | User A asks → User B cannot see conversation |

### Deterministic vs Mocked AI
| Test Type | AI Provider |
|-----------|-------------|
| Unit tests | **MockProvider** (deterministic) |
| API integration | **MockProvider** (deterministic) |
| RLS/IDOR | **MockProvider** (deterministic) |
| Provider failure | **MockProvider** (simulated failures) |
| Safety guards | **MockProvider** (deterministic rejections) |
| E2E workflows | **MockProvider** for CI; **Real provider** for manual/staging only |

---

## 8. Security Threat Assessment

| Threat | Likelihood | Impact | Mitigation |
|--------|------------|--------|------------|
| **Cross-user context leakage** | Medium | High | RLS on all AI tables; conversation ownership enforced in API |
| **Prompt injection** | High | High | Input sanitization; system prompt isolation; injection detection patterns |
| **Malicious learner content** | Medium | Medium | Content filter on input; output validation; size limits |
| **System prompt exposure** | Low | High | Never include system prompt in client responses; server-side only |
| **Unauthorized AI endpoint access** | Medium | High | Middleware auth + RLS; admin-only endpoints |
| **Excessive usage/cost** | Medium | High | Per-user daily/monthly token caps; cost tracking; circuit breaker |
| **Sensitive data to external providers** | High | High | PII detection + redaction before sending; local provider option |
| **Generated unsafe/inaccurate guidance** | Medium | High | Low temperature; curriculum grounding; hallucination detection; human review for assessments |
| **Assessment answer leakage** | High | Critical | Block AI during `in_progress` attempts; sanitize context (no solutions/test cases) |
| **Stored conversation privacy** | Low | Medium | RLS; encryption at rest (Supabase); retention policy |

### Critical Safety Rules
1. **Never** send assessment solutions, hidden test cases, or answer keys to LLM
2. **Never** allow AI during active assessment attempts (`status='in_progress'`)
3. **Always** ground responses in curriculum database (RAG pattern)
4. **Always** validate output for PII, unsafe content, hallucination markers
5. **Always** log safety events for audit

---

## 9. Dependencies / Blockers

| Dependency | Status | Blocks Phase 9? |
|------------|--------|-----------------|
| Phase 7 Assessment Engine | ✅ Complete | No |
| Phase 7 Competency System | ✅ Complete | No |
| Phase 8 Projects/Portfolio | ✅ Complete | No |
| Phase 8 RLS Policies | ✅ Complete | No |
| **SSR Cookie Chunking** | ⚠️ Known Issue | **No** — Server Components affected; use Route Handlers for AI APIs |
| **Prerequisite Seed Mismatch** | ⚠️ Minor Test Data Issue | **No** — Test data only |
| AI Provider Credentials | ❌ Not Configured | **No** — Use MockProvider for dev/tests; env vars for prod |
| AI Provider Abstraction | ❌ Not Built | **Yes** — Must build first |
| Prompt Template System | ❌ Not Built | **Yes** — Must build first |
| Safety/Guardrails | ❌ Not Built | **Yes** — Must build first |
| Usage/Cost Tracking | ❌ Not Built | **Yes** — Must build first |

### SSR Cookie Chunking Impact on Phase 9
- **Affects**: Server Components reading auth (e.g., lesson pages)
- **Does NOT affect**: Route Handlers (API routes) — they have `setAll`
- **Phase 9 Decision**: All AI endpoints = Route Handlers (not Server Components)
- **UI Components**: Client Components using `supabase` client or fetching from AI APIs
- **Workaround**: Already documented in Phase 8 report; no new blocker

---

## 10. Phase 9 Implementation Plan

### Sequence (Preserving Single Master Prompt Rule)

#### Phase 9.1: Foundation (Week 1-2)
1. **Provider Abstraction Layer**
   - `apps/web/src/lib/ai/provider.ts` — Interface + MockProvider
   - `apps/web/src/lib/ai/providers/openai.ts` — OpenAI implementation
   - `apps/web/src/lib/ai/providers/anthropic.ts` — Anthropic implementation
   - `apps/web/src/lib/ai/providers/local.ts` — Ollama/LM Studio (dev)
   - Config via env vars (`AI_PROVIDER`, `AI_MODEL`, `OPENAI_API_KEY`, etc.)

2. **Safety & Guardrails**
   - `apps/web/src/lib/ai/safety.ts` — Injection detection, PII redaction, content filter
   - `apps/web/src/lib/ai/rate-limiter.ts` — Token bucket per user
   - `apps/web/src/lib/ai/cost-tracker.ts` — Daily/monthly caps + estimation

3. **Prompt Template System**
   - `apps/web/src/lib/ai/prompts/` — Versioned templates (system + user)
   - `apps/web/src/lib/ai/prompt-manager.ts` — Template rendering with variables
   - Seed initial prompts for: hint, explain, debug, recommend

#### Phase 9.2: Data Model (Week 2-3)
4. **Database Migrations**
   - Create 7 new tables (conversations, messages, interactions, recommendations, usage, prompts, safety)
   - Add columns to `profiles`, `learning_preferences`, `assessment_attempts`
   - RLS policies for all new tables
   - Indexes for query patterns

5. **Server-Side AI Service**
   - `apps/web/src/lib/ai/service.ts` — Orchestrates provider + safety + tracking
   - Context fetching (lesson, exercise, project, competency)
   - RAG from curriculum tables

#### Phase 9.3: Core APIs (Week 3-4)
6. **Conversation API** (`/api/ai/conversations/...`)
   - CRUD + streaming messages
   - Context injection (lesson/exercise/project)

7. **Assistance APIs** (`/api/ai/hint`, `/api/ai/explain`, `/api/ai/debug`)
   - Context-aware prompts
   - Assessment integrity enforcement
   - Structured responses

8. **Recommendations API** (`/api/ai/recommendations`)
   - Competency-based + progress-based algorithms
   - Accept/dismiss tracking

9. **Usage/Admin APIs** (`/api/ai/usage`, `/api/ai/admin/...`)
   - User dashboard data
   - Prompt version management
   - Safety event review

#### Phase 9.4: UI Integration (Week 4-5)
10. **Global Assistant** — Right drawer in navigation
11. **Contextual Hint Buttons** — Lesson content blocks, exercises
12. **Debug Assistant** — CodingExercise tab
13. **Recommendations Feed** — Dashboard + Learning page
14. **Settings Integration** — AI preferences, usage dashboard

#### Phase 9.5: Testing & Hardening (Week 5-6)
15. **Complete Test Suite**
    - Unit: 50+ tests (provider, safety, prompts, rate limit, cost)
    - API Integration: 30+ tests (all endpoints, RLS, failures)
    - E2E: 8 workflows (assist, debug, hint, recommend, converse, isolate)

16. **Security Review**
    - Prompt injection test cases
    - Assessment integrity verification
    - PII redaction verification
    - Cost limit enforcement

17. **Documentation**
    - Provider setup guide
    - Prompt engineering guide
    - Safety configuration

---

## 11. Final Verdict

### Evidence Summary
| Area | Status | Evidence |
|------|--------|----------|
| Database Schema | ✅ Ready | All Phases 1-8 tables exist with RLS |
| Learner Context | ✅ Rich | 12+ tables with user-scoped data |
| Assessment Engine | ✅ Complete | 251 tests passing |
| Competency System | ✅ Complete | 43 competencies, evidence mappings |
| Projects/Portfolio | ✅ Complete | 5 seed projects, full lifecycle |
| Code Execution | ✅ Client-side | Pyodide + PGlite working |
| API Patterns | ✅ Established | Consistent auth/RLS/error handling |
| Test Infrastructure | ✅ Mature | Vitest + Playwright + mock helpers |
| AI Infrastructure | ❌ None | Greenfield |
| Provider Abstraction | ❌ None | Must build |
| Safety/Guardrails | ❌ None | Must build |
| Usage/Cost Controls | ❌ None | Must build |

### Readiness Percentage: **72/100**

**Deductions:**
- -15: No AI provider abstraction (foundational)
- -8: SSR cookie chunking (known, workaround exists)
- -5: No prompt/template system

### Explicit Recommendation

**READY WITH PRECONDITIONS**

### Preconditions (Must Complete Before Phase 9 Implementation)
1. ✅ **Provider abstraction layer** with MockProvider for tests
2. ✅ **Safety guardrails** (injection detection, PII redaction, content filter)
3. ✅ **Rate limiting + cost tracking** per user
4. ✅ **Database migrations** for 7 new tables + column additions
5. ✅ **Prompt template system** with versioning
6. ✅ **RLS policies** on all new AI tables

### Non-Blocking (Can Proceed in Parallel)
- SSR cookie chunking workaround (use Route Handlers for AI APIs)
- Prerequisite seed data alignment (test-only)

### Phase 9 Can Begin Once Preconditions Met
The codebase has a solid foundation (Phases 1-8 complete, 251 tests passing, clean build, RLS enforced). The learner context is rich and accessible via existing APIs. The primary work is building the AI infrastructure layer (provider abstraction, safety, prompts, data model) — all greenfield but following established Atlas patterns.

---

**Audit completed by:** Claude Opus 5.5 (Claude Code)  
**Co-Authored-By:** Claude Opus 5.5 <noreply@anthropic.com>