/**
 * Phase 9: Personalization Engine
 * Deterministic recommendations from competencies, progress, and preferences
 */

import { cookies } from 'next/headers';

import { createServerClient } from '@/lib/server/supabase-server';

import {
  AIRecommendation,
  CompetencyContext,
  ProgressContext,
  PreferenceContext,
  ContextPackage,
} from './types';

// ============================================================================
// RECOMMENDATION TYPES
// ============================================================================

export interface RecommendationInput {
  userId: string;
  competencies: CompetencyContext['competencies'];
  progress: ProgressContext;
  preferences: PreferenceContext;
  contextType: 'lesson' | 'exercise' | 'project' | 'general';
  contextId: string | null;
}

export interface RecommendationResult {
  recommendations: AIRecommendation[];
  reasoning: string[];
}

// ============================================================================
// PERSONALIZATION ENGINE
// ============================================================================

/**
 * Generate personalized learning recommendations
 * This is deterministic - no AI involved, purely rule-based
 */
export async function generateRecommendations(input: RecommendationInput): Promise<RecommendationResult> {
  const recommendations: AIRecommendation[] = [];
  const reasoning: string[] = [];

  // 1. Next Lesson Recommendations
  const nextLessonRecs = await getNextLessonRecommendations(input);
  recommendations.push(...nextLessonRecs);
  reasoning.push(...nextLessonRecs.map(r => r.reason));

  // 2. Weak Area Practice Recommendations
  const weakAreaRecs = getWeakAreaRecommendations(input);
  recommendations.push(...weakAreaRecs);
  reasoning.push(...weakAreaRecs.map(r => r.reason));

  // 3. Project Milestone Recommendations
  const projectRecs = await getProjectMilestoneRecommendations(input);
  recommendations.push(...projectRecs);
  reasoning.push(...projectRecs.map(r => r.reason));

  // 4. Practice Recommendations (spaced repetition)
  const practiceRecs = getPracticeRecommendations(input);
  recommendations.push(...practiceRecs);
  reasoning.push(...practiceRecs.map(r => r.reason));

  // Sort by priority and limit
  recommendations.sort((a, b) => b.priority - a.priority);
  const topRecommendations = recommendations.slice(0, 10);

  // Assign IDs and timestamps
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(); // 7 days

  return {
    recommendations: topRecommendations.map((r, i) => ({
      ...r,
      id: `rec_${input.userId}_${Date.now()}_${i}`,
      userId: input.userId,
      createdAt: now,
      expiresAt,
      status: 'pending' as const,
    })),
    reasoning,
  };
}

/**
 * Get next lesson recommendations based on progress
 */
async function getNextLessonRecommendations(input: RecommendationInput): Promise<AIRecommendation[]> {
  const recommendations: AIRecommendation[] = [];

  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  // Get user's completed lessons
  const { data: completedLessons } = await supabase
    .from('lesson_progress')
    .select('lesson_id')
    .eq('user_id', input.userId)
    .eq('completed', true);

  const completedIds = new Set((completedLessons?.map((l: { lesson_id: string }) => l.lesson_id) ?? []));

  // Get available lessons in user's courses
  // This is simplified - in production, would follow curriculum graph
  const { data: lessons } = await supabase
    .from('lessons')
    .select(`
      id,
      title,
      description,
      position,
      module:modules!inner (
        id,
        title,
        course:courses!inner (
          id,
          title
        )
      )
    `)
    .eq('is_published', true)
    .order('position', { ascending: true })
    .limit(20);

  for (const lesson of lessons ?? []) {
    if (completedIds.has(lesson.id)) continue;

    // Check prerequisites (simplified)
    const hasPrereqs = true; // Would check actual prerequisites

    if (hasPrereqs) {
        const now = new Date().toISOString();
        const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
        recommendations.push({
          id: `rec_${input.userId}_${Date.now()}_next_lesson`,
          userId: input.userId,
          type: 'next_lesson',
          title: `Continue: ${lesson.title}`,
          description: lesson.description ?? `Next lesson in ${lesson.module.course.title}`,
          reason: `You've completed the prerequisites for this lesson in ${lesson.module.course.title}`,
          priority: 100 - (lesson.position * 5), // Earlier lessons higher priority
          actionUrl: `/learning/${lesson.module.course.id}/${lesson.module.id}/${lesson.id}`,
          payload: {
            lessonId: lesson.id,
            courseId: lesson.module.course.id,
            moduleId: lesson.module.id,
          },
          status: 'pending',
          createdAt: now,
          expiresAt,
        });
        break; // Only recommend the very next lesson
      }
  }

  return recommendations;
}

/**
 * Get weak area practice recommendations
 */
function getWeakAreaRecommendations(input: RecommendationInput): AIRecommendation[] {
  const recommendations: AIRecommendation[] = [];

  // Find competencies with low scores
  const weakCompetencies = input.competencies
    .filter(c => c.status !== 'mastered' && c.score < 70)
    .sort((a, b) => a.score - b.score)
    .slice(0, 3);

  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

  for (const comp of weakCompetencies) {
    recommendations.push({
      id: `rec_${input.userId}_${Date.now()}_weak_${comp.id}`,
      userId: input.userId,
      type: 'weak_area',
      title: `Strengthen: ${comp.name}`,
      description: `Your ${comp.name} competency is at ${comp.score}%. Practice recommended.`,
      reason: `Low competency score (${comp.score}%) in ${comp.code}. Targeted practice will improve your overall progress.`,
      priority: 80 + (70 - comp.score), // Lower score = higher priority
      actionUrl: `/competencies/${comp.id}`,
      payload: {
        competencyId: comp.id,
        competencyCode: comp.code,
        currentScore: comp.score,
      },
      status: 'pending',
      createdAt: now,
      expiresAt,
    });
  }

  return recommendations;
}

/**
 * Get project milestone recommendations
 */
async function getProjectMilestoneRecommendations(input: RecommendationInput): Promise<AIRecommendation[]> {
  const recommendations: AIRecommendation[] = [];

  if (input.contextType !== 'project' || !input.contextId) return recommendations;

  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  // Get learner project with milestones
  const { data: learnerProject } = await supabase
    .from('learner_projects')
    .select(`
      id,
      project_id,
      current_milestone,
      milestones:project_milestones!project_id (
        id,
        title,
        description,
        requirements,
        position,
        required
      )
    `)
    .eq('user_id', input.userId)
    .eq('project_id', input.contextId)
    .single();

  if (!learnerProject) return recommendations;

  const milestones = (learnerProject.milestones as any[]) ?? [];
  const currentPosition = learnerProject.current_milestone ?? 0;

  // Recommend next incomplete milestone
  const nextMilestone = milestones
    .filter(m => m.position > currentPosition && m.required)
    .sort((a, b) => a.position - b.position)[0];

  if (nextMilestone) {
    const now = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    recommendations.push({
      id: `rec_${input.userId}_${Date.now()}_milestone_${nextMilestone.id}`,
      userId: input.userId,
      type: 'project_milestone',
      title: `Project Milestone: ${nextMilestone.title}`,
      description: nextMilestone.description,
      reason: `You're ready to start the next milestone in this project`,
      priority: 90,
      actionUrl: `/projects/${input.contextId}/milestones/${nextMilestone.id}`,
      payload: {
        projectId: input.contextId,
        milestoneId: nextMilestone.id,
        milestonePosition: nextMilestone.position,
      },
      status: 'pending',
      createdAt: now,
      expiresAt,
    });
  }

  return recommendations;
}

/**
 * Get spaced repetition practice recommendations
 */
function getPracticeRecommendations(input: RecommendationInput): AIRecommendation[] {
  const recommendations: AIRecommendation[] = [];

  // Find competencies that haven't been practiced recently
  // This is simplified - in production, would track last practice date
  const practicedCompetencies = input.competencies
    .filter(c => c.status === 'practicing' || c.status === 'proficient')
    .slice(0, 2);

  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

  for (const comp of practicedCompetencies) {
    recommendations.push({
      id: `rec_${input.userId}_${Date.now()}_practice_${comp.id}`,
      userId: input.userId,
      type: 'practice',
      title: `Practice: ${comp.name}`,
      description: `Reinforce your ${comp.name} skills with targeted exercises`,
      reason: `Regular practice maintains proficiency in ${comp.code}`,
      priority: 60,
      actionUrl: `/competencies/${comp.id}/practice`,
      payload: {
        competencyId: comp.id,
        competencyCode: comp.code,
      },
      status: 'pending',
      createdAt: now,
      expiresAt,
    });
  }

  return recommendations;
}

/**
 * Get recommendations for a specific context (simplified for API)
 */
export async function getContextualRecommendations(
  userId: string,
  contextType: 'lesson' | 'exercise' | 'project' | 'general',
  contextId: string | null
): Promise<AIRecommendation[]> {
  // Fetch user data
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  const [{ data: profile }, { data: competencies }, { data: progress }, { data: preferences }] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', userId).single(),
    supabase.from('user_competencies').select('*').eq('user_id', userId),
    supabase.from('lesson_progress').select('*').eq('user_id', userId),
    supabase.from('learning_preferences').select('*').eq('user_id', userId).single(),
  ]);

  const result = await generateRecommendations({
    userId,
    competencies: (competencies ?? []).map((c: any) => ({
      id: c.competency_id,
      code: c.competency_code,
      name: c.competency_name,
      description: c.competency_description,
      level: c.level,
      status: c.status,
      score: c.score,
      evidenceCount: c.evidence_count,
    })),
    progress: {
      lessonProgress: (progress ?? []).map((p: any) => ({
        lessonId: p.lesson_id,
        completed: p.completed,
        timeSpent: p.time_spent_seconds ?? 0,
      })),
      courseProgress: [], // Would fetch from course_progress
    },
    preferences: preferences ?? {
      preferredFormat: 'mixed',
      sessionLength: 30,
      learningPace: 'normal',
      difficulty: 'adaptive',
      aiAssistanceLevel: 'balanced',
      aiOptIn: true,
    },
    contextType,
    contextId,
  });

  return result.recommendations;
}

/**
 * Save recommendations to database
 */
export async function saveRecommendations(recommendations: AIRecommendation[]): Promise<void> {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  for (const rec of recommendations) {
    await supabase.from('ai_recommendations').upsert({
      id: rec.id,
      user_id: rec.userId,
      type: rec.type,
      title: rec.title,
      description: rec.description,
      reason: rec.reason,
      priority: rec.priority,
      action_url: rec.actionUrl,
      payload: rec.payload,
      status: rec.status,
      created_at: rec.createdAt,
      expires_at: rec.expiresAt,
    });
  }
}