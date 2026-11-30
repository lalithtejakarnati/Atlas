/**
 * Phase 7: Assessment & Competency Tracking
 * Core assessment engine - orchestrates scoring, timing, rubrics, competencies
 */

import {
  calculateCompetencyScore,
  determineCompetencyStatus,
  CompetencyCalculationInput,
  CompetencyCalculationResult,
} from './competency';
import { evaluateRubricCriterion, aggregateRubricScores, RubricEvaluationInput, getDefaultRubricTemplate, validateRubric } from './rubric';
import { scoreAttempt, scoreQuestion, type ScoreAttemptOptions } from './scoring';
import { calculateTiming, isAttemptTimedOut, getAttemptEndTime } from './timing';
import type {
  Assessment,
  AssessmentSection,
  AssessmentQuestion,
  AssessmentAttempt,
  AssessmentAnswer,
  Rubric,
  RubricCriterion,
  Competency,
  CompetencyEvidence,
  UserCompetency,
  QuestionConfig,
  AttemptScoreResult,
  TimingInfo,
  RubricScoreInput,
  RubricScoreOutput,
} from './types';

export interface AssessmentEngineConfig {
  supabase: any; // Supabase client
  userId: string;
}

export interface StartAttemptResult {
  attempt: AssessmentAttempt;
  assessment: Assessment;
  sections: (AssessmentSection & {
    questions: (AssessmentQuestion & {
      config: Omit<QuestionConfig, 'solution' | 'test_cases'>;
    })[];
  })[];
  timing: TimingInfo;
}

export interface SubmitAttemptResult {
  attempt: AssessmentAttempt;
  scoreResult: AttemptScoreResult;
  rubricResult?: RubricScoreOutput[];
  competencyUpdates?: Array<{
    competencyId: string;
    previousStatus: string;
    newStatus: string;
    previousScore: number;
    newScore: number;
  }>;
}

export interface SaveAnswerResult {
  answer: AssessmentAnswer;
  timing: TimingInfo;
}

export class AssessmentEngine {
  private supabase: any;
  private userId: string;

  constructor(config: AssessmentEngineConfig) {
    this.supabase = config.supabase;
    this.userId = config.userId;
  }

  /**
   * Start a new assessment attempt
   */
  async startAttempt(assessmentId: string): Promise<StartAttemptResult> {
    // Fetch assessment with sections and questions
    const { data: assessment, error: assessmentError } = await this.supabase
      .from('assessments')
      .select('*')
      .eq('id', assessmentId)
      .eq('status', 'published')
      .single();

    if (assessmentError || !assessment) {
      throw new Error('Assessment not found or not published');
    }

    // Check attempt limits
    const { data: existingAttempts } = await this.supabase
      .from('assessment_attempts')
      .select('id')
      .eq('assessment_id', assessmentId)
      .eq('user_id', this.userId);

    const attemptCount = existingAttempts?.length || 0;
    if (attemptCount >= assessment.max_attempts) {
      throw new Error(`Maximum attempts (${assessment.max_attempts}) reached`);
    }

    // Fetch sections with questions
    const { data: sections, error: sectionsError } = await this.supabase
      .from('assessment_sections')
      .select(`
        *,
        assessment_questions (
          *,
          section_id
        )
      `)
      .eq('assessment_id', assessmentId)
      .order('position');

    if (sectionsError) {
      throw new Error('Failed to fetch assessment sections');
    }

    // Fetch rubric if exists
    const { data: rubric } = await this.supabase
      .from('rubrics')
      .select(`
        *,
        rubric_criteria (*)
      `)
      .eq('assessment_id', assessmentId)
      .single();

    // Create attempt
    const startedAt = new Date().toISOString();
    const timeLimitSeconds = assessment.time_limit_minutes ? assessment.time_limit_minutes * 60 : null;

    const { data: attempt, error: attemptError } = await this.supabase
      .from('assessment_attempts')
      .insert({
        assessment_id: assessmentId,
        user_id: this.userId,
        started_at: startedAt,
        time_remaining_seconds: timeLimitSeconds,
        status: 'in_progress',
      })
      .select()
      .single();

    if (attemptError) {
      throw new Error('Failed to create attempt');
    }

    // Prepare questions (hide solutions for code questions)
    const sectionsWithQuestions = (sections || []).map((section: any) => ({
      ...section,
      questions: (section.assessment_questions || []).map((q: any) => ({
        ...q,
        config: this.sanitizeQuestionConfig(q.type, q.config),
      })),
    }));

    const timing = calculateTiming(attempt, assessment);

    return {
      attempt,
      assessment,
      sections: sectionsWithQuestions,
      timing,
    };
  }

  /**
   * Save an answer during an attempt
   */
  async saveAnswer(
    attemptId: string,
    questionId: string,
    answer: Record<string, unknown>
  ): Promise<SaveAnswerResult> {
    // Verify attempt ownership and status
    const { data: attempt, error: attemptError } = await this.supabase
      .from('assessment_attempts')
      .select('*, assessments(*)')
      .eq('id', attemptId)
      .eq('user_id', this.userId)
      .single();

    if (attemptError || !attempt) {
      throw new Error('Attempt not found');
    }

    if (attempt.status !== 'in_progress') {
      throw new Error('Attempt is not in progress');
    }

    // Check timeout
    if (isAttemptTimedOut(attempt, attempt.assessments)) {
      // Auto-submit on timeout
      await this.submitAttempt(attemptId);
      throw new Error('Time expired - attempt auto-submitted');
    }

    // Upsert answer
    const { data: savedAnswer, error: answerError } = await this.supabase
      .from('assessment_answers')
      .upsert({
        attempt_id: attemptId,
        question_id: questionId,
        answer,
        updated_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (answerError) {
      throw new Error('Failed to save answer');
    }

    // Update attempt timing
    const timing = calculateTiming(attempt, attempt.assessments);
    await this.supabase
      .from('assessment_attempts')
      .update({
        time_remaining_seconds: timing.time_remaining_seconds,
        updated_at: new Date().toISOString(),
      })
      .eq('id', attemptId);

    return {
      answer: savedAnswer,
      timing,
    };
  }

  /**
   * Submit an attempt for scoring
   */
  async submitAttempt(attemptId: string): Promise<SubmitAttemptResult> {
    // Fetch attempt with assessment
    const { data: attempt, error: attemptError } = await this.supabase
      .from('assessment_attempts')
      .select('*, assessments(*)')
      .eq('id', attemptId)
      .eq('user_id', this.userId)
      .single();

    if (attemptError || !attempt) {
      throw new Error('Attempt not found');
    }

    if (attempt.status === 'submitted') {
      throw new Error('Attempt already submitted');
    }

    // Fetch all questions for this assessment
    const { data: sections } = await this.supabase
      .from('assessment_sections')
      .select(`
        *,
        assessment_questions (*)
      `)
      .eq('assessment_id', attempt.assessment_id)
      .order('position');

    const questions = (sections || []).flatMap((s: any) => s.assessment_questions || []);

    // Fetch all answers for this attempt
    const { data: answers } = await this.supabase
      .from('assessment_answers')
      .select('*')
      .eq('attempt_id', attemptId);

    // Score the attempt with assessment's passing score
    const scoreResult = await scoreAttempt(questions, answers || [], {
      passingScore: attempt.assessments.passing_score,
    });

    // Update attempt with score
    const submittedAt = new Date().toISOString();
    const timing = calculateTiming(attempt, attempt.assessments);
    const passed = scoreResult.passed;

    const { data: updatedAttempt, error: updateError } = await this.supabase
      .from('assessment_attempts')
      .update({
        status: passed ? 'submitted' : 'submitted',
        submitted_at: submittedAt,
        score: scoreResult.score_percentage,
        total_points: scoreResult.total_points,
        earned_points: scoreResult.earned_points,
        time_remaining_seconds: timing.time_remaining_seconds,
        updated_at: submittedAt,
      })
      .eq('id', attemptId)
      .select()
      .single();

    if (updateError) {
      throw new Error('Failed to submit attempt');
    }

    // Update answers with scoring results
    for (const qr of scoreResult.question_results) {
      await this.supabase
        .from('assessment_answers')
        .update({
          is_correct: qr.result.is_correct,
          points_earned: qr.result.points_earned,
          updated_at: new Date().toISOString(),
        })
        .eq('attempt_id', attemptId)
        .eq('question_id', qr.question_id);
    }

    // Handle rubric if exists
    let rubricResult: RubricScoreOutput[] | undefined;
    const { data: rubric } = await this.supabase
      .from('rubrics')
      .select(`
        *,
        rubric_criteria (*)
      `)
      .eq('assessment_id', attempt.assessment_id)
      .single();

    if (rubric && rubric.rubric_criteria && rubric.rubric_criteria.length > 0) {
      // Initialize rubric scores for this attempt (to be filled by instructor)
      // Create empty rubric score records for each criterion
      const rubricScoresToInsert = rubric.rubric_criteria.map((criterion: any) => ({
        attempt_id: attemptId,
        criterion_id: criterion.id,
        level_achieved: null,
        score: null,
        evidence: '',
      }));

      const { data: insertedScores, error: rubricError } = await this.supabase
        .from('assessment_rubric_scores')
        .upsert(rubricScoresToInsert, { onConflict: 'attempt_id,criterion_id' })
        .select();

      if (!rubricError && insertedScores) {
        rubricResult = insertedScores.map((rs: any) => ({
          criterionId: rs.criterion_id,
          levelAchieved: rs.level_achieved || '',
          score: rs.score || 0,
          maxPossibleScore: rubric.rubric_criteria.find((c: any) => c.id === rs.criterion_id)?.levels?.[0]?.max_score || 100,
          weight: rubric.rubric_criteria.find((c: any) => c.id === rs.criterion_id)?.weight || 0,
          weightedScore: rs.score || 0,
          evidence: rs.evidence || '',
        }));
      }
    }

    // Calculate competency updates
    const competencyUpdates = await this.updateCompetencies(attempt.assessment_id, this.userId, scoreResult.score_percentage || 0, attemptId);

    return {
      attempt: updatedAttempt,
      scoreResult,
      rubricResult,
      competencyUpdates,
    };
  }

  /**
   * Update user competencies based on assessment results
   */
  private async updateCompetencies(
    assessmentId: string,
    userId: string,
    score: number,
    attemptId: string
  ): Promise<Array<{
    competencyId: string;
    previousStatus: string;
    newStatus: string;
    previousScore: number;
    newScore: number;
  }>> {
    // Fetch competency evidence mappings for this assessment
    const { data: evidenceMappings } = await this.supabase
      .from('competency_evidence')
      .select(`
        *,
        competencies (*)
      `)
      .eq('assessment_id', assessmentId);

    if (!evidenceMappings || evidenceMappings.length === 0) {
      return [];
    }

    // Fetch user's attempts for relevant assessments
    const assessmentIds = evidenceMappings.map((em: any) => em.assessment_id);
    const { data: userAttempts } = await this.supabase
      .from('assessment_attempts')
      .select('*, assessments(*)')
      .eq('user_id', userId)
      .in('assessment_id', assessmentIds)
      .eq('status', 'submitted');

    const updates: Array<{
      competencyId: string;
      previousStatus: string;
      newStatus: string;
      previousScore: number;
      newScore: number;
    }> = [];

    for (const mapping of evidenceMappings) {
      const competency = mapping.competencies;

      // Calculate new competency score
      const input: CompetencyCalculationInput = {
        competency,
        evidenceMappings: [mapping],
        userAttempts: userAttempts || [],
      };

      const result = calculateCompetencyScore(input);

      // Get current user competency
      const { data: userComp } = await this.supabase
        .from('user_competencies')
        .select('*')
        .eq('user_id', userId)
        .eq('competency_id', competency.id)
        .single();

      const previousStatus = userComp?.status || 'not-assessed';
      const previousScore = userComp?.score || 0;

      const newStatus = result.status;
      const newScore = result.score;

      if (previousStatus !== newStatus || previousScore !== newScore) {
        // Upsert user competency
        await this.supabase.from('user_competencies').upsert({
          user_id: userId,
          competency_id: competency.id,
          status: newStatus,
          score: newScore,
          evidence_count: result.evidenceCount,
          last_assessed_at: result.lastAssessedAt?.toISOString() || new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });

        // Record evidence if threshold met
        if (score >= mapping.min_score_threshold) {
          const { data: newUserComp } = await this.supabase
            .from('user_competencies')
            .select('id')
            .eq('user_id', userId)
            .eq('competency_id', competency.id)
            .single();

          if (newUserComp) {
            await this.supabase.from('user_competency_evidence').insert({
              user_competency_id: newUserComp.id,
              attempt_id: attemptId,
              assessment_id: assessmentId,
              question_ids: mapping.question_ids,
              score_achieved: score,
              awarded_at: new Date().toISOString(),
              notes: `Assessment submission scored ${score}%`,
            });
          }
        }

        updates.push({
          competencyId: competency.id,
          previousStatus,
          newStatus,
          previousScore,
          newScore,
        });
      }
    }

    return updates;
  }

  /**
   * Get attempt results with detailed feedback
   */
  async getResults(attemptId: string): Promise<{
    attempt: AssessmentAttempt;
    scoreResult: AttemptScoreResult;
    rubricResult?: RubricScoreOutput[];
    competencyEvidence?: Array<{
      competencyId: string;
      competencyName: string;
      evidenceAwarded: boolean;
      scoreContribution: number;
    }>;
    timing: TimingInfo;
  }> {
    // Verify ownership
    const { data: attempt, error } = await this.supabase
      .from('assessment_attempts')
      .select('*, assessments(*)')
      .eq('id', attemptId)
      .eq('user_id', this.userId)
      .single();

    if (error || !attempt) {
      throw new Error('Attempt not found');
    }

    // Fetch questions and answers
    const { data: sections } = await this.supabase
      .from('assessment_sections')
      .select(`
        *,
        assessment_questions (*)
      `)
      .eq('assessment_id', attempt.assessment_id)
      .order('position');

    const questions = (sections || []).flatMap((s: any) => s.assessment_questions || []);

    const { data: answers } = await this.supabase
      .from('assessment_answers')
      .select('*')
      .eq('attempt_id', attemptId);

    const scoreResult = await scoreAttempt(questions, answers || [], {
      passingScore: attempt.assessments.passing_score,
    });

    // Calculate timing
    const timing = calculateTiming(attempt, attempt.assessments);

    // Fetch rubric scores if any
    const { data: rubricScores } = await this.supabase
      .from('assessment_rubric_scores')
      .select(`
        *,
        rubric_criteria (*)
      `)
      .eq('attempt_id', attemptId);

    let rubricResult: RubricScoreOutput[] | undefined;
    if (rubricScores && rubricScores.length > 0) {
      rubricResult = rubricScores.map((rs: any) => ({
        criterionId: rs.criterion_id,
        levelAchieved: rs.level_achieved || '',
        score: rs.score || 0,
        maxPossibleScore: rs.rubric_criteria?.levels?.[0]?.max_score || 100,
        weight: rs.rubric_criteria?.weight || 0,
        weightedScore: rs.score || 0,
        evidence: rs.evidence || '',
      }));
    }

    // Fetch competency evidence
    const { data: compEvidence } = await this.supabase
      .from('competency_evidence')
      .select(`
        *,
        competencies (*)
      `)
      .eq('assessment_id', attempt.assessment_id);

    const competencyEvidence = (compEvidence || []).map((ce: any) => ({
      competencyId: ce.competency_id,
      competencyName: ce.competencies?.name || '',
      evidenceAwarded: (attempt.score || 0) >= ce.min_score_threshold,
      scoreContribution: ce.weight,
    }));

    return {
      attempt,
      scoreResult,
      rubricResult,
      competencyEvidence,
      timing,
    };
  }

  /**
   * Get user's attempt history for an assessment
   */
  async getAttemptHistory(assessmentId: string): Promise<AssessmentAttempt[]> {
    const { data, error } = await this.supabase
      .from('assessment_attempts')
      .select('*')
      .eq('assessment_id', assessmentId)
      .eq('user_id', this.userId)
      .order('started_at', { ascending: false });

    if (error) {
      throw new Error('Failed to fetch attempt history');
    }

    return data || [];
  }

  /**
   * Sanitize question config to hide solutions from client
   */
  private sanitizeQuestionConfig(type: string, config: QuestionConfig): QuestionConfig {
    if (type === 'code') {
      const codeConfig = config as any;
      return {
        ...codeConfig,
        solution: undefined,
        test_cases: codeConfig.test_cases?.map((tc: any) => ({
          ...tc,
          expected_output: tc.hidden ? undefined : tc.expected_output,
        })),
      };
    }
    return config;
  }

  /**
   * Check if user can start a new attempt
   */
  async canStartAttempt(assessmentId: string): Promise<{ allowed: boolean; reason?: string; attemptsUsed: number; maxAttempts: number }> {
    const { data: assessment } = await this.supabase
      .from('assessments')
      .select('max_attempts')
      .eq('id', assessmentId)
      .eq('status', 'published')
      .single();

    if (!assessment) {
      return { allowed: false, reason: 'Assessment not found', attemptsUsed: 0, maxAttempts: 0 };
    }

    const { data: attempts } = await this.supabase
      .from('assessment_attempts')
      .select('id')
      .eq('assessment_id', assessmentId)
      .eq('user_id', this.userId);

    const attemptsUsed = attempts?.length || 0;

    if (attemptsUsed >= assessment.max_attempts) {
      return {
        allowed: false,
        reason: `Maximum attempts (${assessment.max_attempts}) reached`,
        attemptsUsed,
        maxAttempts: assessment.max_attempts,
      };
    }

    return {
      allowed: true,
      attemptsUsed,
      maxAttempts: assessment.max_attempts,
    };
  }
}

/**
 * Factory function to create engine instance
 */
export function createAssessmentEngine(supabase: any, userId: string): AssessmentEngine {
  return new AssessmentEngine({ supabase, userId });
}