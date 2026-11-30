# Atlas Phases 12-17 Implementation Plan

## Current State Summary (as of 2026-11-22)

### Completed Phases:
- **Phase 1-3**: Foundation, Auth, Database - COMPLETE
- **Phase 4**: Core Learning Platform - 75% (missing bookmarks, preferences, continue learning)
- **Phase 5**: Interactive Coding - 90% (missing JS/TS execution, resource limits)
- **Phase 6**: Curriculum - 85% (172 lessons, 17 courses)
- **Phase 7**: Assessment & Competency - 90% (full engine, 5 question types, 84 tests)
- **Phase 8**: Projects & Portfolio - 25% (schema + catalogue UI only)
- **Phase 9**: AI Infrastructure - 40% (schema + providers + safety, but no teacher identity/memory)
- **Phase 10**: QA - 30% (tests pass, no CI/CD)
- **Phase 11**: Pilot - 0% (protocol exists, no implementation)

### Existing AI Infrastructure (Phase 9):
- Provider abstraction: mock, openai, anthropic, local (Ollama)
- Safety: prompt injection detection, PII redaction, assessment integrity, rate/cost limits
- API routes: conversations, hint, explain, debug, recommendations, usage
- Database: ai_conversations, ai_messages, ai_interactions, ai_recommendations, ai_usage_tracking, ai_prompt_versions, ai_safety_events, ai_rate_limits, ai_cost_limits
- Service layer: AIService with hint/explanation/debug/recommendation/conversation methods

### Key Gaps for Phase 12+:
1. **No persistent teacher identity** - each student should have consistent teacher
2. **No learner memory** - no long-term memory across sessions
3. **No curriculum-aware teaching** - AI doesn't understand lesson context deeply
4. **No visual teaching** - no diagrams, animations, interactive simulations
5. **No voice interaction** - text only
6. **No learning rooms/communities** - no social features
7. **No collaborative coding** - no Yjs/real-time sync
8. **No production hardening** - no monitoring, rollback, compliance

---

## Phase 12: AI Teacher Core & Persistence

### Scope
- Persistent teacher identity per student
- Learner memory system (facts, preferences, patterns, evidence)
- Teacher conversation system with context restoration
- Curriculum-aware teaching (lesson context, objectives, prerequisites)
- AI Gateway enhancements (provider capability detection, health checks)
- AI Safety hardening

### Database Migrations Needed
1. `teacher_identities` - stable teacher persona per student
2. `learner_memory` - structured memory with types (observed, inferred, preference, evidence)
3. `teacher_conversations` - enhanced with teaching context
4. `teaching_sessions` - track teaching interactions
5. `teaching_activities` - structured teaching actions

### Implementation Tasks
- [ ] Create database migrations
- [ ] Implement teacher identity service
- [ ] Implement learner memory service (CRUD, retrieval, correction, deletion)
- [ ] Implement conversation context restoration
- [ ] Implement curriculum-aware context building
- [ ] Enhance AI Gateway with provider capabilities
- [ ] Add comprehensive AI safety tests
- [ ] Create unit tests for all new services
- [ ] Update API routes for new functionality

---

## Phase 13: Adaptive Multimodal Teaching Engine

### Scope
- Structured teaching engine (introduce, explain, break down, example, analogy, demonstrate, question, check, hint, guide, exercise, project, revisit)
- Adaptive teaching (depth, pace, vocabulary, examples, difficulty, practice, visual, guidance, exercise type)
- Visual teaching components (flowcharts, architecture diagrams, data structures, algorithms, execution flows, interactive simulations)
- Interactive practice generation (exercises, debugging, code completion, concept checks, SQL, mini-projects)
- Teaching session continuity (restore lesson, objective, concept, exercise, doubts, next activity)

### Implementation Tasks
- [ ] Create TeachingEngine class with teaching strategies
- [ ] Implement adaptive parameter selection based on evidence
- [ ] Build visual rendering components (Mermaid, React Flow, SVG, KaTeX)
- [ ] Create interactive diagram/simulation components
- [ ] Implement practice generator with deterministic validation
- [ ] Build session continuity service
- [ ] Add teaching mode selection (teaching/doubt/practice)
- [ ] Create comprehensive tests

---

## Phase 14: Real-time Voice & Optional Expression Analysis

### Scope
- Voice interaction (mic permission, speech input, recognition, responses, playback, streaming, barge-in, controls)
- Mid-lesson doubt handling (interrupt, capture, understand context, explain, resume)
- Teaching voice behavior (teaching/doubt/practice modes)
- Optional facial signal analysis (MediaPipe, privacy-first, opt-in only)

### Implementation Tasks
- [ ] Implement Web Speech API integration (browser-native)
- [ ] Add Whisper.cpp local option for STT
- [ ] Add Piper/Kokoro local TTS option
- [ ] Create voice conversation manager with turn management
- [ ] Implement doubt interruption handling
- [ ] Build voice UI components (mic button, waveform, controls)
- [ ] Add camera permission flow with consent
- [ ] Implement MediaPipe Face Landmarker (local only)
- [ ] Create expression analysis service (supplementary signals only)
- [ ] Add privacy controls and transparency
- [ ] Text fallback for all voice features

---

## Phase 15: Learning Rooms Infrastructure

### Scope
- Room types (public, private, discoverable, invitation-only, drop-in, scheduled)
- Room creation with abuse protection
- Membership/roles (owner, moderator, member)
- Room discovery (subject, technology, skill level, interest, activity)
- Discussions and presence (messages, history, online, typing, notifications)
- Scheduled sessions (title, description, time, host, capacity, registration, AI plan)
- Room AI facilitator (separate from personal teacher, shared context only)
- Moderation and safety

### Database Migrations Needed
1. `learning_rooms` - room metadata
2. `room_memberships` - user-room relationships with roles
3. `room_invitations` - invitation system
4. `room_messages` - discussions
5. `room_sessions` - scheduled sessions
6. `room_session_registrations` - attendee tracking
7. `room_moderation` - reports, blocks, actions

### Implementation Tasks
- [ ] Create database migrations with RLS
- [ ] Implement room CRUD API
- [ ] Implement membership management
- [ ] Build room discovery with filters
- [ ] Implement real-time discussions (Supabase Realtime)
- [ ] Create session scheduling system
- [ ] Implement group AI facilitator (isolated from personal teacher)
- [ ] Build moderation tools
- [ ] Create room UI components

---

## Phase 16: Collaborative Coding & Group AI Facilitation

### Scope
- Shared coding workspace (Yjs + Monaco, cursor awareness, presence, persistence, auth)
- Shared learning activities (group challenges, pair programming, debugging, code review)
- Group AI facilitation (shared context only, no personal memory access)
- Whiteboard (Excalidraw or lightweight alternative)
- Voice/media for rooms (WebRTC, signaling, STUN/TURN - feasible scope)
- Session continuity (code, whiteboard, discussion, notes, progress)

### Implementation Tasks
- [ ] Integrate Yjs with Monaco Editor
- [ ] Implement collaborative document sync
- [ ] Add cursor awareness and presence
- [ ] Build shared workspace persistence
- [ ] Implement reconnection recovery
- [ ] Create group coding challenge system
- [ ] Build group AI facilitator with shared context
- [ ] Integrate Excalidraw for whiteboard
- [ ] Implement WebRTC signaling (if feasible within zero-cost)
- [ ] Document limitations if full media not possible
- [ ] Create session continuity service

---

## Phase 17: Production Hardening, Compliance & Launch

### Scope
- Security audit (auth, authz, RLS, IDOR, API, uploads, XSS, CSRF, SQLi, prompt injection, code execution, sessions, secrets, rate limiting, abuse, realtime, collaborative, AI isolation)
- Privacy & data governance (settings, consent, export, memory inspection/correction, deletion, retention, camera/voice consent, room privacy)
- Performance & reliability (DB, realtime, AI gateway, inference, concurrent sessions, collaborative, audio, memory, loading, recovery)
- Accessibility (keyboard, screen reader, contrast, captions, voice alt, reduced motion, responsive, errors)
- Monitoring (errors, API failures, AI availability, latency, resources, realtime failures, collab errors, security events, user reports)
- Release readiness (env config, deploy docs, migrations, backup, rollback, security/privacy checklists, runbook)

### Implementation Tasks
- [ ] Run security audit (automated + manual)
- [ ] Fix critical/high vulnerabilities
- [ ] Implement privacy controls and consent flows
- [ ] Add data export and deletion
- [ ] Performance testing and optimization
- [ ] Accessibility audit and fixes
- [ ] Set up monitoring (low-cost: Sentry free, Vercel Analytics, custom)
- [ ] Create deployment documentation
- [ ] Write operational runbooks
- [ ] Create release checklist
- [ ] Document known limitations
- [ ] Zero-cost infrastructure validation report

---

## Zero-Cost Infrastructure Validation

For each external dependency, document:
- Purpose, open-source status, license, hosting, free tier, limits, hardware, bandwidth, concurrency, charge potential, student setup required, Atlas compute required

Classify:
1. Fully local/open-source
2. Free hosted with quotas
3. Self-hosted requiring hardware
4. Paid/potentially billable

Produce capacity assessment for: dev, testing, pilot, 100 concurrent, 1000 concurrent, 10000 users

---

## Testing Strategy

### Unit Tests
- Teacher identity, learner memory, context retrieval, AI gateway, provider adapters, teaching logic, visual validation, voice state, consent logic, room permissions, collaboration state

### Integration Tests
- Auth + teacher creation, memory persistence, conversation restoration, lesson-aware teaching, AI provider failure, voice interruption, room creation, invitations, membership, group facilitator isolation, collaborative doc persistence, data deletion

### Security Tests
- Cross-student memory access, private room access, unauthorized API, IDOR, RLS bypass, prompt injection, unauthorized collab doc access, camera consent bypass, sensitive data exposure

### E2E Tests
Complete student journeys (17 scenarios from master prompt)

---

## Documentation Updates

- product-roadmap.md
- architecture.md
- database.md
- api.md
- security.md
- learning-experience.md
- DECISIONS.md
- CLAUDE.md
- ATLAS_OVERALL_STATUS_AUDIT.md
- RELEASE_CHECKLIST.md

New docs:
- AI teacher architecture
- Learner memory
- AI gateway
- Adaptive teaching
- Visual teaching
- Voice interaction
- Expression analysis privacy
- Learning Rooms
- Realtime architecture
- Collaborative coding
- Group AI facilitator
- Privacy and consent
- Infrastructure and cost constraints
- Deployment and operations

---

## Execution Order

1. **Phase 12** - Foundation for all AI teacher features
2. **Phase 13** - Builds on Phase 12 teaching engine
3. **Phase 14** - Adds voice to teaching engine
4. **Phase 15** - Social infrastructure (can parallel with 13/14)
5. **Phase 16** - Collaborative features (depends on 15)
6. **Phase 17** - Hardening (after all features)

Each phase must pass:
- TypeScript checks
- Lint checks
- Unit tests
- Build
- E2E tests (where applicable)
- Database migration verification
- RLS policy verification

---

## Risk Mitigation

| Risk | Mitigation |
|------|------------|
| Zero-cost AI inference at scale | Design provider-agnostic; support local/browser; document limits |
| Real-time collaboration complexity | Start with Yjs+Monaco; defer full WebRTC; document limits |
| Voice in browser compatibility | Progressive enhancement; text fallback always available |
| Facial analysis privacy concerns | Opt-in only; local processing; no storage; clear consent |
| Database migration conflicts | Additive migrations; test rollback; verify RLS |
| Scope creep | Strict phase gates; document deferred items |

---

## Next Immediate Actions

1. Create Phase 12 database migrations
2. Implement teacher identity service
3. Implement learner memory service
4. Enhance context building for curriculum awareness
5. Add comprehensive tests
6. Verify all checks pass

Let's begin with Phase 12.