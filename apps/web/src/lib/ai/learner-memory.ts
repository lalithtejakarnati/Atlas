/**
 * Phase 12: Learner Memory Service
 * Persistent memory with clear type distinctions and student control
 *
 * This module uses next/headers (cookies) and createServerClient - it is SERVER-ONLY.
 * Client components MUST NOT import this module directly.
 * The multimodal-assistance.ts imports createAIService from service.ts which imports this,
 * but only uses it in server contexts. The client-side hook skips AI service init in testMode.
 */

import "server-only";

import { cookies } from 'next/headers';

import { createServerClient } from '@/lib/server/supabase-server';

import {
  LearnerMemory,
  MemoryType,
  MemoryConfidence,
} from './types';

// Re-export types for consumers
export type { MemoryType, MemoryConfidence, LearnerMemory };

export interface CreateMemoryInput {
  userId: string;
  memoryType: MemoryType;
  confidence?: MemoryConfidence;
  category: string;
  key: string;
  value: Record<string, unknown>;
  source: string;
  sourceId?: string;
  verifiedByStudent?: boolean;
  expiresAt?: Date;
}

export interface UpdateMemoryInput {
  confidence?: MemoryConfidence;
  value?: Record<string, unknown>;
  verifiedByStudent?: boolean;
  contradictedBy?: string;
  expiresAt?: Date | null;
  source?: string;
  sourceId?: string;
}

export interface MemoryQueryOptions {
  userId: string;
  memoryType?: MemoryType;
  category?: string;
  key?: string;
  includeExpired?: boolean;
  limit?: number;
  offset?: number;
}

/**
 * Create a new memory entry
 */
export async function createMemory(input: CreateMemoryInput): Promise<LearnerMemory> {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  // Check for existing memory with same key (for upsert behavior on preferences)
  if (input.memoryType === 'student_preference') {
    const { data: existing } = await supabase
      .from('learner_memory')
      .select('id')
      .eq('user_id', input.userId)
      .eq('memory_type', 'student_preference')
      .eq('key', input.key)
      .single();

    if (existing) {
      return updateMemory(existing.id, {
        value: input.value,
        confidence: input.confidence,
        source: input.source,
        sourceId: input.sourceId,
      });
    }
  }

  const { data, error } = await supabase
    .from('learner_memory')
    .insert({
      user_id: input.userId,
      memory_type: input.memoryType,
      confidence: input.confidence ?? 'medium',
      category: input.category,
      key: input.key,
      value: input.value,
      source: input.source,
      source_id: input.sourceId ?? null,
      expires_at: input.expiresAt?.toISOString() ?? null,
    })
    .select()
    .single();

  if (error) {
    throw new Error(`Failed to create memory: ${error.message}`);
  }

  return mapRowToMemory(data);
}

/**
 * Update an existing memory
 */
export async function updateMemory(
  memoryId: string,
  input: UpdateMemoryInput
): Promise<LearnerMemory> {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  const updateData: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (input.confidence !== undefined) updateData.confidence = input.confidence;
  if (input.value !== undefined) updateData.value = input.value;
  if (input.verifiedByStudent !== undefined) updateData.verified_by_student = input.verifiedByStudent;
  if (input.contradictedBy !== undefined) updateData.contradicted_by = input.contradictedBy;
  if (input.expiresAt !== undefined) updateData.expires_at = input.expiresAt?.toISOString() ?? null;

  const { data, error } = await supabase
    .from('learner_memory')
    .update(updateData)
    .eq('id', memoryId)
    .select()
    .single();

  if (error) {
    throw new Error(`Failed to update memory: ${error.message}`);
  }

  return mapRowToMemory(data);
}

/**
 * Get a specific memory by ID
 */
export async function getMemory(memoryId: string): Promise<LearnerMemory | null> {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  const { data, error } = await supabase
    .from('learner_memory')
    .select('*')
    .eq('id', memoryId)
    .single();

  if (error) {
    if (error.code === 'PGRST116') return null;
    throw new Error(`Failed to get memory: ${error.message}`);
  }

  return mapRowToMemory(data);
}

/**
 * Query memories with filters
 */
export async function queryMemories(options: MemoryQueryOptions): Promise<LearnerMemory[]> {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  let query = supabase
    .from('learner_memory')
    .select('*')
    .eq('user_id', options.userId)
    .order('created_at', { ascending: false });

  if (options.memoryType) {
    query = query.eq('memory_type', options.memoryType);
  }

  if (options.category) {
    query = query.eq('category', options.category);
  }

  if (options.key) {
    query = query.eq('key', options.key);
  }

  if (!options.includeExpired) {
    query = query.or('expires_at.is.null,expires_at.gt.' + new Date().toISOString());
  }

  if (options.limit) {
    query = query.limit(options.limit);
  }

  if (options.offset) {
    query = query.range(options.offset, options.offset + (options.limit ?? 50) - 1);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(`Failed to query memories: ${error.message}`);
  }

  return (data ?? []).map(mapRowToMemory);
}

/**
 * Get memory by key (latest non-expired)
 */
export async function getMemoryByKey(
  userId: string,
  key: string,
  memoryType?: MemoryType
): Promise<LearnerMemory | null> {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  let query = supabase
    .from('learner_memory')
    .select('*')
    .eq('user_id', userId)
    .eq('key', key)
    .or('expires_at.is.null,expires_at.gt.' + new Date().toISOString())
    .order('created_at', { ascending: false })
    .limit(1);

  if (memoryType) {
    query = query.eq('memory_type', memoryType);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(`Failed to get memory by key: ${error.message}`);
  }

  if (!data || data.length === 0) return null;
  return mapRowToMemory(data[0]);
}

/**
 * Delete a memory (student control)
 */
export async function deleteMemory(memoryId: string): Promise<void> {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  const { error } = await supabase
    .from('learner_memory')
    .delete()
    .eq('id', memoryId);

  if (error) {
    throw new Error(`Failed to delete memory: ${error.message}`);
  }
}

/**
 * Supersede a memory with a new version (for corrections)
 */
export async function supersedeMemory(
  oldMemoryId: string,
  newInput: CreateMemoryInput
): Promise<LearnerMemory> {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  // Create new memory
  const newMemory = await createMemory(newInput);

  // Link old to new
  await supabase
    .from('learner_memory')
    .update({ superseded_by: newMemory.id })
    .eq('id', oldMemoryId);

  return newMemory;
}

/**
 * Mark memory as verified by student
 */
export async function verifyMemory(memoryId: string): Promise<LearnerMemory> {
  return updateMemory(memoryId, { verifiedByStudent: true });
}

/**
 * Mark memory as contradicted by new evidence
 */
export async function contradictMemory(memoryId: string, contradictingMemoryId: string): Promise<LearnerMemory> {
  return updateMemory(memoryId, { contradictedBy: contradictingMemoryId });
}

/**
 * Clean up expired conversational context memories
 */
export async function cleanupExpiredContextMemories(userId: string): Promise<number> {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  const { count, error } = await supabase
    .from('learner_memory')
    .delete()
    .eq('user_id', userId)
    .eq('memory_type', 'conversational_context')
    .lt('expires_at', new Date().toISOString());

  if (error) {
    throw new Error(`Failed to cleanup expired memories: ${error.message}`);
  }

  return count ?? 0;
}

/**
 * Get memory statistics for a user
 */
export async function getMemoryStats(userId: string): Promise<Record<MemoryType, number>> {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  const { data, error } = await supabase
    .from('learner_memory')
    .select('memory_type')
    .eq('user_id', userId);

  if (error) {
    throw new Error(`Failed to get memory stats: ${error.message}`);
  }

  const stats: Record<MemoryType, number> = {
    observed_fact: 0,
    student_preference: 0,
    assessment_evidence: 0,
    inferred_pattern: 0,
    conversational_context: 0,
  };

  for (const row of data ?? []) {
    const type = row.memory_type as MemoryType;
    if (stats[type] !== undefined) {
      stats[type]++;
    }
  }

  return stats;
}

/**
 * Map database row to LearnerMemory type
 */
function mapRowToMemory(row: Record<string, unknown>): LearnerMemory {
  return {
    id: row.id as string,
    userId: row.user_id as string,
    memoryType: row.memory_type as MemoryType,
    confidence: row.confidence as MemoryConfidence,
    category: row.category as string,
    key: row.key as string,
    value: row.value as Record<string, unknown>,
    source: row.source as string,
    sourceId: row.source_id as string | undefined,
    verifiedByStudent: row.verified_by_student as boolean,
    contradictedBy: row.contradicted_by as string | undefined,
    expiresAt: row.expires_at as string | undefined,
    supersededBy: row.superseded_by as string | undefined,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
}

/**
 * High-level memory operations for common use cases
 */

// Record observed fact (lesson completion, exercise solved, etc.)
export async function recordObservedFact(
  userId: string,
  category: string,
  key: string,
  value: Record<string, unknown>,
  source: string,
  sourceId: string,
  confidence: MemoryConfidence = 'high'
): Promise<LearnerMemory> {
  return createMemory({
    userId,
    memoryType: 'observed_fact',
    confidence,
    category,
    key,
    value,
    source,
    sourceId,
  });
}

// Record student preference
export async function recordStudentPreference(
  userId: string,
  key: string,
  value: Record<string, unknown>,
  source: string = 'explicit_input'
): Promise<LearnerMemory> {
  return createMemory({
    userId,
    memoryType: 'student_preference',
    confidence: 'verified',
    category: 'preference',
    key,
    value,
    source,
  });
}

// Record assessment evidence
export async function recordAssessmentEvidence(
  userId: string,
  competencyId: string,
  evidence: Record<string, unknown>,
  assessmentId: string
): Promise<LearnerMemory> {
  return createMemory({
    userId,
    memoryType: 'assessment_evidence',
    confidence: 'high',
    category: 'competency',
    key: competencyId,
    value: evidence,
    source: 'assessment',
    sourceId: assessmentId,
  });
}

// Record inferred pattern
export async function recordInferredPattern(
  userId: string,
  category: string,
  key: string,
  value: Record<string, unknown>,
  source: string,
  sourceId: string,
  confidence: MemoryConfidence = 'medium',
  expiresAt?: Date
): Promise<LearnerMemory> {
  return createMemory({
    userId,
    memoryType: 'inferred_pattern',
    confidence,
    category,
    key,
    value,
    source,
    sourceId,
    expiresAt,
  });
}

// Set conversational context (short-lived)
export async function setConversationalContext(
  userId: string,
  key: string,
  value: Record<string, unknown>,
  source: string,
  sourceId: string,
  ttlMinutes: number = 60
): Promise<LearnerMemory> {
  const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000);
  return createMemory({
    userId,
    memoryType: 'conversational_context',
    confidence: 'medium',
    category: 'context',
    key,
    value,
    source,
    sourceId,
    expiresAt,
  });
}

// Get conversational context
export async function getConversationalContext(
  userId: string,
  key: string
): Promise<LearnerMemory | null> {
  return getMemoryByKey(userId, key, 'conversational_context');
}

// Get all active context for a user
export async function getAllActiveContext(userId: string): Promise<LearnerMemory[]> {
  return queryMemories({
    userId,
    memoryType: 'conversational_context',
    includeExpired: false,
    limit: 50,
  });
}