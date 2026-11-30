# Atlas Product Roadmap Expansion Report

**Version:** 1.0  
**Date:** 2026-11-22  
**Status:** FINAL — Documentation & Roadmap Exercise Only  
**Scope:** Incorporates 10 new AI teacher capabilities + Learning Rooms architecture into existing Atlas roadmap  

---

## ⚠️ EXPLICIT CONFIRMATION

**No implementation has been started for any of the capabilities described in this report.** This is a pure roadmap and documentation exercise. All architectural analysis, cost estimates, and phase sequencing are planning artifacts only. The existing Phase 11 pilot infrastructure (analytics, feedback, cohort management) remains the immediate implementation priority per `ATLAS_PHASE11_PRE_IMPLEMENTATION_AUDIT.md`.

---

## 1. EXISTING PROJECT STATUS AUDIT

### 1.1 Current Phase Completion (from `ATLAS_OVERALL_STATUS_AUDIT.md`)

| Phase | Status | Completion | Key Evidence |
|-------|--------|------------|--------------|
| 1 — Product Planning & Architecture | ✅ COMPLETE | 100% | Roadmap, architecture, decisions, API docs |
| 2 — Project Foundation & Database Security | ✅ COMPLETE | 95% | 30 tables, 15 migrations, RLS, function fix |
| 3 — Authentication & User Management | ✅ COMPLETE | 90% | Supabase Auth, middleware, profile/prefs APIs, isolation |
| 4 — Core Learning Platform | 🟡 MOSTLY COMPLETE | 75% | Journey/course/lesson routes, 7 block types, DOMPurify, progress API, prerequisites |
| 5 — Interactive Coding Environment | ✅ COMPLETE | 90% | Pyodide, PGlite, Monaco, validation, persistence, isolation, 20 challenges |
| 6 — Learning Content & Curriculum | ✅ COMPLETE | 85% | 172 lessons, 17 courses, 689 blocks, prerequisites, challenges mapped |
| 7 — Assessment & Competency Tracking | ✅ COMPLETE | 90% | Full assessment engine, 5 question types, rubric system, competency tracking, API routes, UI pages, 84 unit tests |
| 8 — Projects & Portfolio | 🟡 STARTED | 25% | Schema + catalogue UI only; no workspace, submissions, sharing |
| 9 — AI Learning Assistance & Personalization | 🟡 PARTIALLY COMPLETE | 15% | **Schema complete** (conversations, messages, interactions, recommendations, usage, safety, prompts), **provider abstraction complete** (mock, OpenAI, Anthropic, local), **service layer complete** (hints, explanations, debug, recommendations, conversations), **safety layer complete** (injection, PII, assessment integrity, rate limits, cost limits), **personalization engine complete** (deterministic recommendations); **NO UI integration**, **NO API routes**, **NO database persistence** |
| 10 — Integration & Quality Assurance | 🟡 PARTIALLY COMPLETE | 30% | TypeScript/build/unit pass, E2E exist; no CI/CD, no coverage, no specialized testing |
| 11 — Learner Pilot & Product Validation | 🟡 IN PROGRESS | 15% | **Analytics spec done**, **Feedback plan done**, **Pilot protocol done**, **Success criteria done**, **DB migration exists**, **Admin pilot pages built**; **Analytics API not connected**, **Feedback widget not built**, **Onboarding flow missing**, **Baseline/final assessments not seeded** |
| 12 — Production & Public Launch | ⏳ NOT STARTED | 0% | Nothing |

**Overall Atlas Completion: 52%** (core learning loop functional; AI, projects, testing, production remain)

### 1.2 Existing AI Infrastructure (Phase 9 — Ready for Integration)

**Database Schema** (`supabase/migrations/20261121000000_phase9_ai_infrastructure.sql`):
- `ai_conversations` — Conversation threads per user per context
- `ai_messages` — Individual messages with token tracking
- `ai_interactions` — Analytics for hints, explanations, debug, recommendations
- `ai_recommendations` — Personalized next steps (next_lesson, practice, weak_area, project_milestone)
- `ai_usage_tracking` — Token/cost tracking per user/date/provider/model
- `ai_prompt_versions` — A/B testable prompt templates (hint, explanation, debug, recommendation, conversation)
- `ai_safety_events` — Injection, PII, off_topic, hallucination, assessment_integrity
- `ai_rate_limits` — Per-user configurable limits
- `ai_cost_limits` — Per-user daily/monthly USD caps
- **All tables have RLS policies** (user owns data, instructors/admins read cohort)

**Provider Abstraction** (`apps/web/src/lib/ai/providers/`):
- `AIProvider` interface: `complete()`, `streamComplete()`, `countTokens()`, `healthCheck()`
- Implementations: `MockProvider`, `OpenAIProvider`, `AnthropicProvider`, `LocalProvider`
- `ProviderFactory` for registration and default selection
- `ProviderConfig`: type, apiKey, baseUrl, model, maxTokens, temperature, timeoutMs, maxRetries

**Service Layer** (`apps/web/src/lib/ai/service.ts`):
- `AIService` class: `getHint()`, `getExplanation()`, `getDebugHelp()`, `getRecommendations()`, `continueConversation()`, `streamResponse()`
- Context building from lesson/exercise/project/competency/progress/preferences
- Safety checks on every request (injection, PII, assessment integrity, rate limit, cost limit)
- Usage recording and cost tracking

**Safety Layer** (`apps/web/src/lib/ai/safety.ts`):
- Prompt injection detection (30+ patterns, severity classification)
- PII redaction (email, phone, SSN, credit card, IP, API keys, JWT, AWS, GitHub tokens)
- Assessment integrity blocking (detects active assessment context)
- In-memory rate limiting (per-minute/hour/day requests + tokens)
- In-memory cost tracking (per-day/month USD limits)
- `runSafetyChecks()` — comprehensive pipeline returning `SafetyCheckResult`

**Personalization Engine** (`apps/web/src/lib/ai/personalization.ts`):
- Deterministic recommendations (no AI): next_lesson, weak_area, project_milestone, practice
- Priority scoring based on competency gaps, progress, prerequisites
- Server-side Supabase queries for user data
- `saveRecommendations()` for persistence to `ai_recommendations`

**Prompt System** (`apps/web/src/lib/ai/prompts/`):
- 5 built-in prompt versions (hint, explanation, debug, recommendation, conversation)
- Variable templating with `{{context}}`, `{{code}}`, `{{question}}`, etc.
- Active version flagging for A/B testing

### 1.3 Real-Time / Collaborative Infrastructure — **NONE EXISTING**

- No Supabase Realtime subscriptions in codebase
- No WebSocket connections beyond auth state
- No presence, broadcast, or presence APIs used
- No collaborative editing, cursor sharing, or multi-user sessions
- Database schema has no `rooms`, `room_participants`, `room_messages`, `room_collaborators` tables

### 1.4 Phase 11 Pilot Infrastructure Status

**Built & Verified:**
- Database migration: `20261122000000_pilot_analytics.sql` (cohorts, participants, analytics_events, learner_feedback with RLS)
- Admin pilot pages: `/admin/pilot` (cohort list), `/admin/pilot/[cohortId]` (detail with Overview/Participants/Analytics/Feedback tabs)
- Pilot API routes: `/api/admin/pilot/cohorts` (GET/POST), `/api/admin/pilot/cohorts/[id]` (PATCH/DELETE)
- UI components created: `badge`, `input`, `label`, `select`, `dialog`, `tabs` (Radix-based)
- Lesson page refactored: server component fetches data → client component (`LessonPageClient.tsx`) with analytics tracking and FeedbackWidget placeholder

**NOT Yet Connected/Implemented:**
- Analytics client SDK (`apps/web/src/lib/analytics.ts` exists per spec but not integrated into lesson/exercise/assessment pages)
- Analytics ingestion API (`/api/analytics/events` not created)
- Feedback widget component (`FeedbackWidget.tsx` not created)
- Feedback API (`/api/feedback` not created)
- Guided onboarding flow (`/onboarding/page.tsx` not created)
- Baseline assessment task (debugging challenge not seeded)
- Final assessment task (comparable rubric not deployed)
- Dashboard connected to real progress data (currently static)
- E2E tests for pilot workflows

---

## 2. NEW CAPABILITIES INCORPORATED

The following 10 capabilities expand Atlas from a **self-paced learning platform** to an **AI-native collaborative learning environment**. They are organized into three architectural pillars:

### Pillar A: Persistent Personal AI Teachers

| # | Capability | Description | Builds On |
|---|------------|-------------|-----------|
| **A1** | **Persistent Personal AI Teachers** | Each learner gets a continuous AI tutor that remembers their history, preferences, competency gaps, and learning style across all sessions. Not a stateless chatbot — a longitudinal teaching agent. | Phase 9 AI infrastructure (conversations, context packages, personalization, prompt versions, usage tracking) |
| **A2** | **Adaptive Multimodal Teaching** | AI teacher dynamically selects/modifies teaching modality per concept per learner: text explanation, code example, visual diagram, interactive exercise, Socratic dialogue, worked example, analogy. Adapts based on learner response patterns. | A1 + content block system (7 types) + competency tracking + preference context |
| **A3** | **Real-Time Voice Interactions** | Learners can speak to their AI teacher and hear responses via WebRTC/WebSocket. Low-latency streaming audio with interruption handling. Optional push-to-talk or voice activity detection. | A1 + new real-time infrastructure + audio processing pipeline |
| **A4** | **Optional Facial-Expression Analysis** | **Opt-in only.** Webcam-based affect detection (confusion, frustration, engagement, boredom) using lightweight models (MediaPipe/TensorFlow.js) running in-browser. Signals feed AI teacher's pacing and modality selection. Zero server-side video storage. | A3 + in-browser ML + privacy-by-design architecture |

### Pillar B: Learning Rooms (Collaborative Spaces)

| # | Capability | Description | Builds On |
|---|------------|-------------|-----------|
| **B1** | **Public/Private Learning Rooms** | Persistent virtual spaces for synchronous/asynchronous learning. Public rooms discoverable; private rooms invite-only. Room metadata: topic, schedule, max participants, language, difficulty. | New database schema + RLS + Supabase Realtime |
| **B2** | **Student-Created Sessions** | Learners can create ad-hoc study sessions within rooms: "Let's debug this together," "Study group for Module 3." Sessions have agenda, duration, max seats, recording consent. | B1 + scheduling + notifications |
| **B3** | **Group AI Facilitators** | Each room/session can have an AI facilitator that: monitors conversation, suggests resources, summarizes discussion, identifies stuck points, nudges participation, enforces safety. Distinct from personal teachers — operates on group context. | A1 + B1 + group context package + new facilitator prompt templates |
| **B4** | **Collaborative Learning & Coding** | Real-time multi-user Monaco editing (operational transformation / CRDT), shared terminal/output, synchronized lesson navigation, pair programming mode, mob coding mode, code review workflow. | B1 + Monaco collaboration + PGlite/Pyodide shared state + Supabase Realtime broadcast |
| **B5** | **Room Ownership, Permissions & Safety** | Role-based access: Owner, Moderator, Participant, Observer. Permissions: create/edit/delete room, manage members, moderate chat, start/stop recording, configure AI facilitator. Safety: content filtering, reporting, ejection, audit logs, COPPA/FERPA considerations. | B1 + RLS extensions + moderation tools + compliance framework |

---

## 3. UPDATED PHASE SEQUENCE

### 3.1 Current Roadmap (Phases 1–12)

```
Phase 1: Product Planning & Architecture           ✅ DONE
Phase 2: Project Foundation & Database Security    ✅ DONE
Phase 3: Authentication & User Management          ✅ DONE
Phase 4: Core Learning Platform                    🟡 75%
Phase 5: Interactive Coding Environment            ✅ DONE
Phase 6: Learning Content & Curriculum             ✅ DONE
Phase 7: Assessment & Competency Tracking          ✅ DONE
Phase 8: Projects & Portfolio                      🟡 25%
Phase 9: AI Learning Assistance & Personalization  🟡 15% (schema+logic done; UI/API missing)
Phase 10: Integration & Quality Assurance          🟡 30%
Phase 11: Learner Pilot & Product Validation       🟡 15% (in progress)
Phase 12: Production & Public Launch               ⏳ 0%
```

### 3.2 Expanded Roadmap (Phases 1–17)

```
Phase 1:  Product Planning & Architecture                    ✅ DONE
Phase 2:  Project Foundation & Database Security             ✅ DONE
Phase 3:  Authentication & User Management                   ✅ DONE
Phase 4:  Core Learning Platform                             🟡 75%
Phase 5:  Interactive Coding Environment                     ✅ DONE
Phase 6:  Learning Content & Curriculum                      ✅ DONE
Phase 7:  Assessment & Competency Tracking                   ✅ DONE
Phase 8:  Projects & Portfolio                               🟡 25%
Phase 9:  AI Learning Assistance & Personalization           🟡 15% → **COMPLETE INTEGRATION**
Phase 10: Integration & Quality Assurance                    🟡 30%
Phase 11: Learner Pilot & Product Validation                 🟡 15% → **COMPLETE PILOT**
──────────────────────────────────────────────────────────────────────────────
Phase 12: AI Teacher Core & Persistence                      🆕 NEW
Phase 13: Adaptive Multimodal Teaching Engine                🆕 NEW
Phase 14: Real-Time Voice & Optional Expression Analysis     🆕 NEW
Phase 15: Learning Rooms Infrastructure (Schema + Realtime)  🆕 NEW
Phase 16: Collaborative Coding & Group AI Facilitation       🆕 NEW
Phase 17: Production Hardening, Compliance & Launch          🆕 NEW (replaces old Phase 12)
```

### 3.3 Phase 12–17 Detailed Scope

#### Phase 12: AI Teacher Core & Persistence (4–6 weeks)
**Goal:** Turn Phase 9's stateless AI services into persistent, longitudinal personal teachers.

| Deliverable | Description |
|-------------|-------------|
| **AI Teacher Profile** | Per-user `ai_teacher_profiles` table: teaching style, modality preferences, intervention thresholds, conversation summary, competency memory |
| **Longitudinal Context** | `buildContextPackage()` enhanced with full conversation history, competency trajectory, error patterns, learning velocity |
| **Memory & Summarization** | Periodic conversation summarization (LLM) stored in `ai_conversations.summary`; vector embeddings for semantic recall (pgvector) |
| **Proactive Intervention** | Background job scans progress → triggers `ai_recommendations` + optional notification (`nudge: "You've struggled with recursion 3 times — want a worked example?"`) |
| **Teacher Personality Config** | Learner-selectable personas: Socratic, Encouraging, Direct, Visual, Project-based (stored in `learning_preferences.ai_teacher_persona`) |
| **API Routes** | `GET/POST /api/ai/teacher/profile`, `GET /api/ai/teacher/conversations`, `POST /api/ai/teacher/chat`, `POST /api/ai/teacher/stream` |
| **UI Integration** | Floating AI teacher panel (persistent across pages), conversation history sidebar, modality selector, persona settings |
| **Tests** | Unit: context building, memory retrieval, summarization; E2E: teacher persists across sessions, recalls prior errors |

**Dependencies:** Phase 9 UI integration (API routes, components), pgvector extension, background job infrastructure (pg_cron or Supabase Edge Functions cron)

#### Phase 13: Adaptive Multimodal Teaching Engine (4–6 weeks)
**Goal:** AI teacher dynamically selects and composes teaching modalities per concept per learner.

| Deliverable | Description |
|-------------|-------------|
| **Modality Registry** | `teaching_modalities` table: text_explanation, code_example, visual_diagram, interactive_exercise, socratic_dialogue, worked_example, analogy, video_segment, voice_explanation |
| **Modality Selector** | ML-based (or rule-based v1) selector: inputs = competency gap, prior modality effectiveness, learner preference, concept type, difficulty → outputs = ranked modality list with weights |
| **Dynamic Content Composition** | AI generates lesson variants on-demand: "Explain recursion" → [analogy + worked example + interactive exercise] for visual learner; [socratic dialogue + code trace] for analytical learner |
| **Effectiveness Tracking** | `modality_effectiveness` table: user_id, concept_id, modality, pre_score, post_score, time_spent, engagement_signal → feeds selector |
| **Concept Map Integration** | Link to `competencies` and `lessons` — each concept has prerequisite graph; selector respects dependency order |
| **API Routes** | `POST /api/ai/teach` (concept_id, context) → returns composed multi-modality response |
| **UI Integration** | "Teach me this" button on lessons/exercises → opens adaptive teaching modal with tabs per modality |
| **Tests** | Unit: selector logic, composition; E2E: different learners get different modalities for same concept |

**Dependencies:** Phase 12 (teacher profile, longitudinal context), concept-concept prerequisite graph, content block rendering pipeline

#### Phase 14: Real-Time Voice & Optional Expression Analysis (6–8 weeks)
**Goal:** Natural voice interaction with optional affect-aware adaptation.

| Deliverable | Description |
|-------------|-------------|
| **WebRTC Audio Pipeline** | Client-side: MediaRecorder → WebSocket → server (Supabase Realtime broadcast or dedicated media server) → STT (Whisper.cpp WASM or API) → AI teacher → TTS (Web Speech API or ElevenLabs/PlayHT API) → audio stream back |
| **Voice Activity Detection** | In-browser VAD (WebRTC VAD or Rick Lyon's VAD) for push-to-talk replacement; interruption handling (barge-in) |
| **Streaming Architecture** | Low-latency (<500ms target) via chunked streaming; fallback to request/response if WebRTC fails |
| **Optional Facial Expression Analysis** | **Opt-in only, default OFF.** MediaPipe Face Mesh (TF.js) in-browser → 468 landmarks → lightweight classifier (confusion, frustration, engagement, boredom, neutral) → signals sent to AI teacher as `affect_context` in ContextPackage. **Zero video frames leave browser.** |
| **Privacy Architecture** | Explicit consent modal per session; no recording without consent; local processing only; audit log of consent; GDPR/COPPA compliance documentation |
| **Accessibility** | Full keyboard/text fallback; captions for TTS output; screen reader compatible |
| **API Routes** | `POST /api/ai/voice/transcribe`, `POST /api/ai/voice/synthesize`, `GET /api/ai/voice/session` (WebSocket upgrade) |
| **UI Integration** | Voice button in AI teacher panel; floating mic indicator; affect indicator (opt-in); settings for voice/face preferences |
| **Tests** | Unit: VAD, STT/TTS mock; E2E: voice conversation flow, interruption, opt-in flow |

**Dependencies:** Phase 12 (teacher core), Phase 13 (modality selector includes voice_explanation), media server infrastructure (or Supabase Realtime broadcast for audio chunks), TF.js/MediaPipe bundle size optimization

#### Phase 15: Learning Rooms Infrastructure (4–6 weeks)
**Goal:** Persistent collaborative spaces with real-time presence and messaging.

| Deliverable | Description |
|-------------|-------------|
| **Database Schema** | `rooms`, `room_participants`, `room_messages`, `room_sessions`, `room_settings`, `room_ai_facilitators`, `room_recordings`, `room_invitations` tables with full RLS |
| **Room Types** | Public (discoverable, joinable), Private (invite-only), Course-linked (auto-created per course/module), Project-linked (per learner project) |
| **Supabase Realtime** | Channels: `room:{id}:presence` (join/leave, cursor, status), `room:{id}:chat` (messages), `room:{id}:session` (session events), `room:{id}:code` (collaborative editing) |
| **Presence System** | Online/offline, current page (lesson/exercise/project), activity status (coding, reading, idle), avatar + name |
| **Messaging** | Threaded chat, code snippets, file attachments, reactions, mentions, search |
| **Session Management** | Scheduled sessions (calendar integration), ad-hoc sessions, recording consent, agenda, notes |
| **AI Facilitator Config** | Per-room `room_ai_facilitators`: enabled/disabled, personality, intervention_level (passive/active), permissions (can_summarize, can_nudge, can_suggest_resources) |
| **API Routes** | Full CRUD for rooms, participants, messages, sessions, facilitator config |
| **UI Integration** | `/rooms` directory, room list, room detail with tabs (Chat, Session, Code, Facilitator, Settings), presence sidebar |
| **Tests** | Unit: RLS policies, presence logic; E2E: join room, chat, presence updates, session create/join |

**Dependencies:** Phase 10 (CI/CD for Realtime testing), Supabase Realtime enabled, new migration, pg_notify for server-side events

#### Phase 16: Collaborative Coding & Group AI Facilitation (6–8 weeks)
**Goal:** Real-time multi-user coding with AI group facilitator.

| Deliverable | Description |
|-------------|-------------|
| **Collaborative Monaco** | Integrate `monaco-collab-ext` or `y-monaco` (Yjs) for CRDT-based collaborative editing; Supabase Realtime broadcast for awareness (cursors, selections) |
| **Shared Execution State** | Pyodide/PGlite state synchronized via Realtime: one user runs code → all see output; shared REPL session |
| **Pair/Mob Programming Modes** | Driver/navigator roles with handoff; mob timer rotation; follow mode (view driver's cursor) |
| **Code Review Workflow** | In-room PR-like workflow: propose changes, review, approve, merge to shared workspace |
| **Group AI Facilitator** | New prompt template `group_facilitation`; context = room participants + shared code + chat history + session agenda; actions: summarize discussion, identify stuck points, suggest resources, nudge quiet participants, detect conflict, enforce timeboxes |
| **Facilitator Dashboard** | Moderator view: participation heatmap, topic clusters, unresolved questions, action items |
| **API Routes** | `POST /api/rooms/{id}/code/sync`, `POST /api/rooms/{id}/facilitator/trigger`, `GET /api/rooms/{id}/facilitator/summary` |
| **UI Integration** | Collaborative code editor page, facilitator panel, participation sidebar, session timer |
| **Tests** | Unit: CRDT merge, facilitator prompt; E2E: 3-user coding session, facilitator intervention, handoff |

**Dependencies:** Phase 15 (rooms + Realtime), Phase 12/13 (AI teacher → facilitator specialization), Yjs/monaco-collab-ext licensing, shared Pyodide/PGlite architecture

#### Phase 17: Production Hardening, Compliance & Launch (4–6 weeks)
**Goal:** Enterprise-ready deployment with compliance, monitoring, and rollback.

| Deliverable | Description |
|-------------|-------------|
| **Deployment** | Vercel (frontend) + Supabase (managed Postgres/Realtime/Auth/Storage) + dedicated media server for WebRTC (if not Supabase) |
| **Monitoring** | Sentry (errors), Vercel Analytics (performance), Supabase logs (DB), custom dashboards (AI costs, room activity, pilot metrics) |
| **Alerting** | PagerDuty/Opsgenie: error rate spikes, AI cost overruns, Realtime connection drops, auth failures |
| **Security Hardening** | CSP for WebRTC, CORS for media server, rate limiting on AI/voice endpoints, penetration test, dependency audit |
| **Compliance** | GDPR (data export/deletion, consent records), COPPA (under-13 protections, no facial analysis for minors), FERPA (education records), SOC 2 readiness |
| **Privacy Controls** | Granular consent management (voice, face, recording, AI training), data retention policies, right to be forgotten |
| **Load Testing** | k6 scripts: 100 concurrent rooms, 500 concurrent AI conversations, 1000 WebRTC connections |
| **Runbooks** | Incident response, deploy rollback, Supabase failover, media server scaling |
| **Launch Checklist** | Updated `RELEASE_CHECKLIST.md` with all Phase 12–17 items |

**Dependencies:** All prior phases complete; legal review for compliance; infrastructure budget approval

---

## 4. DEPENDENCY ANALYSIS

### 4.1 Critical Path Dependencies

```
Phase 9 (AI Integration) ──────┬──→ Phase 12 (AI Teacher Core)
                               │
Phase 10 (CI/CD) ──────────────┼──→ Phase 15 (Rooms Infra) ──→ Phase 16 (Collab Coding)
                               │
Phase 11 (Pilot) ──────────────┘          │
                               │
Phase 12 ──────────────────────┼──→ Phase 13 (Multimodal)
                               │
Phase 13 ──────────────────────┼──→ Phase 14 (Voice/Face)
                               │
Phase 15 ──────────────────────┘
```

### 4.2 Parallelizable Workstreams

| Workstream | Phases | Can Start After | Parallel With |
|------------|--------|-----------------|---------------|
| **AI Teacher Core** | 12 | Phase 9 UI integration | Pilot (11), CI/CD (10) |
| **Multimodal Engine** | 13 | Phase 12 | Voice (14), Rooms (15) |
| **Voice/Face** | 14 | Phase 12 + media server decision | Multimodal (13), Rooms (15) |
| **Rooms Infrastructure** | 15 | Phase 10 (CI/CD for Realtime tests) | AI Teacher (12), Voice (14) |
| **Collaborative Coding** | 16 | Phase 15 + Phase 12 | — |
| **Production Hardening** | 17 | All prior phases | — |

### 4.3 Database Migration Sequence

| Order | Migration | Tables | Depends On |
|-------|-----------|--------|------------|
| 1 | Phase 9 UI integration migration | (none new — uses existing) | — |
| 2 | Phase 11 pilot analytics | `pilot_cohorts`, `pilot_participants`, `analytics_events`, `learner_feedback` | — |
| 3 | Phase 12 AI Teacher | `ai_teacher_profiles`, `ai_conversation_summaries`, `modality_effectiveness`, `concept_effectiveness` | Phase 9 schema |
| 4 | Phase 13 Multimodal | `teaching_modalities`, `concept_modality_map`, `modality_compositions` | Phase 12 |
| 5 | Phase 14 Voice/Face | `voice_sessions`, `face_consent_logs`, `affect_signals` (ephemeral, not stored) | Phase 12 |
| 6 | Phase 15 Rooms | `rooms`, `room_participants`, `room_messages`, `room_sessions`, `room_settings`, `room_ai_facilitators`, `room_recordings`, `room_invitations` | — |
| 7 | Phase 16 Collaborative | `room_code_snapshots`, `room_code_operations`, `collaborative_sessions`, `code_reviews` | Phase 15 |
| 8 | Phase 17 Compliance | `consent_records`, `data_export_requests`, `deletion_requests`, `audit_logs` (extend) | All prior |

**Total new tables: ~25** (additive only, no existing table modifications)

### 4.4 Supabase Feature Dependencies

| Feature | Phases Requiring It | Status |
|---------|---------------------|--------|
| Postgres + RLS | All | ✅ Enabled |
| Auth (email/OAuth) | All | ✅ Enabled |
| Storage | Phase 17 (recordings) | ✅ Enabled |
| Realtime (broadcast/presence) | 15, 16 | ⚠️ **NOT ENABLED** — must enable in Supabase dashboard |
| Edge Functions | 12 (cron), 14 (STT/TTS proxy), 17 (webhooks) | ⚠️ **NOT DEPLOYED** — need to create/deploy |
| pgvector | 12 (embeddings) | ⚠️ **NOT ENABLED** — `CREATE EXTENSION vector` |
| pg_cron | 12 (summarization jobs) | ⚠️ **NOT ENABLED** — `CREATE EXTENSION pg_cron` |
| WebRTC/Media Server | 14 | ❌ **EXTERNAL** — need separate infrastructure (LiveKit, MediaMTX, or Supabase Realtime broadcast for audio chunks) |

---

## 5. CHANGES TO EXISTING DOCUMENTATION

The following documents require updates to reflect the expanded roadmap:

| Document | Required Changes |
|----------|------------------|
| `docs/product-roadmap.md` | Add Phases 12–17 with descriptions, timelines, success criteria; update phase dependency diagram |
| `docs/architecture.md` | Add AI Teacher architecture, Rooms/Realtime architecture, Voice/WebRTC architecture, Collaborative editing (CRDT) architecture; update data flow diagrams |
| `docs/database.md` | Document 25 new tables, RLS policies, indexes, triggers; add migration sequence diagram |
| `docs/api.md` | Add 30+ new API endpoints for AI Teacher, Rooms, Voice, Facilitator, Collaborative coding |
| `docs/security.md` | Add WebRTC security model, facial analysis privacy model, Realtime authz, COPPA/FERPA/GDPR compliance sections |
| `docs/learning-experience.md` | Add collaborative learning patterns, AI teacher interaction patterns, multimodal teaching patterns, room/session UX |
| `DECISIONS.md` | Record architectural decisions: CRDT vs OT, Media server choice, STT/TTS providers, pgvector vs Pinecone, Facial analysis opt-in model |
| `CLAUDE.md` | Update phase statuses, add new phase references, update skill loading rules for new phases |
| `ATLAS_OVERALL_STATUS_AUDIT.md` | Add Phases 12–17 to audit table with 0% completion |
| `RELEASE_CHECKLIST.md` | Add Phase 12–17 launch items |
| `ATLAS_PHASE11_PILOT_PROTOCOL.md` | Note: pilot validates pre-AI-teacher baseline; future pilots will test AI teacher effectiveness |

**New Documents to Create:**
- `docs/ai-teacher-architecture.md` — Personal teacher design, memory, personality, proactive intervention
- `docs/rooms-realtime-architecture.md` — Realtime schema, channels, presence, messaging, facilitator
- `docs/voice-webrtc-architecture.md` — Audio pipeline, STT/TTS, VAD, interruption handling, privacy
- `docs/collaborative-coding-architecture.md` — Yjs/CRDT, shared execution, pair/mob modes, code review
- `docs/compliance-privacy.md` — GDPR, COPPA, FERPA, consent management, data retention, audit
- `PHASE12_AI_TEACHER_IMPLEMENTATION_PLAN.md` through `PHASE17_PRODUCTION_LAUNCH_PLAN.md`

---

## 6. UNRESOLVED DECISIONS

| # | Decision | Options | Recommendation | Blocking |
|---|----------|---------|----------------|----------|
| **D1** | **CRDT Library for Collaborative Editing** | `y-monaco` (Yjs), `monaco-collab-ext` (Automerge), custom OT | `y-monaco` — mature, TypeScript, good Monaco integration, active community | Phase 16 |
| **D2** | **Media Server for WebRTC** | LiveKit (managed), MediaMTX (self-hosted), Supabase Realtime broadcast (audio chunks), Daily.co | LiveKit — purpose-built, SFU, recording, SIP, scaling; ~$0.001/min/participant | Phase 14 |
| **D3** | **STT Provider** | Whisper.cpp WASM (local, free), OpenAI Whisper API ($0.006/min), Deepgram ($0.0043/min), Gladia | Whisper.cpp WASM v1 (privacy, cost, offline); API fallback for accuracy | Phase 14 |
| **D4** | **TTS Provider** | Web Speech API (free, browser-native, limited voices), ElevenLabs ($0.18/1k chars), PlayHT, Coqui TTS (self-hosted) | Web Speech API v1 (zero cost, privacy); ElevenLabs upgrade path | Phase 14 |
| **D5** | **Vector Embeddings for AI Memory** | pgvector (Postgres, free), Pinecone (managed, $70/mo), Weaviate (self-hosted), Supabase Vector (pgvector managed) | pgvector in Supabase — integrated, free tier, SQL-native | Phase 12 |
| **D6** | **Facial Expression Model** | MediaPipe Face Mesh + custom classifier (TF.js), TensorFlow.js face-api.js, custom ONNX model | MediaPipe Face Mesh — lightweight (2.5MB), 468 landmarks, Apache 2.0, runs in-browser | Phase 14 |
| **D7** | **Room Discovery & Public Directory** | Algorithmic (activity, topic matching), Social (follows, invites), Hybrid | Hybrid — algorithmic ranking + social signals | Phase 15 |
| **D8** | **AI Facilitator vs Teacher Separation** | Same model, different prompts; Different models (cheaper for facilitator); Fine-tuned facilitator model | Same model (GPT-4o-mini/Claude-3.5-Haiku), different system prompts + context packages | Phase 16 |
| **D9** | **Consent Granularity** | Per-feature (voice, face, recording, AI training), Per-session, Global with overrides | Per-feature + per-session (most flexible, compliant) | Phase 14, 17 |
| **D10** | **Pricing/Business Model for AI Features** | Included in subscription, Usage-based (tokens), Tiered (free/basic/pro), Freemium | Tiered: Free (mock provider, limited), Pro (real providers, voice, rooms), Enterprise (facilitator, compliance) | Phase 17 |

---

## 7. COST, INFRASTRUCTURE, SECURITY & PRIVACY RISKS

### 7.1 Cost Analysis (Monthly Estimates at Scale)

| Component | 100 Users (Pilot) | 1,000 Users | 10,000 Users | Notes |
|-----------|-------------------|-------------|--------------|-------|
| **Supabase (DB + Auth + Realtime)** | $25 (free tier) | $599 (Pro) | $1,999+ (Team) | Realtime MAU pricing |
| **AI API (OpenAI/Anthropic)** | $50–200 | $500–2,000 | $5,000–20,000 | Assumes 50 convos/user/mo, 2k tokens/convo; mock provider for free tier |
| **Media Server (LiveKit)** | $0 (dev) | $50–100 | $500–1,000 | $0.001/min/participant; 100 users × 2hrs/mo = 12k min |
| **STT/TTS APIs** | $10–30 | $100–300 | $1,000–3,000 | Whisper.cpp local = $0; ElevenLabs = $0.18/1k chars |
| **Vector DB (pgvector)** | Included | Included | Included | In Supabase Postgres |
| **Monitoring (Sentry, Vercel)** | $0–26 | $26–80 | $80–500 | Sentry free tier generous |
| **CDN/Storage (Recordings)** | $5 | $50 | $500 | Supabase Storage + Cloudflare R2 |
| **TOTAL ESTIMATE** | **~$90–300** | **~$800–3,000** | **~$7,000–25,000** | Highly dependent on AI usage intensity |

**Cost Mitigation:**
- Mock provider default for free tier; real providers opt-in
- Local Whisper.cpp + Web Speech API for voice (zero marginal cost)
- pgvector in Supabase (no separate vector DB)
- Aggressive rate/cost limits per user (configurable)
- Usage tracking + alerts at 50%/80%/95% of limits

### 7.2 Infrastructure Risks

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| **Supabase Realtime connection limits** | Medium | High | Connection pooling, presence optimization, upgrade plan |
| **WebRTC media server scaling** | Medium | High | LiveKit autoscaling; fallback to audio-only; TURN servers |
| **AI API latency variance** | High | Medium | Streaming responses, request timeout (30s), mock fallback |
| **pgvector performance at scale** | Low | Medium | HNSW indexes, partition by user_id, monitor query plans |
| **CRDT conflict resolution bugs** | Medium | High | Yjs battle-tested; extensive E2E testing; conflict monitoring |
| **Browser compatibility (TF.js, WebRTC, Web Speech)** | Medium | Medium | Progressive enhancement; graceful degradation; polyfills |
| **Bundle size (TF.js + MediaPipe + Yjs + Monaco)** | High | Medium | Code splitting; lazy load AI/voice/rooms; target <500KB initial |

### 7.3 Security Risks

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| **Prompt injection in AI teacher/facilitator** | High | Critical | Phase 9 safety layer (injection detection, sanitization); periodic re-audit; separate system prompts |
| **PII in AI conversations** | Medium | High | Phase 9 PII redaction; user education; automated scanning of stored conversations |
| **WebRTC media interception** | Low | Critical | DTLS-SRTP encryption; TURN over TLS; no media persistence without consent |
| **Facial data exfiltration** | Low | Critical | **Zero server-side video**; MediaPipe runs in-browser; only abstract affect signals transmitted; audit |
| **Realtime authorization bypass** | Medium | High | RLS on all room tables; Supabase Realtime RLS (policies on channels); server-side presence validation |
| **Collaborative code execution abuse** | Medium | High | Pyodide/PGlite sandboxed in-browser; no server execution; resource limits (CPU/memory) via WASM |
| **AI facilitator manipulation** | Medium | Medium | Facilitator has restricted prompt; no access to user PII; rate limited; actions logged |

### 7.4 Privacy & Compliance Risks

| Risk | Regulation | Mitigation |
|------|------------|------------|
| **Facial analysis on minors** | COPPA, GDPR Art. 8 | Hard block for users <13; explicit parental consent for 13–17; default OFF for all |
| **Voice recordings as biometric data** | GDPR, BIPA (IL), CCPA | Opt-in per session; granular consent; deletion within 30 days; no training use without explicit consent |
| **AI conversation data as education records** | FERPA | Treat as PII; access controls; no disclosure without consent; retention policy |
| **Cross-border data transfer** | GDPR Ch. V | Supabase EU regions; media server EU regions; document data flows |
| **Right to be forgotten** | GDPR Art. 17 | Cascade delete: user → conversations, rooms, recordings, analytics, feedback; API + UI |
| **Data portability** | GDPR Art. 20 | Export API: JSON/CSV of all user data (conversations, progress, rooms, recordings) |

---

## 8. RECOMMENDED NEXT PHASE

### 8.1 Immediate Priority: Complete Phase 11 Pilot

**Do not start Phases 12–17 until Phase 11 pilot is complete and validated.**

The pilot (5–10 learners, 2 weeks) will answer the 10 core validation questions that determine whether Atlas has product-market fit *before* investing in AI teachers and collaborative infrastructure.

**Phase 11 Completion Checklist (from `ATLAS_PHASE11_PRE_IMPLEMENTATION_AUDIT.md`):**
- [ ] Connect analytics client SDK to lesson/exercise/assessment pages
- [ ] Create analytics ingestion API (`/api/analytics/events`)
- [ ] Build `FeedbackWidget.tsx` with triggers
- [ ] Create feedback API (`/api/feedback`)
- [ ] Implement guided onboarding flow (`/onboarding/page.tsx`)
- [ ] Seed baseline assessment task (debugging challenge)
- [ ] Seed final assessment task (comparable rubric)
- [ ] Connect dashboard to real progress data
- [ ] Run E2E tests for pilot workflows
- [ ] Execute pilot with 5–10 participants
- [ ] Produce `IMPLEMENTATION_REPORT.md` and `FINAL_CLOSURE_REPORT.md`

### 8.2 Post-Pilot: Phase 12 (AI Teacher Core)

**Start Phase 12 only after pilot shows GREEN/YELLOW on success criteria.**

Phase 12 is the logical next step because:
1. **Builds on Phase 9** — all schema, providers, safety, personalization exist; only UI/API integration missing
2. **Validates AI value** — pilot measures baseline learning effectiveness; AI teacher measures *incremental* value
3. **Enables Phases 13–16** — multimodal, voice, facilitator all require persistent teacher context
4. **Manageable scope** — 4–6 weeks, clear deliverables, leverages existing Supabase/Next.js stack

### 8.3 Phase 12 Prerequisites (Must Complete First)

| Prerequisite | Status | Action |
|--------------|--------|--------|
| Phase 9 UI Integration | 0% | Build API routes + components for hints, explanations, debug, recommendations, conversations |
| ESLint v9 Config Migration | 0% | Migrate `.eslintrc.json` → `eslint.config.js` (blocks CI) |
| GitHub Actions CI/CD | 0% | Typecheck, lint, unit, build, E2E (with Supabase service container) |
| pgvector Extension | 0% | `CREATE EXTENSION vector` in Supabase |
| pg_cron Extension | 0% | `CREATE EXTENSION pg_cron` for summarization jobs |
| Supabase Realtime Enabled | 0% | Enable in Supabase dashboard (needed for Phase 15 but good to verify early) |

---

## 9. IMPLEMENTATION SEQUENCE SUMMARY

```
NOW (Week 1–2)          → Complete Phase 11 Pilot (P0 items only)
WEEK 3–4                → Phase 11 Pilot Execution + Analysis
WEEK 5                  → Pilot Report + Go/No-Go Decision
────────────────────────────────────────────────────────────
IF GREEN/YELLOW:
WEEK 6–7                → Phase 9 UI Integration (API routes + components)
WEEK 8                  → ESLint v9 + CI/CD + pgvector/pg_cron
WEEK 9–14               → Phase 12: AI Teacher Core & Persistence
WEEK 15–20              → Phase 13: Adaptive Multimodal Teaching (parallel with Phase 14 start)
WEEK 15–22              → Phase 14: Real-Time Voice & Optional Expression Analysis
WEEK 18–23              → Phase 15: Learning Rooms Infrastructure (Realtime enable)
WEEK 24–31              → Phase 16: Collaborative Coding & Group AI Facilitation
WEEK 32–37              → Phase 17: Production Hardening, Compliance & Launch
────────────────────────────────────────────────────────────
TOTAL POST-PILOT: ~9 months to Phase 17 launch readiness
```

---

## 10. VALIDATION CHECKLIST FOR THIS REPORT

- [x] Existing project status audited from `ATLAS_OVERALL_STATUS_AUDIT.md` and Phase 11 documents
- [x] Phase 9 AI infrastructure fully documented (schema, providers, service, safety, personalization, prompts)
- [x] Real-time/collaborative infrastructure confirmed as non-existent
- [x] Phase 11 pilot infrastructure status documented (what's built vs. missing)
- [x] 10 new capabilities mapped to 3 architectural pillars with dependencies
- [x] Expanded phase sequence (1–17) with detailed Phase 12–17 scope
- [x] Dependency analysis with critical path, parallel workstreams, migration sequence
- [x] Documentation update list (10 existing + 6 new documents)
- [x] 10 unresolved decisions documented with recommendations
- [x] Cost analysis at 3 scales with mitigation strategies
- [x] Infrastructure, security, privacy/compliance risks catalogued
- [x] Recommended next phase (Complete Phase 11 → Phase 12) with prerequisites
- [x] **Explicit confirmation: No implementation started for any new capability**

---

## 11. APPENDIX: QUICK REFERENCE — NEW TABLES BY PHASE

### Phase 12: AI Teacher Core (4 tables)
```sql
ai_teacher_profiles          -- Per-user teacher config, memory, personality
ai_conversation_summaries    -- Periodic LLM summaries of conversations
modality_effectiveness       -- User × concept × modality → pre/post scores
concept_effectiveness        -- Aggregated concept learning analytics
```

### Phase 13: Multimodal Engine (3 tables)
```sql
teaching_modalities          -- Registry of available modalities
concept_modality_map         -- Concept → effective modalities (learned)
modality_compositions        -- AI-generated multi-modality lesson variants
```

### Phase 14: Voice/Face (3 tables)
```sql
voice_sessions               -- WebRTC session metadata, STT/TTS config
face_consent_logs            -- Immutable audit trail of facial analysis consent
affect_signals               -- Ephemeral (not stored) — transmitted in realtime only
```

### Phase 15: Rooms (8 tables)
```sql
rooms                        -- Room metadata, type, settings, owner
room_participants            -- Membership, role, joined_at, last_seen
room_messages                -- Chat messages, threads, reactions, attachments
room_sessions                -- Scheduled/ad-hoc sessions, agenda, recording
room_settings                -- Per-room configuration (public/private, max, AI facilitator)
room_ai_facilitators         -- Facilitator config, personality, permissions
room_recordings              -- Session recordings, consent, access control
room_invitations             -- Invite tokens, expires, role, status
```

### Phase 16: Collaborative Coding (4 tables)
```sql
room_code_snapshots          -- Periodic code state snapshots (CRDT baseline)
room_code_operations         -- Yjs operations log for replay/debug
collaborative_sessions       -- Active coding session metadata, driver, mode
code_reviews                 -- In-room PR workflow: changes, reviews, approvals
```

### Phase 17: Compliance (4 tables)
```sql
consent_records              -- Granular consent per feature per session
data_export_requests         -- GDPR Art. 20 requests, status, delivered_at
deletion_requests            -- GDPR Art. 17 requests, status, completed_at
audit_logs (extend)          -- Security/compliance events, immutable
```

---

*Report generated as documentation exercise only. No code changes were made.*