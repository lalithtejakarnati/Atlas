/**
 * Phase 7: Assessment & Competency Tracking
 * Unit Tests for Timing Engine
 */

import {
  calculateTiming,
  isAttemptTimedOut,
  getAttemptEndTime,
  formatTimeRemaining,
  formatTimeRemainingHuman,
  getElapsedTime,
  canExtendAttempt,
  syncClientTimer,
} from '../timing';
import type { AssessmentAttempt, Assessment } from '../types';

describe('Timing Engine', () => {
  const createAttempt = (overrides: Partial<AssessmentAttempt> = {}): AssessmentAttempt => ({
    id: 'att1',
    assessment_id: 'a1',
    user_id: 'u1',
    started_at: new Date(Date.now() - 60000).toISOString(), // Started 1 minute ago
    submitted_at: null,
    time_remaining_seconds: null,
    status: 'in_progress',
    score: null,
    total_points: null,
    earned_points: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...overrides,
  });

  const createAssessment = (overrides: Partial<Assessment> = {}): Assessment => ({
    id: 'a1',
    title: 'Test Assessment',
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
    ...overrides,
  });

  describe('calculateTiming', () => {
    it('should calculate remaining time for timed assessment', () => {
      const attempt = createAttempt({ started_at: new Date(Date.now() - 60000).toISOString() }); // 1 min ago
      const assessment = createAssessment({ time_limit_minutes: 30 });

      const timing = calculateTiming(attempt, assessment);

      expect(timing.time_limit_seconds).toBe(1800); // 30 * 60
      expect(timing.time_remaining_seconds).toBeLessThanOrEqual(1740); // ~29 min remaining
      expect(timing.time_remaining_seconds).toBeGreaterThanOrEqual(1730); // Allow some execution time
      expect(timing.is_expired).toBe(false);
    });

    it('should return expired when time is up', () => {
      const attempt = createAttempt({
        started_at: new Date(Date.now() - 1900000).toISOString(), // 31+ minutes ago
      });
      const assessment = createAssessment({ time_limit_minutes: 30 });

      const timing = calculateTiming(attempt, assessment);

      expect(timing.time_remaining_seconds).toBe(0);
      expect(timing.is_expired).toBe(true);
    });

    it('should handle no time limit', () => {
      const attempt = createAttempt();
      const assessment = createAssessment({ time_limit_minutes: null });

      const timing = calculateTiming(attempt, assessment);

      expect(timing.time_limit_seconds).toBeNull();
      expect(timing.time_remaining_seconds).toBe(86400); // 24 hours
      expect(timing.is_expired).toBe(false);
    });

    it('should use stored time_remaining_seconds for submitted attempts', () => {
      const attempt = createAttempt({
        submitted_at: new Date().toISOString(),
        time_remaining_seconds: 300,
        status: 'submitted',
      });
      const assessment = createAssessment({ time_limit_minutes: 30 });

      const timing = calculateTiming(attempt, assessment);

      expect(timing.time_remaining_seconds).toBe(300);
      expect(timing.is_expired).toBe(false);
    });
  });

  describe('isAttemptTimedOut', () => {
    it('should return true for expired in-progress attempt', () => {
      const attempt = createAttempt({
        started_at: new Date(Date.now() - 1900000).toISOString(),
      });
      const assessment = createAssessment({ time_limit_minutes: 30 });

      const result = isAttemptTimedOut(attempt, assessment);

      expect(result).toBe(true);
    });

    it('should return false for non-expired attempt', () => {
      const attempt = createAttempt();
      const assessment = createAssessment({ time_limit_minutes: 30 });

      const result = isAttemptTimedOut(attempt, assessment);

      expect(result).toBe(false);
    });

    it('should return false for submitted attempt', () => {
      const attempt = createAttempt({
        status: 'submitted',
        submitted_at: new Date().toISOString(),
      });
      const assessment = createAssessment({ time_limit_minutes: 30 });

      const result = isAttemptTimedOut(attempt, assessment);

      expect(result).toBe(false);
    });

    it('should return false for no time limit', () => {
      const attempt = createAttempt({
        started_at: new Date(Date.now() - 1900000).toISOString(),
      });
      const assessment = createAssessment({ time_limit_minutes: null });

      const result = isAttemptTimedOut(attempt, assessment);

      expect(result).toBe(false);
    });
  });

  describe('getAttemptEndTime', () => {
    it('should calculate end time correctly', () => {
      const startTime = new Date('2024-01-01T10:00:00Z');
      const attempt = createAttempt({ started_at: startTime.toISOString() });
      const assessment = createAssessment({ time_limit_minutes: 30 });

      const endTime = getAttemptEndTime(attempt, assessment);

      expect(endTime.getTime()).toBe(startTime.getTime() + 30 * 60 * 1000);
    });

    it('should return far future for no time limit', () => {
      const attempt = createAttempt();
      const assessment = createAssessment({ time_limit_minutes: null });

      const endTime = getAttemptEndTime(attempt, assessment);
      const startTime = new Date(attempt.started_at).getTime();

      // Should be ~24 hours from start
      expect(endTime.getTime()).toBeGreaterThan(startTime + 23 * 60 * 60 * 1000);
    });
  });

  describe('formatTimeRemaining', () => {
    it('should format seconds as MM:SS', () => {
      expect(formatTimeRemaining(0)).toBe('00:00');
      expect(formatTimeRemaining(30)).toBe('00:30');
      expect(formatTimeRemaining(60)).toBe('01:00');
      expect(formatTimeRemaining(90)).toBe('01:30');
      expect(formatTimeRemaining(3600)).toBe('60:00');
      expect(formatTimeRemaining(3661)).toBe('61:01');
    });
  });

  describe('formatTimeRemainingHuman', () => {
    it('should format seconds in human readable format', () => {
      expect(formatTimeRemainingHuman(0)).toBe('0 seconds');
      expect(formatTimeRemainingHuman(1)).toBe('1 second');
      expect(formatTimeRemainingHuman(30)).toBe('30 seconds');
      expect(formatTimeRemainingHuman(60)).toBe('1 minute');
      expect(formatTimeRemainingHuman(61)).toBe('1 minute 1 second');
      expect(formatTimeRemainingHuman(120)).toBe('2 minutes');
      expect(formatTimeRemainingHuman(121)).toBe('2 minutes 1 second');
      expect(formatTimeRemainingHuman(3600)).toBe('60 minutes');
    });
  });

  describe('getElapsedTime', () => {
    it('should calculate elapsed seconds', () => {
      const attempt = createAttempt({
        started_at: new Date(Date.now() - 120000).toISOString(), // 2 minutes ago
      });

      const elapsed = getElapsedTime(attempt);

      expect(elapsed).toBeGreaterThanOrEqual(119);
      expect(elapsed).toBeLessThanOrEqual(121);
    });
  });

  describe('canExtendAttempt', () => {
    it('should allow extension for in-progress timed attempt', () => {
      const attempt = createAttempt();
      const assessment = createAssessment({ time_limit_minutes: 30 });

      const result = canExtendAttempt(attempt, assessment, 10);

      expect(result.allowed).toBe(true);
      expect(result.newEndTime).toBeDefined();
    });

    it('should not allow extension for submitted attempt', () => {
      const attempt = createAttempt({ status: 'submitted' });
      const assessment = createAssessment({ time_limit_minutes: 30 });

      const result = canExtendAttempt(attempt, assessment, 10);

      expect(result.allowed).toBe(false);
      expect(result.reason).toBe('Attempt is not in progress');
    });

    it('should not allow extension for no time limit', () => {
      const attempt = createAttempt();
      const assessment = createAssessment({ time_limit_minutes: null });

      const result = canExtendAttempt(attempt, assessment, 10);

      expect(result.allowed).toBe(false);
      expect(result.reason).toBe('Assessment has no time limit');
    });
  });

  describe('syncClientTimer', () => {
    it('should calculate drift between client and server', () => {
      const attempt = createAttempt({
        started_at: new Date(Date.now() - 60000).toISOString(),
      });
      const assessment = createAssessment({ time_limit_minutes: 30 });

      // Client thinks 1700 seconds remaining, server calculates ~1740
      const result = syncClientTimer(1700, attempt, assessment);

      expect(result.serverTimeRemaining).toBeGreaterThan(1700);
      expect(result.drift).toBeLessThan(0); // Client behind server
      expect(result.isExpired).toBe(false);
    });

    it('should detect expired on sync', () => {
      const attempt = createAttempt({
        started_at: new Date(Date.now() - 1900000).toISOString(),
      });
      const assessment = createAssessment({ time_limit_minutes: 30 });

      const result = syncClientTimer(100, attempt, assessment);

      expect(result.isExpired).toBe(true);
      expect(result.serverTimeRemaining).toBe(0);
    });
  });
});