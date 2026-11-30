/**
 * Phase 7: Assessment & Competency Tracking
 * Core types for the assessment system
 */

// Question Types
export type AssessmentQuestionType =
  | 'multiple_choice'
  | 'multiple_select'
  | 'true_false'
  | 'short_answer'
  | 'code';

export type AssessmentType = 'formative' | 'summative' | 'practice';
export type AssessmentStatus = 'draft' | 'published' | 'archived';
export type AttemptStatus = 'in_progress' | 'submitted' | 'timed_out' | 'abandoned';
export type CompetencyLevel = 'beginner' | 'intermediate' | 'advanced';
export type UserCompetencyStatus = 'not-assessed' | 'needs-practice' | 'developing' | 'demonstrated';

// Question Configuration Types
export interface MultipleChoiceConfig {
  options: Array<{
    id: string;
    text: string;
    is_correct: boolean;
  }>;
  shuffle: boolean;
}

export interface MultipleSelectConfig {
  options: Array<{
    id: string;
    text: string;
    is_correct: boolean;
  }>;
  min_selections: number;
  max_selections: number;
  shuffle: boolean;
}

export interface TrueFalseConfig {
  correct_answer: boolean;
}

export interface ShortAnswerConfig {
  expected_answer: string;
  case_sensitive: boolean;
  acceptable_answers: string[];
  fuzzy_match: boolean;
}

export interface CodeQuestionConfig {
  language: 'python' | 'sql' | 'javascript' | 'typescript';
  starter_code: string;
  solution: string;
  test_cases: Array<{
    input: string;
    expected_output: string;
    description: string;
    hidden: boolean;
  }>;
}

export type QuestionConfig =
  | MultipleChoiceConfig
  | MultipleSelectConfig
  | TrueFalseConfig
  | ShortAnswerConfig
  | CodeQuestionConfig;

// Database Entities
export interface Assessment {
  id: string;
  title: string;
  description: string | null;
  assessment_type: AssessmentType;
  time_limit_minutes: number | null;
  max_attempts: number;
  passing_score: number;
  shuffle_questions: boolean;
  shuffle_options: boolean;
  show_results_immediately: boolean;
  allow_review: boolean;
  status: AssessmentStatus;
  course_id: string | null;
  module_id: string | null;
  lesson_id: string | null;
  position: number;
  created_at: string;
  updated_at: string;
}

export interface AssessmentSection {
  id: string;
  assessment_id: string;
  title: string;
  description: string | null;
  position: number;
  time_limit_minutes: number | null;
  created_at: string;
  updated_at: string;
}

export interface AssessmentQuestion {
  id: string;
  section_id: string;
  type: AssessmentQuestionType;
  prompt: string;
  explanation: string | null;
  position: number;
  points: number;
  partial_credit: boolean;
  required: boolean;
  config: QuestionConfig;
  created_at: string;
  updated_at: string;
}

export interface AssessmentAttempt {
  id: string;
  assessment_id: string;
  user_id: string;
  started_at: string;
  submitted_at: string | null;
  time_remaining_seconds: number | null;
  status: AttemptStatus;
  score: number | null;
  total_points: number | null;
  earned_points: number | null;
  rubric_score?: number | null;
  rubric_passed?: boolean | null;
  rubric_evaluated_at?: string | null;
  rubric_evaluated_by?: string | null;
  created_at: string;
  updated_at: string;
}

export interface AssessmentAnswer {
  id: string;
  attempt_id: string;
  question_id: string;
  answer: Record<string, unknown>;
  is_correct: boolean | null;
  points_earned: number | null;
  grader_notes: string | null;
  created_at: string;
  updated_at: string;
}

// Rubric Types
export interface Rubric {
  id: string;
  assessment_id: string;
  title: string;
  description: string | null;
  total_points: number;
  passing_score: number;
  created_at: string;
  updated_at: string;
}

export interface RubricCriterion {
  id: string;
  rubric_id: string;
  name: string;
  description: string | null;
  weight: number;
  levels: Array<{
    level: string;
    label: string;
    min_score: number;
    max_score: number;
    description: string;
  }>;
  created_at: string;
  updated_at: string;
}

export interface AssessmentRubricScore {
  id: string;
  attempt_id: string;
  criterion_id: string;
  level_achieved: string | null;
  score: number | null;
  evidence: string | null;
  grader_id?: string | null;
  created_at: string;
  updated_at: string;
}

// Competency Types
export interface Competency {
  id: string;
  domain_slug: string;
  code: string;
  name: string;
  description: string | null;
  level: CompetencyLevel;
  created_at: string;
  updated_at: string;
}

export interface CompetencyEvidence {
  id: string;
  competency_id: string;
  assessment_id: string;
  question_ids: string[];
  min_score_threshold: number;
  weight: number;
  created_at: string;
  updated_at: string;
}

export interface UserCompetency {
  id: string;
  user_id: string;
  competency_id: string;
  status: UserCompetencyStatus;
  score: number;
  evidence_count: number;
  last_assessed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserCompetencyEvidence {
  id: string;
  user_competency_id: string;
  attempt_id: string | null;
  assessment_id: string;
  question_ids: string[];
  score_achieved: number;
  awarded_at: string;
  notes: string | null;
}

// API Response Types
export interface AssessmentWithDetails extends Assessment {
  sections: (AssessmentSection & {
    questions: AssessmentQuestion[];
  })[];
  rubric?: Rubric & {
    criteria: RubricCriterion[];
  };
  competency_evidence?: CompetencyEvidence[];
}

export interface AttemptWithDetails extends AssessmentAttempt {
  assessment: Assessment;
  answers: AssessmentAnswer[];
  rubric_scores?: AssessmentRubricScore[];
}

export interface AssessmentCatalogItem {
  id: string;
  title: string;
  description: string | null;
  assessment_type: AssessmentType;
  time_limit_minutes: number | null;
  passing_score: number;
  max_attempts: number;
  status: AssessmentStatus;
  course_title: string | null;
  module_title: string | null;
  lesson_title: string | null;
  attempt_count: number;
  best_score: number | null;
}

export interface UserCompetencyProfile {
  user_id: string;
  competencies: Array<UserCompetency & {
    competency: Competency;
    domain_name: string;
    evidence: UserCompetencyEvidence[];
  }>;
}

// Scoring Types
export interface QuestionScoreResult {
  is_correct: boolean;
  points_earned: number;
  max_points: number;
  feedback?: string;
}

export interface AttemptScoreResult {
  total_points: number;
  earned_points: number;
  score_percentage: number;
  passed: boolean;
  question_results: Array<{
    question_id: string;
    result: QuestionScoreResult;
  }>;
}

export interface RubricScoreResult {
  criterion_id: string;
  level_achieved: string;
  score: number;
  max_score: number;
  evidence: string;
}

export interface RubricScoreInput {
  criterion_id: string;
  criterion_name: string;
  weight: number;
  levels: Array<{
    level: string;
    label: string;
    min_score: number;
    max_score: number;
    description: string;
  }>;
  selected_level: string;
  evidence: string;
}

export interface RubricScoreOutput {
  criterionId: string;
  levelAchieved: string;
  score: number;
  maxPossibleScore: number;
  weight: number;
  weightedScore: number;
  evidence: string;
}

// Timing Types
export interface TimingInfo {
  started_at: Date;
  time_limit_seconds: number | null;
  time_remaining_seconds: number;
  is_expired: boolean;
}

// Request/Response Types
export interface StartAttemptRequest {
  assessment_id: string;
}

export interface StartAttemptResponse {
  attempt: AssessmentAttempt;
  assessment: Assessment;
  sections: (AssessmentSection & {
    questions: Omit<AssessmentQuestion, 'config'> & {
      config: Omit<QuestionConfig, 'solution' | 'test_cases'>;
    };
  })[];
  timing: TimingInfo;
}

export interface SaveAnswerRequest {
  attempt_id: string;
  question_id: string;
  answer: Record<string, unknown>;
}

export interface SaveAnswerResponse {
  answer: AssessmentAnswer;
  timing: TimingInfo;
}

export interface SubmitAttemptRequest {
  attempt_id: string;
}

export interface SubmitAttemptResponse {
  attempt: AssessmentAttempt;
  score_result: AttemptScoreResult;
  rubric_result?: RubricScoreResult[];
  competency_updates?: Array<{
    competency_id: string;
    previous_status: UserCompetencyStatus;
    new_status: UserCompetencyStatus;
    previous_score: number;
    new_score: number;
  }>;
}

export interface GetResultsResponse {
  attempt: AttemptWithDetails;
  score_result: AttemptScoreResult;
  rubric_result?: RubricScoreResult[];
  competency_evidence?: Array<{
    competency_id: string;
    competency_name: string;
    evidence_awarded: boolean;
    score_contribution: number;
  }>;
}