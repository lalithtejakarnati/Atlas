/**
 * Phase 8: Projects & Portfolio
 * API integration tests for PATCH /api/portfolio/visibility
 */

vi.mock('@/lib/server/supabase-server', () => ({
  createServerClient: vi.fn(),
}));

import { describe, it, expect, vi, beforeEach } from 'vitest';

import { createServerClient } from '@/lib/server/supabase-server';
import { createMockSupabaseClient, createMockRequest } from '@/test/api-helpers';

import { PATCH } from './route';

describe('PATCH /api/portfolio/visibility', () => {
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

    const request = createMockRequest('PATCH', { visibility: 'public' });
    const response = await PATCH(request);
    const json = await response.json();

    expect(response.status).toBe(401);
    expect(json.error).toBe('Unauthorized');
  });

  it('returns 400 when visibility missing', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const request = createMockRequest('PATCH', {});
    const response = await PATCH(request);
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.error).toBe('Invalid visibility value');
  });

  it('returns 400 when visibility invalid', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const request = createMockRequest('PATCH', { visibility: 'invalid' });
    const response = await PATCH(request);
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.error).toBe('Invalid visibility value');
  });

  it('updates learning preferences successfully', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    // Call 0: learning_preferences - upsert
    const lpQueryBuilder = mockSupabase.__getQueryForTable('learning_preferences', 0);
    lpQueryBuilder.mockResolvedValue({
      data: { user_id: 'test-user-id', portfolio_visibility: 'public' },
      error: null,
    });

    const request = createMockRequest('PATCH', { visibility: 'public' });
    const response = await PATCH(request);
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.portfolioVisibility).toBe('public');
  });

  it('returns 500 on database error', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const lpQueryBuilder = mockSupabase.__getQueryForTable('learning_preferences', 0);
    lpQueryBuilder.mockResolvedValue({
      data: null,
      error: { message: 'DB error' },
    });

    const request = createMockRequest('PATCH', { visibility: 'public' });
    const response = await PATCH(request);
    const json = await response.json();

    expect(response.status).toBe(500);
    expect(json.error).toBe('Failed to update visibility');
  });
});