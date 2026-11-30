/**
 * Phase 13: Teaching Doubt Detail API
 * Unit tests for GET/PATCH /api/ai/doubts/[id]
 */

vi.mock('@/lib/server/supabase-server', () => ({
  createServerClient: vi.fn(),
}));

import { describe, it, expect, vi, beforeEach } from 'vitest';

import { createServerClient } from '@/lib/server/supabase-server';
import { createMockSupabaseClient, createMockRequest } from '@/test/api-helpers';

import { GET, PATCH } from './route';

describe('GET /api/ai/doubts/[id]', () => {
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

    const request = createMockRequest('GET');
    const response = await GET(request, { params: Promise.resolve({ id: 'doubt-1' }) });
    const json = await response.json();

    expect(response.status).toBe(401);
    expect(json.error).toBe('Unauthorized');
  });

  it('returns 404 when doubt not found', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const queryBuilder = mockSupabase.__getQueryForTable('teaching_doubts');
    queryBuilder.mockResolvedValue({ data: null, error: { code: 'PGRST116', message: 'Not found' } });

    const request = createMockRequest('GET');
    const response = await GET(request, { params: Promise.resolve({ id: 'nonexistent' }) });
    const json = await response.json();

    expect(response.status).toBe(404);
    expect(json.error).toBe('Doubt not found');
  });

  it('returns doubt with resolution activities and artifacts', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const doubtQueryBuilder = mockSupabase.__getQueryForTable('teaching_doubts', 0);
    doubtQueryBuilder.mockResolvedValue({
      data: {
        id: 'doubt-1',
        user_id: 'test-user-id',
        teaching_session_id: 'session-1',
        doubt_text: 'What is a variable?',
        doubt_type: 'clarification',
        context_concept: 'variables',
        context_lesson_id: null,
        context_exercise_id: null,
        status: 'resolved',
        resolution_explanation: 'A variable is a named storage location...',
        resolution_activities: ['activity-1', 'activity-2'],
        resolution_artifacts: ['artifact-1'],
        student_satisfaction: 'satisfied',
        raised_at: '2024-01-01T00:00:00Z',
        resolved_at: '2024-01-01T01:00:00Z',
        time_to_resolve: '3600000',
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T01:00:00Z',
      },
      error: null,
    });

    const activityQueryBuilder = mockSupabase.__getQueryForTable('teaching_activities');
    activityQueryBuilder.mockResolvedValue({
      data: [
        { id: 'activity-1', activity_type: 'handle_doubt', concept: 'variables' },
        { id: 'activity-2', activity_type: 'give_example', concept: 'variables' },
      ],
      error: null,
    });

    const artifactQueryBuilder = mockSupabase.__getQueryForTable('visual_learning_artifacts');
    artifactQueryBuilder.mockResolvedValue({
      data: [
        { id: 'artifact-1', artifact_type: 'flowchart', title: 'Variable Concept' },
      ],
      error: null,
    });

    const request = createMockRequest('GET');
    const response = await GET(request, { params: Promise.resolve({ id: 'doubt-1' }) });
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.doubt.doubt_text).toBe('What is a variable?');
    expect(json.resolutionActivities).toHaveLength(2);
    expect(json.resolutionArtifacts).toHaveLength(1);
  });
});

describe('PATCH /api/ai/doubts/[id]', () => {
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

    const request = createMockRequest('PATCH', { resolutionExplanation: 'A variable stores a value...' });
    const response = await PATCH(request, { params: Promise.resolve({ id: 'doubt-1' }) });
    const json = await response.json();

    expect(response.status).toBe(401);
    expect(json.error).toBe('Unauthorized');
  });

  it('returns 404 when doubt not found', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const queryBuilder = mockSupabase.__getQueryForTable('teaching_doubts');
    queryBuilder.mockResolvedValue({ data: null, error: { code: 'PGRST116', message: 'Not found' } });

    const request = createMockRequest('PATCH', { resolutionExplanation: 'A variable stores a value...' });
    const response = await PATCH(request, { params: Promise.resolve({ id: 'nonexistent' }) });
    const json = await response.json();

    expect(response.status).toBe(404);
    expect(json.error).toBe('Doubt not found');
  });

  it('returns 400 for invalid studentSatisfaction', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const existingQueryBuilder = mockSupabase.__getQueryForTable('teaching_doubts', 0);
    existingQueryBuilder.mockResolvedValue({
      data: { id: 'doubt-1', user_id: 'test-user-id', status: 'in_progress' },
      error: null,
    });

    const request = createMockRequest('PATCH', {
      resolutionExplanation: 'A variable stores a value...',
      studentSatisfaction: 'invalid',
    });
    const response = await PATCH(request, { params: Promise.resolve({ id: 'doubt-1' }) });
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.error).toBe('Invalid studentSatisfaction');
  });

  it('resolves doubt successfully', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    // First call: verify ownership
    const existingQueryBuilder = mockSupabase.__getQueryForTable('teaching_doubts', 0);
    existingQueryBuilder.mockResolvedValue({
      data: {
        id: 'doubt-1',
        user_id: 'test-user-id',
        teaching_session_id: 'session-1',
        doubt_text: 'What is a variable?',
        doubt_type: 'clarification',
        context_concept: 'variables',
        status: 'in_progress',
      },
      error: null,
    });

    // Second call: update
    const updateQueryBuilder = mockSupabase.__getQueryForTable('teaching_doubts', 1);
    updateQueryBuilder.mockResolvedValue({
      data: {
        id: 'doubt-1',
        user_id: 'test-user-id',
        teaching_session_id: 'session-1',
        doubt_text: 'What is a variable?',
        doubt_type: 'clarification',
        context_concept: 'variables',
        status: 'resolved',
        resolution_explanation: 'A variable is a named storage location in memory...',
        resolution_activities: ['activity-1'],
        resolution_artifacts: ['artifact-1'],
        student_satisfaction: 'satisfied',
        raised_at: '2024-01-01T00:00:00Z',
        resolved_at: '2024-01-01T01:00:00Z',
        time_to_resolve: '3600000',
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T01:00:00Z',
      },
      error: null,
    });

    const request = createMockRequest('PATCH', {
      resolutionExplanation: 'A variable is a named storage location in memory...',
      resolutionActivities: ['activity-1'],
      resolutionArtifacts: ['artifact-1'],
      studentSatisfaction: 'satisfied',
    });
    const response = await PATCH(request, { params: Promise.resolve({ id: 'doubt-1' }) });
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.doubt.status).toBe('resolved');
    expect(json.doubt.student_satisfaction).toBe('satisfied');
  });
});