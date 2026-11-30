/**
 * Phase 13: Teaching Doubts API
 * Unit tests for GET/POST /api/ai/doubts
 */

vi.mock('@/lib/server/supabase-server', () => ({
  createServerClient: vi.fn(),
}));

import { describe, it, expect, vi, beforeEach } from 'vitest';

import { createServerClient } from '@/lib/server/supabase-server';
import { createMockSupabaseClient, createMockRequest } from '@/test/api-helpers';

import { GET, POST } from './route';

describe('GET /api/ai/doubts', () => {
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
    const response = await GET(request);
    const json = await response.json();

    expect(response.status).toBe(401);
    expect(json.error).toBe('Unauthorized');
  });

  it('returns user doubts', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const queryBuilder = mockSupabase.__getQueryForTable('teaching_doubts');
    queryBuilder.mockResolvedValue({
      data: [
        {
          id: 'doubt-1',
          user_id: 'test-user-id',
          teaching_session_id: 'session-1',
          doubt_text: 'What is a variable?',
          doubt_type: 'clarification',
          context_concept: 'variables',
          context_lesson_id: null,
          context_exercise_id: null,
          status: 'open',
          resolution_explanation: null,
          resolution_activities: [],
          resolution_artifacts: [],
          student_satisfaction: null,
          raised_at: '2024-01-01T00:00:00Z',
          resolved_at: null,
          time_to_resolve: null,
          created_at: '2024-01-01T00:00:00Z',
          updated_at: '2024-01-01T00:00:00Z',
        },
      ],
      error: null,
    });

    const request = createMockRequest('GET');
    const response = await GET(request);
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.doubts).toHaveLength(1);
    expect(json.doubts[0].doubt_text).toBe('What is a variable?');
  });

  it('filters by status when provided', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const queryBuilder = mockSupabase.__getQueryForTable('teaching_doubts');
    queryBuilder.mockResolvedValue({ data: [], error: null });

    const request = createMockRequest('GET', undefined, { status: 'open' });
    await GET(request);

    const eqCalls = queryBuilder.eq.mock.calls;
    expect(eqCalls.some(call => call[0] === 'status' && call[1] === 'open')).toBe(true);
  });

  it('filters by session_id when provided', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const queryBuilder = mockSupabase.__getQueryForTable('teaching_doubts');
    queryBuilder.mockResolvedValue({ data: [], error: null });

    const request = createMockRequest('GET', undefined, { session_id: 'session-1' });
    await GET(request);

    const eqCalls = queryBuilder.eq.mock.calls;
    expect(eqCalls.some(call => call[0] === 'teaching_session_id' && call[1] === 'session-1')).toBe(true);
  });

  it('applies pagination', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const queryBuilder = mockSupabase.__getQueryForTable('teaching_doubts');
    queryBuilder.mockResolvedValue({ data: [], error: null });

    const request = createMockRequest('GET', undefined, { limit: '10', offset: '20' });
    await GET(request);

    expect(queryBuilder.range).toHaveBeenCalledWith(20, 29);
  });
});

describe('POST /api/ai/doubts', () => {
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

    const request = createMockRequest('POST', { doubtText: 'What is a variable?' });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(401);
    expect(json.error).toBe('Unauthorized');
  });

  it('returns 400 when doubtText missing', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const request = createMockRequest('POST', {});
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.error).toBe('doubtText is required');
  });

  it('returns 400 for invalid doubtType', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const request = createMockRequest('POST', {
      doubtText: 'What is a variable?',
      doubtType: 'invalid',
    });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.error).toBe('Invalid doubtType');
  });

  it('returns 404 when session not found', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const sessionQueryBuilder = mockSupabase.__getQueryForTable('teaching_sessions');
    sessionQueryBuilder.mockResolvedValue({ data: null, error: { message: 'Not found' } });

    const request = createMockRequest('POST', {
      doubtText: 'What is a variable?',
      teachingSessionId: 'nonexistent',
    });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(404);
    expect(json.error).toBe('Teaching session not found or access denied');
  });

  it('creates doubt successfully', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const insertQueryBuilder = mockSupabase.__getQueryForTable('teaching_doubts');
    insertQueryBuilder.mockResolvedValue({
      data: {
        id: 'doubt-new',
        user_id: 'test-user-id',
        teaching_session_id: 'session-1',
        doubt_text: 'What is a variable?',
        doubt_type: 'clarification',
        context_concept: 'variables',
        context_lesson_id: null,
        context_exercise_id: null,
        status: 'open',
        resolution_explanation: null,
        resolution_activities: [],
        resolution_artifacts: [],
        student_satisfaction: null,
        raised_at: '2024-01-01T00:00:00Z',
        resolved_at: null,
        time_to_resolve: null,
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z',
      },
      error: null,
    });

    const request = createMockRequest('POST', {
      doubtText: 'What is a variable?',
      doubtType: 'clarification',
      contextConcept: 'variables',
    });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(201);
    expect(json.doubt.doubt_text).toBe('What is a variable?');
    expect(json.doubt.doubt_type).toBe('clarification');
    expect(json.doubt.context_concept).toBe('variables');
  });
});