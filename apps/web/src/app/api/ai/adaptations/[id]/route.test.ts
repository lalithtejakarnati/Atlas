/**
 * Phase 13: Teaching Adaptation Detail API
 * Unit tests for GET/PATCH/DELETE /api/ai/adaptations/[id]
 */

vi.mock('@/lib/server/supabase-server', () => ({
  createServerClient: vi.fn(),
}));

import { describe, it, expect, vi, beforeEach } from 'vitest';

import { createServerClient } from '@/lib/server/supabase-server';
import { createMockSupabaseClient, createMockRequest } from '@/test/api-helpers';

import { GET, PATCH, DELETE } from './route';

describe('GET /api/ai/adaptations/[id]', () => {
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
    const response = await GET(request, { params: Promise.resolve({ id: 'adapt-1' }) });
    const json = await response.json();

    expect(response.status).toBe(401);
    expect(json.error).toBe('Unauthorized');
  });

  it('returns 404 when adaptation not found', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const queryBuilder = mockSupabase.__getQueryForTable('teaching_adaptations');
    queryBuilder.mockResolvedValue({ data: null, error: { code: 'PGRST116', message: 'Not found' } });

    const request = createMockRequest('GET');
    const response = await GET(request, { params: Promise.resolve({ id: 'nonexistent' }) });
    const json = await response.json();

    expect(response.status).toBe(404);
    expect(json.error).toBe('Adaptation not found');
  });

  it('returns adaptation when found', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const queryBuilder = mockSupabase.__getQueryForTable('teaching_adaptations');
    queryBuilder.mockResolvedValue({
      data: {
        id: 'adapt-1',
        user_id: 'test-user-id',
        concept_key: 'loops',
        subject_domain: 'programming',
        explanation_depth: 'balanced',
        vocabulary_level: 'intermediate',
        preferred_pace: 'normal',
        step_granularity: 'medium',
        example_type_preference: 'mixed',
        example_count: 2,
        practice_difficulty: 'adaptive',
        practice_type_preference: 'mixed',
        hint_frequency: 'balanced',
        visual_preference: 'enabled',
        diagram_complexity: 'medium',
        guidance_style: 'socratic',
        check_understanding_frequency: 'regular',
        confidence_score: 0.5,
        evidence_count: 0,
        last_updated: '2024-01-01T00:00:00Z',
        created_at: '2024-01-01T00:00:00Z',
      },
      error: null,
    });

    const request = createMockRequest('GET');
    const response = await GET(request, { params: Promise.resolve({ id: 'adapt-1' }) });
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.adaptation.id).toBe('adapt-1');
    expect(json.adaptation.concept_key).toBe('loops');
  });
});

describe('PATCH /api/ai/adaptations/[id]', () => {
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

    const request = createMockRequest('PATCH', { explanationDepth: 'deep' });
    const response = await PATCH(request, { params: Promise.resolve({ id: 'adapt-1' }) });
    const json = await response.json();

    expect(response.status).toBe(401);
    expect(json.error).toBe('Unauthorized');
  });

  it('returns 404 when adaptation not found', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const queryBuilder = mockSupabase.__getQueryForTable('teaching_adaptations');
    queryBuilder.mockResolvedValue({ data: null, error: { code: 'PGRST116', message: 'Not found' } });

    const request = createMockRequest('PATCH', { explanationDepth: 'deep' });
    const response = await PATCH(request, { params: Promise.resolve({ id: 'nonexistent' }) });
    const json = await response.json();

    expect(response.status).toBe(404);
    expect(json.error).toBe('Adaptation not found');
  });

  it('returns 400 for invalid explanationDepth', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const existingQueryBuilder = mockSupabase.__getQueryForTable('teaching_adaptations', 0);
    existingQueryBuilder.mockResolvedValue({
      data: { id: 'adapt-1', user_id: 'test-user-id', concept_key: 'loops', subject_domain: 'programming' },
      error: null,
    });

    const request = createMockRequest('PATCH', { explanationDepth: 'invalid' });
    const response = await PATCH(request, { params: Promise.resolve({ id: 'adapt-1' }) });
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.error).toBe('Invalid explanationDepth');
  });

  it('updates adaptation successfully', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    // First call: verify ownership
    const existingQueryBuilder = mockSupabase.__getQueryForTable('teaching_adaptations', 0);
    existingQueryBuilder.mockResolvedValue({
      data: {
        id: 'adapt-1',
        user_id: 'test-user-id',
        concept_key: 'loops',
        subject_domain: 'programming',
        explanation_depth: 'overview',
        vocabulary_level: 'beginner',
        preferred_pace: 'slower',
        step_granularity: 'fine',
        example_type_preference: 'code',
        example_count: 1,
        practice_difficulty: 'easier',
        practice_type_preference: 'guided',
        hint_frequency: 'frequent',
        visual_preference: 'disabled',
        diagram_complexity: 'simple',
        guidance_style: 'directive',
        check_understanding_frequency: 'frequent',
        confidence_score: 0.3,
        evidence_count: 1,
        last_updated: '2024-01-01T00:00:00Z',
        created_at: '2024-01-01T00:00:00Z',
      },
      error: null,
    });

    // Second call: upsert
    const upsertQueryBuilder = mockSupabase.__getQueryForTable('teaching_adaptations', 1);
    upsertQueryBuilder.mockResolvedValue({
      data: {
        id: 'adapt-1',
        user_id: 'test-user-id',
        concept_key: 'loops',
        subject_domain: 'programming',
        explanation_depth: 'deep',
        vocabulary_level: 'advanced',
        preferred_pace: 'faster',
        step_granularity: 'coarse',
        example_type_preference: 'visual',
        example_count: 3,
        practice_difficulty: 'harder',
        practice_type_preference: 'debugging',
        hint_frequency: 'minimal',
        visual_preference: 'interactive_only',
        diagram_complexity: 'complex',
        guidance_style: 'discovery',
        check_understanding_frequency: 'rare',
        confidence_score: 0.8,
        evidence_count: 2,
        last_updated: '2024-01-02T00:00:00Z',
        created_at: '2024-01-01T00:00:00Z',
      },
      error: null,
    });

    const request = createMockRequest('PATCH', {
      explanationDepth: 'deep',
      vocabularyLevel: 'advanced',
      preferredPace: 'faster',
    });
    const response = await PATCH(request, { params: Promise.resolve({ id: 'adapt-1' }) });
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.adaptation.explanation_depth).toBe('deep');
    expect(json.adaptation.vocabulary_level).toBe('advanced');
    expect(json.adaptation.preferred_pace).toBe('faster');
    expect(json.adaptation.evidence_count).toBe(2);
  });
});

describe('DELETE /api/ai/adaptations/[id]', () => {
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

    const request = createMockRequest('DELETE');
    const response = await DELETE(request, { params: Promise.resolve({ id: 'adapt-1' }) });
    const json = await response.json();

    expect(response.status).toBe(401);
    expect(json.error).toBe('Unauthorized');
  });

  it('returns 404 when adaptation not found', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const queryBuilder = mockSupabase.__getQueryForTable('teaching_adaptations');
    queryBuilder.mockResolvedValue({ data: null, error: { code: 'PGRST116', message: 'Not found' } });

    const request = createMockRequest('DELETE');
    const response = await DELETE(request, { params: Promise.resolve({ id: 'nonexistent' }) });
    const json = await response.json();

    expect(response.status).toBe(404);
    expect(json.error).toBe('Adaptation not found');
  });

  it('deletes adaptation successfully', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const queryBuilder = mockSupabase.__getQueryForTable('teaching_adaptations');
    queryBuilder.mockResolvedValue({
      data: {
        id: 'adapt-1',
        user_id: 'test-user-id',
        concept_key: 'loops',
        subject_domain: 'programming',
      },
      error: null,
    });

    const request = createMockRequest('DELETE');
    const response = await DELETE(request, { params: Promise.resolve({ id: 'adapt-1' }) });
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.deleted.id).toBe('adapt-1');
  });
});