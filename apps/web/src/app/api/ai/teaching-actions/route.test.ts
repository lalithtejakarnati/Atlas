/**
 * Phase 13: Teaching Actions API
 * Unit tests for POST /api/ai/teaching-actions
 */

vi.mock('@/lib/server/supabase-server', () => ({
  createServerClient: vi.fn(),
}));

import { describe, it, expect, vi, beforeEach } from 'vitest';

import { createServerClient } from '@/lib/server/supabase-server';
import { createMockSupabaseClient, createMockRequest } from '@/test/api-helpers';

import { POST } from './route';

describe('POST /api/ai/teaching-actions', () => {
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

    const request = createMockRequest('POST', { sessionId: 'session-1', currentConcept: 'loops', sessionType: 'lesson_teaching' });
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

    const request = createMockRequest('POST', { currentConcept: 'loops', sessionType: 'lesson_teaching' });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.error).toBe('sessionId is required');
  });

  it('returns 400 when currentConcept missing', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const request = createMockRequest('POST', { sessionId: 'session-1', sessionType: 'lesson_teaching' });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.error).toBe('currentConcept is required');
  });

  it('returns 400 when sessionType missing', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const request = createMockRequest('POST', { sessionId: 'session-1', currentConcept: 'loops' });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.error).toBe('sessionType is required');
  });

  it('returns 400 for invalid sessionType', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const request = createMockRequest('POST', { sessionId: 'session-1', currentConcept: 'loops', sessionType: 'invalid' });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.error).toBe('Invalid sessionType');
  });

  it('returns 404 when session not found', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const sessionQueryBuilder = mockSupabase.__getQueryForTable('teaching_sessions');
    sessionQueryBuilder.mockResolvedValue({ data: null, error: { message: 'Not found' } });

    const request = createMockRequest('POST', { sessionId: 'nonexistent', currentConcept: 'loops', sessionType: 'lesson_teaching' });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(404);
    expect(json.error).toBe('Teaching session not found or access denied');
  });

  it('returns next teaching action for lesson teaching', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const sessionQueryBuilder = mockSupabase.__getQueryForTable('teaching_sessions', 0);
    sessionQueryBuilder.mockResolvedValue({
      data: {
        id: 'session-1',
        user_id: 'test-user-id',
        conversation_id: 'conv-1',
        session_type: 'lesson_teaching',
        status: 'active',
        lesson_id: 'lesson-1',
        exercise_id: null,
        project_id: null,
        learning_objective: 'Learn loops',
        current_concept: 'for loops',
        concepts_covered: ['variables'],
        difficulty_adjustment: 0,
        pace_adjustment: 'normal',
        metadata: {},
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z',
      },
      error: null,
    });

    const adaptationQueryBuilder = mockSupabase.__getQueryForTable('teaching_adaptations', 0);
    adaptationQueryBuilder.mockResolvedValue({
      data: {
        id: 'adapt-1',
        user_id: 'test-user-id',
        concept_key: 'for loops',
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

    const strategyQueryBuilder = mockSupabase.__getQueryForTable('teaching_strategies', 0);
    strategyQueryBuilder.mockResolvedValue({
      data: [
        { id: 'strat-1', name: 'introduce_concept', description: 'Introduce new concept', category: 'explain', required_modalities: ['text'], applicable_modes: ['teaching', 'review'], default_parameters: {}, created_at: '2024-01-01T00:00:00Z', updated_at: '2024-01-01T00:00:00Z' },
        { id: 'strat-2', name: 'explain_fundamentals', description: 'Explain fundamentals', category: 'explain', required_modalities: ['text'], applicable_modes: ['teaching', 'review'], default_parameters: {}, created_at: '2024-01-01T00:00:00Z', updated_at: '2024-01-01T00:00:00Z' },
      ],
      error: null,
    });

    const request = createMockRequest('POST', { sessionId: 'session-1', currentConcept: 'for loops', sessionType: 'lesson_teaching' });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.nextAction).toBeDefined();
    expect(json.nextAction.activityType).toBe('explain_fundamentals');
    expect(json.nextAction.concept).toBe('for loops');
  });

  it('returns doubt handling action for doubt_resolution session', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const sessionQueryBuilder = mockSupabase.__getQueryForTable('teaching_sessions', 0);
    sessionQueryBuilder.mockResolvedValue({
      data: {
        id: 'session-1',
        user_id: 'test-user-id',
        session_type: 'doubt_resolution',
        concepts_covered: ['loops'],
      },
      error: null,
    });

    const adaptationQueryBuilder = mockSupabase.__getQueryForTable('teaching_adaptations', 0);
    adaptationQueryBuilder.mockResolvedValue({
      data: {
        id: 'adapt-1',
        concept_key: 'loops',
        visual_preference: 'enabled',
      },
      error: null,
    });

    const strategyQueryBuilder = mockSupabase.__getQueryForTable('teaching_strategies', 0);
    strategyQueryBuilder.mockResolvedValue({
      data: [
        { id: 'strat-1', name: 'handle_doubt', applicable_modes: ['doubt'], default_parameters: {} },
      ],
      error: null,
    });

    const request = createMockRequest('POST', { sessionId: 'session-1', currentConcept: 'loops', sessionType: 'doubt_resolution' });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.nextAction.activityType).toBe('handle_doubt');
  });

  it('returns practice action for practice_guidance session', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const sessionQueryBuilder = mockSupabase.__getQueryForTable('teaching_sessions', 0);
    sessionQueryBuilder.mockResolvedValue({
      data: {
        id: 'session-1',
        user_id: 'test-user-id',
        session_type: 'practice_guidance',
        concepts_covered: ['loops'],
      },
      error: null,
    });

    const adaptationQueryBuilder = mockSupabase.__getQueryForTable('teaching_adaptations', 0);
    adaptationQueryBuilder.mockResolvedValue({
      data: {
        id: 'adapt-1',
        concept_key: 'loops',
      },
      error: null,
    });

    const strategyQueryBuilder = mockSupabase.__getQueryForTable('teaching_strategies', 0);
    strategyQueryBuilder.mockResolvedValue({
      data: [
        { id: 'strat-1', name: 'provide_exercise', applicable_modes: ['practice'], default_parameters: {} },
      ],
      error: null,
    });

    const request = createMockRequest('POST', { sessionId: 'session-1', currentConcept: 'loops', sessionType: 'practice_guidance' });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.nextAction.activityType).toBe('provide_exercise');
  });

  it('returns check_understanding for revisited concept', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const sessionQueryBuilder = mockSupabase.__getQueryForTable('teaching_sessions', 0);
    sessionQueryBuilder.mockResolvedValue({
      data: {
        id: 'session-1',
        user_id: 'test-user-id',
        session_type: 'lesson_teaching',
        concepts_covered: ['loops', 'variables'],
      },
      error: null,
    });

    const adaptationQueryBuilder = mockSupabase.__getQueryForTable('teaching_adaptations', 0);
    adaptationQueryBuilder.mockResolvedValue({
      data: {
        id: 'adapt-1',
        concept_key: 'loops',
        explanation_depth: 'balanced',
      },
      error: null,
    });

    const strategyQueryBuilder = mockSupabase.__getQueryForTable('teaching_strategies', 0);
    strategyQueryBuilder.mockResolvedValue({
      data: [
        { id: 'strat-1', name: 'check_understanding', applicable_modes: ['teaching'], default_parameters: {} },
        { id: 'strat-2', name: 'explain_fundamentals', applicable_modes: ['teaching'], default_parameters: {} },
      ],
      error: null,
    });

    const request = createMockRequest('POST', { sessionId: 'session-1', currentConcept: 'loops', sessionType: 'lesson_teaching' });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.nextAction.activityType).toBe('check_understanding');
  });
});