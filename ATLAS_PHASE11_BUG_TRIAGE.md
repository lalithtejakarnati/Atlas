# Atlas Phase 11 Bug Triage Process

**Version:** 1.0  
**Date:** 2026-11-22  
**Status:** DRAFT - For Implementation

---

## 1. Triage Principles

### 1.1 Pilot Context
- **5-10 participants**, **2 weeks**, **no dedicated QA team**
- **Goal**: Unblock learners, preserve data integrity, maintain trust
- **Philosophy**: Fix forward for P0/P1; document & defer for P2/P3

### 1.2 Severity Definitions (Pilot-Adapted)

| Severity | Label | Definition | Pilot Impact | Response |
|---|---|---|---|---|
| **P0** | **Blocker** | Core workflow broken for ≥1 participant; data loss risk; security exposure | Pilot cannot proceed | **Immediate** (≤4h): Fix or workaround; pause affected user if needed |
| **P1** | **Critical** | Major feature broken; wrong data recorded; significant friction | Validation question unanswerable | **Same day** (≤8h): Fix before next participant hits it |
| **P2** | **Major** | Feature degraded; confusing but workable; non-critical data gap | Weakens evidence quality | **Within 48h**: Fix if simple; else document workaround |
| **P3** | **Minor** | Cosmetic; enhancement; edge case; known limitation | No validation impact | **Backlog**: Defer to post-pilot |

---

## 2. Triage Process

### 2.1 Incoming Channels
| Channel | Handler | SLA to Triage |
|---|---|---|
| Participant email/slack | Admin | ≤2h |
| Analytics alert (error spike) | Tech Lead | ≤1h |
| Automated test failure (CI) | Tech Lead | ≤30m |
| Admin dashboard observation | Admin | ≤4h |
| Self-discovered during admin review | Tech Lead | Immediate |

### 2.2 Triage Steps (≤15 min per bug)

```
1. REPRODUCE: Can we reproduce? (Y/N) → If N, ask for steps / screen recording
2. CLASSIFY: Severity (P0-P3) using decision tree below
3. ASSIGN: Owner + target fix date
4. WORKAROUND: Document participant workaround if P0/P1
5. COMMUNICATE: Update participant if they reported it
6. TRACK: Add to pilot bug board (GitHub Issues + label: pilot-bug)
```

### 2.3 Severity Decision Tree

```
START: Is any participant blocked from core task (onboard, lesson, exercise, assessment, project)?
  │
  ├─ YES → Is there a workaround taking <5 min?
  │         ├─ YES → P1 (Critical - workaround exists)
  │         └─ NO  → P0 (Blocker)
  │
  └─ NO: Is data integrity affected (wrong progress, lost submissions, cross-user leak)?
            ├─ YES → P0 (Blocker - data trust)
            └─ NO: Is a validation metric unmeasurable?
                      ├─ YES → P1 (Critical - evidence gap)
                      └─ NO: Is it confusing/frustrating but workable?
                                ├─ YES → P2 (Major)
                                └─ NO  → P3 (Minor)
```

---

## 3. Common Pilot Bug Patterns & Classification

| Symptom | Likely Severity | Typical Cause | Quick Check |
|---|---|---|---|
| "Can't sign in" | P0 | Cookie/middleware | Check `sb-127-auth-token` in DevTools |
| "Progress not saving" | P0 | RLS / API / network | Check Network tab → `/api/progress` |
| "Exercise tests never pass" | P0/P1 | Test bug / environment | Run test manually in playground |
| "Code execution hangs" | P1 | Pyodide/PGlite timeout | Check console for WASM errors |
| "Lesson shows completed but isn't" | P1 | Cache / race condition | Hard refresh; check DB directly |
| "Can't find next lesson" | P2 | Navigation UX | Observe participant |
| "Error message unhelpful" | P2 | Missing error mapping | Check error boundary logs |
| "Page layout broken on mobile" | P3 | CSS | Not pilot-blocking |
| "Typo in lesson content" | P3 | Content | Fix in seed data |

---

## 4. Bug Board (GitHub Issues)

### 4.1 Labels
```
pilot-bug           # All pilot bugs
pilot-p0-blocker    # P0
pilot-p1-critical   # P1
pilot-p2-major      # P2
pilot-p3-minor      # P3
pilot-workaround    # Has documented workaround
pilot-fixed         # Verified fixed in pilot env
pilot-deferred      # Deferred to post-pilot
```

### 4.2 Issue Template
```markdown
## Pilot Bug Report

**Severity:** P0 / P1 / P2 / P3
**Reported by:** [participant_id / admin / analytics]
**Date:** YYYY-MM-DD
**Participant(s) affected:** [IDs or "all"]

### Description
[What happened vs expected]

### Reproduction
1. [Steps]
2. 
3. 

### Impact on Pilot
- Blocks: [onboarding / lesson / exercise / assessment / project]
- Data risk: [none / progress loss / wrong data / cross-user]
- Validation question affected: [Q1-Q10 or N/A]

### Workaround (if any)
[Steps for participant to continue]

### Environment
- Browser: 
- OS: 
- Cohort: 

### Owner: @
### Target Fix: YYYY-MM-DD
```

---

## 5. Workaround Library (Pre-Populated)

| Bug Pattern | Workaround | Severity Cap with Workaround |
|---|---|---|
| Exercise test flaky | "Run tests again" / "Refresh page" | P1 |
| Progress not showing | "Hard refresh (Cmd+Shift+R)" | P1 |
| Code execution timeout | "Simplify code; avoid infinite loops" | P1 |
| Can't submit assessment | "Use direct API call via admin" | P0→P1 |
| Navigation confusing | "Use direct URL: /learning/[journey]/[course]/[lesson]" | P2 |
| Feedback widget not opening | "Use questionnaire link emailed" | P2 |

---

## 6. Communication Protocol

### 6.1 Participant-Facing
- **P0/P1 affecting them**: Direct message within 2h with workaround + ETA
- **P2/P3**: No proactive communication unless they ask
- **Fixed**: "The issue you reported is now fixed. Please try again."

### 6.2 Internal
- **Daily 9am standup** (async): Review new P0/P1, status of open
- **Slack #pilot-bugs**: Real-time alerts for P0
- **End-of-day summary**: Open bug count by severity

### 6.3 Escalation
```
P0 not fixed in 4h  → Tech Lead + Project Owner
P1 not fixed in 8h  → Tech Lead
P0 data loss risk   → Immediate: Project Owner + backup/restore plan
```

---

## 7. Pre-Pilot Bug Scrub (Day -1)

### 7.1 Mandatory Checks
- [ ] Run full E2E suite (39 tests) - all pass
- [ ] Run RLS/IDOR verification script - 0 violations
- [ ] Test auth flow with 2 test users - isolation confirmed
- [ ] Test baseline assessment end-to-end - submits, scores, records
- [ ] Test final assessment end-to-end - submits, scores, records
- [ ] Test debugging challenge - loads, runs, submits
- [ ] Test project submission - accepts GitHub URL/zip
- [ ] Verify analytics events fire for all 24 event types
- [ ] Verify feedback widget appears on lesson/exercise pages
- [ ] Verify Week 1 & Final questionnaires deploy
- [ ] Spot-check 3 participants' data in admin dashboard

### 7.2 Known Issues (Documented, Accepted)
| Issue | Severity | Workaround | Deferred? |
|---|---|---|---|
| Monaco editor slow initial load (~3-5s) | P3 | N/A | Yes - known WASM limitation |
| Pyodide first execution slower (~2s) | P3 | N/A | Yes - WASM cold start |
| ESLint 529 warnings (pre-existing) | P3 | `ignoreDuringBuilds` | Yes - non-blocking |
| Prerequisite tests skipped (need seed) | P2 | Manual verification | Yes - CI seed pending |

---

## 8. During-Pilot Monitoring

### 8.1 Automated Alerts (Supabase Functions + Cron)
```sql
-- Error rate spike (>10% of executions failing in 1h)
SELECT COUNT(*) FILTER (WHERE event_type LIKE '%_failed') * 100.0 
     / COUNT(*) FILTER (WHERE event_type LIKE '%_execution%')
FROM analytics_events 
WHERE created_at > NOW() - INTERVAL '1 hour'
GROUP BY date_trunc('hour', created_at)
HAVING ... > 10;
```

### 8.2 Daily Manual Checks (Admin)
- [ ] All enrolled participants have activity (or flagged as inactive)
- [ ] No new P0 bugs
- [ ] Analytics events flowing (check last event < 1h ago for active users)
- [ ] Feedback submissions coming in
- [ ] Assessment submissions recorded

---

## 9. Post-Pilot Bug Cleanup

### 9.1 Classification Review
- Re-triage all open bugs with fresh eyes
- Confirm P3 deferrals are truly non-blocking
- Convert workarounds to proper fixes for Phase 12

### 9.2 Bug Retrospective
| Metric | Target |
|---|---|
| P0 bugs during pilot | 0 |
| P1 bugs during pilot | ≤ 2 |
| Mean time to workaround (P0/P1) | < 2h |
| Mean time to fix (P1) | < 24h |
| Participant-reported bugs with workaround | 100% |

---

## 10. Emergency Procedures

### 10.1 Data Corruption / Loss
1. **Stop** all writes to affected table (RLS policy `USING (false)`)
2. **Assess** scope via `pg_dump` / point-in-time recovery
3. **Restore** from latest backup (Supabase PITR: 1h granularity)
4. **Verify** participant data integrity
5. **Communicate** to affected participants

### 10.2 Security Incident (Cross-User Access)
1. **Revoke** affected user sessions immediately
2. **Audit** access logs for extent
3. **Patch** RLS policy / API bug
4. **Verify** fix with automated test
5. **Report** to Project Owner within 1h

### 10.3 Platform Outage (Supabase / Vercel)
1. **Confirm** via status page
2. **Communicate** to participants: "Platform issue, will resume shortly"
3. **Track** downtime for pilot schedule adjustment
4. **Extend** pilot by downtime duration if > 4h

---

*This triage process is designed for a 2-week pilot with minimal ops overhead. Simplify further if team capacity requires.*