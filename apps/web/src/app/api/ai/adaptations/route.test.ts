/**
 * Phase 13: Teaching Adaptations API
 * Unit tests for GET/POST /api/ai/adaptations
 */

vi.mock('@/lib/server/supabase-server', () => ({
  createServerClient: vi.fn(),
}));

import { describe, it, expect, vi, beforeEach } from 'vitest';

import { createServerClient } from '@/lib/server/supabase-server';
import { createMockSupabaseClient, createMockRequest } from '@/test/api-helpers';

import { GET, POST } from './route';

describe('GET /api/ai/adaptations', () => {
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

  it('returns user adaptations', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const queryBuilder = mockSupabase.__getQueryForTable('teaching_adaptations');
    queryBuilder.mockResolvedValue({
      data: [
        {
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
      ],
      error: null,
    });

    const request = createMockRequest('GET');
    const response = await GET(request);
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.adaptations).toHaveLength(1);
    expect(json.adaptations[0].concept_key).toBe('loops');
  });

  it('filters by concept_key when provided', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const queryBuilder = mockSupabase.__getQueryForTable('teaching_adaptations');
    queryBuilder.mockResolvedValue({ data: [], error: null });

    const request = createMockRequest('GET', undefined, { concept_key: 'recursion' });
    await GET(request);

    const eqCalls = queryBuilder.eq.mock.calls;
    expect(eqCalls.some(call => call[0] === 'concept_key' && call[1] === 'recursion')).toBe(true);
  });

  it('filters by subject_domain when provided', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const queryBuilder = mockSupabase.__getQueryForTable('teaching_adaptations');
    queryBuilder.mockResolvedValue({ data: [], error: null });

    const request = createMockRequest('GET', undefined, { subject_domain: 'math' });
    await GET(request);

    const eqCalls = queryBuilder.eq.mock.calls;
    expect(eqCalls.some(call => call[0] === 'subject_domain' && call[1] === 'math')).toBe(true);
  });

  it('applies pagination', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const queryBuilder = mockSupabase.__getQueryForTable('teaching_adaptations');
    queryBuilder.mockResolvedValue({ data: [], error: null });

    const request = createMockRequest('GET', undefined, { limit: '10', offset: '20' });
    await GET(request);

    expect(queryBuilder.range).toHaveBeenCalledWith(20, 29);
  });
});

describe('POST /api/ai/adaptations', () => {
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

    const request = createMockRequest('POST', { conceptKey: 'loops', subjectDomain: 'programming' });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(401);
    expect(json.error).toBe('Unauthorized');
  });

  it('returns 400 when conceptKey missing', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const request = createMockRequest('POST', { subjectDomain: 'programming' });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.error).toBe('conceptKey is required');
  });

  it('returns 400 when subjectDomain missing', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const request = createMockRequest('POST', { conceptKey: 'loops' });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.error).toBe('subjectDomain is required');
  });

  it('returns 400 for invalid explanationDepth', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const request = createMockRequest('POST', {
      conceptKey: 'loops',
      subjectDomain: 'programming',
      explanationDepth: 'invalid',
    });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.error).toBe('Invalid explanationDepth');
  });

  it('returns 400 for invalid vocabularyLevel', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const request = createMockRequest('POST', {
      conceptKey: 'loops',
      subjectDomain: 'programming',
      vocabularyLevel: 'expert',
    });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.error).toBe('Invalid vocabularyLevel');
  });

  it('returns 400 for invalid preferredPace', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const request = createMockRequest('POST', {
      conceptKey: 'loops',
      subjectDomain: 'programming',
      preferredPace: 'fastest',
    });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.error).toBe('Invalid preferredPace');
  });

  it('returns 400 for invalid stepGranularity', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const request = createMockRequest('POST', {
      conceptKey: 'loops',
      subjectDomain: 'programming',
      stepGranularity: 'superfine',
    });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.error).toBe('Invalid stepGranularity');
  });

  it('creates adaptation successfully', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    // First call: check existing adaptation
    const existingQueryBuilder = mockSupabase.__getQueryForTable('teaching_adaptations', 0);
    existingQueryBuilder.mockResolvedValue({ data: null, error: { code: 'PGRST116', message: 'Not found' } });

    // Second call: upsert
    const upsertQueryBuilder = mockSupabase.__getQueryForTable('teaching_adaptations', 1);
    upsertQueryBuilder.mockResolvedValue({
      data: {
        id: 'adapt-new',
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
        evidence_count: 1,
        last_updated: '2024-01-01T00:00:00Z',
        created_at: '2024-01-01T00:00:00Z',
      },
      error: null,
    });

    const request = createMockRequest('POST', {
      conceptKey: 'loops',
      subjectDomain: 'programming',
    });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(201);
    expect(json.adaptation.concept_key).toBe('loops');
    expect(json.adaptation.subject_domain).toBe('programming');
  });

  it('updates existing adaptation', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    // First call: check existing adaptation (found)
    const existingQueryBuilder = mockSupabase.__getQueryForTable('teaching_adaptations', 0);
    existingQueryBuilder.mockResolvedValue({
      data: {
        id: 'adapt-existing',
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
        evidence_count: 2,
        last_updated: '2024-01-01T00:00:00Z',
        created_at: '2024-01-01T00:00:00Z',
      },
      error: null,
    });

    // Second call: upsert
    const upsertQueryBuilder = mockSupabase.__getQueryForTable('teaching_adaptations', 1);
    upsertQueryBuilder.mockResolvedValue({
      data: {
        id: 'adapt-existing',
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
        evidence_count: 3,
        last_updated: '2024-01-02T00:00:00Z',
        created_at: '2024-01-01T00:00:00Z',
      },
      error: null,
    });

    const request = createMockRequest('POST', {
      conceptKey: 'loops',
      subjectDomain: 'programming',
      explanationDepth: 'deep',
      vocabularyLevel: 'advanced',
      preferredPace: 'faster',
    });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(201);
    expect(json.adaptation.explanation_depth).toBe('deep');
    expect(json.adaptation.vocabulary_level).toBe('advanced');
    expect(json.adaptation.preferred_pace).toBe('faster');
    expect(json.adaptation.evidence_count).toBe(3);
  });
});