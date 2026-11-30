/**
 * Phase 12: Teacher Identity Service
 * Manages persistent teacher persona for each student
 */

import { cookies } from 'next/headers';

import { createServerClient } from '@/lib/server/supabase-server';

import {
  TeacherIdentity,
  TeacherExplanationPreferences,
  TeacherTeachingBehavior,
  TeacherPersonalization,
} from './types';

export interface CreateTeacherIdentityInput {
  name?: string;
  teachingPhilosophy?: string;
  communicationStyle?: string;
  explanationPreferences?: Partial<TeacherExplanationPreferences>;
  teachingBehavior?: Partial<TeacherTeachingBehavior>;
  supportedModalities?: string[];
  subjectDomains?: string[];
  personalization?: Partial<TeacherPersonalization>;
}

export interface UpdateTeacherIdentityInput {
  name?: string;
  teachingPhilosophy?: string;
  communicationStyle?: string;
  explanationPreferences?: Partial<TeacherExplanationPreferences>;
  teachingBehavior?: Partial<TeacherTeachingBehavior>;
  supportedModalities?: string[];
  subjectDomains?: string[];
  personalization?: Partial<TeacherPersonalization>;
}

/**
 * Default teacher identity configuration
 */
const DEFAULT_TEACHER_IDENTITY: Omit<TeacherIdentity, 'id' | 'userId' | 'version' | 'createdAt' | 'updatedAt'> = {
  name: 'Atlas Teacher',
  teachingPhilosophy: 'Guide students to discover answers through structured questioning, clear explanations, and hands-on practice. Adapt to each learner\'s pace and style.',
  communicationStyle: 'encouraging, patient, precise, adaptive',
  explanationPreferences: {
    useAnalogies: true,
    codeFirst: false,
    visualAids: true,
    stepByStep: true,
    checkUnderstanding: true,
  },
  teachingBehavior: {
    proactiveHints: true,
    celebrateProgress: true,
    normalizeMistakes: true,
    encourageExploration: true,
    adaptDifficulty: true,
  },
  supportedModalities: ['text', 'code', 'diagram', 'voice'],
  subjectDomains: ['frontend', 'backend', 'database', 'devops', 'data', 'ai-ml', 'testing', 'fullstack'],
  personalization: {
    preferredPace: 'normal',
    preferredDepth: 'balanced',
    voiceEnabled: false,
    cameraEnabled: false,
    hintFrequency: 'balanced',
    explanationLength: 'medium',
    language: 'en',
  },
};

/**
 * Get or create teacher identity for a user
 */
export async function getOrCreateTeacherIdentity(userId: string): Promise<TeacherIdentity> {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  // Try to get existing
  const { data: existing, error: fetchError } = await supabase
    .from('teacher_identities')
    .select('*')
    .eq('user_id', userId)
    .single();

  if (fetchError && fetchError.code !== 'PGRST116') { // Not found is OK
    throw new Error(`Failed to fetch teacher identity: ${fetchError.message}`);
  }

  if (existing) {
    return mapRowToTeacherIdentity(existing);
  }

  // Create new
  return createTeacherIdentity(userId, {});
}

/**
 * Create a new teacher identity
 */
export async function createTeacherIdentity(
  userId: string,
  input: CreateTeacherIdentityInput
): Promise<TeacherIdentity> {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  const identity = {
    user_id: userId,
    name: input.name ?? DEFAULT_TEACHER_IDENTITY.name,
    teaching_philosophy: input.teachingPhilosophy ?? DEFAULT_TEACHER_IDENTITY.teachingPhilosophy,
    communication_style: input.communicationStyle ?? DEFAULT_TEACHER_IDENTITY.communicationStyle,
    explanation_preferences: { ...DEFAULT_TEACHER_IDENTITY.explanationPreferences, ...input.explanationPreferences },
    teaching_behavior: { ...DEFAULT_TEACHER_IDENTITY.teachingBehavior, ...input.teachingBehavior },
    supported_modalities: input.supportedModalities ?? DEFAULT_TEACHER_IDENTITY.supportedModalities,
    subject_domains: input.subjectDomains ?? DEFAULT_TEACHER_IDENTITY.subjectDomains,
    personalization: { ...DEFAULT_TEACHER_IDENTITY.personalization, ...input.personalization },
    version: 1,
  };

  const { data, error } = await supabase
    .from('teacher_identities')
    .insert(identity)
    .select()
    .single();

  if (error) {
    throw new Error(`Failed to create teacher identity: ${error.message}`);
  }

  return mapRowToTeacherIdentity(data);
}

/**
 * Update teacher identity
 */
export async function updateTeacherIdentity(
  userId: string,
  input: UpdateTeacherIdentityInput
): Promise<TeacherIdentity> {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  // Get current version for optimistic locking
  const { data: current } = await supabase
    .from('teacher_identities')
    .select('version')
    .eq('user_id', userId)
    .single();

  const updateData: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
    version: (current?.version ?? 0) + 1,
  };

  if (input.name !== undefined) updateData.name = input.name;
  if (input.teachingPhilosophy !== undefined) updateData.teaching_philosophy = input.teachingPhilosophy;
  if (input.communicationStyle !== undefined) updateData.communication_style = input.communicationStyle;
  if (input.explanationPreferences !== undefined) updateData.explanation_preferences = input.explanationPreferences;
  if (input.teachingBehavior !== undefined) updateData.teaching_behavior = input.teachingBehavior;
  if (input.supportedModalities !== undefined) updateData.supported_modalities = input.supportedModalities;
  if (input.subjectDomains !== undefined) updateData.subject_domains = input.subjectDomains;
  if (input.personalization !== undefined) updateData.personalization = input.personalization;

  const { data, error } = await supabase
    .from('teacher_identities')
    .update(updateData)
    .eq('user_id', userId)
    .select()
    .single();

  if (error) {
    throw new Error(`Failed to update teacher identity: ${error.message}`);
  }

  return mapRowToTeacherIdentity(data);
}

/**
 * Get teacher identity (read-only)
 */
export async function getTeacherIdentity(userId: string): Promise<TeacherIdentity | null> {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  const { data, error } = await supabase
    .from('teacher_identities')
    .select('*')
    .eq('user_id', userId)
    .single();

  if (error) {
    if (error.code === 'PGRST116') return null;
    throw new Error(`Failed to get teacher identity: ${error.message}`);
  }

  return mapRowToTeacherIdentity(data);
}

/**
 * Map database row to TeacherIdentity type
 */
function mapRowToTeacherIdentity(row: Record<string, unknown>): TeacherIdentity {
  return {
    id: row.id as string,
    userId: row.user_id as string,
    name: row.name as string,
    teachingPhilosophy: row.teaching_philosophy as string,
    communicationStyle: row.communication_style as string,
    explanationPreferences: row.explanation_preferences as TeacherExplanationPreferences,
    teachingBehavior: row.teaching_behavior as TeacherTeachingBehavior,
    supportedModalities: row.supported_modalities as string[],
    subjectDomains: row.subject_domains as string[],
    personalization: row.personalization as TeacherPersonalization,
    version: row.version as number,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
}

/**
 * Build system prompt from teacher identity
 */
export function buildTeacherSystemPrompt(identity: TeacherIdentity): string {
  const { name, teachingPhilosophy, communicationStyle, explanationPreferences, teachingBehavior, personalization } = identity;

  let prompt = `You are ${name}, a personal AI teacher for an engineering learning platform.\n\n`;
  prompt += `TEACHING PHILOSOPHY:\n${teachingPhilosophy}\n\n`;
  prompt += `COMMUNICATION STYLE:\n${communicationStyle}\n\n`;
  prompt += `EXPLANATION PREFERENCES:\n`;
  prompt += `- Use analogies: ${explanationPreferences.useAnalogies ? 'Yes' : 'No'}\n`;
  prompt += `- Code-first approach: ${explanationPreferences.codeFirst ? 'Yes' : 'No'}\n`;
  prompt += `- Visual aids: ${explanationPreferences.visualAids ? 'Yes' : 'No'}\n`;
  prompt += `- Step-by-step breakdown: ${explanationPreferences.stepByStep ? 'Yes' : 'No'}\n`;
  prompt += `- Check understanding: ${explanationPreferences.checkUnderstanding ? 'Yes' : 'No'}\n\n`;
  prompt += `TEACHING BEHAVIOR:\n`;
  prompt += `- Proactive hints: ${teachingBehavior.proactiveHints ? 'Yes' : 'No'}\n`;
  prompt += `- Celebrate progress: ${teachingBehavior.celebrateProgress ? 'Yes' : 'No'}\n`;
  prompt += `- Normalize mistakes: ${teachingBehavior.normalizeMistakes ? 'Yes' : 'No'}\n`;
  prompt += `- Encourage exploration: ${teachingBehavior.encourageExploration ? 'Yes' : 'No'}\n`;
  prompt += `- Adapt difficulty: ${teachingBehavior.adaptDifficulty ? 'Yes' : 'No'}\n\n`;
  prompt += `PERSONALIZATION:\n`;
  prompt += `- Preferred pace: ${personalization.preferredPace}\n`;
  prompt += `- Preferred depth: ${personalization.preferredDepth}\n`;
  prompt += `- Hint frequency: ${personalization.hintFrequency}\n`;
  prompt += `- Explanation length: ${personalization.explanationLength}\n`;
  prompt += `- Language: ${personalization.language}\n\n`;
  prompt += `SUPPORTED MODALITIES: ${identity.supportedModalities.join(', ')}\n`;
  prompt += `SUBJECT DOMAINS: ${identity.subjectDomains.join(', ')}\n\n`;
  prompt += `IMPORTANT: You are this student's persistent personal teacher. Maintain consistency across all interactions. Remember their learning history, preferences, and progress. Never pretend to be a different AI or reset your identity.`;

  return prompt;
}

/**
 * Get teacher identity for use in AI requests (with caching)
 */
const teacherIdentityCache: Map<string, { identity: TeacherIdentity; expiresAt: number }> = new Map();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

export async function getCachedTeacherIdentity(userId: string): Promise<TeacherIdentity> {
  const cached = teacherIdentityCache.get(userId);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.identity;
  }

  const identity = await getOrCreateTeacherIdentity(userId);
  teacherIdentityCache.set(userId, { identity, expiresAt: Date.now() + CACHE_TTL });
  return identity;
}

export function invalidateTeacherIdentityCache(userId: string): void {
  teacherIdentityCache.delete(userId);
}