# Phase 7 Implementation Plan: Assessment & Competency Tracking

## Overview
This plan covers the complete implementation of Phase 7 (Assessment & Competency Tracking) for the Atlas learning platform, building on existing Phases 1-6 infrastructure.

## Current State Analysis

### Existing Schema (from initial migration)
- `assessments` - linked to challenges, has JSONB rubric
- `assessment_submissions` - stores answers, competency level, evidence
- `competency_records` - per-user, per-domain competency with evidence array
- Basic RLS policies exist

### Missing for Phase 7
1. **Question Bank** - Multiple choice, multi-select, true/false, short-answer, code questions
2. **Assessment Structure** - Sections, question ordering, configurable scoring
3. **Attempt Management** - Timed assessments, server-authoritative timing, answer persistence
4. **Scoring Engine** - Auto-scoring, partial credit, rubric evaluation
5. **Rubric System** - Criteria, weights, scoring levels, evidence
6. **Competency Definitions** - Formal competency model with mappings
7. **Integration** - Assessments linked to courses/modules/lessons
8. **UI** - Assessment discovery, attempt, results, history, competency tracking

## Database Migration Design

### New Tables

#### 1. `assessment_sections` - Sections within an assessment
```sql
- id (uuid, pk)
- assessment_id (fk -> assessments)
- title (text)
- description (text)
- position (int)
- time_limit_minutes (int, nullable) -- optional section-level time limit
- created_at, updated_at
```

#### 2. `assessment_questions` - Questions in assessments
```sql
- id (uuid, pk)
- section_id (fk -> assessment_sections)
- type (enum: 'multiple_choice', 'multiple_select', 'true_false', 'short_answer', 'code')
- prompt (text) -- the question text
- explanation (text, nullable) -- shown after submission
- position (int)
- points (int) -- base points
- partial_credit (boolean) -- for multi-select
- required (boolean)
- config (jsonb) -- type-specific config:
  - multiple_choice: { options: [{id, text, is_correct}], shuffle: boolean }
  - multiple_select: { options: [{id, text, is_correct}], min_selections, max_selections }
  - true_false: { correct_answer: boolean }
  - short_answer: { expected_answer: string, case_sensitive: boolean, acceptable_answers: string[] }
  - code: { language: string, starter_code: string, solution: string, test_cases: [...] }
- created_at, updated_at
```

#### 3. `assessment_attempts` - Track each attempt at an assessment
```sql
- id (uuid, pk)
- assessment_id (fk -> assessments)
- user_id (fk -> profiles)
- started_at (timestamptz)
- submitted_at (timestamptz, nullable)
- time_remaining_seconds (int, nullable) -- for timed assessments
- status (enum: 'in_progress', 'submitted', 'timed_out', 'abandoned')
- score (numeric, nullable) -- percentage
- total_points (int, nullable)
- earned_points (int, nullable)
- created_at, updated_at
```

#### 4. `assessment_answers` - Individual answers within an attempt
```sql
- id (uuid, pk)
- attempt_id (fk -> assessment_attempts)
- question_id (fk -> assessment_questions)
- answer (jsonb) -- stores the answer value
- is_correct (boolean, nullable) -- auto-graded
- points_earned (int, nullable)
- grader_notes (text, nullable) -- for manual grading
- created_at, updated_at
```

#### 5. `rubrics` - Rubric definitions (replacing JSONB in assessments)
```sql
- id (uuid, pk)
- assessment_id (fk -> assessments, unique)
- title (text)
- description (text)
- total_points (int)
- passing_score (numeric) -- percentage
- created_at, updated_at
```

#### 6. `rubric_criteria` - Criteria within a rubric
```sql
- id (uuid, pk)
- rubric_id (fk -> rubrics)
- name (text)
- description (text)
- weight (numeric) -- percentage weight
- levels (jsonb) -- scoring levels: [{level, label, min_score, max_score, description}]
- created_at, updated_at
```

#### 7. `assessment_rubric_scores` - Rubric scores for an attempt
```sql
- id (uuid, pk)
- attempt_id (fk -> assessment_attempts)
- criterion_id (fk -> rubric_criteria)
- level_achieved (text) -- the level label
- score (numeric) -- points earned for this criterion
- evidence (text) -- justification
- created_at, updated_at
```

#### 8. `competencies` - Formal competency definitions
```sql
- id (uuid, pk)
- domain_slug (fk -> domains)
- code (text, unique) -- e.g., 'frontend.react.hooks'
- name (text)
- description (text)
- level (enum: 'beginner', 'intermediate', 'advanced')
- created_at, updated_at
```

#### 9. `competency_evidence` - Evidence linking assessments to competencies
```sql
- id (uuid, pk)
- competency_id (fk -> competencies)
- assessment_id (fk -> assessments)
- question_ids (uuid[]) -- which questions contribute
- min_score_threshold (numeric) -- percentage needed
- weight (numeric) -- how much this assessment contributes
- created_at, updated_at
```

#### 10. `user_competencies` - Per-user competency tracking (replaces competency_records)
```sql
- id (uuid, pk)
- user_id (fk -> profiles)
- competency_id (fk -> competencies)
- status (enum: 'not-assessed', 'needs-practice', 'developing', 'demonstrated')
- score (numeric) -- current competency score 0-100
- evidence_count (int) -- number of evidence items
- last_assessed_at (timestamptz, nullable)
- created_at, updated_at
- unique(user_id, competency_id)
```

#### 11. `user_competency_evidence` - Individual evidence records
```sql
- id (uuid, pk)
- user_competency_id (fk -> user_competencies)
- attempt_id (fk -> assessment_attempts)
- assessment_id (fk -> assessments)
- question_ids (uuid[])
- score_achieved (numeric)
- awarded_at (timestamptz)
- notes (text)
```

### Modifications to Existing Tables
- `assessments`: Add `assessment_type` (enum: 'formative', 'summative', 'practice'), `time_limit_minutes`, `max_attempts`, `passing_score`, `shuffle_questions`, `shuffle_options`, `show_results_immediately`, `allow_review`, `status` (draft/published/archived)
- `competency_records`: Keep for backward compatibility, add view or trigger to sync with new `user_competencies`

## API Routes to Implement

### Assessment Management
- `GET /api/assessments` - List available assessments (with filters)
- `GET /api/assessments/[id]` - Get assessment details (questions hidden if not started)
- `POST /api/assessments` - Create assessment (admin)
- `PATCH /api/assessments/[id]` - Update assessment (admin)
- `DELETE /api/assessments/[id]` - Delete assessment (admin)

### Attempt Management
- `POST /api/assessments/[id]/attempts` - Start new attempt
- `GET /api/assessments/[id]/attempts` - List user's attempts
- `GET /api/assessments/[id]/attempts/[attemptId]` - Get attempt details
- `PATCH /api/assessments/[id]/attempts/[attemptId]/answers` - Save answer(s)
- `POST /api/assessments/[id]/attempts/[attemptId]/submit` - Submit attempt
- `POST /api/assessments/[id]/attempts/[attemptId]/extend` - Extend time (if allowed)

### Scoring & Results
- `GET /api/assessments/[id]/attempts/[attemptId]/results` - Get scored results
- `GET /api/assessments/[id]/attempts/[attemptId]/feedback` - Get detailed feedback

### Rubrics
- `GET /api/assessments/[id]/rubric` - Get rubric
- `POST /api/assessments/[id]/rubric` - Create/update rubric (admin)
- `POST /api/assessments/[id]/attempts/[attemptId]/rubric-score` - Score rubric (instructor)

### Competencies
- `GET /api/competencies` - List competencies (with filters)
- `GET /api/competencies/[id]` - Get competency details
- `GET /api/users/[userId]/competencies` - Get user's competency profile
- `GET /api/users/[userId]/competencies/[competencyId]/evidence` - Get evidence history

## Server-Side Implementation

### Assessment Engine (`apps/web/src/lib/assessment/`)
- `engine.ts` - Core assessment logic
- `scoring.ts` - Auto-scoring for each question type
- `timing.ts` - Server-authoritative timing
- `rubric.ts` - Rubric evaluation
- `competency.ts` - Competency calculation
- `types.ts` - Shared types

### Key Security Considerations
1. **Server-authoritative timing** - Store `started_at` on attempt creation, calculate remaining server-side
2. **Answer immutability** - Once submitted, answers cannot be changed
3. **No client-side scoring** - All scoring happens server-side
4. **RLS policies** - Users only see their own attempts/answers
5. **Admin-only** for assessment creation, rubric management
6. **Timed assessments** - Use database triggers or background jobs for timeout handling

## UI Components

### Pages
- `/assessments` - Assessment catalog (enhanced from existing)
- `/assessments/[id]` - Assessment instructions/start page
- `/assessments/[id]/attempt/[attemptId]` - Active attempt interface
- `/assessments/[id]/attempt/[attemptId]/results` - Results & feedback
- `/assessments/[id]/attempts` - Attempt history
- `/competencies` - Competency dashboard
- `/competencies/[id]` - Competency detail with evidence

### Components
- `AssessmentCard` - Catalog display
- `AssessmentInstructions` - Pre-attempt info
- `QuestionRenderer` - Renders each question type
- `AnswerInput` - Type-specific answer inputs
- `AttemptTimer` - Server-synced countdown
- `ResultsSummary` - Score breakdown
- `RubricScorecard` - Rubric visualization
- `CompetencyBadge` - Competency status display
- `EvidenceTimeline` - Historical evidence

## Question Type Implementations

### 1. Multiple Choice
- Single correct answer
- Options can be shuffled
- Auto-scored: 1 point if correct, 0 if incorrect

### 2. Multiple Select
- Multiple correct answers
- Configurable min/max selections
- Partial credit: points per correct selection, penalty for incorrect
- Auto-scored

### 3. True/False
- Simple boolean
- Auto-scored

### 4. Short Answer
- Text input
- Configurable: case sensitivity, acceptable answers array
- Auto-scored with fuzzy matching option
- Can be marked for manual review

### 5. Code
- Reuses existing `CodingExercise` component
- Language: Python, SQL, JavaScript, TypeScript
- Auto-scored via existing validation (Pyodide/PGlite)
- For JS/TS/HTML: Code Review mode (manual evaluation)

## Integration Points

### With Courses/Lessons
- Add `assessment_id` to `lessons` table (optional)
- Add `assessment_ids` to `modules` and `courses` (for module/course-level assessments)
- Assessment completion can unlock next lesson (via prerequisites)

### With Progress System
- Assessment attempt completion updates `lesson_progress` if linked
- Assessment scores feed into competency calculations
- Competency changes trigger achievement checks

### With Coding Exercises
- Code questions reuse `ExerciseConfig` and validation
- Attempt state persists in `assessment_answers` not `exercise_state`

## Testing Strategy

### Unit Tests
- Scoring functions for each question type
- Timing calculations
- Rubric score aggregation
- Competency score calculation

### Integration Tests
- Assessment CRUD API
- Attempt lifecycle (start → answer → submit → results)
- Timed assessment timeout
- Cross-user isolation

### Database/RLS Tests
- Attempt creation permissions
- Answer submission isolation
- Results visibility
- Admin vs learner permissions

### E2E Tests (Playwright)
- Full assessment flow: discover → start → answer → submit → review
- Timed assessment behavior
- Multiple attempts
- Competency progression

## Migration Order
1. Create new tables (sections, questions, attempts, answers, rubrics, criteria, scores)
2. Create competency tables (competencies, evidence, user_competencies, user_competency_evidence)
3. Modify existing `assessments` table (add new columns)
4. Add indexes for performance
5. Enable RLS on all new tables
6. Create RLS policies
7. Create helper functions (competency calculation triggers)
8. Seed initial competencies and rubric templates

## Deliverables
1. `ATLAS_PHASE7_IMPLEMENTATION_REPORT.md`
2. `ATLAS_PHASE7_VERIFICATION_REPORT.md`
3. Updated roadmap status
3. Database migration files
4. Implemented features list with limitations
5. Test results with commands and pass/fail counts
6. Security verification evidence
7. Unresolved blockers and next actions