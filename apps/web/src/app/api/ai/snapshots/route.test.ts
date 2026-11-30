/**
 * Phase 13: Teaching Session Snapshots API
 * Unit tests for GET/POST /api/ai/snapshots
 */

vi.mock('@/lib/server/supabase-server', () => ({
  createServerClient: vi.fn(),
}));

import { describe, it, expect, vi, beforeEach } from 'vitest';

import { createServerClient } from '@/lib/server/supabase-server';
import { createMockSupabaseClient, createMockRequest } from '@/test/api-helpers';

import { GET, POST } from './route';

describe('GET /api/ai/snapshots', () => {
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

  it('returns user snapshots', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const queryBuilder = mockSupabase.__getQueryForTable('teaching_session_snapshots');
    queryBuilder.mockResolvedValue({
      data: [
        {
          id: 'snapshot-1',
          session_id: 'session-1',
          user_id: 'test-user-id',
          snapshot_type: 'manual',
          created_at: '2024-01-01T00:00:00Z',
        },
      ],
      error: null,
    });

    const request = createMockRequest('GET');
    const response = await GET(request);
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.snapshots).toHaveLength(1);
    expect(json.snapshots[0].id).toBe('snapshot-1');
  });

  it('filters by session_id when provided', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const queryBuilder = mockSupabase.__getQueryForTable('teaching_session_snapshots');
    queryBuilder.mockResolvedValue({ data: [], error: null });

    const request = createMockRequest('GET', undefined, { session_id: 'session-1' });
    await GET(request);

    const eqCalls = queryBuilder.eq.mock.calls;
    expect(eqCalls.some(call => call[0] === 'session_id' && call[1] === 'session-1')).toBe(true);
  });

  it('filters by snapshot_type when provided', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const queryBuilder = mockSupabase.__getQueryForTable('teaching_session_snapshots');
    queryBuilder.mockResolvedValue({ data: [], error: null });

    const request = createMockRequest('GET', undefined, { snapshot_type: 'auto' });
    await GET(request);

    const eqCalls = queryBuilder.eq.mock.calls;
    expect(eqCalls.some(call => call[0] === 'snapshot_type' && call[1] === 'auto')).toBe(true);
  });

  it('applies pagination', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const queryBuilder = mockSupabase.__getQueryForTable('teaching_session_snapshots');
    queryBuilder.mockResolvedValue({ data: [], error: null });

    const request = createMockRequest('GET', undefined, { limit: '10', offset: '20' });
    await GET(request);

    expect(queryBuilder.range).toHaveBeenCalledWith(20, 29);
  });
});

describe('POST /api/ai/snapshots', () => {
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

    const request = createMockRequest('POST', { sessionId: 'session-1' });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(401);
    expect(json.error).toBe('Unauthorized');
  });

  it('returns 400 when sessionId missing', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const request = createMockRequest('POST', {});
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.error).toBe('sessionId is required');
  });

  it('returns 404 when session not found', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const sessionQueryBuilder = mockSupabase.__getQueryForTable('teaching_sessions');
    sessionQueryBuilder.mockResolvedValue({ data: null, error: { message: 'Not found' } });

    const request = createMockRequest('POST', { sessionId: 'nonexistent' });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(404);
    expect(json.error).toBe('Teaching session not found or access denied');
  });

  it('returns 400 for invalid snapshotType', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const sessionQueryBuilder = mockSupabase.__getQueryForTable('teaching_sessions');
    sessionQueryBuilder.mockResolvedValue({
      data: { id: 'session-1', user_id: 'test-user-id' },
      error: null,
    });

    const request = createMockRequest('POST', { sessionId: 'session-1', snapshotType: 'invalid' });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.error).toBe('Invalid snapshotType');
  });

  it('creates snapshot successfully', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const sessionQueryBuilder = mockSupabase.__getQueryForTable('teaching_sessions');
    sessionQueryBuilder.mockResolvedValue({
      data: { id: 'session-1', user_id: 'test-user-id' },
      error: null,
    });

    const insertQueryBuilder = mockSupabase.__getQueryForTable('teaching_session_snapshots');
    insertQueryBuilder.mockResolvedValue({
      data: {
        id: 'snapshot-new',
        session_id: 'session-1',
        user_id: 'test-user-id',
        snapshot_type: 'manual',
        session_state: {},
        activities_state: {},
        artifacts_state: {},
        practice_state: {},
        adaptation_state: {},
        memory_state: {},
        created_at: '2024-01-01T00:00:00Z',
      },
      error: null,
    });

    const request = createMockRequest('POST', { sessionId: 'session-1', snapshotType: 'manual' });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(201);
    expect(json.snapshot.id).toBe('snapshot-new');
    expect(json.snapshot.snapshot_type).toBe('manual');
  });
});