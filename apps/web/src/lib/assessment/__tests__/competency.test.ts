/**
 * Phase 7: Assessment & Competency Tracking
 * Unit Tests for Competency Engine
 */

import {
  determineCompetencyStatus,
  calculateCompetencyScore,
  getCompetencyProgress,
  checkCompetencyStatusChange,
  generateCompetencySummary,
  COMPETENCY_THRESHOLDS,
} from '../competency';
import type { Competency, CompetencyEvidence, UserCompetency, AssessmentAttempt, Assessment, UserCompetencyStatus } from '../types';

describe('Competency Engine', () => {
  const createCompetency = (overrides: Partial<Competency> = {}): Competency => ({
    id: 'comp1',
    domain_slug: 'frontend',
    code: 'frontend.react.hooks',
    name: 'React Hooks',
    description: 'Use useState, useEffect, and custom hooks',
    level: 'intermediate',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...overrides,
  });

  const createEvidenceMapping = (overrides: Partial<CompetencyEvidence> = {}): CompetencyEvidence => ({
    id: 'ev1',
    competency_id: 'comp1',
    assessment_id: 'assess1',
    question_ids: ['q1', 'q2'],
    min_score_threshold: 70,
    weight: 1,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...overrides,
  });

  const createAttempt = (overrides: Partial<AssessmentAttempt & { assessment: Assessment }> = {}): AssessmentAttempt & { assessment: Assessment } => ({
    id: 'att1',
    assessment_id: 'assess1',
    user_id: 'user1',
    started_at: new Date().toISOString(),
    submitted_at: new Date().toISOString(),
    time_remaining_seconds: null,
    status: 'submitted',
    score: 85,
    total_points: 10,
    earned_points: 8,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    assessment: {
      id: 'assess1',
      title: 'React Assessment',
      description: null,
      assessment_type: 'formative',
      time_limit_minutes: 30,
      max_attempts: 3,
      passing_score: 70,
      shuffle_questions: false,
      shuffle_options: false,
      show_results_immediately: true,
      allow_review: true,
      status: 'published',
      course_id: null,
      module_id: null,
      lesson_id: null,
      position: 0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    ...overrides,
  });

  const createUserCompetency = (overrides: Partial<UserCompetency> = {}): UserCompetency => ({
    id: 'uc1',
    user_id: 'user1',
    competency_id: 'comp1',
    status: 'developing',
    score: 75,
    evidence_count: 1,
    last_assessed_at: new Date().toISOString(),
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...overrides,
  });

  describe('determineCompetencyStatus', () => {
    it('should return demonstrated for score >= 90', () => {
      expect(determineCompetencyStatus(90)).toBe('demonstrated');
      expect(determineCompetencyStatus(95)).toBe('demonstrated');
      expect(determineCompetencyStatus(100)).toBe('demonstrated');
    });

    it('should return developing for score >= 70 and < 90', () => {
      expect(determineCompetencyStatus(70)).toBe('developing');
      expect(determineCompetencyStatus(80)).toBe('developing');
      expect(determineCompetencyStatus(89)).toBe('developing');
    });

    it('should return needs-practice for score > 0 and < 70', () => {
      expect(determineCompetencyStatus(1)).toBe('needs-practice');
      expect(determineCompetencyStatus(50)).toBe('needs-practice');
      expect(determineCompetencyStatus(69)).toBe('needs-practice');
    });

    it('should return not-assessed for score <= 0', () => {
      expect(determineCompetencyStatus(0)).toBe('not-assessed');
      expect(determineCompetencyStatus(-1)).toBe('not-assessed');
    });
  });

  describe('COMPETENCY_THRESHOLDS', () => {
    it('should have correct threshold values', () => {
      expect(COMPETENCY_THRESHOLDS.demonstrated).toBe(90);
      expect(COMPETENCY_THRESHOLDS.developing).toBe(70);
      expect(COMPETENCY_THRESHOLDS['needs-practice']).toBe(1);
      expect(COMPETENCY_THRESHOLDS['not-assessed']).toBe(0);
    });
  });

  describe('calculateCompetencyScore', () => {
    it('should calculate weighted average score', () => {
      const competency = createCompetency();
      const evidenceMappings = [
        createEvidenceMapping({ assessment_id: 'assess1', min_score_threshold: 70, weight: 50 }),
        createEvidenceMapping({ assessment_id: 'assess2', min_score_threshold: 70, weight: 50 }),
      ];
      const userAttempts = [
        createAttempt({ assessment_id: 'assess1', score: 80 }),
        createAttempt({ assessment_id: 'assess2', score: 90 }),
      ];

      const result = calculateCompetencyScore({ competency, evidenceMappings, userAttempts });

      expect(result.score).toBe(85); // (80*0.5 + 90*0.5) = 85
      expect(result.status).toBe('developing');
      expect(result.evidenceCount).toBe(2);
      expect(result.lastAssessedAt).toBeDefined();
    });

    it('should only count evidence when threshold met', () => {
      const competency = createCompetency();
      const evidenceMappings = [
        createEvidenceMapping({ assessment_id: 'assess1', min_score_threshold: 70, weight: 1 }),
        createEvidenceMapping({ assessment_id: 'assess2', min_score_threshold: 70, weight: 1 }),
      ];
      const userAttempts = [
        createAttempt({ assessment_id: 'assess1', score: 80 }), // meets threshold
        createAttempt({ assessment_id: 'assess2', score: 60 }), // below threshold
      ];

      const result = calculateCompetencyScore({ competency, evidenceMappings, userAttempts });

      expect(result.evidenceCount).toBe(1);
      expect(result.score).toBe(80); // Only assess1 counted
      expect(result.evidenceDetails[0].thresholdMet).toBe(true);
      expect(result.evidenceDetails[1].thresholdMet).toBe(false);
    });

    it('should use best attempt when multiple attempts exist', () => {
      const competency = createCompetency();
      const evidenceMappings = [createEvidenceMapping({ assessment_id: 'assess1', weight: 1 })];
      const userAttempts = [
        createAttempt({ assessment_id: 'assess1', score: 60 }),
        createAttempt({ assessment_id: 'assess1', score: 85 }),
        createAttempt({ assessment_id: 'assess1', score: 75 }),
      ];

      const result = calculateCompetencyScore({ competency, evidenceMappings, userAttempts });

      expect(result.score).toBe(85); // Best attempt used
    });

    it('should return 0 score when no attempts meet threshold', () => {
      const competency = createCompetency();
      const evidenceMappings = [
        createEvidenceMapping({ assessment_id: 'assess1', min_score_threshold: 70, weight: 1 }),
      ];
      const userAttempts = [
        createAttempt({ assessment_id: 'assess1', score: 60 }),
      ];

      const result = calculateCompetencyScore({ competency, evidenceMappings, userAttempts });

      expect(result.score).toBe(0);
      expect(result.status).toBe('not-assessed');
      expect(result.evidenceCount).toBe(0);
    });

    it('should return 0 score when no attempts exist', () => {
      const competency = createCompetency();
      const evidenceMappings = [createEvidenceMapping({ assessment_id: 'assess1', weight: 1 })];
      const userAttempts: (AssessmentAttempt & { assessment: Assessment })[] = [];

      const result = calculateCompetencyScore({ competency, evidenceMappings, userAttempts });

      expect(result.score).toBe(0);
      expect(result.status).toBe('not-assessed');
      expect(result.evidenceCount).toBe(0);
    });

    it('should calculate weighted score correctly with different weights', () => {
      const competency = createCompetency();
      const evidenceMappings = [
        createEvidenceMapping({ assessment_id: 'assess1', weight: 25 }),
        createEvidenceMapping({ assessment_id: 'assess2', weight: 75 }),
      ];
      const userAttempts = [
        createAttempt({ assessment_id: 'assess1', score: 80 }),
        createAttempt({ assessment_id: 'assess2', score: 90 }),
      ];

      const result = calculateCompetencyScore({ competency, evidenceMappings, userAttempts });

      // (80*25 + 90*75) / 100 = 87.5
      expect(result.score).toBe(87.5);
    });
  });

  describe('getCompetencyProgress', () => {
    it('should calculate progress for all competencies', () => {
      const competencies = [
        createCompetency({ id: 'comp1', code: 'comp1', domain_slug: 'frontend' }),
        createCompetency({ id: 'comp2', code: 'comp2', domain_slug: 'backend' }),
      ];
      const userCompetencies = [
        createUserCompetency({ competency_id: 'comp1', status: 'developing', score: 75, evidence_count: 1 }),
        createUserCompetency({ competency_id: 'comp2', status: 'not-assessed', score: 0, evidence_count: 0 }),
      ];
      const evidenceMappings = [
        createEvidenceMapping({ competency_id: 'comp1', assessment_id: 'assess1' }),
        createEvidenceMapping({ competency_id: 'comp2', assessment_id: 'assess2' }),
      ];

      const progress = getCompetencyProgress(userCompetencies, competencies, evidenceMappings);

      expect(progress).toHaveLength(2);
      expect(progress[0].competencyCode).toBe('comp1');
      expect(progress[0].currentStatus).toBe('developing');
      expect(progress[0].progressPercentage).toBe(100); // 1/1 evidence
      expect(progress[1].currentStatus).toBe('not-assessed');
      expect(progress[1].progressPercentage).toBe(0); // 0/1 evidence
    });

    it('should calculate next threshold correctly', () => {
      const competencies = [createCompetency({ id: 'comp1' })];
      const userCompetencies = [
        createUserCompetency({ competency_id: 'comp1', status: 'not-assessed', score: 0 }),
      ];
      const evidenceMappings = [createEvidenceMapping({ competency_id: 'comp1' })];

      const progress = getCompetencyProgress(userCompetencies, competencies, evidenceMappings);

      expect(progress[0].nextThreshold).toEqual({
        status: 'needs-practice',
        scoreNeeded: 1,
      });
    });

    it('should show next threshold for developing', () => {
      const competencies = [createCompetency({ id: 'comp1' })];
      const userCompetencies = [
        createUserCompetency({ competency_id: 'comp1', status: 'developing', score: 75 }),
      ];
      const evidenceMappings = [createEvidenceMapping({ competency_id: 'comp1' })];

      const progress = getCompetencyProgress(userCompetencies, competencies, evidenceMappings);

      expect(progress[0].nextThreshold).toEqual({
        status: 'demonstrated',
        scoreNeeded: 90,
      });
    });

    it('should show null next threshold for demonstrated', () => {
      const competencies = [createCompetency({ id: 'comp1' })];
      const userCompetencies = [
        createUserCompetency({ competency_id: 'comp1', status: 'demonstrated', score: 95 }),
      ];
      const evidenceMappings = [createEvidenceMapping({ competency_id: 'comp1' })];

      const progress = getCompetencyProgress(userCompetencies, competencies, evidenceMappings);

      expect(progress[0].nextThreshold).toBeNull();
    });
  });

  describe('checkCompetencyStatusChange', () => {
    it('should detect status change', () => {
      const result = checkCompetencyStatusChange('developing', 90);

      expect(result.changed).toBe(true);
      expect(result.previousStatus).toBe('developing');
      expect(result.newStatus).toBe('demonstrated');
    });

    it('should detect no change when status same', () => {
      const result = checkCompetencyStatusChange('developing', 80);

      expect(result.changed).toBe(false);
      expect(result.previousStatus).toBe('developing');
      expect(result.newStatus).toBe('developing');
    });
  });

  describe('generateCompetencySummary', () => {
    it('should generate correct summary', () => {
      const userCompetencies = [
        createUserCompetency({ competency_id: 'comp1', status: 'demonstrated', score: 95 }),
        createUserCompetency({ competency_id: 'comp2', status: 'developing', score: 75 }),
        createUserCompetency({ competency_id: 'comp3', status: 'needs-practice', score: 50 }),
        createUserCompetency({ competency_id: 'comp4', status: 'not-assessed', score: 0 }),
      ];
      const competencies = userCompetencies.map((uc, i) => createCompetency({ id: uc.competency_id, domain_slug: i < 2 ? 'frontend' : 'backend' }));
      const evidenceMappings = competencies.map((c) => createEvidenceMapping({ competency_id: c.id }));

      const progress = getCompetencyProgress(userCompetencies, competencies, evidenceMappings);
      const summary = generateCompetencySummary(progress);

      expect(summary.total).toBe(4);
      expect(summary.demonstrated).toBe(1);
      expect(summary.developing).toBe(1);
      expect(summary.needsPractice).toBe(1);
      expect(summary.notAssessed).toBe(1);
      expect(summary.overallProgress).toBe(75); // 3/4 assessed
    });

    it('should group by domain', () => {
      const userCompetencies = [
        createUserCompetency({ competency_id: 'comp1', status: 'demonstrated', score: 95 }),
        createUserCompetency({ competency_id: 'comp2', status: 'developing', score: 75 }),
      ];
      const competencies = [
        createCompetency({ id: 'comp1', domain_slug: 'frontend' }),
        createCompetency({ id: 'comp2', domain_slug: 'frontend' }),
      ];
      const evidenceMappings = competencies.map((c) => createEvidenceMapping({ competency_id: c.id }));

      const progress = getCompetencyProgress(userCompetencies, competencies, evidenceMappings);
      const summary = generateCompetencySummary(progress);

      expect(summary.byDomain).toHaveLength(1);
      expect(summary.byDomain[0].domainSlug).toBe('frontend');
      expect(summary.byDomain[0].total).toBe(2);
    });

    it('should group by level', () => {
      const userCompetencies = [
        createUserCompetency({ competency_id: 'comp1', status: 'demonstrated', score: 95 }),
        createUserCompetency({ competency_id: 'comp2', status: 'developing', score: 75 }),
      ];
      const competencies = [
        createCompetency({ id: 'comp1', level: 'beginner' }),
        createCompetency({ id: 'comp2', level: 'intermediate' }),
      ];
      const evidenceMappings = competencies.map((c) => createEvidenceMapping({ competency_id: c.id }));

      const progress = getCompetencyProgress(userCompetencies, competencies, evidenceMappings);
      const summary = generateCompetencySummary(progress);

      expect(summary.byLevel).toHaveLength(3); // beginner, intermediate, advanced
      expect(summary.byLevel.find(l => l.level === 'beginner')?.demonstrated).toBe(1);
      expect(summary.byLevel.find(l => l.level === 'intermediate')?.demonstrated).toBe(0);
    });
  });
});