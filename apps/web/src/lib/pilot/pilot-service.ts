/**
 * Pilot Service Layer
 * Handles all pilot cohort management, learner enrollment, assignments,
 * progress tracking, learning outcome measurements, and feedback collection.
 *
 * Called by:
 * - /apps/web/src/app/api/pilot/join/route.ts (acceptInvitation, getInvitationByToken)
 * - /apps/web/src/app/api/pilot/invitations/route.ts (createInvitation, getInvitations)
 * - /apps/web/src/app/api/pilot/assignments/route.ts (createAssignment, getAssignments, updateAssignment)
 * - /apps/web/src/app/api/pilot/progress/route.ts (getParticipantProgress, updateParticipantProgress, recordAssistanceEvent)
 * - /apps/web/src/app/api/pilot/outcomes/route.ts (recordLearningOutcome, getCohortLearningOutcomes)
 * - /apps/web/src/app/api/pilot/feedback/route.ts (submitPilotFeedback)
 * - /apps/web/src/app/api/pilot/indicators/route.ts (recordProblemSolvingIndicator)
 * - /apps/web/src/app/pilot/join/[token]/page.tsx (getInvitationByToken, acceptInvitation)
 * - /apps/web/src/app/pilot/onboarding/page.tsx (getOnboardingSteps, updateParticipantConsent)
 * - /apps/web/src/app/pilot/journey/page.tsx (getParticipantProgress, getAssignments)
 * - /apps/web/src/app/pilot/feedback/page.tsx (submitPilotFeedback)
 * - /apps/web/src/app/admin/pilot/[cohortId]/page.tsx (getCohortAnalytics)
 * - /apps/web/src/app/admin/pilot/[cohortId]/invitations/page.tsx (getInvitations, createInvitations)
 * - /apps/web/src/app/admin/pilot/[cohortId]/assignments/page.tsx (getAssignments, createAssignment)
 * - /apps/web/src/app/admin/pilot/[cohortId]/outcomes/page.tsx (getCohortLearningOutcomes)
 *
 * Data schemas read/written:
 * - pilot_cohorts (cohort management)
 * - pilot_invitations (invitation management)
 * - pilot_participants (participant enrollment)
 * - cohort_assignments (assignment management)
 * - participant_assignment_progress (progress tracking)
 * - learning_outcome_measurements (baseline/final assessments)
 * - problem_solving_indicators (independent problem solving metrics)
 * - learner_feedback (pilot feedback with cohort_phase)
 * - cohort_announcements (cohort communications)
 * - participant_announcement_reads (read tracking)
 *
 * User's verbatim instruction: "ATLAS — PHASE 11: LEARNER PILOT IMPLEMENTATION - Implement operational functionality for running a real learner pilot including cohort management, learner journey, learning outcome measurement, analytics dashboard, feedback collection, privacy/security"
 */

import { createSupabaseServerClient } from '@/lib/server/supabase-server';

export interface PilotCohort {
  id: string;
  name: string;
  description: string | null;
  start_date: string | null;
  end_date: string | null;
  status: 'draft' | 'active' | 'completed' | 'archived';
  capacity: number;
  objectives: string[];
  onboarding_steps: OnboardingStep[];
  settings: CohortSettings;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface OnboardingStep {
  id: string;
  title: string;
  description: string;
  type: 'consent' | 'profile' | 'assessment' | 'tutorial' | 'video' | 'agreement';
  required: boolean;
  order: number;
  content?: Record<string, any>;
  completed?: boolean;
}

export interface CohortSettings {
  allow_self_enrollment: boolean;
  require_consent: boolean;
  collect_feedback_at: string[];
  enable_announcements: boolean;
  show_progress_to_learners: boolean;
  show_cohort_leaderboard: boolean;
  timezone: string;
}

export interface PilotInvitation {
  id: string;
  cohort_id: string;
  email: string;
  invited_by: string | null;
  token: string;
  status: 'pending' | 'accepted' | 'declined' | 'expired';
  expires_at: string;
  accepted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CohortAssignment {
  id: string;
  cohort_id: string;
  assignment_type: 'learning_path' | 'course' | 'module' | 'lesson' | 'project' | 'assessment' | 'challenge';
  assignment_id: string;
  title: string;
  description: string | null;
  order_index: number;
  required: boolean;
  due_date: string | null;
  unlock_at: string | null;
  prerequisites: string[];
  settings: Record<string, any>;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface ParticipantAssignmentProgress {
  id: string;
  cohort_id: string;
  participant_id: string;
  assignment_id: string;
  status: 'not_started' | 'in_progress' | 'completed' | 'submitted' | 'evaluated';
  started_at: string | null;
  completed_at: string | null;
  submitted_at: string | null;
  score: number | null;
  max_score: number | null;
  attempts: number;
  time_spent_seconds: number;
  hints_used: number;
  solutions_viewed: number;
  assistance_events: AssistanceEvent[];
  metadata: Record<string, any>;
  created_at: string;
  updated_at: string;
}

export interface AssistanceEvent {
  type: 'hint' | 'solution_view' | 'debugging_help' | 'explanation' | 'code_review' | 'peer_help' | 'ai_assistance';
  timestamp: string;
  problem_id: string;
  details?: Record<string, any>;
}

export interface LearningOutcomeMeasurement {
  id: string;
  cohort_id: string;
  participant_id: string;
  measurement_type: 'baseline' | 'formative' | 'summative' | 'final' | 'transfer';
  assessment_id: string | null;
  competency_id: string | null;
  dimension: LearningDimension;
  score: number;
  max_score: number;
  percentile_rank: number | null;
  z_score: number | null;
  confidence_level: number | null;
  raw_responses: Record<string, any> | null;
  rubric_scores: Record<string, number> | null;
  metadata: Record<string, any>;
  measured_at: string;
  created_at: string;
}

export type LearningDimension =
  | 'conceptual_understanding'
  | 'practical_coding'
  | 'problem_decomposition'
  | 'debugging_diagnosis'
  | 'learning_agility'
  | 'knowledge_transfer'
  | 'code_quality'
  | 'technical_communication'
  | 'independent_problem_solving'
  | 'skill_transfer';

export interface ProblemSolvingIndicator {
  id: string;
  cohort_id: string;
  participant_id: string;
  assignment_id: string;
  indicator_type: ProblemSolvingIndicatorType;
  value: number;
  context: Record<string, any>;
  recorded_at: string;
}

export type ProblemSolvingIndicatorType =
  | 'hint_requested'
  | 'repeated_attempt'
  | 'solution_exposure'
  | 'debugging_assistance'
  | 'independent_completion'
  | 'follow_up_performance'
  | 'time_to_first_hint'
  | 'hints_per_problem'
  | 'attempts_before_success'
  | 'solution_viewed_before_attempt';

export interface CohortAnnouncement {
  id: string;
  cohort_id: string;
  title: string;
  content: string;
  type: 'info' | 'warning' | 'milestone' | 'deadline' | 'general';
  published_by: string;
  published_at: string;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
  read?: boolean;
}

export interface PilotFeedback {
  id: string;
  user_id: string;
  cohort_id: string;
  context_type: string;
  context_id: string | null;
  rating: number | null;
  feedback_text: string | null;
  category: string | null;
  metadata: Record<string, any>;
  is_pilot_feedback: boolean;
  cohort_phase: 'onboarding' | 'week1' | 'midpoint' | 'final' | 'post_pilot';
  would_recommend: boolean | null;
  created_at: string;
}

export interface CohortAnalytics {
  cohort: PilotCohort;
  participant_count: number;
  active_participants: number;
  completion_rate: number;
  avg_progress: number;
  assignments: AssignmentAnalytics[];
  learning_outcomes: LearningOutcomeAnalytics[];
  problem_solving: ProblemSolvingAnalytics;
  feedback_summary: FeedbackSummary;
}

export interface AssignmentAnalytics {
  assignment: CohortAssignment;
  total_participants: number;
  started: number;
  completed: number;
  avg_score: number | null;
  avg_attempts: number;
  avg_hints_used: number;
  avg_time_spent: number;
  completion_rate: number;
}

export interface LearningOutcomeAnalytics {
  dimension: LearningDimension;
  measurement_type: 'baseline' | 'final';
  participant_count: number;
  avg_score: number;
  avg_percentile: number | null;
  improvement: number | null;
  independent_solving_rate: number | null;
}

export interface ProblemSolvingAnalytics {
  total_indicators: number;
  independent_completion_rate: number;
  avg_hints_per_problem: number;
  avg_attempts_before_success: number;
  solution_exposure_rate: number;
  by_type: Record<ProblemSolvingIndicatorType, { count: number; avg_value: number }>;
}

export interface FeedbackSummary {
  total_feedback: number;
  avg_rating: number | null;
  would_recommend_rate: number | null;
  by_phase: Record<string, { count: number; avg_rating: number }>;
  by_category: Record<string, { count: number; avg_rating: number }>;
}

/**
 * Get a cohort by ID with all related data
 */
export async function getCohort(cohortId: string): Promise<PilotCohort | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const { data } = await supabase
    .from('pilot_cohorts')
    .select('*')
    .eq('id', cohortId)
    .single();

  if (!data) return null;

  return {
    ...data,
    objectives: data.objectives || [],
    onboarding_steps: data.onboarding_steps || [],
    settings: data.settings || {
      allow_self_enrollment: false,
      require_consent: true,
      collect_feedback_at: ['onboarding', 'week1', 'midpoint', 'final', 'post_pilot'],
      enable_announcements: true,
      show_progress_to_learners: true,
      show_cohort_leaderboard: false,
      timezone: 'UTC',
    },
  };
}

/**
 * Get all cohorts (admin view)
 */
export async function getAllCohorts(): Promise<PilotCohort[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from('pilot_cohorts')
    .select(`
      *,
      participants:pilot_participants(count)
    `)
    .order('created_at', { ascending: false });

  return (data || []).map((c: any) => ({
    ...c,
    objectives: c.objectives || [],
    onboarding_steps: c.onboarding_steps || [],
    settings: c.settings || {
      allow_self_enrollment: false,
      require_consent: true,
      collect_feedback_at: ['onboarding', 'week1', 'midpoint', 'final', 'post_pilot'],
      enable_announcements: true,
      show_progress_to_learners: true,
      show_cohort_leaderboard: false,
      timezone: 'UTC',
    },
  }));
}

/**
 * Create a new cohort
 */
export async function createCohort(
  userId: string,
  cohortData: Partial<PilotCohort>
): Promise<PilotCohort | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('pilot_cohorts')
    .insert({
      name: cohortData.name,
      description: cohortData.description,
      start_date: cohortData.start_date,
      end_date: cohortData.end_date,
      status: cohortData.status || 'draft',
      capacity: cohortData.capacity || 30,
      objectives: cohortData.objectives || [],
      onboarding_steps: cohortData.onboarding_steps || [],
      settings: cohortData.settings || {},
      created_by: userId,
    })
    .select()
    .single();

  if (error || !data) return null;
  return data as PilotCohort;
}

/**
 * Update a cohort
 */
export async function updateCohort(
  cohortId: string,
  updates: Partial<PilotCohort>
): Promise<PilotCohort | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('pilot_cohorts')
    .update({
      name: updates.name,
      description: updates.description,
      start_date: updates.start_date,
      end_date: updates.end_date,
      status: updates.status,
      capacity: updates.capacity,
      objectives: updates.objectives,
      onboarding_steps: updates.onboarding_steps,
      settings: updates.settings,
    })
    .eq('id', cohortId)
    .select()
    .single();

  if (error || !data) return null;
  return data as PilotCohort;
}

/**
 * Delete a cohort
 */
export async function deleteCohort(cohortId: string): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return false;

  const { error } = await supabase
    .from('pilot_cohorts')
    .delete()
    .eq('id', cohortId);

  return !error;
}

/**
 * Create an invitation
 */
export async function createInvitation(
  cohortId: string,
  email: string,
  invitedBy: string | null
): Promise<PilotInvitation | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('pilot_invitations')
    .insert({
      cohort_id: cohortId,
      email: email.toLowerCase().trim(),
      invited_by: invitedBy,
    })
    .select()
    .single();

  if (error || !data) return null;
  return data as PilotInvitation;
}

/**
 * Create multiple invitations
 */
export async function createInvitations(
  cohortId: string,
  emails: string[],
  invitedBy: string | null
): Promise<PilotInvitation[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  const invitations = emails.map(email => ({
    cohort_id: cohortId,
    email: email.toLowerCase().trim(),
    invited_by: invitedBy,
  }));

  const { data, error } = await supabase
    .from('pilot_invitations')
    .insert(invitations)
    .select();

  if (error || !data) return [];
  return data as PilotInvitation[];
}

/**
 * Get invitations for a cohort
 */
export async function getInvitations(cohortId: string): Promise<PilotInvitation[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from('pilot_invitations')
    .select('*')
    .eq('cohort_id', cohortId)
    .order('created_at', { ascending: false });

  return data || [];
}

/**
 * Accept an invitation
 */
export async function acceptInvitation(token: string, userId: string): Promise<{
  success: boolean;
  message: string;
  participantId: string | null;
}> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return { success: false, message: 'Database not configured', participantId: null };
  }

  const { data, error } = await supabase.rpc('accept_pilot_invitation', {
    p_token: token,
    p_user_id: userId,
  });

  if (error) {
    return { success: false, message: error.message, participantId: null };
  }

  const result = data?.[0];
  if (!result) {
    return { success: false, message: 'Invalid response', participantId: null };
  }

  return {
    success: result.success,
    message: result.message,
    participantId: result.participant_id,
  };
}

/**
 * Get invitation by token
 */
export async function getInvitationByToken(token: string): Promise<PilotInvitation | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const { data } = await supabase
    .from('pilot_invitations')
    .select('*, pilot_cohorts(*)')
    .eq('token', token)
    .eq('status', 'pending')
    .gt('expires_at', new Date().toISOString())
    .single();

  if (!data) return null;
  return data as PilotInvitation & { pilot_cohorts: PilotCohort };
}

/**
 * Create cohort assignment
 */
export async function createAssignment(
  cohortId: string,
  assignmentData: Partial<CohortAssignment>,
  createdBy: string
): Promise<CohortAssignment | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('cohort_assignments')
    .insert({
      cohort_id: cohortId,
      assignment_type: assignmentData.assignment_type,
      assignment_id: assignmentData.assignment_id,
      title: assignmentData.title,
      description: assignmentData.description,
      order_index: assignmentData.order_index || 0,
      required: assignmentData.required ?? true,
      due_date: assignmentData.due_date,
      unlock_at: assignmentData.unlock_at,
      prerequisites: assignmentData.prerequisites || [],
      settings: assignmentData.settings || {},
      created_by: createdBy,
    })
    .select()
    .single();

  if (error || !data) return null;
  return data as CohortAssignment;
}

/**
 * Get assignments for a cohort
 */
export async function getAssignments(cohortId: string): Promise<CohortAssignment[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from('cohort_assignments')
    .select('*')
    .eq('cohort_id', cohortId)
    .order('order_index', { ascending: true });

  return data || [];
}

/**
 * Update assignment
 */
export async function updateAssignment(
  assignmentId: string,
  updates: Partial<CohortAssignment>
): Promise<CohortAssignment | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('cohort_assignments')
    .update(updates)
    .eq('id', assignmentId)
    .select()
    .single();

  if (error || !data) return null;
  return data as CohortAssignment;
}

/**
 * Delete assignment
 */
export async function deleteAssignment(assignmentId: string): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return false;

  const { error } = await supabase
    .from('cohort_assignments')
    .delete()
    .eq('id', assignmentId);

  return !error;
}

/**
 * Get participant progress for an assignment
 */
export async function getParticipantProgress(
  participantId: string,
  assignmentId: string
): Promise<ParticipantAssignmentProgress | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const { data } = await supabase
    .from('participant_assignment_progress')
    .select('*')
    .eq('participant_id', participantId)
    .eq('assignment_id', assignmentId)
    .single();

  if (!data) return null;
  return data as ParticipantAssignmentProgress;
}

/**
 * Get all progress for a participant
 */
export async function getAllParticipantProgress(
  participantId: string
): Promise<ParticipantAssignmentProgress[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from('participant_assignment_progress')
    .select('*')
    .eq('participant_id', participantId)
    .order('created_at', { ascending: true });

  return data || [];
}

/**
 * Update participant progress
 */
export async function updateParticipantProgress(
  participantId: string,
  assignmentId: string,
  updates: Partial<ParticipantAssignmentProgress>
): Promise<ParticipantAssignmentProgress | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('participant_assignment_progress')
    .upsert({
      participant_id: participantId,
      assignment_id: assignmentId,
      ...updates,
    })
    .select()
    .single();

  if (error || !data) return null;
  return data as ParticipantAssignmentProgress;
}

/**
 * Record problem-solving indicator
 */
export async function recordProblemSolvingIndicator(
  cohortId: string,
  participantId: string,
  assignmentId: string,
  indicatorType: ProblemSolvingIndicatorType,
  value: number,
  context: Record<string, any> = {}
): Promise<void> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return;

  await supabase.rpc('record_problem_solving_indicator', {
    p_cohort_id: cohortId,
    p_participant_id: participantId,
    p_assignment_id: assignmentId,
    p_indicator_type: indicatorType,
    p_value: value,
    p_context: context,
  });
}

/**
 * Record learning outcome measurement
 */
export async function recordLearningOutcome(
  measurement: Omit<LearningOutcomeMeasurement, 'id' | 'created_at'>
): Promise<LearningOutcomeMeasurement | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('learning_outcome_measurements')
    .insert(measurement)
    .select()
    .single();

  if (error || !data) return null;
  return data as LearningOutcomeMeasurement;
}

/**
 * Get learning outcomes for a participant
 */
export async function getParticipantLearningOutcomes(
  participantId: string
): Promise<LearningOutcomeMeasurement[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from('learning_outcome_measurements')
    .select('*')
    .eq('participant_id', participantId)
    .order('measured_at', { ascending: true });

  return data || [];
}

/**
 * Get cohort learning outcomes summary
 */
export async function getCohortLearningOutcomes(
  cohortId: string
): Promise<LearningOutcomeAnalytics[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  const { data } = await supabase.rpc('get_cohort_learning_outcomes', {
    p_cohort_id: cohortId,
  });

  return data || [];
}

/**
 * Get cohort analytics
 */
export async function getCohortAnalytics(cohortId: string): Promise<CohortAnalytics | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const cohort = await getCohort(cohortId);
  if (!cohort) return null;

  // Get participants
  const { data: participants } = await supabase
    .from('pilot_participants')
    .select('id, user_id, status, joined_at')
    .eq('cohort_id', cohortId);

  const participantIds = participants?.map((p: any) => p.id) || [];

  // Get assignments
  const assignments = await getAssignments(cohortId);

  // Get progress for all participants
  const { data: progress } = await supabase
    .from('participant_assignment_progress')
    .select('*')
    .in('participant_id', participantIds);

  // Get learning outcomes
  const learningOutcomes = await getCohortLearningOutcomes(cohortId);

  // Get problem solving indicators
  const { data: indicators } = await supabase
    .from('problem_solving_indicators')
    .select('*')
    .eq('cohort_id', cohortId);

  // Get feedback
  const { data: feedback } = await supabase
    .from('learner_feedback')
    .select('*')
    .eq('cohort_id', cohortId)
    .eq('is_pilot_feedback', true);

  // Calculate assignment analytics
  const assignmentAnalytics: AssignmentAnalytics[] = assignments.map(assignment => {
    const assignmentProgress = progress?.filter((p: any) => p.assignment_id === assignment.id) || [];
    const completed = assignmentProgress.filter((p: any) => p.status === 'completed' || p.status === 'evaluated');
    const started = assignmentProgress.filter((p: any) => p.status !== 'not_started');

    return {
      assignment,
      total_participants: participantIds.length,
      started: started.length,
      completed: completed.length,
      avg_score: completed.length > 0
        ? completed.reduce((sum: number, p: any) => sum + (p.score || 0), 0) / completed.length
        : null,
      avg_attempts: assignmentProgress.length > 0
        ? assignmentProgress.reduce((sum: number, p: any) => sum + p.attempts, 0) / assignmentProgress.length
        : 0,
      avg_hints_used: assignmentProgress.length > 0
        ? assignmentProgress.reduce((sum: number, p: any) => sum + p.hints_used, 0) / assignmentProgress.length
        : 0,
      avg_time_spent: assignmentProgress.length > 0
        ? assignmentProgress.reduce((sum: number, p: any) => sum + p.time_spent_seconds, 0) / assignmentProgress.length
        : 0,
      completion_rate: participantIds.length > 0 ? completed.length / participantIds.length : 0,
    };
  });

  // Calculate problem solving analytics
  const byType: Record<ProblemSolvingIndicatorType, { count: number; avg_value: number }> = {
    hint_requested: { count: 0, avg_value: 0 },
    repeated_attempt: { count: 0, avg_value: 0 },
    solution_exposure: { count: 0, avg_value: 0 },
    debugging_assistance: { count: 0, avg_value: 0 },
    independent_completion: { count: 0, avg_value: 0 },
    follow_up_performance: { count: 0, avg_value: 0 },
    time_to_first_hint: { count: 0, avg_value: 0 },
    hints_per_problem: { count: 0, avg_value: 0 },
    attempts_before_success: { count: 0, avg_value: 0 },
    solution_viewed_before_attempt: { count: 0, avg_value: 0 },
  };

  indicators?.forEach((ind: any) => {
    const type = ind.indicator_type as ProblemSolvingIndicatorType;
    byType[type].count++;
    byType[type].avg_value = (byType[type].avg_value * (byType[type].count - 1) + ind.value) / byType[type].count;
  });

  const problemSolving: ProblemSolvingAnalytics = {
    total_indicators: indicators?.length || 0,
    independent_completion_rate: byType.independent_completion.count > 0
      ? byType.independent_completion.avg_value
      : 0,
    avg_hints_per_problem: byType.hints_per_problem.avg_value || 0,
    avg_attempts_before_success: byType.attempts_before_success.avg_value || 0,
    solution_exposure_rate: byType.solution_exposure.count > 0
      ? byType.solution_exposure.avg_value
      : 0,
    by_type: byType,
  };

  // Calculate feedback summary
  const byPhase: Record<string, { count: number; avg_rating: number }> = {};
  const byCategory: Record<string, { count: number; avg_rating: number }> = {};

  feedback?.forEach((f: any) => {
    const phase = f.cohort_phase || 'unknown';
    const category = f.category || 'general';

    if (!byPhase[phase]) byPhase[phase] = { count: 0, avg_rating: 0 };
    if (!byCategory[category]) byCategory[category] = { count: 0, avg_rating: 0 };

    if (f.rating !== null) {
      byPhase[phase].avg_rating = (byPhase[phase].avg_rating * byPhase[phase].count + f.rating) / (byPhase[phase].count + 1);
      byCategory[category].avg_rating = (byCategory[category].avg_rating * byCategory[category].count + f.rating) / (byCategory[category].count + 1);
    }
    byPhase[phase].count++;
    byCategory[category].count++;
  });

  const totalFeedback = feedback?.length || 0;
  const ratings = feedback?.filter((f: any) => f.rating !== null).map((f: any) => f.rating!) || [];
  const avgRating = ratings.length > 0 ? ratings.reduce((a: number, b: number) => a + b, 0) / ratings.length : null;

  const wouldRecommend = feedback?.filter((f: any) => f.would_recommend !== null).map((f: any) => f.would_recommend!) || [];
  const wouldRecommendRate = wouldRecommend.length > 0
    ? wouldRecommend.filter((v: boolean) => v).length / wouldRecommend.length
    : null;

  const feedbackSummary: FeedbackSummary = {
    total_feedback: totalFeedback,
    avg_rating: avgRating,
    would_recommend_rate: wouldRecommendRate,
    by_phase: byPhase,
    by_category: byCategory,
  };

  // Calculate overall completion rate
  const totalAssignments = assignments.length;
  const totalPossibleProgress = participantIds.length * totalAssignments;
  const totalCompleted = assignmentAnalytics.reduce((sum: number, a: any) => sum + a.completed, 0);
  const completionRate = totalPossibleProgress > 0 ? totalCompleted / totalPossibleProgress : 0;

  return {
    cohort,
    participant_count: participantIds.length,
    active_participants: participants?.filter((p: any) => p.status === 'active').length || 0,
    completion_rate: completionRate,
    avg_progress: completionRate * 100,
    assignments: assignmentAnalytics,
    learning_outcomes: learningOutcomes,
    problem_solving: problemSolving,
    feedback_summary: feedbackSummary,
  };
}

/**
 * Submit learner feedback
 */
export async function submitPilotFeedback(
  userId: string,
  cohortId: string,
  feedback: Omit<PilotFeedback, 'id' | 'user_id' | 'cohort_id' | 'created_at'>
): Promise<PilotFeedback | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('learner_feedback')
    .insert({
      user_id: userId,
      cohort_id: cohortId,
      ...feedback,
      is_pilot_feedback: true,
    })
    .select()
    .single();

  if (error || !data) return null;
  return data as PilotFeedback;
}

/**
 * Create announcement
 */
export async function createAnnouncement(
  cohortId: string,
  announcement: Omit<CohortAnnouncement, 'id' | 'cohort_id' | 'created_at' | 'updated_at' | 'published_at'>,
  publishedBy: string
): Promise<CohortAnnouncement | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('cohort_announcements')
    .insert({
      cohort_id: cohortId,
      ...announcement,
      published_by: publishedBy,
    })
    .select()
    .single();

  if (error || !data) return null;
  return data as CohortAnnouncement;
}

/**
 * Get announcements for a cohort
 */
export async function getAnnouncements(cohortId: string): Promise<CohortAnnouncement[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from('cohort_announcements')
    .select('*')
    .eq('cohort_id', cohortId)
    .order('published_at', { ascending: false });

  return data || [];
}

/**
 * Mark announcement as read
 */
export async function markAnnouncementRead(
  announcementId: string,
  participantId: string
): Promise<void> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return;

  await supabase
    .from('participant_announcement_reads')
    .upsert({
      announcement_id: announcementId,
      participant_id: participantId,
    });
}

/**
 * Get unread announcements count for participant
 */
export async function getUnreadAnnouncementsCount(
  cohortId: string,
  participantId: string
): Promise<number> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return 0;

  const { count } = await supabase
    .from('cohort_announcements')
    .select('id', { count: 'exact', head: true })
    .eq('cohort_id', cohortId)
    .not('id', 'in', `(
      SELECT announcement_id FROM participant_announcement_reads
      WHERE participant_id = '${participantId}'
    )`);

  return count || 0;
}

/**
 * Get participant by user ID and cohort
 */
export async function getParticipantByUserAndCohort(
  userId: string,
  cohortId: string
): Promise<{ id: string; user_id: string; cohort_id: string; status: string } | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const { data } = await supabase
    .from('pilot_participants')
    .select('id, user_id, cohort_id, status')
    .eq('user_id', userId)
    .eq('cohort_id', cohortId)
    .single();

  return data;
}

/**
 * Update participant consent
 */
export async function updateParticipantConsent(
  participantId: string,
  consentGiven: boolean
): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return false;

  const { error } = await supabase
    .from('pilot_participants')
    .update({ consent_given: consentGiven, updated_at: new Date().toISOString() })
    .eq('id', participantId);

  return !error;
}

/**
 * Get onboarding steps for a cohort
 */
export async function getOnboardingSteps(cohortId: string): Promise<OnboardingStep[]> {
  const cohort = await getCohort(cohortId);
  return cohort?.onboarding_steps || [];
}

/**
 * Record assignment started
 */
export async function recordAssignmentStarted(
  participantId: string,
  assignmentId: string
): Promise<void> {
  await updateParticipantProgress(participantId, assignmentId, {
    status: 'in_progress',
    started_at: new Date().toISOString(),
  });
}

/**
 * Record assignment completed
 */
export async function recordAssignmentCompleted(
  participantId: string,
  assignmentId: string,
  score: number,
  maxScore: number,
  metadata: Record<string, any> = {}
): Promise<void> {
  await updateParticipantProgress(participantId, assignmentId, {
    status: 'completed',
    completed_at: new Date().toISOString(),
    score,
    max_score: maxScore,
    metadata,
  });
}

/**
 * Record assignment submitted
 */
export async function recordAssignmentSubmitted(
  participantId: string,
  assignmentId: string,
  metadata: Record<string, any> = {}
): Promise<void> {
  await updateParticipantProgress(participantId, assignmentId, {
    status: 'submitted',
    submitted_at: new Date().toISOString(),
    metadata,
  });
}

/**
 * Record assistance event
 */
export async function recordAssistanceEvent(
  participantId: string,
  assignmentId: string,
  event: AssistanceEvent
): Promise<void> {
  const progress = await getParticipantProgress(participantId, assignmentId);
  if (!progress) return;

  const events = progress.assistance_events || [];
  events.push(event);

  await updateParticipantProgress(participantId, assignmentId, {
    assistance_events: events,
    hints_used: events.filter(e => e.type === 'hint').length,
    solutions_viewed: events.filter(e => e.type === 'solution_view').length,
  });

  // Also record as problem-solving indicator
  if (event.type === 'hint') {
    await recordProblemSolvingIndicator(
      progress.cohort_id,
      participantId,
      assignmentId,
      'hint_requested',
      1,
      { problem_id: event.problem_id }
    );
  } else if (event.type === 'solution_view') {
    await recordProblemSolvingIndicator(
      progress.cohort_id,
      participantId,
      assignmentId,
      'solution_exposure',
      1,
      { problem_id: event.problem_id }
    );
  }
}