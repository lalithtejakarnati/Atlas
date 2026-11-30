# Atlas Phase 11 Measurement Framework

**Version:** 1.0  
**Date:** 2026-11-22  
**Status:** DRAFT - For Implementation Planning

---

## Overview

This framework defines measurable pilot outcomes across 6 categories. Each metric includes: name, definition, calculation, data source, collection point, interpretation, and limitations.

**Core Principle:** Distinguish *behavioral evidence* (what learners actually do) from *self-reported feedback* (what learners say). Both are valuable but answer different questions.

---

## A. Activation Metrics

### A1. Onboarding Completion Rate
| Attribute | Detail |
|---|---|
| **Name** | `onboarding_completion_rate` |
| **Definition** | Percentage of enrolled participants who complete all onboarding steps |
| **Calculation** | `COUNT(users WHERE onboarding_steps_completed = total_steps) / COUNT(enrolled_participants) * 100` |
| **Data Source** | `analytics_events` (event_type: `onboarding_step_completed`), `pilot_participants` |
| **Collection Point** | Day 0 (onboarding session) |
| **Interpretation** | ≥80% = onboarding is understandable; <80% = onboarding has barriers |
| **Limitations** | Doesn't capture partial completion quality; step definition must be explicit |

### A2. Time to First Meaningful Action
| Attribute | Detail |
|---|---|
| **Name** | `time_to_first_meaningful_action_seconds` |
| **Definition** | Median time from account creation to first lesson completion or exercise attempt |
| **Calculation** | `MEDIAN(first_lesson_completed_at - created_at) OR MEDIAN(first_exercise_attempted_at - created_at)` |
| **Data Source** | `analytics_events` (`lesson_completed`, `exercise_started`), `profiles.created_at` |
| **Collection Point** | Continuous (Day 0-1) |
| **Interpretation** | <600s = quick engagement; >1800s = friction in discovery |
| **Limitations** | Doesn't account for participants who explore before acting |

### A3. Journey Selection Rate
| Attribute | Detail |
|---|---|
| **Name** | `journey_selection_rate` |
| **Definition** | Percentage of activated learners who select a learning journey within 24h |
| **Calculation** | `COUNT(DISTINCT user_id WHERE event_type = 'journey_selected' AND created_at < onboarding_completed_at + INTERVAL '24h') / COUNT(activated_learners) * 100` |
| **Data Source** | `analytics_events` (`journey_selected`) |
| **Collection Point** | Day 0-1 |
| **Interpretation** | High rate = clear navigation; low rate = journey discovery problem |
| **Limitations** | Some may select journey but not start lessons |

### A4. Activated Learner Definition
**An "activated learner" meets ALL of:**
1. Completed onboarding (all steps)
2. Selected a learning journey
3. Completed ≥1 lesson OR attempted ≥1 exercise
4. Within 48 hours of account creation

---

## B. Learning Engagement Metrics

### B1. Lesson Completion Rate
| Attribute | Detail |
|---|---|
| **Name** | `lesson_completion_rate` |
| **Definition** | Percentage of started lessons that reach completion |
| **Calculation** | `COUNT(lesson_completed) / COUNT(lesson_started) * 100` (per user, then median across cohort) |
| **Data Source** | `analytics_events` (`lesson_started`, `lesson_completed`), `lesson_progress.completed` |
| **Collection Point** | Continuous (Days 0-14) |
| **Interpretation** | ≥70% = lessons are completable; <50% = content/UX barriers |
| **Limitations** | Doesn't distinguish "abandoned" from "in progress"; page unload may not fire completion |

### B2. Exercise Attempt Rate
| Attribute | Detail |
|---|---|
| **Name** | `exercise_attempt_rate` |
| **Definition** | Percentage of available exercises that are attempted |
| **Calculation** | `COUNT(DISTINCT exercise_id WHERE exercise_started) / COUNT(DISTINCT exercise_id IN assigned_content) * 100` |
| **Data Source** | `analytics_events` (`exercise_started`), seed data for assigned exercises |
| **Collection Point** | Continuous |
| **Interpretation** | High = exercises discoverable and approachable |
| **Limitations** | "Available" definition depends on curriculum structure |

### B3. Exercise Completion Rate
| Attribute | Detail |
|---|---|
| **Name** | `exercise_completion_rate` |
| **Definition** | Percentage of attempted exercises that reach "all tests pass" |
| **Calculation** | `COUNT(exercise_completed WHERE tests_pass = true) / COUNT(exercise_started) * 100` |
| **Data Source** | `analytics_events` (`exercise_started`, `exercise_completed`), `exercise_state` API |
| **Collection Point** | Continuous |
| **Interpretation** | ≥60% = exercises well-calibrated; <40% = too hard or broken |
| **Limitations** | Some exercises may be intentionally challenging |

### B4. Code Execution Success Rate
| Attribute | Detail |
|---|---|
| **Name** | `code_execution_success_rate` |
| **Definition** | Percentage of code executions that complete without runtime error |
| **Calculation** | `COUNT(code_execution_succeeded) / (COUNT(code_execution_succeeded) + COUNT(code_execution_failed)) * 100` |
| **Data Source** | `analytics_events` (`code_execution_succeeded`, `code_execution_failed`) |
| **Collection Point** | Continuous |
| **Interpretation** | Measures environment reliability, not learner skill |
| **Limitations** | Syntax errors count as failures (expected during learning) |

### B5. SQL Execution Success Rate
| Attribute | Detail |
|---|---|
| **Name** | `sql_execution_success_rate` |
| **Definition** | Percentage of SQL executions that return results without error |
| **Calculation** | `COUNT(sql_execution_succeeded) / (COUNT(sql_execution_succeeded) + COUNT(sql_execution_failed)) * 100` |
| **Data Source** | `analytics_events` (`sql_execution_succeeded`, `sql_execution_failed`) |
| **Collection Point** | Continuous |
| **Interpretation** | Measures PGlite environment reliability |
| **Limitations** | Query syntax errors expected during learning |

### B6. Return Session Rate
| Attribute | Detail |
|---|---|
| **Name** | `return_session_rate` |
| **Definition** | Percentage of participants with activity on ≥2 distinct calendar days |
| **Calculation** | `COUNT(DISTINCT user_id WHERE COUNT(DISTINCT DATE(created_at)) >= 2) / COUNT(activated_learners) * 100` |
| **Data Source** | `analytics_events` (all events) |
| **Collection Point** | Days 1-14 |
| **Interpretation** | Voluntary return indicator; no streak mechanics |
| **Limitations** | Doesn't measure depth of return session |

### B7. Voluntary Continuation Rate
| Attribute | Detail |
|---|---|
| **Name** | `voluntary_continuation_rate` |
| **Definition** | Percentage of participants with learning activity after all assigned tasks complete (Day 14+) |
| **Calculation** | `COUNT(DISTINCT user_id WHERE EXISTS event AFTER Day 14 AND event_type IN ('lesson_started', 'exercise_started', 'project_started')) / COUNT(participants_who_completed_assigned) * 100` |
| **Data Source** | `analytics_events` |
| **Collection Point** | Day 15+ (post-pilot) |
| **Interpretation** | Strongest signal of genuine value |
| **Limitations** | Pilot ends at Day 14; limited observation window |

---

## C. Practical Skill Development Metrics

### C1. Baseline Assessment Score
| Attribute | Detail |
|---|---|
| **Name** | `baseline_assessment_score` |
| **Definition** | Score on standardized debugging task (0-7 points) |
| **Calculation** | Rubric-based scoring by evaluator (or automated if tests-only) |
| **Data Source** | `assessment_submissions` (baseline task), rubric evaluation |
| **Collection Point** | Day 0 (onboarding) |
| **Interpretation** | Establishes individual starting point |
| **Limitations** | Single task; rubric inter-rater reliability not established |

### C2. Final Assessment Score
| Attribute | Detail |
|---|---|
| **Name** | `final_assessment_score` |
| **Definition** | Score on comparable debugging task (0-7 points) |
| **Calculation** | Same rubric as baseline |
| **Data Source** | `assessment_submissions` (final task) |
| **Collection Point** | Day 13 |
| **Interpretation** | Measures change; paired with baseline |
| **Limitations** | Practice effect; task familiarity |

### C3. Assessment Improvement (Paired)
| Attribute | Detail |
|---|---|
| **Name** | `assessment_improvement_points` |
| **Definition** | Mean change in assessment score (final - baseline) |
| **Calculation** | `MEAN(final_score - baseline_score)` across participants with both scores |
| **Data Source** | `assessment_submissions` (both tasks) |
| **Collection Point** | Day 13 (after final) |
| **Interpretation** | >0 = improvement; statistical test: paired t-test or Wilcoxon |
| **Limitations** | **Small N (5-10): Not statistically conclusive. Report as directional.** |

### C4. Improvement Rate
| Attribute | Detail |
|---|---|
| **Name** | `assessment_improvement_rate` |
| **Definition** | Percentage of participants with positive score change |
| **Calculation** | `COUNT(final_score > baseline_score) / COUNT(participants_with_both) * 100` |
| **Data Source** | `assessment_submissions` |
| **Collection Point** | Day 13 |
| **Interpretation** | >50% = majority improved |
| **Limitations** | Doesn't account for magnitude |

### C5. Debugging-Specific Metrics
| Attribute | Detail |
|---|---|
| **Name** | `bugs_identified_rate`, `hints_used_per_exercise` |
| **Definition** | Number of bugs correctly identified in debugging challenges; hint requests per exercise |
| **Calculation** | From debugging challenge rubric breakdown; `COUNT(hint_requested)` per exercise |
| **Data Source** | `analytics_events` (`hint_requested`), debugging challenge results |
| **Collection Point** | Day 6 (debugging challenge), Day 13 (final) |
| **Interpretation** | Fewer hints + more bugs found = better debugging skill |
| **Limitations** | Hint system must exist and be instrumented |

### C6. Independent Completion Rate
| Attribute | Detail |
|---|---|
| **Name** | `independent_completion_rate` |
| **Definition** | Percentage of exercises completed with zero hints |
| **Calculation** | `COUNT(exercise_completed WHERE hints_used = 0) / COUNT(exercise_completed) * 100` |
| **Data Source** | `analytics_events` (`exercise_completed`, `hint_requested`) |
| **Collection Point** | Continuous |
| **Interpretation** | Higher = more independent problem-solving |
| **Limitations** | Hints may be appropriate for learning |

---

## D. Usability Metrics

### D1. Task Success Rate
| Attribute | Detail |
|---|---|
| **Name** | `task_success_rate` |
| **Definition** | Percentage of assigned pilot tasks completed successfully |
| **Calculation** | `COUNT(assigned_tasks_completed) / COUNT(assigned_tasks) * 100` |
| **Data Source** | `analytics_events` (completion events), pilot protocol task list |
| **Collection Point** | Day 14 |
| **Interpretation** | ≥70% = tasks are achievable |
| **Limitations** | "Assigned tasks" must be explicitly defined per participant |

### D2. Navigation Confusion Events
| Attribute | Detail |
|---|---|
| **Name** | `navigation_confusion_count` |
| **Definition** | Count of back-button presses, 404s, or repeated page visits within 30s |
| **Calculation** | Heuristic: `COUNT(page_view WHERE referrer = same_page AND time_diff < 30s) + COUNT(404_errors)` |
| **Data Source** | `analytics_events` (`page_view`, `navigation_error`) |
| **Collection Point** | Continuous |
| **Interpretation** | Higher = navigation unclear |
| **Limitations** | Heuristic; false positives possible |

### D3. Failed Interaction Rate
| Attribute | Detail |
|---|---|
| **Name** | `failed_interaction_rate` |
| **Definition** | Percentage of click/tap interactions that produce error or no response |
| **Calculation** | `COUNT(interaction_failed) / COUNT(interaction_attempted) * 100` |
| **Data Source** | `analytics_events` (`button_click_failed`, `form_submit_failed`, `link_navigation_failed`) |
| **Collection Point** | Continuous |
| **Interpretation** | >5% = reliability issues |
| **Limitations** | Requires client-side interaction instrumentation |

### D4. Coding Environment Usability
| Attribute | Detail |
|---|---|
| **Name** | `editor_load_time_ms`, `execution_latency_ms` |
| **Definition** | Median time to Monaco ready; median code execution round-trip |
| **Calculation** | `MEDIAN(monaco_ready_timestamp - page_load_timestamp)`, `MEDIAN(execution_complete - execution_start)` |
| **Data Source** | `analytics_events` (`editor_loaded`, `code_execution_started`, `code_execution_succeeded/failed`) |
| **Collection Point** | Continuous |
| **Interpretation** | Editor load <5s; execution <10s (Python), <5s (SQL) |
| **Limitations** | Network-dependent; report with network context |

### D5. Error Message Clarity
| Attribute | Detail |
|---|---|
| **Name** | `error_message_helpfulness_rating` |
| **Definition** | Self-reported rating of error message clarity (1-5) |
| **Calculation** | Mean rating from feedback widget after error events |
| **Data Source** | `learner_feedback` (context_type: 'exercise', triggered after execution error) |
| **Collection Point** | After code/SQL execution failures |
| **Interpretation** | ≥4 = helpful; <3 = confusing |
| **Limitations** | Self-reported; biased by frustration |

### D6. Accessibility Barrier Count
| Attribute | Detail |
|---|---|
| **Name** | `accessibility_barrier_count` |
| **Definition** | Number of critical/serious axe-core violations on pilot-critical pages |
| **Calculation** | Automated axe-core scan on: onboarding, lesson, exercise, dashboard, feedback pages |
| **Data Source** | Playwright + axe-core (existing accessibility tests) |
| **Collection Point** | Pre-pilot verification; post-pilot re-verification |
| **Interpretation** | 0 critical/serious = accessible |
| **Limitations** | Automated only; manual testing needed for full compliance |

---

## E. Retention & Continued Interest Metrics

### E1. Week 1 Retention
| Attribute | Detail |
|---|---|
| **Name** | `week1_retention_rate` |
| **Definition** | Percentage of activated learners with activity on Day 7 |
| **Calculation** | `COUNT(DISTINCT user_id WHERE DATE(created_at) = Day 7) / COUNT(activated_learners) * 100` |
| **Data Source** | `analytics_events` |
| **Collection Point** | Day 7 |
| **Interpretation** | Early retention signal |

### E2. Week 2 Retention
| Attribute | Detail |
|---|---|
| **Name** | `week2_retention_rate` |
| **Definition** | Percentage of activated learners with activity on Day 14 |
| **Calculation** | `COUNT(DISTINCT user_id WHERE DATE(created_at) = Day 14) / COUNT(activated_learners) * 100` |
| **Data Source** | `analytics_events` |
| **Collection Point** | Day 14 |
| **Interpretation** | Sustained engagement |

### E3. Continued Use Intent (Behavioral)
| Attribute | Detail |
|---|---|
| **Name** | `continued_use_behavioral` |
| **Definition** | Any learning activity in 7 days post-pilot (Days 15-21) |
| **Calculation** | `COUNT(DISTINCT user_id WHERE event_date BETWEEN Day 15 AND Day 21) / COUNT(pilot_completers) * 100` |
| **Data Source** | `analytics_events` |
| **Collection Point** | Day 21 |
| **Interpretation** | Strongest behavioral signal of value |

### E4. Continued Use Intent (Self-Reported)
| Attribute | Detail |
|---|---|
| **Name** | `continued_use_self_reported` |
| **Definition** | "Would you continue using Atlas?" (Yes/No/Maybe) |
| **Calculation** | `COUNT(response = 'Yes') / COUNT(responses) * 100` |
| **Data Source** | `learner_feedback` (final questionnaire) |
| **Collection Point** | Day 14 |
| **Interpretation** | Compare with behavioral to identify intention-action gap |

---

## F. Satisfaction & Perceived Value Metrics

### F1. Overall Usability (SUS-style)
| Attribute | Detail |
|---|---|
| **Name** | `system_usability_score` |
| **Definition** | 10-item System Usability Scale (adapted) |
| **Calculation** | Standard SUS scoring (0-100) |
| **Data Source** | `learner_feedback` (final questionnaire - add SUS items) |
| **Collection Point** | Day 14 |
| **Interpretation** | ≥68 = above average; ≥80 = excellent |
| **Limitations** | Self-reported; small N |

### F2. Perceived Usefulness
| Attribute | Detail |
|---|---|
| **Name** | `perceived_usefulness_score` |
| **Definition** | "Atlas helped me practice actual engineering skills" (1-5) |
| **Calculation** | Mean rating |
| **Data Source** | `learner_feedback` (final questionnaire Q1) |
| **Collection Point** | Day 14 |
| **Interpretation** | ≥4 = useful |

### F3. Confidence Change
| Attribute | Detail |
|---|---|
| **Name** | `confidence_change_coding`, `confidence_change_debugging` |
| **Definition** | Self-reported confidence change (post - pre) |
| **Calculation** | `MEAN(final_confidence - baseline_confidence)` |
| **Data Source** | Pre-pilot survey + final questionnaire Q2 |
| **Collection Point** | Day 0 and Day 14 |
| **Interpretation** | Positive = perceived growth |

### F4. Net Promoter Score (NPS)
| Attribute | Detail |
|---|---|
| **Name** | `net_promoter_score` |
| **Definition** | "Would you recommend Atlas?" (0-10) |
| **Calculation** | %Promoters (9-10) - %Detractors (0-6) |
| **Data Source** | `learner_feedback` (final questionnaire Q7) |
| **Collection Point** | Day 14 |
| **Interpretation** | >0 = positive; >30 = good; >50 = excellent |
| **Limitations** | Very small N; treat as directional |

### F5. Most Valuable Feature
| Attribute | Detail |
|---|---|
| **Name** | `most_valuable_feature` |
| **Definition** | Top-ranked feature from final questionnaire |
| **Calculation** | Mode of Q3 responses |
| **Data Source** | `learner_feedback` (final questionnaire Q3) |
| **Collection Point** | Day 14 |
| **Interpretation** | Guides feature investment |

### F6. Most Frustrating Feature
| Attribute | Detail |
|---|---|
| **Name** | `most_frustrating_feature` |
| **Definition** | Top-ranked frustration from final questionnaire |
| **Calculation** | Mode of Q4 responses |
| **Data Source** | `learner_feedback` (final questionnaire Q4) |
| **Collection Point** | Day 14 |
| **Interpretation** | Guides bug fixes / UX improvements |

---

## Summary: Metric Collection Points

| Phase | Metrics Collected |
|---|---|
| **Pre-Pilot** | Baseline confidence, experience, programming background |
| **Day 0 (Onboarding)** | A1-A4, C1, onboarding step timing |
| **Days 1-7 (Week 1)** | B1-B7, D1-D6, E1, Week 1 feedback |
| **Days 8-14 (Week 2)** | B1-B7, C2-C6, D1-D6, E2, project metrics |
| **Day 13** | C2, C3, C4 (final assessment) |
| **Day 14** | E2, E4, F1-F6 (final questionnaire) |
| **Day 15-21** | E3 (post-pilot behavioral) |

---

## Analysis Plan

### Primary Analysis (Pre-registered)
1. **Paired comparison:** Baseline vs Final assessment scores (Wilcoxon signed-rank)
2. **Activation funnel:** Onboarding → Journey → Lesson → Exercise completion rates
3. **Retention curve:** Daily active users over 14 days
4. **Qualitative synthesis:** Thematic analysis of open-text feedback

### Exploratory Analysis
- Feature usage correlation with assessment improvement
- Error rate correlation with completion rate
- Time-on-task vs outcome (cautious: time ≠ learning)

### Reporting Standards
- Report exact N for every metric
- Report confidence intervals where applicable
- Explicitly state: "N=5-10, directional only, not statistically significant"
- Separate behavioral metrics from self-reported
- Include limitations section in final report

---

*This framework is designed for implementation alongside the analytics specification. Metrics map directly to `analytics_events` event types and `learner_feedback` context types.*