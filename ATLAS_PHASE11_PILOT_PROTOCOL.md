# Atlas Phase 11 Pilot Protocol

**Version:** 1.0  
**Date:** 2026-11-22  
**Status:** DRAFT - For Implementation Planning

---

## 1. Pilot Objectives

The pilot aims to answer **10 core validation questions** through direct observation of 5-10 real engineering learners over 2 weeks:

| # | Question | Measurement Approach |
|---|---|---|
| 1 | Can a new learner understand how to use Atlas without assistance? | Onboarding completion rate; time-to-first-lesson; assistance requests |
| 2 | Can learners navigate a learning journey independently? | Journey selection → lesson progression; navigation confusion events |
| 3 | Can learners complete lessons and practical exercises? | Lesson completion rate; exercise attempt/completion rate |
| 4 | Can learners use the coding environment successfully? | Code execution success/failure rate; environment load time |
| 5 | Can learners identify and fix errors rather than copy solutions? | Debugging challenge success; hint usage; solution originality |
| 6 | Does Atlas improve practical coding and debugging ability? | Baseline vs final assessment comparison (same rubric) |
| 7 | Which parts create confusion or frustration? | Feedback ratings; friction events; assistance requests |
| 8 | Do learners voluntarily return and continue learning? | Return sessions; voluntary continuation after assigned tasks |
| 9 | Which features genuinely create value? | Feature usage frequency; feedback "most useful" responses |
| 10 | Would learners use Atlas again or recommend it? | Final NPS-style question; willingness to continue |

---

## 2. Participant Criteria

### Target Profile
- **Role:** Engineering students (undergraduate/graduate) OR recent graduates (< 2 years)
- **Experience:** Beginner to intermediate programming exposure
- **Motivation:** Want to improve practical software development skills
- **Availability:** ~3-5 hours/week for 2 weeks
- **Equipment:** Personal computer with modern browser (Chrome/Firefox/Edge/Safari)

### Exclusion Criteria
- Professional software engineers with > 2 years experience
- Previous Atlas users
- Participants unable to commit to 2-week period

### Cohort Size
- **Target:** 5-10 participants
- **Minimum viable:** 3 participants
- **Maximum:** 10 (limited by manual admin capacity)

---

## 3. Recruitment Approach

### Recruitment Brief (for Project Owner Distribution)

> **Subject:** Atlas Engineering Learning Platform - Learner Pilot Invitation
>
> We're inviting 5-10 engineering students/recent graduates to participate in a 2-week pilot of Atlas, a new platform for learning practical software engineering skills.
>
> **What you'll do:**
> - Complete a 30-minute onboarding and baseline assessment
> - Spend ~3-5 hours/week exploring learning journeys (Frontend, Backend, Database)
> - Complete interactive coding exercises in Python and SQL
> - Provide feedback on your experience
> - Complete a final assessment and exit questionnaire
>
> **What you get:**
> - Early access to a new learning platform
> - Direct influence on product development
> - Certificate of participation
> - Optional 15-minute exit interview
>
> **Requirements:**
> - Engineering student or recent grad (< 2 years)
> - Basic programming familiarity (any language)
> - Available for 2 weeks starting [DATE]
> - Comfortable with browser-based coding
>
> **To apply:** [LINK TO SIGNUP FORM]
>
> Questions? Reply to this email.

### Recruitment Channels (Owner-Managed)
- University CS/Engineering department mailing lists
- Engineering student Discord/Slack communities
- LinkedIn posts targeting recent grads
- Personal networks
- No paid advertising

### Consent & Privacy
- Explicit consent form before onboarding
- Data collected: learning activity, code submissions, feedback, assessment scores
- No PII in analytics (user_id only, linked to profiles table)
- Right to withdraw at any time
- Data deleted 30 days post-pilot unless consent given for retention

---

## 4. Pilot Duration & Schedule

### Timeline
```
Week -1 (Pre-pilot):  Recruitment, consent, account creation
Day 0:                Onboarding + Baseline Assessment
Week 1 (Days 1-7):    Guided exploration + Week 1 feedback
Week 2 (Days 8-14):   Independent learning + Final assessment + Exit feedback
Day 15:               Pilot closure, data export, participant thank-you
```

### Detailed Schedule

#### Before Pilot (Day -7 to Day -1)
| Activity | Owner | Deliverable |
|---|---|---|
| Recruitment brief sent | Project Owner | Email/distribution |
| Participant signup & consent | Participants | Signed consent forms |
| Account creation & cohort assignment | Admin | Supabase auth users + pilot_participants rows |
| Baseline assessment distributed | Admin | Assessment links sent |

#### Day 0 - Onboarding & Baseline (60-90 minutes)
| Time | Activity | Instrumentation |
|---|---|---|
| 0-10 min | Welcome, consent confirmation, platform overview | `onboarding_started`, `onboarding_step_completed` |
| 10-20 min | Learning preferences questionnaire | `preferences_submitted` |
| 20-30 min | Guided tour: journey selection, lesson navigation | `journey_selected`, `lesson_opened` |
| 30-50 min | **Baseline Assessment Task** (see Section 6) | `assessment_started`, `assessment_submitted` |
| 50-60 min | First lesson: "What is HTML?" or "Variables" | `lesson_started`, `lesson_completed` |
| 60-90 min | Optional: Python "Hello World" exercise | `exercise_started`, `exercise_completed` |

#### Week 1 (Days 1-7) - Guided Exploration
| Day | Assigned Tasks | Check-in |
|---|---|---|
| Day 1 | Complete "HTML Fundamentals" Module 1 (2 lessons) | Automated: lesson completion events |
| Day 2 | Python "Variables" lesson + exercise | Automated |
| Day 3 | "Document Structure" lesson + CSS "Selectors" lesson | Automated |
| Day 4 | Python "Functions" lesson + exercise | Automated |
| Day 5 | SQL "SELECT Statement" lesson + exercise | Automated |
| Day 6 | **Debugging Challenge** (seeded for pilot) | Automated + feedback |
| Day 7 | **Week 1 Feedback Questionnaire** | `feedback_submitted` (week1 type) |

**Week 1 Questionnaire (6 questions):**
1. Was onboarding understandable? (1-5 + optional text)
2. Could you find the learning content you wanted? (1-5 + optional text)
3. Were the lesson instructions clear? (1-5 + optional text)
4. Did the coding environment work reliably? (1-5 + optional text)
5. What was the most confusing part? (open text)
6. What did you find most useful? (open text)

#### Week 2 (Days 8-14) - Independent Learning
| Day | Assigned Tasks | Check-in |
|---|---|---|
| Day 8 | Continue any incomplete Week 1 tasks | Automated |
| Day 9 | **Free exploration**: choose any lesson/exercise | `journey_selected`, `lesson_started` |
| Day 10 | Start a **small project** (guided project template) | `project_started` |
| Day 11 | Continue project work | Automated |
| Day 12 | Complete project + submit | `project_submitted` |
| Day 13 | **Final Assessment Task** (same rubric as baseline) | `assessment_started`, `assessment_submitted` |
| Day 14 | **Final Feedback Questionnaire** + optional interview | `feedback_submitted` (final type) |

**Final Questionnaire (8 questions):**
1. Did Atlas help you practice actual engineering skills? (1-5 + optional text)
2. Did your ability to debug code improve? (1-5 + optional text)
3. Which feature provided the most value? (select from list + optional text)
4. Which feature frustrated you most? (select from list + optional text)
5. What prevented you from continuing? (open text)
6. Would you continue using Atlas? (Yes/No/Maybe + optional text)
7. Would you recommend it to another engineering student? (1-10 NPS)
8. What is the single most important improvement Atlas needs? (open text)

#### Optional Exit Interview (15 minutes)
- Semi-structured: walk through their experience
- Focus on "why" behind questionnaire responses
- Record with permission (audio only)
- Questions:
  - "Walk me through a moment you felt stuck"
  - "What would make you come back tomorrow?"
  - "If you could change one thing, what would it be?"

---

## 5. Task Definitions

### Baseline Assessment Task (Day 0)
**Task:** "Fix the Broken Function"
- **Language:** Python
- **Starter Code:** A function with 3 intentional bugs (syntax, logic, edge case)
- **Goal:** Make all tests pass
- **Time Limit:** 20 minutes
- **Rubric:** 
  - Bug 1 identified & fixed (SyntaxError) - 1 pt
  - Bug 2 identified & fixed (Logic error) - 2 pts
  - Bug 3 identified & fixed (Edge case) - 2 pts
  - Tests pass - 1 pt
  - Code quality (naming, structure) - 1 pt
  - **Total: 7 points**

**Why this task:** Measures debugging ability, not just coding. Requires reading code, hypothesizing bugs, testing fixes.

### Week 1 Debugging Challenge (Day 6)
**Task:** "Debug the API Endpoint"
- **Language:** Python (FastAPI)
- **Starter Code:** FastAPI endpoint with 2 bugs (validation, error handling)
- **Goal:** All test cases pass
- **Rubric:** Similar 7-point scale

### Final Assessment Task (Day 13)
**Task:** "Build a Mini Feature"
- **Language:** Python
- **Starter Code:** Skeleton with TODO comments
- **Goal:** Implement a small feature (e.g., "Add user validation to registration endpoint")
- **Rubric:** Same 7-point scale as baseline (comparable difficulty)
- **Key:** Uses same rubric dimensions for direct comparison

### Small Project (Days 10-12)
**Template:** "Personal CLI Tool"
- **Options:** 
  - A: File organizer (move files by extension)
  - B: Todo list manager (add, list, complete, delete)
  - C: Log analyzer (parse log file, count errors)
- **Requirements:** 3+ functions, error handling, README
- **Submission:** GitHub repo link or zip upload
- **Evaluation:** Completeness, code quality, documentation

---

## 6. Baseline Measurements

### Pre-Pilot Survey (During Onboarding)
| Metric | Question | Scale |
|---|---|---|
| Programming experience | "How many months of programming experience do you have?" | 0-3, 3-6, 6-12, 12-24, 24+ |
| Languages known | "Which programming languages have you used?" | Checklist + other |
| Confidence - coding | "How confident are you writing code from scratch?" | 1-5 |
| Confidence - debugging | "How confident are you finding and fixing bugs?" | 1-5 |
| Confidence - SQL | "How confident are you writing SQL queries?" | 1-5 |
| Learning preferences | "How do you prefer to learn?" | Video/Text/Interactive/Mixed |

### Technical Baseline
- Baseline assessment score (0-7)
- Time to complete baseline
- Hint requests during baseline
- Code execution attempts during baseline

---

## 7. Final Measurements

### Post-Pilot Survey (Final Questionnaire)
| Metric | Question | Scale |
|---|---|---|
| Perceived skill improvement - coding | "Did Atlas help you practice actual engineering skills?" | 1-5 |
| Perceived skill improvement - debugging | "Did your ability to debug code improve?" | 1-5 |
| Most valuable feature | "Which feature provided the most value?" | Select + text |
| Most frustrating feature | "Which feature frustrated you most?" | Select + text |
| Continuation intent | "Would you continue using Atlas?" | Yes/No/Maybe |
| Recommendation | "Would you recommend it to another engineering student?" | 0-10 (NPS) |
| Top improvement | "Single most important improvement needed" | Open text |

### Technical Final
- Final assessment score (0-7) - **direct comparison to baseline**
- Time to complete final
- Hint requests during final
- Project submission quality (rubric)

### Behavioral Metrics (From Analytics)
| Metric | Definition |
|---|---|
| Activation rate | % who completed onboarding + first lesson |
| Lesson completion rate | Lessons completed / lessons started |
| Exercise completion rate | Exercises completed / exercises attempted |
| Return sessions | Distinct days with activity |
| Voluntary continuation | Activity after Day 14 (if any) |
| Feature usage | Events per feature type |
| Error rates | Code execution failures / total executions |

---

## 8. Feedback Collection

### In-Context Feedback (Continuous)
- **Widget:** Floating feedback button on lesson/exercise pages
- **Triggers:** 
  - After 3 failed code executions → "Having trouble?"
  - After lesson completion → "How was this lesson?"
  - On error boundary catch → "Report this issue"
- **Fields:** Rating (1-5), category (confusing/broken/missing/other), free text, auto-attached context (lesson_id, exercise_id)

### Structured Questionnaires
- **Week 1:** 6 questions (Section 4)
- **Final:** 8 questions (Section 4)

### Exit Interview (Optional)
- 15 minutes, semi-structured
- Audio recorded with consent
- Focus on "why" and "how"

---

## 9. Privacy & Consent

### Data Collected
| Category | Data Points | Retention |
|---|---|---|
| Account | email, name, role | 30 days post-pilot |
| Learning activity | lesson/exercise events, progress | 30 days post-pilot |
| Code submissions | code content, test results | 30 days post-pilot |
| Feedback | ratings, text responses | 30 days post-pilot |
| Assessments | scores, rubric breakdown | 30 days post-pilot |
| Interviews | audio recording (opt-in) | 30 days post-pilot |

### Anonymization for Analysis
- Export replaces `user_id` with `participant_1`, `participant_2`, etc.
- No email/name in exported datasets
- Cohort-level aggregates only in reports

### Withdrawal
- Participants can withdraw at any time via email
- Data deleted within 48 hours of withdrawal request
- No penalty for withdrawal

---

## 10. Success Criteria (Preview - Detailed in SUCCESS_CRITERIA.md)

| Metric | Target |
|---|---|
| Successful onboarding | ≥ 80% |
| First meaningful learning activity | ≥ 80% |
| Assigned core task completion | ≥ 70% |
| Critical workflow failures | 0 unresolved |
| Cross-user data exposure | 0 |
| Final assessment improvement | Positive for majority |
| Feedback collection rate | ≥ 70% of participants |
| Voluntary return | Track & report (no target without baseline) |

---

## 11. Known Limitations

1. **Small sample (5-10):** Results are directional, not statistically significant
2. **Self-selection bias:** Volunteers may be more motivated than general population
3. **No control group:** Cannot isolate Atlas effect from other learning
4. **Short duration (2 weeks):** Long-term retention not measured
5. **Manual admin:** No automated participant management
6. **Hawthorne effect:** Participants may behave differently when observed

---

## 12. Pilot Execution Checklist (For Project Owner)

### Pre-Pilot
- [ ] Recruitment brief finalized and distributed
- [ ] Consent form created (Google Form / DocuSign)
- [ ] Participant signups collected
- [ ] Supabase project configured for pilot
- [ ] Pilot cohort created in admin
- [ ] Participants enrolled in cohort
- [ ] Baseline assessment task deployed
- [ ] Debugging challenges seeded
- [ ] Analytics events verified in dev
- [ ] Feedback widget tested
- [ ] Week 1 & final questionnaires deployed

### During Pilot
- [ ] Day 0: All participants complete onboarding + baseline
- [ ] Daily: Monitor analytics dashboard for activity
- [ ] Day 7: Week 1 feedback collected
- [ ] Day 13: Final assessment completed
- [ ] Day 14: Final feedback collected
- [ ] Optional: Exit interviews scheduled

### Post-Pilot
- [ ] Data exported and anonymized
- [ ] Baseline vs final assessment compared
- [ ] Feedback analyzed for themes
- [ ] Pilot report written
- [ ] Participants thanked + certificates sent
- [ ] Data deletion scheduled (30 days)

---

*This protocol is a living document. Adjust based on actual pilot infrastructure capabilities once implemented.*