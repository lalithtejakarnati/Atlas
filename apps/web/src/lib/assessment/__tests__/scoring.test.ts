/**
 * Phase 7: Assessment & Competency Tracking
 * Unit Tests for Scoring Engine
 */

import {
  scoreQuestion,
  scoreAttempt,
  scoreMultipleChoice,
  scoreMultipleSelect,
  scoreTrueFalse,
  scoreShortAnswer,
  scoreCodeQuestion,
} from '../scoring';
import type { AssessmentQuestion, AssessmentAnswer, QuestionConfig } from '../types';

describe('Scoring Engine', () => {
  // Helper to create a question
  const createQuestion = (overrides: Partial<AssessmentQuestion> = {}): AssessmentQuestion => ({
    id: 'q1',
    section_id: 's1',
    type: 'multiple_choice',
    prompt: 'Test question',
    explanation: null,
    position: 0,
    points: 1,
    partial_credit: false,
    required: true,
    config: {
      options: [
        { id: 'a', text: 'Option A', is_correct: true },
        { id: 'b', text: 'Option B', is_correct: false },
        { id: 'c', text: 'Option C', is_correct: false },
      ],
      shuffle: false,
    },
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...overrides,
  });

  // Helper to create an answer
  const createAnswer = (overrides: Partial<AssessmentAnswer> = {}): AssessmentAnswer => ({
    id: 'a1',
    attempt_id: 'att1',
    question_id: 'q1',
    answer: {},
    is_correct: null,
    points_earned: null,
    grader_notes: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...overrides,
  });

  describe('scoreMultipleChoice', () => {
    it('should return correct for correct answer', async () => {
      const question = createQuestion();
      const answer = createAnswer({ answer: { selected_option_id: 'a' } });

      const result = await scoreQuestion(question, answer);

      expect(result.is_correct).toBe(true);
      expect(result.points_earned).toBe(1);
      expect(result.max_points).toBe(1);
    });

    it('should return incorrect for wrong answer', async () => {
      const question = createQuestion();
      const answer = createAnswer({ answer: { selected_option_id: 'b' } });

      const result = await scoreQuestion(question, answer);

      expect(result.is_correct).toBe(false);
      expect(result.points_earned).toBe(0);
      expect(result.max_points).toBe(1);
    });

    it('should handle no answer selected', async () => {
      const question = createQuestion();
      const answer = createAnswer({ answer: {} });

      const result = await scoreQuestion(question, answer);

      expect(result.is_correct).toBe(false);
      expect(result.points_earned).toBe(0);
      expect(result.feedback).toContain('No answer selected');
    });

    it('should handle different point values', async () => {
      const question = createQuestion({ points: 5 });
      const answer = createAnswer({ answer: { selected_option_id: 'a' } });

      const result = await scoreQuestion(question, answer);

      expect(result.points_earned).toBe(5);
      expect(result.max_points).toBe(5);
    });
  });

  describe('scoreMultipleSelect', () => {
    it('should return correct when all correct options selected', async () => {
      const question = createQuestion({
        type: 'multiple_select',
        config: {
          options: [
            { id: 'a', text: 'Option A', is_correct: true },
            { id: 'b', text: 'Option B', is_correct: true },
            { id: 'c', text: 'Option C', is_correct: false },
          ],
          min_selections: 1,
          max_selections: 3,
        },
        partial_credit: false,
      });
      const answer = createAnswer({ answer: { selected_option_ids: ['a', 'b'] } });

      const result = await scoreQuestion(question, answer);

      expect(result.is_correct).toBe(true);
      expect(result.points_earned).toBe(1);
    });

    it('should return incorrect when missing correct options', async () => {
      const question = createQuestion({
        type: 'multiple_select',
        config: {
          options: [
            { id: 'a', text: 'Option A', is_correct: true },
            { id: 'b', text: 'Option B', is_correct: true },
            { id: 'c', text: 'Option C', is_correct: false },
          ],
          min_selections: 1,
          max_selections: 3,
        },
        partial_credit: false,
      });
      const answer = createAnswer({ answer: { selected_option_ids: ['a'] } });

      const result = await scoreQuestion(question, answer);

      expect(result.is_correct).toBe(false);
      expect(result.points_earned).toBe(0);
    });

    it('should return incorrect when incorrect options selected', async () => {
      const question = createQuestion({
        type: 'multiple_select',
        config: {
          options: [
            { id: 'a', text: 'Option A', is_correct: true },
            { id: 'b', text: 'Option B', is_correct: false },
          ],
          min_selections: 1,
          max_selections: 2,
        },
        partial_credit: false,
      });
      const answer = createAnswer({ answer: { selected_option_ids: ['a', 'b'] } });

      const result = await scoreQuestion(question, answer);

      expect(result.is_correct).toBe(false);
      expect(result.points_earned).toBe(0);
    });

    it('should give partial credit when enabled', async () => {
      const question = createQuestion({
        type: 'multiple_select',
        points: 4,
        config: {
          options: [
            { id: 'a', text: 'Option A', is_correct: true },
            { id: 'b', text: 'Option B', is_correct: true },
            { id: 'c', text: 'Option C', is_correct: false },
          ],
          min_selections: 1,
          max_selections: 3,
        },
        partial_credit: true,
      });
      const answer = createAnswer({ answer: { selected_option_ids: ['a'] } }); // 1 correct, 0 incorrect

      const result = await scoreQuestion(question, answer);

      expect(result.points_earned).toBeGreaterThan(0);
      expect(result.points_earned).toBeLessThan(4);
    });

    it('should enforce min_selections', async () => {
      const question = createQuestion({
        type: 'multiple_select',
        config: {
          options: [
            { id: 'a', text: 'Option A', is_correct: true },
          ],
          min_selections: 2,
          max_selections: 3,
        },
      });
      const answer = createAnswer({ answer: { selected_option_ids: ['a'] } });

      const result = await scoreQuestion(question, answer);

      expect(result.is_correct).toBe(false);
      expect(result.points_earned).toBe(0);
      expect(result.feedback).toContain('at least 2');
    });

    it('should enforce max_selections', async () => {
      const question = createQuestion({
        type: 'multiple_select',
        config: {
          options: [
            { id: 'a', text: 'Option A', is_correct: true },
            { id: 'b', text: 'Option B', is_correct: true },
            { id: 'c', text: 'Option C', is_correct: true },
          ],
          min_selections: 1,
          max_selections: 2,
        },
      });
      const answer = createAnswer({ answer: { selected_option_ids: ['a', 'b', 'c'] } });

      const result = await scoreQuestion(question, answer);

      expect(result.is_correct).toBe(false);
      expect(result.points_earned).toBe(0);
      expect(result.feedback).toContain('at most 2');
    });
  });

  describe('scoreTrueFalse', () => {
    it('should return correct for true answer when correct is true', async () => {
      const question = createQuestion({
        type: 'true_false',
        config: { correct_answer: true },
      });
      const answer = createAnswer({ answer: { value: true } });

      const result = await scoreQuestion(question, answer);

      expect(result.is_correct).toBe(true);
      expect(result.points_earned).toBe(1);
    });

    it('should return correct for false answer when correct is false', async () => {
      const question = createQuestion({
        type: 'true_false',
        config: { correct_answer: false },
      });
      const answer = createAnswer({ answer: { value: false } });

      const result = await scoreQuestion(question, answer);

      expect(result.is_correct).toBe(true);
      expect(result.points_earned).toBe(1);
    });

    it('should return incorrect for wrong answer', async () => {
      const question = createQuestion({
        type: 'true_false',
        config: { correct_answer: true },
      });
      const answer = createAnswer({ answer: { value: false } });

      const result = await scoreQuestion(question, answer);

      expect(result.is_correct).toBe(false);
      expect(result.points_earned).toBe(0);
    });

    it('should handle no answer', async () => {
      const question = createQuestion({
        type: 'true_false',
        config: { correct_answer: true },
      });
      const answer = createAnswer({ answer: {} });

      const result = await scoreQuestion(question, answer);

      expect(result.is_correct).toBe(false);
      expect(result.points_earned).toBe(0);
      expect(result.feedback).toContain('No answer selected');
    });
  });

  describe('scoreShortAnswer', () => {
    it('should return correct for exact match', async () => {
      const question = createQuestion({
        type: 'short_answer',
        config: {
          expected_answer: 'hello world',
          case_sensitive: false,
          acceptable_answers: [],
          fuzzy_match: false,
        },
      });
      const answer = createAnswer({ answer: { text: 'hello world' } });

      const result = await scoreQuestion(question, answer);

      expect(result.is_correct).toBe(true);
      expect(result.points_earned).toBe(1);
    });

    it('should return correct for case-insensitive match', async () => {
      const question = createQuestion({
        type: 'short_answer',
        config: {
          expected_answer: 'Hello World',
          case_sensitive: false,
          acceptable_answers: [],
          fuzzy_match: false,
        },
      });
      const answer = createAnswer({ answer: { text: 'hello world' } });

      const result = await scoreQuestion(question, answer);

      expect(result.is_correct).toBe(true);
    });

    it('should respect case sensitivity', async () => {
      const question = createQuestion({
        type: 'short_answer',
        config: {
          expected_answer: 'Hello World',
          case_sensitive: true,
          acceptable_answers: [],
          fuzzy_match: false,
        },
      });
      const answer = createAnswer({ answer: { text: 'hello world' } });

      const result = await scoreQuestion(question, answer);

      expect(result.is_correct).toBe(false);
    });

    it('should accept alternative answers', async () => {
      const question = createQuestion({
        type: 'short_answer',
        config: {
          expected_answer: 'hello world',
          case_sensitive: false,
          acceptable_answers: ['hi world', 'hey world'],
          fuzzy_match: false,
        },
      });
      const answer = createAnswer({ answer: { text: 'hi world' } });

      const result = await scoreQuestion(question, answer);

      expect(result.is_correct).toBe(true);
    });

    it('should handle empty answer', async () => {
      const question = createQuestion({
        type: 'short_answer',
        config: {
          expected_answer: 'hello',
          case_sensitive: false,
          acceptable_answers: [],
          fuzzy_match: false,
        },
      });
      const answer = createAnswer({ answer: { text: '' } });

      const result = await scoreQuestion(question, answer);

      expect(result.is_correct).toBe(false);
      expect(result.points_earned).toBe(0);
      expect(result.feedback).toContain('No answer provided');
    });

    it('should use fuzzy matching when enabled', async () => {
      const question = createQuestion({
        type: 'short_answer',
        config: {
          expected_answer: 'hello world',
          case_sensitive: false,
          acceptable_answers: [],
          fuzzy_match: true,
        },
      });
      // One character difference
      const answer = createAnswer({ answer: { text: 'helo world' } });

      const result = await scoreQuestion(question, answer);

      expect(result.is_correct).toBe(true);
    });
  });

  describe('scoreCodeQuestion', () => {
    it('should return needs review for JavaScript', async () => {
      const question = createQuestion({
        type: 'code',
        config: {
          language: 'javascript',
          starter_code: '',
          solution: '',
          test_cases: [{ input: 'test()', expected_output: 'result', hidden: false }],
        },
      });
      const answer = createAnswer({ answer: { code: 'console.log("hello")' } });

      const result = await scoreQuestion(question, answer);

      expect(result.is_correct).toBe(false);
      expect(result.points_earned).toBe(0);
      expect(result.feedback).toContain('review');
    });

    it('should return needs review for TypeScript', async () => {
      const question = createQuestion({
        type: 'code',
        config: {
          language: 'typescript',
          starter_code: '',
          solution: '',
          test_cases: [{ input: 'test()', expected_output: 'result', hidden: false }],
        },
      });
      const answer = createAnswer({ answer: { code: 'console.log("hello")' } });

      const result = await scoreQuestion(question, answer);

      expect(result.feedback).toContain('review');
    });

    it('should return success for Python with passing test cases', async () => {
      const question = createQuestion({
        type: 'code',
        config: {
          language: 'python',
          starter_code: '',
          solution: '',
          test_cases: [{ input: '2 + 2', expected_output: '4', hidden: false }],
        },
      });
      const answer = createAnswer({ answer: { code: 'print(2 + 2)' } });

      const result = await scoreQuestion(question, answer);

      expect(result.is_correct).toBe(true);
      expect(result.points_earned).toBe(1);
    });

    it('should return failure for Python with failing test cases', async () => {
      const question = createQuestion({
        type: 'code',
        config: {
          language: 'python',
          starter_code: '',
          solution: '',
          test_cases: [{ input: '2 + 2', expected_output: '5', hidden: false }],
        },
      });
      const answer = createAnswer({ answer: { code: 'print(2 + 2)' } });

      const result = await scoreQuestion(question, answer);

      expect(result.is_correct).toBe(false);
      expect(result.points_earned).toBe(0);
      expect(result.feedback).toContain('FAILED');
    });

    it('should handle empty code', async () => {
      const question = createQuestion({
        type: 'code',
        config: {
          language: 'python',
          starter_code: '',
          solution: '',
          test_cases: [{ input: 'test()', expected_output: 'result', hidden: false }],
        },
      });
      const answer = createAnswer({ answer: { code: '' } });

      const result = await scoreQuestion(question, answer);

      expect(result.is_correct).toBe(false);
      expect(result.points_earned).toBe(0);
      expect(result.feedback).toContain('No code submitted');
    });
  });

  describe('scoreAttempt', () => {
    it('should calculate total score correctly', async () => {
      const questions: AssessmentQuestion[] = [
        createQuestion({ id: 'q1', points: 1 }),
        createQuestion({ id: 'q2', points: 2 }),
        createQuestion({ id: 'q3', points: 3 }),
      ];

      const answers: AssessmentAnswer[] = [
        createAnswer({ question_id: 'q1', answer: { selected_option_id: 'a' } }), // correct
        createAnswer({ question_id: 'q2', answer: { selected_option_id: 'b' } }), // incorrect
        createAnswer({ question_id: 'q3', answer: { selected_option_id: 'a' } }), // correct
      ];

      const result = await scoreAttempt(questions, answers);

      expect(result.total_points).toBe(6);
      expect(result.earned_points).toBe(4); // 1 + 0 + 3
      expect(result.score_percentage).toBeCloseTo(66.67, 1);
      expect(result.passed).toBe(false); // Below 70%
    });

    it('should handle unanswered questions', async () => {
      const questions: AssessmentQuestion[] = [
        createQuestion({ id: 'q1', points: 1 }),
        createQuestion({ id: 'q2', points: 1 }),
      ];

      const answers: AssessmentAnswer[] = [
        createAnswer({ question_id: 'q1', answer: { selected_option_id: 'a' } }), // correct
        // q2 not answered
      ];

      const result = await scoreAttempt(questions, answers);

      expect(result.total_points).toBe(2);
      expect(result.earned_points).toBe(1);
      expect(result.score_percentage).toBe(50);
    });

    it('should handle empty questions array', async () => {
      const result = await scoreAttempt([], []);

      expect(result.total_points).toBe(0);
      expect(result.earned_points).toBe(0);
      expect(result.score_percentage).toBe(0);
      expect(result.passed).toBe(false);
    });
  });
});