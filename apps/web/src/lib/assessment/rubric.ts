/**
 * Phase 7: Assessment & Competency Tracking
 * Rubric evaluation engine
 */

import type {
  Rubric,
  RubricCriterion,
  AssessmentRubricScore,
  AssessmentAttempt,
} from './types';

export interface RubricEvaluationInput {
  criterionId: string;
  criterionName: string;
  weight: number;
  levels: Array<{
    level: string;
    label: string;
    minScore: number;
    maxScore: number;
    description: string;
  }>;
  selectedLevel: string; // The level label selected by grader
  evidence: string; // Grader's justification
}

export interface RubricEvaluationOutput {
  criterionId: string;
  levelAchieved: string;
  score: number;
  maxPossibleScore: number;
  weight: number;
  weightedScore: number;
  evidence: string;
}

export interface RubricAggregateResult {
  totalScore: number;
  maxTotalScore: number;
  percentage: number;
  passed: boolean;
  passingScore: number;
  criterionResults: RubricEvaluationOutput[];
}

/**
 * Evaluate a single rubric criterion
 */
export function evaluateRubricCriterion(input: RubricEvaluationInput): RubricEvaluationOutput {
  const level = input.levels.find((l) => l.label === input.selectedLevel);
  const selectedLevel = level || input.levels[0];

  // Score is the max_score for the achieved level, weighted
  const rawScore = selectedLevel.maxScore;
  const maxPossibleScore = Math.max(...input.levels.map((l) => l.maxScore));
  const weightedScore = (rawScore * input.weight) / 100;
  const maxWeightedScore = (maxPossibleScore * input.weight) / 100;

  return {
    criterionId: input.criterionId,
    levelAchieved: selectedLevel.label,
    score: rawScore,
    maxPossibleScore,
    weight: input.weight,
    weightedScore: Math.round(weightedScore * 100) / 100,
    evidence: input.evidence,
  };
}

/**
 * Aggregate rubric scores for an attempt
 */
export function aggregateRubricScores(
  evaluations: RubricEvaluationOutput[],
  passingScore: number
): RubricAggregateResult {
  const totalScore = evaluations.reduce((sum, e) => sum + e.weightedScore, 0);
  const maxTotalScore = evaluations.reduce((sum, e) => sum + (e.maxPossibleScore * e.weight) / 100, 0);
  const percentage = maxTotalScore > 0 ? Math.round((totalScore / maxTotalScore) * 10000) / 100 : 0;

  return {
    totalScore: Math.round(totalScore * 100) / 100,
    maxTotalScore: Math.round(maxTotalScore * 100) / 100,
    percentage,
    passed: percentage >= passingScore,
    passingScore,
    criterionResults: evaluations,
  };
}

/**
 * Get default rubric template for assessments
 */
export function getDefaultRubricTemplate(): {
  title: string;
  description: string;
  totalPoints: number;
  passingScore: number;
  criteria: Array<{
    name: string;
    description: string;
    weight: number;
    levels: Array<{
      level: string;
      label: string;
      minScore: number;
      maxScore: number;
      description: string;
    }>;
  }>;
} {
  return {
    title: 'Standard Assessment Rubric',
    description: 'Default rubric for evaluating assessment submissions',
    totalPoints: 100,
    passingScore: 70,
    criteria: [
      {
        name: 'Correctness',
        description: 'Accuracy and correctness of the solution',
        weight: 40,
        levels: [
          { level: '1', label: 'Insufficient', minScore: 0, maxScore: 25, description: 'Major errors, solution does not work' },
          { level: '2', label: 'Developing', minScore: 26, maxScore: 50, description: 'Partial solution with significant issues' },
          { level: '3', label: 'Proficient', minScore: 51, maxScore: 75, description: 'Mostly correct with minor issues' },
          { level: '4', label: 'Exemplary', minScore: 76, maxScore: 100, description: 'Fully correct and well-implemented' },
        ],
      },
      {
        name: 'Code Quality',
        description: 'Code organization, readability, and best practices',
        weight: 25,
        levels: [
          { level: '1', label: 'Insufficient', minScore: 0, maxScore: 25, description: 'Poor structure, hard to read, no comments' },
          { level: '2', label: 'Developing', minScore: 26, maxScore: 50, description: 'Basic structure, some readability issues' },
          { level: '3', label: 'Proficient', minScore: 51, maxScore: 75, description: 'Good structure, readable, follows conventions' },
          { level: '4', label: 'Exemplary', minScore: 76, maxScore: 100, description: 'Excellent structure, clean, well-documented' },
        ],
      },
      {
        name: 'Problem Solving',
        description: 'Approach, logic, and algorithmic thinking',
        weight: 20,
        levels: [
          { level: '1', label: 'Insufficient', minScore: 0, maxScore: 25, description: 'No clear approach, missing logic' },
          { level: '2', label: 'Developing', minScore: 26, maxScore: 50, description: 'Basic approach with logical gaps' },
          { level: '3', label: 'Proficient', minScore: 51, maxScore: 75, description: 'Sound approach, good logic' },
          { level: '4', label: 'Exemplary', minScore: 76, maxScore: 100, description: 'Elegant solution, optimal approach' },
        ],
      },
      {
        name: 'Communication',
        description: 'Clarity of explanation and documentation',
        weight: 15,
        levels: [
          { level: '1', label: 'Insufficient', minScore: 0, maxScore: 25, description: 'No explanation or unclear' },
          { level: '2', label: 'Developing', minScore: 26, maxScore: 50, description: 'Basic explanation, missing details' },
          { level: '3', label: 'Proficient', minScore: 51, maxScore: 75, description: 'Clear explanation with good detail' },
          { level: '4', label: 'Exemplary', minScore: 76, maxScore: 100, description: 'Comprehensive, insightful explanation' },
        ],
      },
    ],
  };
}

/**
 * Validate rubric structure
 */
export interface RubricValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export function validateRubric(rubric: {
  criteria: Array<{
    weight: number;
    levels: Array<{ minScore: number; maxScore: number }>;
  }>;
}): RubricValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  // Check weight sums to 100
  const totalWeight = rubric.criteria.reduce((sum, c) => sum + c.weight, 0);
  if (Math.abs(totalWeight - 100) > 0.01) {
    errors.push(`Criteria weights must sum to 100%, got ${totalWeight}%`);
  }

  // Check each criterion
  for (let i = 0; i < rubric.criteria.length; i++) {
    const criterion = rubric.criteria[i];

    if (criterion.weight <= 0) {
      errors.push(`Criterion ${i + 1}: weight must be positive`);
    }

    if (criterion.levels.length < 2) {
      errors.push(`Criterion ${i + 1}: must have at least 2 levels`);
    }

    // Check level scores are ordered
    for (let j = 1; j < criterion.levels.length; j++) {
      const prev = criterion.levels[j - 1];
      const curr = criterion.levels[j];
      if (curr.minScore <= prev.maxScore) {
        warnings.push(`Criterion ${i + 1}, Level ${j + 1}: minScore should be greater than previous level's maxScore`);
      }
    }

    // Check for gaps
    for (let j = 1; j < criterion.levels.length; j++) {
      const prev = criterion.levels[j - 1];
      const curr = criterion.levels[j];
      if (curr.minScore > prev.maxScore + 1) {
        warnings.push(`Criterion ${i + 1}: Gap between Level ${j} (max ${prev.maxScore}) and Level ${j + 1} (min ${curr.minScore})`);
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Convert legacy JSONB rubric to new structure
 */
export function migrateLegacyRubric(legacyRubric: Record<string, unknown>): {
  title: string;
  description: string;
  totalPoints: number;
  passingScore: number;
  criteria: Array<{
    name: string;
    description: string;
    weight: number;
    levels: Array<{
      level: string;
      label: string;
      minScore: number;
      maxScore: number;
      description: string;
    }>;
  }>;
} | null {
  if (!legacyRubric || typeof legacyRubric !== 'object') {
    return null;
  }

  // Try to extract meaningful data from legacy format
  const title = (legacyRubric.title as string) || 'Migrated Rubric';
  const description = (legacyRubric.description as string) || '';
  const totalPoints = (legacyRubric.totalPoints as number) || 100;
  const passingScore = (legacyRubric.passingScore as number) || 70;

  const legacyCriteria = (legacyRubric.criteria as Array<Record<string, unknown>>) || [];

  if (legacyCriteria.length === 0) {
    return getDefaultRubricTemplate();
  }

  const criteria = legacyCriteria.map((c, i) => ({
    name: (c.name as string) || `Criterion ${i + 1}`,
    description: (c.description as string) || '',
    weight: (c.weight as number) || Math.round(100 / legacyCriteria.length),
    levels: ((c.levels as Array<Record<string, unknown>>) || []).map((l, j) => ({
      level: (l.level as string) || String(j + 1),
      label: (l.label as string) || `Level ${j + 1}`,
      minScore: (l.minScore as number) || Math.round((j / Math.max(1, (c.levels as Array<unknown>).length - 1)) * 100),
      maxScore: (l.maxScore as number) || Math.round(((j + 1) / Math.max(1, (c.levels as Array<unknown>).length)) * 100),
      description: (l.description as string) || '',
    })),
  }));

  return {
    title,
    description,
    totalPoints,
    passingScore,
    criteria,
  };
}