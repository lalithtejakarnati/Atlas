/**
 * Phase 8: Projects & Portfolio
 * Unit tests for project lifecycle state machine
 */

import { describe, it, expect } from 'vitest';

import {
  isValidTransition,
  getValidNextStates,
  assertValidTransition,
  isTerminalStatus,
  getSpecState,
  getDbStatus,
  LearnerProjectStatus,
  TransitionActor,
  SpecLifecycleState,
  VALID_TRANSITIONS,
  ACTOR_TRANSITIONS,
} from '@/lib/project-lifecycle';

describe('State Machine - VALID_TRANSITIONS', () => {
  it('allows not_started to in_progress', () => {
    expect(VALID_TRANSITIONS.not_started).toContain('in_progress');
  });

  it('allows not_started to abandoned', () => {
    expect(VALID_TRANSITIONS.not_started).toContain('abandoned');
  });

  it('allows in_progress to submitted', () => {
    expect(VALID_TRANSITIONS.in_progress).toContain('submitted');
  });

  it('allows in_progress to abandoned', () => {
    expect(VALID_TRANSITIONS.in_progress).toContain('abandoned');
  });

  it('allows submitted to under_review', () => {
    expect(VALID_TRANSITIONS.submitted).toContain('under_review');
  });

  it('allows submitted to changes_requested', () => {
    expect(VALID_TRANSITIONS.submitted).toContain('changes_requested');
  });

  it('allows submitted to abandoned', () => {
    expect(VALID_TRANSITIONS.submitted).toContain('abandoned');
  });

  it('allows under_review to approved', () => {
    expect(VALID_TRANSITIONS.under_review).toContain('approved');
  });

  it('allows under_review to changes_requested', () => {
    expect(VALID_TRANSITIONS.under_review).toContain('changes_requested');
  });

  it('allows under_review to abandoned', () => {
    expect(VALID_TRANSITIONS.under_review).toContain('abandoned');
  });

  it('allows changes_requested to in_progress', () => {
    expect(VALID_TRANSITIONS.changes_requested).toContain('in_progress');
  });

  it('allows changes_requested to submitted', () => {
    expect(VALID_TRANSITIONS.changes_requested).toContain('submitted');
  });

  it('allows changes_requested to abandoned', () => {
    expect(VALID_TRANSITIONS.changes_requested).toContain('abandoned');
  });

  it('allows approved to completed', () => {
    expect(VALID_TRANSITIONS.approved).toContain('completed');
  });

  it('allows approved to abandoned', () => {
    expect(VALID_TRANSITIONS.approved).toContain('abandoned');
  });

  it('completed is terminal (no transitions)', () => {
    expect(VALID_TRANSITIONS.completed).toEqual([]);
  });

  it('abandoned is terminal (no transitions)', () => {
    expect(VALID_TRANSITIONS.abandoned).toEqual([]);
  });
});

describe('State Machine - ACTOR_TRANSITIONS', () => {
  it('learner can transition not_started to in_progress', () => {
    const transitions = ACTOR_TRANSITIONS.learner;
    expect(transitions.some(([from, to]) => from === 'not_started' && to === 'in_progress')).toBe(true);
  });

  it('learner can transition in_progress to submitted', () => {
    const transitions = ACTOR_TRANSITIONS.learner;
    expect(transitions.some(([from, to]) => from === 'in_progress' && to === 'submitted')).toBe(true);
  });

  it('learner can transition changes_requested to in_progress', () => {
    const transitions = ACTOR_TRANSITIONS.learner;
    expect(transitions.some(([from, to]) => from === 'changes_requested' && to === 'in_progress')).toBe(true);
  });

  it('learner can transition changes_requested to submitted', () => {
    const transitions = ACTOR_TRANSITIONS.learner;
    expect(transitions.some(([from, to]) => from === 'changes_requested' && to === 'submitted')).toBe(true);
  });

  it('learner can abandon from any state (wildcard)', () => {
    const transitions = ACTOR_TRANSITIONS.learner;
    expect(transitions.some(([from, to]) => from === '*' && to === 'abandoned')).toBe(true);
  });

  it('instructor can transition submitted to under_review', () => {
    const transitions = ACTOR_TRANSITIONS.instructor;
    expect(transitions.some(([from, to]) => from === 'submitted' && to === 'under_review')).toBe(true);
  });

  it('instructor can transition under_review to approved', () => {
    const transitions = ACTOR_TRANSITIONS.instructor;
    expect(transitions.some(([from, to]) => from === 'under_review' && to === 'approved')).toBe(true);
  });

  it('instructor can transition under_review to changes_requested', () => {
    const transitions = ACTOR_TRANSITIONS.instructor;
    expect(transitions.some(([from, to]) => from === 'under_review' && to === 'changes_requested')).toBe(true);
  });

  it('instructor can transition approved to completed', () => {
    const transitions = ACTOR_TRANSITIONS.instructor;
    expect(transitions.some(([from, to]) => from === 'approved' && to === 'completed')).toBe(true);
  });

  it('instructor can abandon from any state (wildcard)', () => {
    const transitions = ACTOR_TRANSITIONS.instructor;
    expect(transitions.some(([from, to]) => from === '*' && to === 'abandoned')).toBe(true);
  });

  it('admin can do everything instructor can', () => {
    const instructorTransitions = ACTOR_TRANSITIONS.instructor;
    const adminTransitions = ACTOR_TRANSITIONS.admin;
    instructorTransitions.forEach(([from, to]) => {
      expect(adminTransitions.some(([f, t]) => f === from && t === to)).toBe(true);
    });
  });

  it('admin has wildcard override (* to *)', () => {
    const transitions = ACTOR_TRANSITIONS.admin;
    expect(transitions.some(([from, to]) => from === '*' && to === '*')).toBe(true);
  });

  it('system can auto-advance not_started to in_progress', () => {
    const transitions = ACTOR_TRANSITIONS.system;
    expect(transitions.some(([from, to]) => from === 'not_started' && to === 'in_progress')).toBe(true);
  });

  it('system can auto-submit when milestones complete', () => {
    const transitions = ACTOR_TRANSITIONS.system;
    expect(transitions.some(([from, to]) => from === 'in_progress' && to === 'submitted')).toBe(true);
  });

  it('system can auto-complete approved projects', () => {
    const transitions = ACTOR_TRANSITIONS.system;
    expect(transitions.some(([from, to]) => from === 'approved' && to === 'completed')).toBe(true);
  });
});

describe('isValidTransition', () => {
  it('returns true for valid learner transition: not_started -> in_progress', () => {
    expect(isValidTransition('not_started', 'in_progress', 'learner')).toBe(true);
  });

  it('returns true for valid learner transition: in_progress -> submitted', () => {
    expect(isValidTransition('in_progress', 'submitted', 'learner')).toBe(true);
  });

  it('returns true for valid learner transition: changes_requested -> in_progress', () => {
    expect(isValidTransition('changes_requested', 'in_progress', 'learner')).toBe(true);
  });

  it('returns true for valid learner transition: changes_requested -> submitted', () => {
    expect(isValidTransition('changes_requested', 'submitted', 'learner')).toBe(true);
  });

  it('returns true for learner abandoning from any state', () => {
    expect(isValidTransition('in_progress', 'abandoned', 'learner')).toBe(true);
    expect(isValidTransition('submitted', 'abandoned', 'learner')).toBe(true);
    expect(isValidTransition('under_review', 'abandoned', 'learner')).toBe(true);
  });

  it('returns false for invalid learner transition: not_started -> submitted', () => {
    expect(isValidTransition('not_started', 'submitted', 'learner')).toBe(false);
  });

  it('returns false for invalid learner transition: in_progress -> under_review', () => {
    expect(isValidTransition('in_progress', 'under_review', 'learner')).toBe(false);
  });

  it('returns false for invalid learner transition: submitted -> approved', () => {
    expect(isValidTransition('submitted', 'approved', 'learner')).toBe(false);
  });

  it('returns true for valid instructor transition: submitted -> under_review', () => {
    expect(isValidTransition('submitted', 'under_review', 'instructor')).toBe(true);
  });

  it('returns true for valid instructor transition: under_review -> approved', () => {
    expect(isValidTransition('under_review', 'approved', 'instructor')).toBe(true);
  });

  it('returns true for valid instructor transition: under_review -> changes_requested', () => {
    expect(isValidTransition('under_review', 'changes_requested', 'instructor')).toBe(true);
  });

  it('returns true for valid instructor transition: approved -> completed', () => {
    expect(isValidTransition('approved', 'completed', 'instructor')).toBe(true);
  });

  it('returns true for instructor abandoning from any state', () => {
    expect(isValidTransition('in_progress', 'abandoned', 'instructor')).toBe(true);
  });

  it('returns false for invalid instructor transition: in_progress -> submitted', () => {
    expect(isValidTransition('in_progress', 'submitted', 'instructor')).toBe(false);
  });

  it('returns false for invalid instructor transition: not_started -> in_progress', () => {
    expect(isValidTransition('not_started', 'in_progress', 'instructor')).toBe(false);
  });

  it('returns true for valid admin transitions (same as instructor)', () => {
    expect(isValidTransition('submitted', 'under_review', 'admin')).toBe(true);
    expect(isValidTransition('under_review', 'approved', 'admin')).toBe(true);
    expect(isValidTransition('approved', 'completed', 'admin')).toBe(true);
  });

  it('returns true for admin wildcard override', () => {
    // Admin can force any transition with wildcard
    expect(isValidTransition('in_progress', 'approved', 'admin')).toBe(true);
    expect(isValidTransition('not_started', 'completed', 'admin')).toBe(true);
  });

  it('returns true for valid system transitions', () => {
    expect(isValidTransition('not_started', 'in_progress', 'system')).toBe(true);
    expect(isValidTransition('in_progress', 'submitted', 'system')).toBe(true);
    expect(isValidTransition('approved', 'completed', 'system')).toBe(true);
  });

  it('returns false for invalid system transitions', () => {
    expect(isValidTransition('submitted', 'under_review', 'system')).toBe(false);
    expect(isValidTransition('under_review', 'approved', 'system')).toBe(false);
  });

  it('returns false for transitions to/from terminal states', () => {
    expect(isValidTransition('completed', 'in_progress', 'learner')).toBe(false);
    expect(isValidTransition('abandoned', 'in_progress', 'learner')).toBe(false);
    expect(isValidTransition('completed', 'abandoned', 'learner')).toBe(false);
  });
});

describe('getValidNextStates', () => {
  it('returns valid next states for learner in not_started', () => {
    const nextStates = getValidNextStates('not_started', 'learner');
    expect(nextStates).toContain('in_progress');
    expect(nextStates).toContain('abandoned');
    expect(nextStates).not.toContain('submitted');
  });

  it('returns valid next states for learner in in_progress', () => {
    const nextStates = getValidNextStates('in_progress', 'learner');
    expect(nextStates).toContain('submitted');
    expect(nextStates).toContain('abandoned');
    expect(nextStates).not.toContain('under_review');
  });

  it('returns valid next states for learner in changes_requested', () => {
    const nextStates = getValidNextStates('changes_requested', 'learner');
    expect(nextStates).toContain('in_progress');
    expect(nextStates).toContain('submitted');
    expect(nextStates).toContain('abandoned');
  });

  it('returns valid next states for instructor in submitted', () => {
    const nextStates = getValidNextStates('submitted', 'instructor');
    expect(nextStates).toContain('under_review');
    expect(nextStates).toContain('abandoned');
    expect(nextStates).not.toContain('approved');
  });

  it('returns valid next states for instructor in under_review', () => {
    const nextStates = getValidNextStates('under_review', 'instructor');
    expect(nextStates).toContain('approved');
    expect(nextStates).toContain('changes_requested');
    expect(nextStates).toContain('abandoned');
  });

  it('returns empty array for terminal states', () => {
    expect(getValidNextStates('completed', 'learner')).toEqual([]);
    expect(getValidNextStates('abandoned', 'instructor')).toEqual([]);
  });

  it('returns all valid states for admin wildcard', () => {
    const nextStates = getValidNextStates('in_progress', 'admin');
    // Admin with wildcard should be able to go to any valid next state from in_progress
    expect(nextStates).toContain('submitted');
    expect(nextStates).toContain('abandoned');
  });
});

describe('isTerminalStatus', () => {
  it('returns true for completed', () => {
    expect(isTerminalStatus('completed')).toBe(true);
  });

  it('returns true for abandoned', () => {
    expect(isTerminalStatus('abandoned')).toBe(true);
  });

  it('returns false for non-terminal states', () => {
    expect(isTerminalStatus('not_started')).toBe(false);
    expect(isTerminalStatus('in_progress')).toBe(false);
    expect(isTerminalStatus('submitted')).toBe(false);
    expect(isTerminalStatus('under_review')).toBe(false);
    expect(isTerminalStatus('changes_requested')).toBe(false);
    expect(isTerminalStatus('approved')).toBe(false);
  });
});

describe('getSpecState / getDbStatus', () => {
  it('maps db status to spec state correctly', () => {
    expect(getSpecState('not_started')).toBe('NOT_STARTED');
    expect(getSpecState('in_progress')).toBe('IN_PROGRESS');
    expect(getSpecState('submitted')).toBe('SUBMITTED');
    expect(getSpecState('under_review')).toBe('UNDER_REVIEW');
    expect(getSpecState('changes_requested')).toBe('REVISION_REQUIRED');
    expect(getSpecState('approved')).toBe('APPROVED');
    expect(getSpecState('completed')).toBe('COMPLETED');
    expect(getSpecState('abandoned')).toBe('COMPLETED'); // terminal -> COMPLETED
  });

  it('maps spec state to db status correctly', () => {
    expect(getDbStatus('NOT_STARTED')).toBe('not_started');
    expect(getDbStatus('IN_PROGRESS')).toBe('in_progress');
    expect(getDbStatus('SUBMITTED')).toBe('submitted');
    expect(getDbStatus('UNDER_REVIEW')).toBe('under_review');
    expect(getDbStatus('REVISION_REQUIRED')).toBe('changes_requested');
    expect(getDbStatus('APPROVED')).toBe('approved');
    expect(getDbStatus('COMPLETED')).toBe('completed');
  });

  it('round-trip conversion preserves state', () => {
    const dbStatuses: LearnerProjectStatus[] = [
      'not_started', 'in_progress', 'submitted', 'under_review',
      'changes_requested', 'approved', 'completed', 'abandoned'
    ];
    dbStatuses.forEach(status => {
      const specState = getSpecState(status);
      const backToDb = getDbStatus(specState);
      // abandoned maps to COMPLETED which maps back to completed
      if (status === 'abandoned') {
        expect(backToDb).toBe('completed');
      } else {
        expect(backToDb).toBe(status);
      }
    });
  });
});

describe('assertValidTransition', () => {
  it('does not throw for valid transitions', () => {
    expect(() => assertValidTransition('not_started', 'in_progress', 'learner')).not.toThrow();
    expect(() => assertValidTransition('in_progress', 'submitted', 'learner')).not.toThrow();
    expect(() => assertValidTransition('submitted', 'under_review', 'instructor')).not.toThrow();
  });

  it('throws for invalid transitions', () => {
    expect(() => assertValidTransition('not_started', 'submitted', 'learner')).toThrow();
    expect(() => assertValidTransition('in_progress', 'under_review', 'learner')).toThrow();
  });

  it('includes actor in error message', () => {
    try {
      assertValidTransition('not_started', 'submitted', 'learner');
    } catch (e) {
      expect((e as Error).message).toContain('Actor: learner');
    }
  });

  it('includes valid next states in error message', () => {
    try {
      assertValidTransition('not_started', 'submitted', 'learner');
    } catch (e) {
      expect((e as Error).message).toContain('Valid next states for learner');
    }
  });

  it('includes context in error message when provided', () => {
    try {
      assertValidTransition('not_started', 'submitted', 'learner', 'Test context');
    } catch (e) {
      expect((e as Error).message).toContain('Context: Test context');
    }
  });
});

describe('TransitionMetadata', () => {
  it('accepts all required fields', () => {
    const metadata = {
      actorId: 'user-1',
      actorRole: 'learner' as TransitionActor,
      reason: 'Test reason',
      submissionId: 'sub-1',
      evaluationId: 'eval-1',
      milestoneId: 'ms-1',
      autoTriggered: false,
      customField: 'custom',
    };
    expect(metadata.actorId).toBe('user-1');
    expect(metadata.actorRole).toBe('learner');
  });
});