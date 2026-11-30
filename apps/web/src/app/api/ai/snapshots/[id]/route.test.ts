/**
 * Phase 13: Teaching Session Snapshot Detail API
 * Unit tests for POST /api/ai/snapshots/[id]
 */

vi.mock('@/lib/server/supabase-server', () => ({
  createServerClient: vi.fn(),
}));

import { describe, it, expect, vi, beforeEach } from 'vitest';

import { createServerClient } from '@/lib/server/supabase-server';
import { createMockSupabaseClient, createMockRequest } from '@/test/api-helpers';

import { POST } from './route';

describe('POST /api/ai/snapshots/[id]', () => {
  let mockSupabase: ReturnType<typeof createMockSupabaseClient>;

  beforeEach(() => {
    vi.clearAllMocks();
    mockSupabase = createMockSupabaseClient();
    (createServerClient as vi.Mock).mockResolvedValue(mockSupabase);
  });

  it('returns 401 when not authenticated', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: null },
      error: { message: 'Unauthorized' },
    });

    const request = createMockRequest('POST');
    const response = await POST(request, { params: Promise.resolve({ id: 'snapshot-1' }) });
    const json = await response.json();

    expect(response.status).toBe(401);
    expect(json.error).toBe('Unauthorized');
  });

  it('returns 404 when snapshot not found', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const queryBuilder = mockSupabase.__getQueryForTable('teaching_session_snapshots');
    queryBuilder.mockResolvedValue({ data: null, error: { code: 'PGRST116', message: 'Not found' } });

    const request = createMockRequest('POST');
    const response = await POST(request, { params: Promise.resolve({ id: 'nonexistent' }) });
    const json = await response.json();

    expect(response.status).toBe(404);
    expect(json.error).toBe('Snapshot not found');
  });

  it('restores session from snapshot successfully', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const snapshotQueryBuilder = mockSupabase.__getQueryForTable('teaching_session_snapshots', 0);
    snapshotQueryBuilder.mockResolvedValue({
      data: {
        id: 'snapshot-1',
        session_id: 'session-1',
        user_id: 'test-user-id',
        snapshot_type: 'manual',
        session_state: {
          conversationId: 'conv-1',
          sessionType: 'lesson_teaching',
          lessonId: 'lesson-1',
          learningObjective: 'Learn loops',
          currentConcept: 'for loops',
          conceptsCovered: ['variables', 'for loops'],
          difficultyAdjustment: 0,
          paceAdjustment: 'normal',
          metadata: { custom: 'data' },
        },
        activities_state: {},
        artifacts_state: {},
        practice_state: {},
        adaptation_state: {},
        memory_state: {},
        created_at: '2024-01-01T00:00:00Z',
      },
      error: null,
    });

    const insertQueryBuilder = mockSupabase.__getQueryForTable('teaching_sessions', 0);
    insertQueryBuilder.mockResolvedValue({
      data: {
        id: 'session-restored',
        user_id: 'test-user-id',
        conversation_id: 'conv-1',
        session_type: 'lesson_teaching',
        status: 'active',
        lesson_id: 'lesson-1',
        exercise_id: null,
        project_id: null,
        learning_objective: 'Learn loops',
        current_concept: 'for loops',
        concepts_covered: ['variables', 'for loops'],
        started_at: '2024-01-01T00:00:00Z',
        last_activity_at: '2024-01-01T00:00:00Z',
        difficulty_adjustment: 0,
        pace_adjustment: 'normal',
        metadata: { custom: 'data', restored_from_snapshot: 'snapshot-1' },
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z',
      },
      error: null,
    });

    const request = createMockRequest('POST');
    const response = await POST(request, { params: Promise.resolve({ id: 'snapshot-1' }) });
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.session.id).toBe('session-restored');
    expect(json.restored).toBe(true);
    expect(json.session.concepts_covered).toEqual(['variables', 'for loops']);
  });
});