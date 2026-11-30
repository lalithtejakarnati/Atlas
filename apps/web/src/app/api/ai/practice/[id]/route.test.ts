/**
 * Phase 13: Practice Instance Detail API
 * Unit tests for GET/POST /api/ai/practice/[id]
 */

vi.mock('@/lib/server/supabase-server', () => ({
  createServerClient: vi.fn(),
}));

import { describe, it, expect, vi, beforeEach } from 'vitest';

import { createServerClient } from '@/lib/server/supabase-server';
import { createMockSupabaseClient, createMockRequest } from '@/test/api-helpers';

import { GET, POST } from './route';

describe('GET /api/ai/practice/[id]', () => {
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
    const response = await GET(request, { params: Promise.resolve({ id: 'practice-1' }) });
    const json = await response.json();

    expect(response.status).toBe(401);
    expect(json.error).toBe('Unauthorized');
  });

  it('returns 404 when practice not found', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const queryBuilder = mockSupabase.__getQueryForTable('practice_instances');
    queryBuilder.mockResolvedValue({ data: null, error: { code: 'PGRST116', message: 'Not found' } });

    const request = createMockRequest('GET');
    const response = await GET(request, { params: Promise.resolve({ id: 'nonexistent' }) });
    const json = await response.json();

    expect(response.status).toBe(404);
    expect(json.error).toBe('Practice instance not found');
  });

  it('returns practice with template', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const practiceQueryBuilder = mockSupabase.__getQueryForTable('practice_instances', 0);
    practiceQueryBuilder.mockResolvedValue({
      data: {
        id: 'practice-1',
        user_id: 'test-user-id',
        template_id: 'template-1',
        teaching_session_id: 'session-1',
        prompt: 'Write a for loop',
        starter_code: 'for (let i = 1; i <= 5; i++) {}',
        expected_solution: 'for (let i = 1; i <= 5; i++) { console.log(i); }',
        validation_config: { keyElements: ['for', 'console.log'] },
        status: 'pending',
        student_response: null,
        validation_result: null,
        score: null,
        feedback: null,
        difficulty_adjustment: 0,
        adapted_for: [],
        started_at: null,
        completed_at: null,
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z',
      },
      error: null,
    });

    const templateQueryBuilder = mockSupabase.__getQueryForTable('practice_templates', 0);
    templateQueryBuilder.mockResolvedValue({
      data: {
        id: 'template-1',
        name: 'Loop Practice',
        practice_type: 'guided_exercise',
        subject_domain: 'programming',
        concepts: ['loops'],
        difficulty: 'beginner',
        estimated_minutes: 10,
        template_data: { prompt: 'Write a for loop', starter_code: 'for...', solution: '...', hints: [] },
        validation_spec: { keyElements: ['for'] },
        min_competency_score: 0,
        max_competency_score: 100,
        prerequisite_concepts: [],
        is_built_in: true,
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z',
      },
      error: null,
    });

    const request = createMockRequest('GET');
    const response = await GET(request, { params: Promise.resolve({ id: 'practice-1' }) });
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.practice.id).toBe('practice-1');
    expect(json.template.name).toBe('Loop Practice');
  });
});

describe('POST /api/ai/practice/[id]', () => {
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

    const request = createMockRequest('POST', { studentResponse: 'for (let i=1; i<=5; i++) console.log(i)' });
    const response = await POST(request, { params: Promise.resolve({ id: 'practice-1' }) });
    const json = await response.json();

    expect(response.status).toBe(401);
    expect(json.error).toBe('Unauthorized');
  });

  it('returns 400 when studentResponse missing', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const request = createMockRequest('POST', {});
    const response = await POST(request, { params: Promise.resolve({ id: 'practice-1' }) });
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.error).toBe('studentResponse is required');
  });

  it('returns 404 when practice not found', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const queryBuilder = mockSupabase.__getQueryForTable('practice_instances');
    queryBuilder.mockResolvedValue({ data: null, error: { code: 'PGRST116', message: 'Not found' } });

    const request = createMockRequest('POST', { studentResponse: 'test' });
    const response = await POST(request, { params: Promise.resolve({ id: 'nonexistent' }) });
    const json = await response.json();

    expect(response.status).toBe(404);
    expect(json.error).toBe('Practice instance not found');
  });

  it('returns 400 when practice already completed', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const existingQueryBuilder = mockSupabase.__getQueryForTable('practice_instances', 0);
    existingQueryBuilder.mockResolvedValue({
      data: {
        id: 'practice-1',
        user_id: 'test-user-id',
        status: 'completed',
      },
      error: null,
    });

    const request = createMockRequest('POST', { studentResponse: 'test' });
    const response = await POST(request, { params: Promise.resolve({ id: 'practice-1' }) });
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.error).toBe('Practice already submitted');
  });

  it('validates code completion practice successfully', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const existingQueryBuilder = mockSupabase.__getQueryForTable('practice_instances', 0);
    existingQueryBuilder.mockResolvedValue({
      data: {
        id: 'practice-1',
        user_id: 'test-user-id',
        template_id: 'template-1',
        teaching_session_id: 'session-1',
        prompt: 'Write a for loop',
        starter_code: 'for (let i = 1; i <= 5; i++) {}',
        expected_solution: 'for (let i = 1; i <= 5; i++) { console.log(i); }',
        validation_config: { keyElements: ['for', 'i <= 5', 'console.log'] },
        status: 'pending',
        student_response: null,
        validation_result: null,
        score: null,
        feedback: null,
        difficulty_adjustment: 0,
        adapted_for: [],
        started_at: null,
        completed_at: null,
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z',
      },
      error: null,
    });

    const templateQueryBuilder = mockSupabase.__getQueryForTable('practice_templates', 0);
    templateQueryBuilder.mockResolvedValue({
      data: {
        id: 'template-1',
        name: 'Loop Practice',
        practice_type: 'code_completion',
        subject_domain: 'programming',
        concepts: ['loops'],
        difficulty: 'beginner',
        estimated_minutes: 10,
        template_data: { prompt: 'Write a for loop', starter_code: '...', solution: '...', hints: [] },
        validation_spec: { keyElements: ['for', 'i <= 5', 'console.log'] },
        min_competency_score: 0,
        max_competency_score: 100,
        prerequisite_concepts: [],
        is_built_in: true,
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z',
      },
      error: null,
    });

    const updateQueryBuilder = mockSupabase.__getQueryForTable('practice_instances', 1);
    updateQueryBuilder.mockResolvedValue({
      data: {
        id: 'practice-1',
        user_id: 'test-user-id',
        template_id: 'template-1',
        teaching_session_id: 'session-1',
        prompt: 'Write a for loop',
        starter_code: 'for (let i = 1; i <= 5; i++) {}',
        expected_solution: 'for (let i = 1; i <= 5; i++) { console.log(i); }',
        validation_config: { keyElements: ['for', 'i <= 5', 'console.log'] },
        status: 'completed',
        student_response: 'for (let i = 1; i <= 5; i++) { console.log(i); }',
        validation_result: {
          keyElementsFound: 3,
          keyElementsTotal: 3,
          elementScore: 100,
          solutionScore: 100,
        },
        score: 100,
        feedback: 'Good job! Your solution covers the key concepts.',
        difficulty_adjustment: 0,
        adapted_for: [],
        started_at: null,
        completed_at: '2024-01-01T00:00:00Z',
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z',
      },
      error: null,
    });

    const request = createMockRequest('POST', {
      studentResponse: 'for (let i = 1; i <= 5; i++) { console.log(i); }'
    });
    const response = await POST(request, { params: Promise.resolve({ id: 'practice-1' }) });
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.practice.status).toBe('completed');
    expect(json.practice.score).toBe(100);
    expect(json.validationResult.passed).toBe(true);
  });

  it('returns partial validation for concept check', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const existingQueryBuilder = mockSupabase.__getQueryForTable('practice_instances', 0);
    existingQueryBuilder.mockResolvedValue({
      data: {
        id: 'practice-1',
        user_id: 'test-user-id',
        template_id: 'template-1',
        status: 'pending',
      },
      error: null,
    });

    const templateQueryBuilder = mockSupabase.__getQueryForTable('practice_templates', 0);
    templateQueryBuilder.mockResolvedValue({
      data: {
        id: 'template-1',
        practice_type: 'concept_check',
        validation_spec: { keyTerms: ['variable', 'memory', 'named'] },
      },
      error: null,
    });

    const updateQueryBuilder = mockSupabase.__getQueryForTable('practice_instances', 1);
    updateQueryBuilder.mockResolvedValue({
      data: {
        id: 'practice-1',
        user_id: 'test-user-id',
        status: 'submitted',
        score: 66,
        feedback: 'You missed some key terms. Review the concept and try again.',
      },
      error: null,
    });

    const request = createMockRequest('POST', {
      studentResponse: 'A variable is a named storage in memory'
    });
    const response = await POST(request, { params: Promise.resolve({ id: 'practice-1' }) });
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.practice.status).toBe('submitted');
    expect(json.practice.score).toBeLessThan(100);
  });
});