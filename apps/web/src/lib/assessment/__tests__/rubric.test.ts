/**
 * Phase 7: Assessment & Competency Tracking
 * Unit Tests for Rubric Engine
 */

import {
  evaluateRubricCriterion,
  aggregateRubricScores,
  getDefaultRubricTemplate,
  validateRubric,
  migrateLegacyRubric,
} from '../rubric';
import type { RubricEvaluationInput, RubricEvaluationOutput } from '../rubric';

describe('Rubric Engine', () => {
  describe('evaluateRubricCriterion', () => {
    const createInput = (overrides: Partial<RubricEvaluationInput> = {}): RubricEvaluationInput => ({
      criterionId: 'crit1',
      criterionName: 'Correctness',
      weight: 40,
      levels: [
        { level: '1', label: 'Insufficient', minScore: 0, maxScore: 25, description: 'Major errors' },
        { level: '2', label: 'Developing', minScore: 26, maxScore: 50, description: 'Partial solution' },
        { level: '3', label: 'Proficient', minScore: 51, maxScore: 75, description: 'Mostly correct' },
        { level: '4', label: 'Exemplary', minScore: 76, maxScore: 100, description: 'Fully correct' },
      ],
      selectedLevel: 'Proficient',
      evidence: 'Good solution with minor issues',
      ...overrides,
    });

    it('should evaluate criterion correctly', () => {
      const input = createInput();
      const result = evaluateRubricCriterion(input);

      expect(result.criterionId).toBe('crit1');
      expect(result.levelAchieved).toBe('Proficient');
      expect(result.score).toBe(75);
      expect(result.maxPossibleScore).toBe(100);
      expect(result.weight).toBe(40);
      expect(result.weightedScore).toBe(30); // 75 * 40 / 100
      expect(result.evidence).toBe('Good solution with minor issues');
    });

    it('should handle different weight', () => {
      const input = createInput({ weight: 25 });
      const result = evaluateRubricCriterion(input);

      expect(result.weight).toBe(25);
      expect(result.weightedScore).toBe(18.75); // 75 * 25 / 100
    });

    it('should use first level when selected level not found', () => {
      const input = createInput({ selectedLevel: 'NonExistent' });
      const result = evaluateRubricCriterion(input);

      expect(result.levelAchieved).toBe('Insufficient');
      expect(result.score).toBe(25);
    });

    it('should handle custom levels', () => {
      const input = createInput({
        levels: [
          { level: '1', label: 'Fail', minScore: 0, maxScore: 50, description: 'Fail' },
          { level: '2', label: 'Pass', minScore: 51, maxScore: 100, description: 'Pass' },
        ],
        selectedLevel: 'Pass',
      });
      const result = evaluateRubricCriterion(input);

      expect(result.levelAchieved).toBe('Pass');
      expect(result.score).toBe(100);
      expect(result.maxPossibleScore).toBe(100);
    });
  });

  describe('aggregateRubricScores', () => {
    it('should aggregate multiple criteria', () => {
      const evaluations: RubricEvaluationOutput[] = [
        {
          criterionId: 'crit1',
          levelAchieved: 'Proficient',
          score: 75,
          maxPossibleScore: 100,
          weight: 40,
          weightedScore: 30,
          evidence: 'Good',
        },
        {
          criterionId: 'crit2',
          levelAchieved: 'Exemplary',
          score: 100,
          maxPossibleScore: 100,
          weight: 30,
          weightedScore: 30,
          evidence: 'Excellent',
        },
        {
          criterionId: 'crit3',
          levelAchieved: 'Developing',
          score: 50,
          maxPossibleScore: 100,
          weight: 30,
          weightedScore: 15,
          evidence: 'Needs work',
        },
      ];

      const result = aggregateRubricScores(evaluations, 70);

      expect(result.totalScore).toBe(75); // 30 + 30 + 15
      expect(result.maxTotalScore).toBe(100); // 40 + 30 + 30
      expect(result.percentage).toBe(75);
      expect(result.passed).toBe(true);
      expect(result.passingScore).toBe(70);
      expect(result.criterionResults).toHaveLength(3);
    });

    it('should handle failing score', () => {
      const evaluations: RubricEvaluationOutput[] = [
        {
          criterionId: 'crit1',
          levelAchieved: 'Developing',
          score: 50,
          maxPossibleScore: 100,
          weight: 50,
          weightedScore: 25,
          evidence: 'Partial',
        },
        {
          criterionId: 'crit2',
          levelAchieved: 'Insufficient',
          score: 25,
          maxPossibleScore: 100,
          weight: 50,
          weightedScore: 12.5,
          evidence: 'Poor',
        },
      ];

      const result = aggregateRubricScores(evaluations, 70);

      expect(result.totalScore).toBe(37.5);
      expect(result.maxTotalScore).toBe(100);
      expect(result.percentage).toBe(37.5);
      expect(result.passed).toBe(false);
    });

    it('should handle empty evaluations', () => {
      const result = aggregateRubricScores([], 70);

      expect(result.totalScore).toBe(0);
      expect(result.maxTotalScore).toBe(0);
      expect(result.percentage).toBe(0);
      expect(result.passed).toBe(false);
    });

    it('should handle different max scores per criterion', () => {
      const evaluations: RubricEvaluationOutput[] = [
        {
          criterionId: 'crit1',
          levelAchieved: 'Proficient',
          score: 80,
          maxPossibleScore: 80,
          weight: 50,
          weightedScore: 40,
          evidence: 'Good',
        },
        {
          criterionId: 'crit2',
          levelAchieved: 'Exemplary',
          score: 100,
          maxPossibleScore: 100,
          weight: 50,
          weightedScore: 50,
          evidence: 'Excellent',
        },
      ];

      const result = aggregateRubricScores(evaluations, 70);

      expect(result.totalScore).toBe(90);
      expect(result.maxTotalScore).toBe(90); // (80*50/100) + (100*50/100) = 40 + 50
      expect(result.percentage).toBe(100);
    });
  });

  describe('getDefaultRubricTemplate', () => {
    it('should return valid default template', () => {
      const template = getDefaultRubricTemplate();

      expect(template.title).toBe('Standard Assessment Rubric');
      expect(template.totalPoints).toBe(100);
      expect(template.passingScore).toBe(70);
      expect(template.criteria).toHaveLength(4);

      // Check criteria
      const criteriaNames = template.criteria.map((c) => c.name);
      expect(criteriaNames).toContain('Correctness');
      expect(criteriaNames).toContain('Code Quality');
      expect(criteriaNames).toContain('Problem Solving');
      expect(criteriaNames).toContain('Communication');

      // Check weights sum to 100
      const totalWeight = template.criteria.reduce((sum, c) => sum + c.weight, 0);
      expect(totalWeight).toBe(100);

      // Check each criterion has 4 levels
      template.criteria.forEach((criterion) => {
        expect(criterion.levels).toHaveLength(4);
        criterion.levels.forEach((level, i) => {
          expect(level.level).toBe(String(i + 1));
          expect(level.minScore).toBeLessThanOrEqual(level.maxScore);
        });
      });
    });
  });

  describe('validateRubric', () => {
    it('should validate correct rubric', () => {
      const template = getDefaultRubricTemplate();
      const result = validateRubric(template);

      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should reject rubric with weights not summing to 100', () => {
      const template = getDefaultRubricTemplate();
      template.criteria[0].weight = 50; // Now sums to 110

      const result = validateRubric(template);

      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Criteria weights must sum to 100%, got 110%');
    });

    it('should reject rubric with zero or negative weight', () => {
      const template = getDefaultRubricTemplate();
      template.criteria[0].weight = 0;

      const result = validateRubric(template);

      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Criterion 1: weight must be positive');
    });

    it('should reject rubric with too few levels', () => {
      const template = getDefaultRubricTemplate();
      template.criteria[0].levels = [{ level: '1', label: 'Only', minScore: 0, maxScore: 100 }];

      const result = validateRubric(template);

      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Criterion 1: must have at least 2 levels');
    });

    it('should warn about level score gaps', () => {
      const template = getDefaultRubricTemplate();
      template.criteria[0].levels = [
        { level: '1', label: 'Low', minScore: 0, maxScore: 30 },
        { level: '2', label: 'High', minScore: 50, maxScore: 100 }, // Gap: 31-49 missing
      ];

      const result = validateRubric(template);

      expect(result.valid).toBe(true); // Warnings don't invalidate
      expect(result.warnings.length).toBeGreaterThan(0);
      expect(result.warnings[0]).toContain('Gap between Level 1');
    });

    it('should warn about overlapping levels', () => {
      const template = getDefaultRubricTemplate();
      template.criteria[0].levels = [
        { level: '1', label: 'Low', minScore: 0, maxScore: 50 },
        { level: '2', label: 'High', minScore: 40, maxScore: 100 }, // Overlap: 40-50
      ];

      const result = validateRubric(template);

      expect(result.valid).toBe(true);
      expect(result.warnings.length).toBeGreaterThan(0);
      expect(result.warnings[0]).toContain('minScore should be greater than previous level');
    });
  });

  describe('migrateLegacyRubric', () => {
    it('should return null for invalid input', () => {
      expect(migrateLegacyRubric(null)).toBeNull();
      expect(migrateLegacyRubric(undefined)).toBeNull();
      expect(migrateLegacyRubric('string')).toBeNull();
      expect(migrateLegacyRubric(123)).toBeNull();
    });

    it('should return default template for empty criteria', () => {
      const legacy = {
        title: 'Old Rubric',
        criteria: [],
      };

      const result = migrateLegacyRubric(legacy);

      expect(result).not.toBeNull();
      // When criteria is empty, it returns default template which has its own title
      expect(result?.criteria).toHaveLength(4); // Default template
    });

    it('should migrate valid legacy rubric', () => {
      const legacy = {
        title: 'Legacy Rubric',
        description: 'Old format',
        totalPoints: 50,
        passingScore: 60,
        criteria: [
          {
            name: 'Accuracy',
            description: 'How accurate',
            weight: 60,
            levels: [
              { level: '1', label: 'Poor', minScore: 0, maxScore: 30, description: 'Bad' },
              { level: '2', label: 'Good', minScore: 31, maxScore: 50, description: 'OK' },
            ],
          },
        ],
      };

      const result = migrateLegacyRubric(legacy);

      expect(result).not.toBeNull();
      expect(result?.title).toBe('Legacy Rubric');
      expect(result?.description).toBe('Old format');
      expect(result?.totalPoints).toBe(50);
      expect(result?.passingScore).toBe(60);
      expect(result?.criteria).toHaveLength(1);
      expect(result?.criteria[0].name).toBe('Accuracy');
      expect(result?.criteria[0].weight).toBe(60);
      expect(result?.criteria[0].levels).toHaveLength(2);
    });

    it('should handle missing optional fields', () => {
      const legacy = {
        criteria: [
          {
            levels: [
              { minScore: 0, maxScore: 50 },
            ],
          },
        ],
      };

      const result = migrateLegacyRubric(legacy);

      expect(result).not.toBeNull();
      expect(result?.criteria[0].name).toBe('Criterion 1');
      expect(result?.criteria[0].levels[0].label).toBe('Level 1');
    });
  });
});