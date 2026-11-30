/**
 * Phase 12: Teaching Session Service
 * Manages structured teaching sessions with continuity
 */

import { cookies } from 'next/headers';

import { createServerClient } from '@/lib/server/supabase-server';

import {
  TeachingSession,
  TeachingSessionType,
  TeachingSessionStatus,
  TeachingActivity,
  TeachingActivityType,
  VisualLearningArtifact,
  VisualArtifactType,
  VisualRenderFormat,
} from './types';

// Re-export types for consumers
export type {
  TeachingSession,
  TeachingSessionType,
  TeachingSessionStatus,
  TeachingActivity,
  TeachingActivityType,
  VisualLearningArtifact,
  VisualArtifactType,
  VisualRenderFormat,
};

export interface CreateTeachingSessionInput {
  userId: string;
  conversationId: string;
  sessionType: TeachingSessionType;
  lessonId?: string;
  exerciseId?: string;
  projectId?: string;
  learningObjective?: string;
  currentConcept?: string;
}

export interface UpdateTeachingSessionInput {
  status?: TeachingSessionStatus;
  currentConcept?: string;
  conceptsCovered?: string[];
  difficultyAdjustment?: number;
  paceAdjustment?: 'slower' | 'normal' | 'faster';
  metadata?: Record<string, unknown>;
}

export interface CreateTeachingActivityInput {
  sessionId: string;
  userId: string;
  activityType: TeachingActivityType;
  concept?: string;
  explanation?: string;
  visualArtifactId?: string;
  exerciseId?: string;
  codeDemonstrated?: string;
  questionAsked?: string;
  studentResponse?: string;
  understood?: boolean;
  studentFeedback?: 'helpful' | 'confusing' | 'too_fast' | 'too_slow' | 'just_right';
  adaptationTriggered?: boolean;
  adaptationType?: 'slowed_down' | 'added_example' | 'changed_analogy' | 'simplified' | 'deepened';
  metadata?: Record<string, unknown>;
}

export interface CreateVisualArtifactInput {
  userId: string;
  sessionId?: string;
  activityId?: string;
  artifactType: VisualArtifactType;
  renderFormat: VisualRenderFormat;
  title: string;
  description?: string;
  sourceCode: string;
  config?: Record<string, unknown>;
}

/**
 * Create a new teaching session
 */
export async function createTeachingSession(input: CreateTeachingSessionInput): Promise<TeachingSession> {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  const { data, error } = await supabase
    .from('teaching_sessions')
    .insert({
      user_id: input.userId,
      conversation_id: input.conversationId,
      session_type: input.sessionType,
      status: 'active',
      lesson_id: input.lessonId ?? null,
      exercise_id: input.exerciseId ?? null,
      project_id: input.projectId ?? null,
      learning_objective: input.learningObjective ?? null,
      current_concept: input.currentConcept ?? null,
      concepts_covered: [],
      difficulty_adjustment: 0,
      pace_adjustment: 'normal',
      metadata: {},
    })
    .select()
    .single();

  if (error) {
    throw new Error(`Failed to create teaching session: ${error.message}`);
  }

  return mapRowToTeachingSession(data);
}

/**
 * Update teaching session
 */
export async function updateTeachingSession(
  sessionId: string,
  input: UpdateTeachingSessionInput
): Promise<TeachingSession> {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  const updateData: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
    last_activity_at: new Date().toISOString(),
  };

  if (input.status !== undefined) updateData.status = input.status;
  if (input.currentConcept !== undefined) updateData.current_concept = input.currentConcept;
  if (input.conceptsCovered !== undefined) updateData.concepts_covered = input.conceptsCovered;
  if (input.difficultyAdjustment !== undefined) updateData.difficulty_adjustment = input.difficultyAdjustment;
  if (input.paceAdjustment !== undefined) updateData.pace_adjustment = input.paceAdjustment;
  if (input.metadata !== undefined) updateData.metadata = input.metadata;

  if (input.status === 'completed' || input.status === 'abandoned') {
    updateData.completed_at = new Date().toISOString();
  }

  const { data, error } = await supabase
    .from('teaching_sessions')
    .update(updateData)
    .eq('id', sessionId)
    .select()
    .single();

  if (error) {
    throw new Error(`Failed to update teaching session: ${error.message}`);
  }

  return mapRowToTeachingSession(data);
}

/**
 * Get teaching session by ID
 */
export async function getTeachingSession(sessionId: string): Promise<TeachingSession | null> {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  const { data, error } = await supabase
    .from('teaching_sessions')
    .select('*')
    .eq('id', sessionId)
    .single();

  if (error) {
    if (error.code === 'PGRST116') return null;
    throw new Error(`Failed to get teaching session: ${error.message}`);
  }

  return mapRowToTeachingSession(data);
}

/**
 * Get active teaching session for a user (for continuity)
 */
export async function getActiveTeachingSession(userId: string): Promise<TeachingSession | null> {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  const { data, error } = await supabase
    .from('teaching_sessions')
    .select('*')
    .eq('user_id', userId)
    .in('status', ['active', 'paused'])
    .order('last_activity_at', { ascending: false })
    .limit(1)
    .single();

  if (error) {
    if (error.code === 'PGRST116') return null;
    throw new Error(`Failed to get active teaching session: ${error.message}`);
  }

  return mapRowToTeachingSession(data);
}

/**
 * Get teaching sessions for a user
 */
export async function getTeachingSessions(
  userId: string,
  options?: { status?: TeachingSessionStatus; limit?: number; offset?: number }
): Promise<TeachingSession[]> {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  let query = supabase
    .from('teaching_sessions')
    .select('*')
    .eq('user_id', userId)
    .order('last_activity_at', { ascending: false });

  if (options?.status) {
    query = query.eq('status', options.status);
  }

  if (options?.limit) {
    query = query.limit(options.limit);
  }

  if (options?.offset) {
    query = query.range(options.offset, options.offset + (options.limit ?? 20) - 1);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(`Failed to get teaching sessions: ${error.message}`);
  }

  return (data ?? []).map(mapRowToTeachingSession);
}

/**
 * Record a teaching activity
 */
export async function recordTeachingActivity(input: CreateTeachingActivityInput): Promise<TeachingActivity> {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  const { data, error } = await supabase
    .from('teaching_activities')
    .insert({
      session_id: input.sessionId,
      user_id: input.userId,
      activity_type: input.activityType,
      concept: input.concept ?? null,
      explanation: input.explanation ?? null,
      visual_artifact_id: input.visualArtifactId ?? null,
      exercise_id: input.exerciseId ?? null,
      code_demonstrated: input.codeDemonstrated ?? null,
      question_asked: input.questionAsked ?? null,
      student_response: input.studentResponse ?? null,
      understood: input.understood ?? null,
      student_feedback: input.studentFeedback ?? null,
      adaptation_triggered: input.adaptationTriggered ?? false,
      adaptation_type: input.adaptationType ?? null,
      metadata: input.metadata ?? {},
    })
    .select()
    .single();

  if (error) {
    throw new Error(`Failed to record teaching activity: ${error.message}`);
  }

  return mapRowToTeachingActivity(data);
}

/**
 * Update teaching activity outcome
 */
export async function updateTeachingActivity(
  activityId: string,
  input: {
    understood?: boolean;
    studentFeedback?: 'helpful' | 'confusing' | 'too_fast' | 'too_slow' | 'just_right';
    studentResponse?: string;
    adaptationTriggered?: boolean;
    adaptationType?: 'slowed_down' | 'added_example' | 'changed_analogy' | 'simplified' | 'deepened';
    completedAt?: Date;
    durationMs?: number;
  }
): Promise<TeachingActivity> {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  const updateData: Record<string, unknown> = {};

  if (input.understood !== undefined) updateData.understood = input.understood;
  if (input.studentFeedback !== undefined) updateData.student_feedback = input.studentFeedback;
  if (input.studentResponse !== undefined) updateData.student_response = input.studentResponse;
  if (input.adaptationTriggered !== undefined) updateData.adaptation_triggered = input.adaptationTriggered;
  if (input.adaptationType !== undefined) updateData.adaptation_type = input.adaptationType;
  if (input.completedAt !== undefined) updateData.completed_at = input.completedAt.toISOString();
  if (input.durationMs !== undefined) updateData.duration_ms = input.durationMs;

  const { data, error } = await supabase
    .from('teaching_activities')
    .update(updateData)
    .eq('id', activityId)
    .select()
    .single();

  if (error) {
    throw new Error(`Failed to update teaching activity: ${error.message}`);
  }

  return mapRowToTeachingActivity(data);
}

/**
 * Get teaching activities for a session
 */
export async function getTeachingActivities(sessionId: string): Promise<TeachingActivity[]> {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  const { data, error } = await supabase
    .from('teaching_activities')
    .select('*')
    .eq('session_id', sessionId)
    .order('started_at', { ascending: true });

  if (error) {
    throw new Error(`Failed to get teaching activities: ${error.message}`);
  }

  return (data ?? []).map(mapRowToTeachingActivity);
}

/**
 * Create a visual learning artifact
 */
export async function createVisualArtifact(input: CreateVisualArtifactInput): Promise<VisualLearningArtifact> {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  const { data, error } = await supabase
    .from('visual_learning_artifacts')
    .insert({
      user_id: input.userId,
      session_id: input.sessionId ?? null,
      activity_id: input.activityId ?? null,
      artifact_type: input.artifactType,
      render_format: input.renderFormat,
      title: input.title,
      description: input.description ?? null,
      source_code: input.sourceCode,
      config: input.config ?? {},
      validated: false,
    })
    .select()
    .single();

  if (error) {
    throw new Error(`Failed to create visual artifact: ${error.message}`);
  }

  return mapRowToVisualArtifact(data);
}

/**
 * Update visual artifact validation status
 */
export async function updateVisualArtifactValidation(
  artifactId: string,
  validated: boolean,
  validationErrors?: Record<string, unknown>
): Promise<VisualLearningArtifact> {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  const { data, error } = await supabase
    .from('visual_learning_artifacts')
    .update({
      validated,
      validation_errors: validationErrors ?? null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', artifactId)
    .select()
    .single();

  if (error) {
    throw new Error(`Failed to update visual artifact validation: ${error.message}`);
  }

  return mapRowToVisualArtifact(data);
}

/**
 * Increment view count for visual artifact
 */
export async function incrementVisualArtifactView(artifactId: string): Promise<void> {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  await supabase.rpc('increment_view_count', { artifact_id: artifactId });
}

/**
 * Get visual artifacts for a session
 */
export async function getVisualArtifactsForSession(sessionId: string): Promise<VisualLearningArtifact[]> {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  const { data, error } = await supabase
    .from('visual_learning_artifacts')
    .select('*')
    .eq('session_id', sessionId)
    .order('created_at', { ascending: true });

  if (error) {
    throw new Error(`Failed to get visual artifacts: ${error.message}`);
  }

  return (data ?? []).map(mapRowToVisualArtifact);
}

/**
 * Get a specific visual artifact by ID
 */
export async function getVisualArtifact(artifactId: string): Promise<VisualLearningArtifact | null> {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  const { data, error } = await supabase
    .from('visual_learning_artifacts')
    .select('*')
    .eq('id', artifactId)
    .single();

  if (error) {
    if (error.code === 'PGRST116') return null;
    throw new Error(`Failed to get visual artifact: ${error.message}`);
  }

  return mapRowToVisualArtifact(data);
}

/**
 * Delete a visual artifact
 */
export async function deleteVisualArtifact(artifactId: string): Promise<void> {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  const { error } = await supabase
    .from('visual_learning_artifacts')
    .delete()
    .eq('id', artifactId);

  if (error) {
    throw new Error(`Failed to delete visual artifact: ${error.message}`);
  }
}

/**
 * Get teaching activities by type for a session
 */
export async function getActivitiesByType(sessionId: string, activityType: TeachingActivityType): Promise<TeachingActivity[]> {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  const { data, error } = await supabase
    .from('teaching_activities')
    .select('*')
    .eq('session_id', sessionId)
    .eq('activity_type', activityType)
    .order('started_at', { ascending: true });

  if (error) {
    throw new Error(`Failed to get activities by type: ${error.message}`);
  }

  return (data ?? []).map(mapRowToTeachingActivity);
}

/**
 * Resume teaching session (for continuity)
 */
export async function resumeTeachingSession(
  userId: string,
  conversationId: string
): Promise<TeachingSession | null> {
  // Get the most recent paused/active session for this conversation
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  const { data, error } = await supabase
    .from('teaching_sessions')
    .select('*')
    .eq('user_id', userId)
    .eq('conversation_id', conversationId)
    .in('status', ['active', 'paused'])
    .order('last_activity_at', { ascending: false })
    .limit(1)
    .single();

  if (error) {
    if (error.code === 'PGRST116') return null;
    throw new Error(`Failed to resume teaching session: ${error.message}`);
  }

  const session = mapRowToTeachingSession(data);

  // Update status to active
  await updateTeachingSession(session.id, { status: 'active' });

  return session;
}

/**
 * Pause teaching session (when student leaves)
 */
export async function pauseTeachingSession(sessionId: string): Promise<TeachingSession> {
  return updateTeachingSession(sessionId, { status: 'paused' });
}

/**
 * Complete teaching session
 */
export async function completeTeachingSession(sessionId: string): Promise<TeachingSession> {
  return updateTeachingSession(sessionId, { status: 'completed' });
}

/**
 * Map database row to TeachingSession
 */
function mapRowToTeachingSession(row: Record<string, unknown>): TeachingSession {
  return {
    id: row.id as string,
    userId: row.user_id as string,
    conversationId: row.conversation_id as string,
    sessionType: row.session_type as TeachingSessionType,
    status: row.status as TeachingSessionStatus,
    lessonId: row.lesson_id as string | undefined,
    exerciseId: row.exercise_id as string | undefined,
    projectId: row.project_id as string | undefined,
    learningObjective: row.learning_objective as string | undefined,
    currentConcept: row.current_concept as string | undefined,
    conceptsCovered: (row.concepts_covered as string[]) ?? [],
    startedAt: row.started_at as string,
    lastActivityAt: row.last_activity_at as string,
    completedAt: row.completed_at as string | undefined,
    difficultyAdjustment: row.difficulty_adjustment as number,
    paceAdjustment: row.pace_adjustment as 'slower' | 'normal' | 'faster',
    metadata: row.metadata as Record<string, unknown>,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
}

/**
 * Map database row to TeachingActivity
 */
function mapRowToTeachingActivity(row: Record<string, unknown>): TeachingActivity {
  return {
    id: row.id as string,
    sessionId: row.session_id as string,
    userId: row.user_id as string,
    activityType: row.activity_type as TeachingActivityType,
    concept: row.concept as string | undefined,
    explanation: row.explanation as string | undefined,
    visualArtifactId: row.visual_artifact_id as string | undefined,
    exerciseId: row.exercise_id as string | undefined,
    codeDemonstrated: row.code_demonstrated as string | undefined,
    questionAsked: row.question_asked as string | undefined,
    studentResponse: row.student_response as string | undefined,
    understood: row.understood as boolean | undefined,
    studentFeedback: row.student_feedback as 'helpful' | 'confusing' | 'too_fast' | 'too_slow' | 'just_right' | undefined,
    adaptationTriggered: row.adaptation_triggered as boolean,
    adaptationType: row.adaptation_type as 'slowed_down' | 'added_example' | 'changed_analogy' | 'simplified' | 'deepened' | undefined,
    startedAt: row.started_at as string,
    completedAt: row.completed_at as string | undefined,
    durationMs: row.duration_ms as number | undefined,
    metadata: row.metadata as Record<string, unknown>,
    createdAt: row.created_at as string,
  };
}

/**
 * Map database row to VisualLearningArtifact
 */
function mapRowToVisualArtifact(row: Record<string, unknown>): VisualLearningArtifact {
  return {
    id: row.id as string,
    userId: row.user_id as string,
    sessionId: row.session_id as string | undefined,
    activityId: row.activity_id as string | undefined,
    artifactType: row.artifact_type as VisualArtifactType,
    renderFormat: row.render_format as VisualRenderFormat,
    title: row.title as string,
    description: row.description as string | undefined,
    sourceCode: row.source_code as string,
    validated: row.validated as boolean,
    validationErrors: row.validation_errors as Record<string, unknown> | undefined,
    config: row.config as Record<string, unknown>,
    viewCount: row.view_count as number,
    lastViewedAt: row.last_viewed_at as string | undefined,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
}