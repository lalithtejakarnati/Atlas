# Atlas Phase 11 Success Criteria

**Version:** 1.0  
**Date:** 2026-11-22  
**Status:** DRAFT - For Implementation

---

## 1. Success Criteria Framework

### 1.1 Evaluation Tiers

| Tier | Description | Consequence if Not Met |
|---|---|---|
| **P0 - Pilot Blockers** | Must work for pilot to proceed | Delay pilot launch |
| **P1 - Core Validation** | Must work to answer validation questions | Pilot runs but data incomplete |
| **P2 - Quality Signals** | Desired for strong evidence | Weaker conclusions |
| **P3 - Nice to Have** | Improves pilot experience | No impact on validation |

### 1.2 Small-N Reality Check

> **Critical Reminder:** With N=5-10, **statistical significance is impossible**. Success criteria are *directional thresholds* for go/no-go decisions, not statistical tests. Report exact N and confidence intervals always.

---

## 2. P0 - Pilot Blockers (Must Pass)

| # | Criterion | Measurement | Threshold | Verification |
|---|---|---|---|---|
| **P0-1** | **Onboarding completes without errors** | % enrolled who reach `onboarding_completed` event | ≥ 80% | Analytics query |
| **P0-2** | **First meaningful learning action** | % activated who complete ≥1 lesson OR attempt ≥1 exercise in 48h | ≥ 80% | Analytics query |
| **P0-3** | **Assigned core tasks completable** | % of protocol-assigned tasks (baseline, 6 lessons, 5 exercises, debugging challenge, final assessment, project) completed | ≥ 70% | Task tracking + analytics |
| **P0-4** | **Zero critical workflow failures** | Count of unresolved P0 bugs blocking core flow (auth, lesson nav, exercise submit, assessment submit) | 0 | Bug triage board |
| **P0-5** | **Cross-user data isolation** | RLS verification: User A cannot read User B progress via API/UI | 0 violations | Automated RLS test + manual spot-check |
| **P0-6** | **Feedback collection functional** | % participants who submit ≥1 feedback (widget or questionnaire) | ≥ 70% | `learner_feedback` count |
| **P0-7** | **Analytics pipeline operational** | Events ingested → stored → queryable for all pilot participants | 100% event types | Spot-check 3 participants |

---

## 3. P1 - Core Validation (Must Work for Answers)

| # | Criterion | Measurement | Target | Validation Question |
|---|---|---|---|---|
| **P1-1** | **Journey navigation works** | `journey_selected` → `lesson_started` → `lesson_completed` funnel | ≥ 60% complete first lesson | Q2: Independent navigation |
| **P1-2** | **Coding environment reliable** | `code_execution_success_rate` (excludes syntax errors) | ≥ 85% | Q4: Environment success |
| **P1-3** | **Debugging challenges functional** | Debugging challenge completions with tests passing | ≥ 50% of attempters | Q5: Debug not copy |
| **P1-4** | **Baseline → Final assessment comparable** | Same 7-point rubric applied to both; automated or manual scoring works | Rubric implemented for both | Q6: Skill improvement |
| **P1-5** | **Return engagement measurable** | `return_session_rate` (activity on ≥2 distinct days) | ≥ 40% | Q8: Voluntary return |
| **P1-6** | **Project submission works** | `project_submitted` events recorded with GitHub URL or upload | ≥ 30% of participants | Q9: Feature value |

---

## 4. P2 - Quality Signals (Strengthens Conclusions)

| # | Criterion | Measurement | Target |
|---|---|---|---|
| **P2-1** | **Lesson completion rate** | `lesson_completion_rate` (started → completed) | ≥ 70% |
| **P2-2** | **Exercise completion rate** | `exercise_completion_rate` (attempted → all tests pass) | ≥ 60% |
| **P2-3** | **Hint usage declining** | `hints_used_per_exercise` trend over pilot | Downward trend |
| **P2-4** | **Independent completion** | `independent_completion_rate` (0 hints) | ≥ 30% |
| **P2-5** | **Assessment improvement (directional)** | `assessment_improvement_rate` (% with positive change) | > 50% |
| **P2-6** | **NPS positive** | `net_promoter_score` | > 0 |
| **P2-7** | **Continued use intent** | `continued_use_self_reported` (% Yes) | ≥ 50% |
| **P2-8** | **Editor performance** | `editor_load_time_ms` median < 5000; `execution_latency_ms` Python < 10000, SQL < 5000 | Met |
| **P2-9** | **Accessibility** | `accessibility_barrier_count` (critical/serious) | 0 |

---

## 5. P3 - Nice to Have

| # | Criterion | Measurement | Target |
|---|---|---|---|
| **P3-1** | **Voluntary continuation (behavioral)** | Activity Days 15-21 | Any |
| **P3-2** | **SUS score** | `system_usability_score` | ≥ 68 |
| **P3-3** | **Feature usage diversity** | Participants using ≥3 feature types | ≥ 50% |
| **P3-4** | **Error message helpfulness** | `error_message_helpfulness_rating` | ≥ 4.0 |
| **P3-5** | **Exit interview completion** | Optional interviews conducted | ≥ 3 |

---

## 6. Go/No-Go Decision Matrix

### Pilot Launch (Day -1) - Requires ALL P0 Ready
```
✅ P0-1 through P0-7 all GREEN → LAUNCH
❌ Any P0 RED → DELAY (fix, re-verify)
```

### Pilot Continuation (Day 7) - Checkpoint
```
✅ ≥ 3 participants active (return_session_rate > 0) → CONTINUE
✅ No new P0 bugs introduced → CONTINUE
❌ < 3 active OR new P0 blocker → EARLY TERMINATION DECISION
```

### Pilot Conclusion (Day 14) - Assessment
```
GREEN:  P0 all met + P1 ≥ 4/6 met + P2 ≥ 4/9 met
YELLOW: P0 all met + P1 ≥ 3/6 met + P2 ≥ 3/9 met  
RED:    Any P0 failed OR P1 < 3/6 OR P2 < 3/9
```

### Phase 12 Recommendation
| Outcome | Recommendation |
|---|---|
| **GREEN** | Proceed to Phase 12 (Beta Launch prep) |
| **YELLOW** | Targeted fixes → 2-week extension → Re-assess |
| **RED** | Major redesign needed → Back to discovery |

---

## 7. Measurement Methods

### 7.1 Automated (Analytics)
```sql
-- P0-1: Onboarding completion
SELECT COUNT(DISTINCT user_id) FILTER (WHERE event_type = 'onboarding_completed') * 100.0 
     / COUNT(DISTINCT user_id) FROM pilot_participants pp JOIN analytics_events ae ON ae.user_id = pp.user_id;

-- P0-2: First meaningful action
SELECT COUNT(DISTINCT user_id) FILTER (WHERE 
  EXISTS (SELECT 1 FROM analytics_events WHERE event_type IN ('lesson_completed', 'exercise_started') 
    AND user_id = pp.user_id AND created_at <= pp.enrolled_at + INTERVAL '48h')
) * 100.0 / COUNT(*) FROM pilot_participants pp;

-- P1-2: Code execution success (excluding syntax errors)
SELECT COUNT(*) FILTER (WHERE event_type = 'code_execution_succeeded') * 100.0 
     / (COUNT(*) FILTER (WHERE event_type IN ('code_execution_succeeded', 'code_execution_failed'))
        - COUNT(*) FILTER (WHERE event_type = 'code_execution_failed' AND payload->>'error_type' = 'syntax'))
FROM analytics_events WHERE cohort_id = '...';
```

### 7.2 Manual (Admin Review)
- **P0-3**: Cross-reference protocol task list with `analytics_events` per participant
- **P0-4**: Bug triage board review
- **P0-5**: Run RLS test script + spot-check 2 participants
- **P1-4**: Verify both assessments use identical rubric dimensions

### 7.3 Self-Reported (Questionnaires)
- **P1-6, P2-6, P2-7, P3-2**: Final questionnaire responses

---

## 8. Reporting Template

### Daily Pilot Dashboard (Days 0-14)
| Metric | Day 0 | Day 1 | ... | Day 14 | Target |
|---|---|---|---|---|---|
| Active participants |  |  |  |  | - |
| Onboarding completion |  |  |  |  | ≥80% |
| Lessons completed (total) |  |  |  |  | - |
| Exercises completed (total) |  |  |  |  | - |
| Feedback submissions |  |  |  |  | - |
| Open P0 bugs |  |  |  |  | 0 |

### Final Pilot Report (Day 15)
```markdown
# Atlas Pilot Report - Cohort [ID]

## Participants
- Enrolled: N
- Activated: N (X%)
- Completed pilot: N (X%)

## P0 Blockers (All Must Pass)
| Criterion | Result | Evidence |
|---|---|---|
| P0-1 Onboarding | ✅/❌ | X% (N/N) |
| ... | | |

## P1 Core Validation
| Criterion | Result | Evidence |
|---|---|---|
| P1-1 Journey nav | ✅/❌ | X% funnel |
| ... | | |

## P2 Quality Signals
| Criterion | Result | Value | Target |
|---|---|---|---|
| P2-1 Lesson completion | ✅/❌ | X% | ≥70% |
| ... | | | |

## Assessment Comparison
| Participant | Baseline | Final | Change |
|---|---|---|---|
| 1 | 3 | 5 | +2 |
| ... | | | |
| **Mean** | **X** | **Y** | **+Z** |

## Feedback Themes
### Top Confusions (from 'confusing' category)
1. [Theme] - N mentions
2. ...

### Top Frustrations (from 'broken' category)
1. [Theme] - N mentions
2. ...

### Most Valuable Features (Q3)
1. [Feature] - N votes
2. ...

## Recommendation
[GREEN/YELLOW/RED] → [Proceed to Phase 12 / Extend & Fix / Redesign]

## Limitations
- N = [X]
- Self-selection bias: volunteers only
- No control group
- 2-week window only
```

---

## 9. Escalation Path

| Issue | Owner | SLA |
|---|---|---|
| P0 blocker during pilot | Tech Lead | Fix within 4 hours or pause affected participant |
| Data pipeline failure | Backend | Restore within 2 hours |
| Participant withdrawal | Admin | Process within 24 hours |
| Safety/ethics concern | Project Owner | Immediate |

---

*These criteria are calibrated for a 5-10 participant, 2-week pilot. Adjust thresholds only with Project Owner agreement before pilot launch.*