/**
 * Phase 7: Assessment & Competency Tracking
 * Auto-scoring engine for all question types
 */

import type {
  AssessmentQuestion,
  AssessmentAnswer,
  QuestionConfig,
  QuestionScoreResult,
  AttemptScoreResult,
  MultipleChoiceConfig,
  MultipleSelectConfig,
  TrueFalseConfig,
  ShortAnswerConfig,
  CodeQuestionConfig,
} from './types';

import { executeCode } from './code-execution';

/**
 * Score a single question based on its type and configuration
 * For code questions, returns a Promise since execution is async
 */
export async function scoreQuestion(
  question: AssessmentQuestion,
  answer: AssessmentAnswer
): Promise<QuestionScoreResult> {
  switch (question.type) {
    case 'multiple_choice':
      return scoreMultipleChoice(question, answer);
    case 'multiple_select':
      return scoreMultipleSelect(question, answer);
    case 'true_false':
      return scoreTrueFalse(question, answer);
    case 'short_answer':
      return scoreShortAnswer(question, answer);
    case 'code':
      return scoreCodeQuestion(question, answer);
    default:
      return {
        is_correct: false,
        points_earned: 0,
        max_points: question.points,
        feedback: 'Unknown question type',
      };
  }
}

/**
 * Score multiple choice question - single correct answer
 */
function scoreMultipleChoice(
  question: AssessmentQuestion,
  answer: AssessmentAnswer
): QuestionScoreResult {
  const config = question.config as MultipleChoiceConfig;
  const selectedOptionId = answer.answer?.selected_option_id as string;

  if (!selectedOptionId) {
    return {
      is_correct: false,
      points_earned: 0,
      max_points: question.points,
      feedback: 'No answer selected',
    };
  }

  const selectedOption = config.options.find((opt) => opt.id === selectedOptionId);
  const isCorrect = selectedOption?.is_correct === true;

  return {
    is_correct: isCorrect,
    points_earned: isCorrect ? question.points : 0,
    max_points: question.points,
    feedback: isCorrect ? 'Correct!' : 'Incorrect. Review the concept and try again.',
  };
}

/**
 * Score multiple select question - multiple correct answers with partial credit
 */
function scoreMultipleSelect(
  question: AssessmentQuestion,
  answer: AssessmentAnswer
): QuestionScoreResult {
  const config = question.config as MultipleSelectConfig;
  const selectedOptionIds = (answer.answer?.selected_option_ids as string[]) || [];

  // Validate selection count
  if (selectedOptionIds.length < config.min_selections) {
    return {
      is_correct: false,
      points_earned: 0,
      max_points: question.points,
      feedback: `Please select at least ${config.min_selections} option(s)`,
    };
  }

  if (selectedOptionIds.length > config.max_selections) {
    return {
      is_correct: false,
      points_earned: 0,
      max_points: question.points,
      feedback: `Please select at most ${config.max_selections} option(s)`,
    };
  }

  const correctOptions = config.options.filter((opt) => opt.is_correct).map((opt) => opt.id);
  const correctSelected = selectedOptionIds.filter((id) => correctOptions.includes(id)).length;
  const incorrectSelected = selectedOptionIds.length - correctSelected;
  const totalCorrect = correctOptions.length;

  if (question.partial_credit) {
    // Partial credit: points per correct selection, penalty for incorrect
    const pointsPerCorrect = question.points / totalCorrect;
    const penaltyPerIncorrect = pointsPerCorrect * 0.5; // 50% penalty
    const earned = Math.max(0, correctSelected * pointsPerCorrect - incorrectSelected * penaltyPerIncorrect);

    return {
      is_correct: correctSelected === totalCorrect && incorrectSelected === 0,
      points_earned: Math.round(earned * 100) / 100,
      max_points: question.points,
      feedback:
        correctSelected === totalCorrect && incorrectSelected === 0
          ? 'Correct!'
          : `You selected ${correctSelected}/${totalCorrect} correct options${incorrectSelected > 0 ? ` and ${incorrectSelected} incorrect` : ''}.`,
    };
  } else {
    // All-or-nothing
    const isCorrect = correctSelected === totalCorrect && incorrectSelected === 0;
    return {
      is_correct: isCorrect,
      points_earned: isCorrect ? question.points : 0,
      max_points: question.points,
      feedback: isCorrect
        ? 'Correct!'
        : `Incorrect. ${totalCorrect} correct option(s) required.`,
    };
  }
}

/**
 * Score true/false question
 */
function scoreTrueFalse(
  question: AssessmentQuestion,
  answer: AssessmentAnswer
): QuestionScoreResult {
  const config = question.config as TrueFalseConfig;
  const userAnswer = answer.answer?.value as boolean;

  if (userAnswer === undefined || userAnswer === null) {
    return {
      is_correct: false,
      points_earned: 0,
      max_points: question.points,
      feedback: 'No answer selected',
    };
  }

  const isCorrect = userAnswer === config.correct_answer;

  return {
    is_correct: isCorrect,
    points_earned: isCorrect ? question.points : 0,
    max_points: question.points,
    feedback: isCorrect ? 'Correct!' : 'Incorrect. The statement is ' + (config.correct_answer ? 'true' : 'false') + '.',
  };
}

/**
 * Score short answer question with fuzzy matching
 */
function scoreShortAnswer(
  question: AssessmentQuestion,
  answer: AssessmentAnswer
): QuestionScoreResult {
  const config = question.config as ShortAnswerConfig;
  const userAnswer = (answer.answer?.text as string) || '';

  if (!userAnswer.trim()) {
    return {
      is_correct: false,
      points_earned: 0,
      max_points: question.points,
      feedback: 'No answer provided',
    };
  }

  const normalize = (str: string) => (config.case_sensitive ? str.trim() : str.trim().toLowerCase());
  const normalizedUserAnswer = normalize(userAnswer);
  const normalizedExpected = normalize(config.expected_answer);
  const normalizedAcceptable = config.acceptable_answers.map(normalize);

  let isCorrect = normalizedUserAnswer === normalizedExpected;

  // Check acceptable answers
  if (!isCorrect) {
    isCorrect = normalizedAcceptable.includes(normalizedUserAnswer);
  }

  // Fuzzy matching (simple Levenshtein distance for now)
  if (!isCorrect && config.fuzzy_match) {
    const threshold = 2; // max edit distance
    isCorrect =
      levenshteinDistance(normalizedUserAnswer, normalizedExpected) <= threshold ||
      normalizedAcceptable.some((acc) => levenshteinDistance(normalizedUserAnswer, acc) <= threshold);
  }

  return {
    is_correct: isCorrect,
    points_earned: isCorrect ? question.points : 0,
    max_points: question.points,
    feedback: isCorrect
      ? 'Correct!'
      : `Incorrect. Expected: "${config.expected_answer}"${config.acceptable_answers.length > 0 ? ` (also accepting: ${config.acceptable_answers.join(', ')})` : ''}`,
  };
}

/**
 * Simple Levenshtein distance for fuzzy matching
 */
function levenshteinDistance(a: string, b: string): number {
  const matrix: number[][] = [];

  for (let i = 0; i <= b.length; i++) {
    matrix[i] = [i];
  }
  for (let j = 0; j <= a.length; j++) {
    matrix[0][j] = j;
  }

  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      if (b.charAt(i - 1) === a.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1, // substitution
          matrix[i][j - 1] + 1, // insertion
          matrix[i - 1][j] + 1 // deletion
        );
      }
    }
  }

  return matrix[b.length][a.length];
}

/**
 * Score code question - integrates with Pyodide/PGlite execution engine
 */
async function scoreCodeQuestion(
  question: AssessmentQuestion,
  answer: AssessmentAnswer
): Promise<QuestionScoreResult> {
  const config = question.config as CodeQuestionConfig;
  const userCode = (answer.answer?.code as string) || '';

  if (!userCode.trim()) {
    return {
      is_correct: false,
      points_earned: 0,
      max_points: question.points,
      feedback: 'No code submitted',
    };
  }

  const testCases = config.test_cases || [];
  const starterCode = config.starter_code || '';

  if (testCases.length === 0) {
    return {
      is_correct: false,
      points_earned: 0,
      max_points: question.points,
      feedback: 'No test cases configured for this question',
    };
  }

  try {
    const executionResult = await executeCode(
      config.language,
      userCode,
      testCases,
      starterCode
    );

    const passedTests = executionResult.results.filter(r => r.passed).length;
    const totalTests = executionResult.results.length;
    const isCorrect = executionResult.success && totalTests > 0;

    // For manual review languages (JS/TS), return pending status
    const manualReviewLanguages = ['javascript', 'typescript'];
    if (manualReviewLanguages.includes(config.language)) {
      return {
        is_correct: false,
        points_earned: 0,
        max_points: question.points,
        feedback: executionResult.error || 'Code submitted for review. An instructor will evaluate your solution.',
      };
    }

    // Build feedback with test results
    const visibleResults = executionResult.results.filter(r => !r.hidden);
    let feedback = '';
    if (isCorrect) {
      feedback = `All ${visibleResults.length} test case(s) passed!`;
    } else {
      feedback = `${passedTests}/${totalTests} test cases passed.\n\n`;
      for (const result of visibleResults) {
        feedback += `Input: ${result.input}\n`;
        feedback += `Expected: ${result.expected}\n`;
        feedback += `Actual: ${result.actual}\n`;
        feedback += `Status: ${result.passed ? 'PASSED' : 'FAILED'}\n\n`;
      }
    }

    return {
      is_correct: isCorrect,
      points_earned: isCorrect ? question.points : 0,
      max_points: question.points,
      feedback: feedback.trim(),
    };
  } catch (error) {
    return {
      is_correct: false,
      points_earned: 0,
      max_points: question.points,
      feedback: `Execution error: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

/**
 * Score an entire attempt
 */
export interface ScoreAttemptOptions {
  passingScore?: number; // Assessment's passing score (default 70)
}

export async function scoreAttempt(
  questions: AssessmentQuestion[],
  answers: AssessmentAnswer[],
  options: ScoreAttemptOptions = {}
): Promise<AttemptScoreResult> {
  const questionResults = await Promise.all(questions.map(async (question) => {
    const answer = answers.find((a) => a.question_id === question.id);
    if (!answer) {
      return {
        question_id: question.id,
        result: {
          is_correct: false,
          points_earned: 0,
          max_points: question.points,
          feedback: 'Not answered',
        } as QuestionScoreResult,
      };
    }
    const result = await scoreQuestion(question, answer);
    return {
      question_id: question.id,
      result,
    };
  }));

  const totalPoints = questions.reduce((sum, q) => sum + q.points, 0);
  const earnedPoints = questionResults.reduce((sum, r) => sum + r.result.points_earned, 0);
  const scorePercentage = totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 10000) / 100 : 0;
  const passingScore = options.passingScore ?? 70;

  return {
    total_points: totalPoints,
    earned_points: Math.round(earnedPoints * 100) / 100,
    score_percentage: scorePercentage,
    passed: scorePercentage >= passingScore,
    question_results: questionResults,
  };
}

/**
 * Calculate rubric scores for an attempt
 */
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
  evidence: string;
}

export interface RubricScoreOutput {
  criterion_id: string;
  level_achieved: string;
  score: number;
  max_score: number;
  evidence: string;
}

export function scoreRubric(inputs: RubricScoreInput[]): RubricScoreOutput[] {
  return inputs.map((input) => {
    // Find the level that matches the evidence score
    // This is a simplified version - in practice, instructor selects level
    const achievedLevel = input.levels.find((l) => l.label.toLowerCase() === input.evidence.toLowerCase());
    const level = achievedLevel || input.levels[0];

    return {
      criterion_id: input.criterion_id,
      level_achieved: level.label,
      score: level.max_score * (input.weight / 100),
      max_score: level.max_score * (input.weight / 100),
      evidence: input.evidence,
    };
  });
}