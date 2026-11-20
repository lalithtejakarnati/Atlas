/**
 * Phase 7: Assessment & Competency Tracking
 * Competency calculation and tracking engine
 */

import type {
  Competency,
  CompetencyEvidence,
  UserCompetency,
  UserCompetencyStatus,
  AssessmentAttempt,
  Assessment,
} from './types';

/**
 * Competency level thresholds
 */
export const COMPETENCY_THRESHOLDS = {
  demonstrated: 90,
  developing: 70,
  'needs-practice': 1,
  'not-assessed': 0,
} as const;

/**
 * Determine competency status from score
 */
export function determineCompetencyStatus(score: number): UserCompetencyStatus {
  if (score >= COMPETENCY_THRESHOLDS.demonstrated) return 'demonstrated';
  if (score >= COMPETENCY_THRESHOLDS.developing) return 'developing';
  if (score >= COMPETENCY_THRESHOLDS['needs-practice']) return 'needs-practice';
  return 'not-assessed';
}

/**
 * Calculate competency score for a user based on assessment evidence
 */
export interface CompetencyCalculationInput {
  competency: Competency;
  evidenceMappings: CompetencyEvidence[];
  userAttempts: Array<AssessmentAttempt & { assessment: Assessment }>;
}

export interface CompetencyCalculationResult {
  score: number;
  status: UserCompetencyStatus;
  evidenceCount: number;
  lastAssessedAt: Date | null;
  evidenceDetails: Array<{
    assessmentId: string;
    assessmentTitle: string;
    attemptId: string;
    scoreAchieved: number;
    thresholdMet: boolean;
    weight: number;
  }>;
}

export function calculateCompetencyScore(input: CompetencyCalculationInput): CompetencyCalculationResult {
  const { competency, evidenceMappings, userAttempts } = input;

  let totalWeight = 0;
  let weightedScore = 0;
  let evidenceCount = 0;
  let lastAssessedAt: Date | null = null;
  const evidenceDetails: CompetencyCalculationResult['evidenceDetails'] = [];

  for (const mapping of evidenceMappings) {
    // Find user's best attempt for this assessment
    const relevantAttempts = userAttempts.filter(
      (a) => a.assessment_id === mapping.assessment_id && a.status === 'submitted'
    );

    if (relevantAttempts.length === 0) {
      evidenceDetails.push({
        assessmentId: mapping.assessment_id,
        assessmentTitle: '', // Would be populated from assessment data
        attemptId: '',
        scoreAchieved: 0,
        thresholdMet: false,
        weight: mapping.weight,
      });
      continue;
    }

    // Use best attempt (highest score)
    const bestAttempt = relevantAttempts.reduce((best, current) =>
      (current.score || 0) > (best.score || 0) ? current : best
    );

    const scoreAchieved = bestAttempt.score || 0;
    const thresholdMet = scoreAchieved >= mapping.min_score_threshold;

    if (thresholdMet) {
      evidenceCount++;
      weightedScore += scoreAchieved * mapping.weight;
      totalWeight += mapping.weight;

      // Update last assessed time
      const attemptTime = new Date(bestAttempt.submitted_at!);
      if (!lastAssessedAt || attemptTime > lastAssessedAt) {
        lastAssessedAt = attemptTime;
      }
    }

    evidenceDetails.push({
      assessmentId: mapping.assessment_id,
      assessmentTitle: '', // Would be populated from assessment data
      attemptId: bestAttempt.id,
      scoreAchieved,
      thresholdMet,
      weight: mapping.weight,
    });
  }

  const finalScore = totalWeight > 0 ? Math.round((weightedScore / totalWeight) * 100) / 100 : 0;
  const status = determineCompetencyStatus(finalScore);

  return {
    score: finalScore,
    status,
    evidenceCount,
    lastAssessedAt,
    evidenceDetails,
  };
}

/**
 * Get competency progress for a user across all competencies
 */
export interface UserCompetencyProgress {
  competencyId: string;
  competencyCode: string;
  competencyName: string;
  domainSlug: string;
  domainName: string;
  level: 'beginner' | 'intermediate' | 'advanced';
  currentStatus: UserCompetencyStatus;
  currentScore: number;
  evidenceCount: number;
  requiredEvidenceCount: number;
  progressPercentage: number; // 0-100 based on evidence
  nextThreshold: { status: UserCompetencyStatus; scoreNeeded: number } | null;
  lastAssessedAt: Date | null;
}

export function getCompetencyProgress(
  userCompetencies: UserCompetency[],
  competencies: Competency[],
  evidenceMappings: CompetencyEvidence[]
): UserCompetencyProgress[] {
  // Group evidence mappings by competency
  const evidenceByCompetency = new Map<string, CompetencyEvidence[]>();
  for (const mapping of evidenceMappings) {
    const existing = evidenceByCompetency.get(mapping.competency_id) || [];
    existing.push(mapping);
    evidenceByCompetency.set(mapping.competency_id, existing);
  }

  return competencies.map((competency) => {
    const userComp = userCompetencies.find((uc) => uc.competency_id === competency.id);
    const mappings = evidenceByCompetency.get(competency.id) || [];

    const currentStatus = userComp?.status || 'not-assessed';
    const currentScore = userComp?.score || 0;
    const evidenceCount = userComp?.evidence_count || 0;
    const requiredEvidenceCount = mappings.length;

    // Calculate progress percentage
    const progressPercentage = requiredEvidenceCount > 0
      ? Math.round((evidenceCount / requiredEvidenceCount) * 100)
      : 0;

    // Find next threshold
    let nextThreshold: UserCompetencyProgress['nextThreshold'] = null;
    if (currentStatus === 'not-assessed') {
      nextThreshold = { status: 'needs-practice', scoreNeeded: 1 };
    } else if (currentStatus === 'needs-practice') {
      nextThreshold = { status: 'developing', scoreNeeded: COMPETENCY_THRESHOLDS.developing };
    } else if (currentStatus === 'developing') {
      nextThreshold = { status: 'demonstrated', scoreNeeded: COMPETENCY_THRESHOLDS.demonstrated };
    }

    return {
      competencyId: competency.id,
      competencyCode: competency.code,
      competencyName: competency.name,
      domainSlug: competency.domain_slug,
      domainName: '', // Would be populated from domains table
      level: competency.level,
      currentStatus,
      currentScore,
      evidenceCount,
      requiredEvidenceCount,
      progressPercentage,
      nextThreshold,
      lastAssessedAt: userComp?.last_assessed_at ? new Date(userComp.last_assessed_at) : null,
    };
  });
}

/**
 * Check if competency status changed after new attempt
 */
export function checkCompetencyStatusChange(
  previousStatus: UserCompetencyStatus,
  newScore: number
): { changed: boolean; previousStatus: UserCompetencyStatus; newStatus: UserCompetencyStatus } {
  const newStatus = determineCompetencyStatus(newScore);
  return {
    changed: previousStatus !== newStatus,
    previousStatus,
    newStatus,
  };
}

/**
 * Get competency level color for UI
 */
export function getCompetencyLevelColor(level: 'beginner' | 'intermediate' | 'advanced'): string {
  switch (level) {
    case 'beginner':
      return 'green';
    case 'intermediate':
      return 'blue';
    case 'advanced':
      return 'purple';
  }
}

/**
 * Get competency status color for UI
 */
export function getCompetencyStatusColor(status: UserCompetencyStatus): string {
  switch (status) {
    case 'demonstrated':
      return 'green';
    case 'developing':
      return 'blue';
    case 'needs-practice':
      return 'yellow';
    case 'not-assessed':
      return 'gray';
  }
}

/**
 * Get competency status label for UI
 */
export function getCompetencyStatusLabel(status: UserCompetencyStatus): string {
  switch (status) {
    case 'demonstrated':
      return 'Demonstrated';
    case 'developing':
      return 'Developing';
    case 'needs-practice':
      return 'Needs Practice';
    case 'not-assessed':
      return 'Not Assessed';
  }
}

/**
 * Generate competency summary for dashboard
 */
export interface CompetencySummary {
  total: number;
  demonstrated: number;
  developing: number;
  needsPractice: number;
  notAssessed: number;
  overallProgress: number; // percentage of competencies with at least 'needs-practice'
  byDomain: Array<{
    domainSlug: string;
    domainName: string;
    total: number;
    demonstrated: number;
    developing: number;
    needsPractice: number;
    notAssessed: number;
    progress: number;
  }>;
  byLevel: Array<{
    level: 'beginner' | 'intermediate' | 'advanced';
    total: number;
    demonstrated: number;
    progress: number;
  }>;
}

export function generateCompetencySummary(
  progress: UserCompetencyProgress[]
): CompetencySummary {
  const demonstrated = progress.filter((p) => p.currentStatus === 'demonstrated').length;
  const developing = progress.filter((p) => p.currentStatus === 'developing').length;
  const needsPractice = progress.filter((p) => p.currentStatus === 'needs-practice').length;
  const notAssessed = progress.filter((p) => p.currentStatus === 'not-assessed').length;
  const total = progress.length;

  const assessed = total - notAssessed;
  const overallProgress = total > 0 ? Math.round((assessed / total) * 100) : 0;

  // Group by domain
  const domainMap = new Map<string, UserCompetencyProgress[]>();
  for (const p of progress) {
    const existing = domainMap.get(p.domainSlug) || [];
    existing.push(p);
    domainMap.set(p.domainSlug, existing);
  }

  const byDomain = Array.from(domainMap.entries()).map(([domainSlug, items]) => {
    const d = items.filter((i) => i.currentStatus === 'demonstrated').length;
    const dev = items.filter((i) => i.currentStatus === 'developing').length;
    const np = items.filter((i) => i.currentStatus === 'needs-practice').length;
    const na = items.filter((i) => i.currentStatus === 'not-assessed').length;
    return {
      domainSlug,
      domainName: '', // Would be populated
      total: items.length,
      demonstrated: d,
      developing: dev,
      needsPractice: np,
      notAssessed: na,
      progress: items.length > 0 ? Math.round(((d + dev + np) / items.length) * 100) : 0,
    };
  });

  // Group by level
  const levelMap = new Map<'beginner' | 'intermediate' | 'advanced', UserCompetencyProgress[]>();
  for (const p of progress) {
    const existing = levelMap.get(p.level) || [];
    existing.push(p);
    levelMap.set(p.level, existing);
  }

  const byLevel = (['beginner', 'intermediate', 'advanced'] as const).map((level) => {
    const items = levelMap.get(level) || [];
    const d = items.filter((i) => i.currentStatus === 'demonstrated').length;
    return {
      level,
      total: items.length,
      demonstrated: d,
      progress: items.length > 0 ? Math.round((d / items.length) * 100) : 0,
    };
  });

  return {
    total,
    demonstrated,
    developing,
    needsPractice,
    notAssessed,
    overallProgress,
    byDomain,
    byLevel,
  };
}