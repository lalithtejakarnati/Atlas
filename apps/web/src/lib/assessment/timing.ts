/**
 * Phase 7: Assessment & Competency Tracking
 * Server-authoritative timing for assessments
 */

import type { TimingInfo, AssessmentAttempt, Assessment } from './types';

/**
 * Calculate timing info for an attempt
 */
export function calculateTiming(
  attempt: AssessmentAttempt,
  assessment: Assessment
): TimingInfo {
  const startedAt = new Date(attempt.started_at);
  const timeLimitMinutes = assessment.time_limit_minutes;
  const timeLimitSeconds = timeLimitMinutes ? timeLimitMinutes * 60 : null;

  let timeRemainingSeconds: number;
  let isExpired = false;

  if (timeLimitSeconds !== null) {
    const elapsedSeconds = Math.floor((Date.now() - startedAt.getTime()) / 1000);
    timeRemainingSeconds = Math.max(0, timeLimitSeconds - elapsedSeconds);
    isExpired = timeRemainingSeconds <= 0;
  } else {
    // No time limit - return a large number
    timeRemainingSeconds = 86400; // 24 hours
  }

  // If attempt already submitted, use stored time_remaining
  if (attempt.submitted_at && attempt.time_remaining_seconds !== null) {
    timeRemainingSeconds = attempt.time_remaining_seconds;
    isExpired = false;
  }

  return {
    started_at: startedAt,
    time_limit_seconds: timeLimitSeconds,
    time_remaining_seconds: timeRemainingSeconds,
    is_expired: isExpired,
  };
}

/**
 * Check if an attempt has timed out
 */
export function isAttemptTimedOut(attempt: AssessmentAttempt, assessment: Assessment): boolean {
  const timing = calculateTiming(attempt, assessment);
  return timing.is_expired && attempt.status === 'in_progress';
}

/**
 * Get the server-authoritative end time for an attempt
 */
export function getAttemptEndTime(attempt: AssessmentAttempt, assessment: Assessment): Date {
  const startedAt = new Date(attempt.started_at);
  const timeLimitMinutes = assessment.time_limit_minutes;

  if (timeLimitMinutes) {
    return new Date(startedAt.getTime() + timeLimitMinutes * 60 * 1000);
  }

  // No time limit - return far future
  return new Date(startedAt.getTime() + 24 * 60 * 60 * 1000);
}

/**
 * Format time remaining as MM:SS
 */
export function formatTimeRemaining(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

/**
 * Format time remaining as human readable string
 */
export function formatTimeRemainingHuman(seconds: number): string {
  if (seconds < 60) {
    return `${seconds} second${seconds !== 1 ? 's' : ''}`;
  }
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (secs === 0) {
    return `${mins} minute${mins !== 1 ? 's' : ''}`;
  }
  return `${mins} minute${mins !== 1 ? 's' : ''} ${secs} second${secs !== 1 ? 's' : ''}`;
}

/**
 * Calculate time elapsed since attempt start
 */
export function getElapsedTime(attempt: AssessmentAttempt): number {
  const startedAt = new Date(attempt.started_at);
  return Math.floor((Date.now() - startedAt.getTime()) / 1000);
}

/**
 * Check if attempt can be extended (for admin/instructor use)
 */
export function canExtendAttempt(
  attempt: AssessmentAttempt,
  assessment: Assessment,
  additionalMinutes: number
): { allowed: boolean; reason?: string; newEndTime?: Date } {
  if (attempt.status !== 'in_progress') {
    return { allowed: false, reason: 'Attempt is not in progress' };
  }

  if (!assessment.time_limit_minutes) {
    return { allowed: false, reason: 'Assessment has no time limit' };
  }

  const currentEndTime = getAttemptEndTime(attempt, assessment);
  const newEndTime = new Date(currentEndTime.getTime() + additionalMinutes * 60 * 1000);

  return {
    allowed: true,
    newEndTime,
  };
}

/**
 * Sync client-side timer with server time
 * Client sends its current time, server responds with authoritative remaining time
 */
export function syncClientTimer(
  clientTimeRemaining: number,
  attempt: AssessmentAttempt,
  assessment: Assessment
): { serverTimeRemaining: number; drift: number; isExpired: boolean } {
  const serverTiming = calculateTiming(attempt, assessment);
  const drift = clientTimeRemaining - serverTiming.time_remaining_seconds;

  return {
    serverTimeRemaining: serverTiming.time_remaining_seconds,
    drift,
    isExpired: serverTiming.is_expired,
  };
}

/**
 * Background job helper: find all timed-out attempts that need status update
 */
export function getTimedOutAttemptsQuery(): string {
  return `
    SELECT id, assessment_id, user_id, started_at, time_remaining_seconds
    FROM assessment_attempts
    WHERE status = 'in_progress'
    AND time_remaining_seconds IS NOT NULL
    AND time_remaining_seconds <= 0
  `;
}

/**
 * Update timed-out attempts to 'timed_out' status
 */
export function updateTimedOutAttemptsQuery(): string {
  return `
    UPDATE assessment_attempts
    SET status = 'timed_out',
        submitted_at = NOW(),
        time_remaining_seconds = 0,
        updated_at = NOW()
    WHERE status = 'in_progress'
    AND time_remaining_seconds IS NOT NULL
    AND time_remaining_seconds <= 0
    RETURNING id
  `;
}