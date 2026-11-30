/**
 * Phase 8: Project Lifecycle State Machine
 * Server-side state machine for learner project progress
 *
 * Valid States (matching learner_projects table constraint):
 * - not_started
 * - in_progress
 * - submitted
 * - under_review
 * - changes_requested
 * - approved
 * - completed
 * - abandoned
 *
 * Required Lifecycle (per spec):
 * NOT_STARTED → IN_PROGRESS → SUBMITTED → UNDER_REVIEW → REVISION_REQUIRED → APPROVED → COMPLETED
 *
 * Note: REVISION_REQUIRED maps to changes_requested in the database
 */

export type LearnerProjectStatus =
  | 'not_started'
  | 'in_progress'
  | 'submitted'
  | 'under_review'
  | 'changes_requested'
  | 'approved'
  | 'completed'
  | 'abandoned';

// Spec-required lifecycle states (using spec terminology)
export type SpecLifecycleState =
  | 'NOT_STARTED'
  | 'IN_PROGRESS'
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'REVISION_REQUIRED'
  | 'APPROVED'
  | 'COMPLETED';

// Mapping between database states and spec states
export const dbToSpecState: Record<LearnerProjectStatus, SpecLifecycleState> = {
  'not_started': 'NOT_STARTED',
  'in_progress': 'IN_PROGRESS',
  'submitted': 'SUBMITTED',
  'under_review': 'UNDER_REVIEW',
  'changes_requested': 'REVISION_REQUIRED',
  'approved': 'APPROVED',
  'completed': 'COMPLETED',
  'abandoned': 'COMPLETED', // terminal state, treat as completed for spec purposes
};

export const specToDbState: Record<SpecLifecycleState, LearnerProjectStatus> = {
  'NOT_STARTED': 'not_started',
  'IN_PROGRESS': 'in_progress',
  'SUBMITTED': 'submitted',
  'UNDER_REVIEW': 'under_review',
  'REVISION_REQUIRED': 'changes_requested',
  'APPROVED': 'approved',
  'COMPLETED': 'completed',
};

// Valid transitions for the server-enforced state machine
// Key: from_state, Value: array of allowed to_states
export const VALID_TRANSITIONS: Record<LearnerProjectStatus, LearnerProjectStatus[]> = {
  'not_started': ['in_progress', 'abandoned'],
  'in_progress': ['submitted', 'abandoned'],
  'submitted': ['under_review', 'changes_requested', 'abandoned'],
  'under_review': ['approved', 'changes_requested', 'abandoned'],
  'changes_requested': ['in_progress', 'submitted', 'abandoned'],
  'approved': ['completed', 'abandoned'],
  'completed': [], // Terminal state - no transitions allowed
  'abandoned': [], // Terminal state - no transitions allowed
};

// Role-based transition permissions
export type TransitionActor = 'learner' | 'instructor' | 'admin' | 'system';

// Wildcard type for actor transitions
type WildcardStatus = LearnerProjectStatus | '*';

// Transitions that each actor can initiate
export const ACTOR_TRANSITIONS: Record<TransitionActor, Array<[WildcardStatus, WildcardStatus]>> = {
  'learner': [
    ['not_started', 'in_progress'],
    ['in_progress', 'submitted'],
    ['changes_requested', 'in_progress'],
    ['changes_requested', 'submitted'],
    ['*', 'abandoned'], // Learners can abandon at any time
  ],
  'instructor': [
    ['submitted', 'under_review'],
    ['under_review', 'approved'],
    ['under_review', 'changes_requested'],
    ['approved', 'completed'],
    ['*', 'abandoned'],
  ],
  'admin': [
    ['submitted', 'under_review'],
    ['under_review', 'approved'],
    ['under_review', 'changes_requested'],
    ['approved', 'completed'],
    ['*', 'abandoned'],
    // Admin can also force transitions if needed
    ['*', '*'], // Admin override (with audit)
  ],
  'system': [
    // System transitions (auto-advance on milestone completion, etc.)
    ['not_started', 'in_progress'],
    ['in_progress', 'submitted'], // Auto-submit when all required milestones done
    ['approved', 'completed'],
  ],
};

/**
 * Check if a transition is valid according to the state machine
 */
export function isValidTransition(
  fromStatus: LearnerProjectStatus,
  toStatus: LearnerProjectStatus,
  actor: TransitionActor
): boolean {
  // Check actor permissions first (allows admin wildcard override)
  const actorTransitions = ACTOR_TRANSITIONS[actor] || [];
  const hasActorPermission = actorTransitions.some(([from, to]) => {
    const fromMatch = from === '*' || from === fromStatus;
    const toMatch = to === '*' || to === toStatus;
    return fromMatch && toMatch;
  });

  // If actor has wildcard permission (admin override), allow any transition
  if (hasActorPermission && actorTransitions.some(([from, to]) => from === '*' && to === '*')) {
    return true;
  }

  // Check basic state machine validity
  const allowedNextStates = VALID_TRANSITIONS[fromStatus] || [];
  if (!allowedNextStates.includes(toStatus)) {
    return false;
  }

  // Check actor permissions (again, for non-wildcard cases)
  return hasActorPermission;
}

/**
 * Get all valid next states for a given status and actor
 */
export function getValidNextStates(
  fromStatus: LearnerProjectStatus,
  actor: TransitionActor
): LearnerProjectStatus[] {
  const allowedNextStates = VALID_TRANSITIONS[fromStatus] || [];
  const actorTransitions = ACTOR_TRANSITIONS[actor] || [];

  return allowedNextStates.filter(toStatus => {
    return actorTransitions.some(([from, to]) => {
      const fromMatch = from === '*' || from === fromStatus;
      const toMatch = to === '*' || to === toStatus;
      return fromMatch && toMatch;
    });
  });
}

/**
 * Check if a status is terminal
 */
export function isTerminalStatus(status: LearnerProjectStatus): boolean {
  return status === 'completed' || status === 'abandoned';
}

/**
 * Get the spec-compliant lifecycle state for a database status
 */
export function getSpecState(dbStatus: LearnerProjectStatus): SpecLifecycleState {
  return dbToSpecState[dbStatus] || 'NOT_STARTED';
}

/**
 * Convert spec lifecycle state to database status
 */
export function getDbStatus(specState: SpecLifecycleState): LearnerProjectStatus {
  return specToDbState[specState] || 'not_started';
}

/**
 * Validate that a status transition can be performed by the given actor
 * Throws if invalid
 */
export function assertValidTransition(
  fromStatus: LearnerProjectStatus,
  toStatus: LearnerProjectStatus,
  actor: TransitionActor,
  context?: string
): void {
  if (!isValidTransition(fromStatus, toStatus, actor)) {
    const validNext = getValidNextStates(fromStatus, actor);
    const errorMsg = [
      `Invalid status transition: ${fromStatus} → ${toStatus}`,
      `Actor: ${actor}`,
      `Valid next states for ${actor}: ${validNext.join(', ') || 'none'}`,
      context ? `Context: ${context}` : '',
    ].filter(Boolean).join('; ');

    throw new Error(errorMsg);
  }
}

/**
 * Status transition metadata for audit logging
 */
export interface TransitionMetadata {
  reason?: string;
  actorId: string;
  actorRole: TransitionActor;
  submissionId?: string;
  evaluationId?: string;
  milestoneId?: string;
  autoTriggered?: boolean;
  [key: string]: any;
}