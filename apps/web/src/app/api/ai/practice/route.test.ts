/**
 * Phase 13: Practice Generation API
 * Unit tests for POST /api/ai/practice
 */

vi.mock('@/lib/server/supabase-server', () => ({
  createServerClient: vi.fn(),
}));

import { describe, it, expect, vi, beforeEach } from 'vitest';

import { createServerClient } from '@/lib/server/supabase-server';
import { createMockSupabaseClient, createMockRequest } from '@/test/api-helpers';

import { POST } from './route';

describe('POST /api/ai/practice', () => {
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

  it('returns 400 for invalid practiceType', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const request = createMockRequest('POST', {
      conceptKey: 'loops',
      subjectDomain: 'programming',
      practiceType: 'invalid',
    });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.error).toBe('Invalid practiceType');
  });

  it('returns 400 for invalid difficulty', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const request = createMockRequest('POST', {
      conceptKey: 'loops',
      subjectDomain: 'programming',
      difficulty: 'expert',
    });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.error).toBe('Invalid difficulty');
  });

  it('returns 404 when session not found', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const sessionQueryBuilder = mockSupabase.__getQueryForTable('teaching_sessions');
    sessionQueryBuilder.mockResolvedValue({ data: null, error: { message: 'Not found' } });

    const request = createMockRequest('POST', {
      conceptKey: 'loops',
      subjectDomain: 'programming',
      teachingSessionId: 'nonexistent',
    });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(404);
    expect(json.error).toBe('Teaching session not found or access denied');
  });

  it('returns 404 when no suitable template found', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const templateQueryBuilder = mockSupabase.__getQueryForTable('practice_templates');
    templateQueryBuilder.mockResolvedValue({ data: [], error: null });

    const request = createMockRequest('POST', {
      conceptKey: 'loops',
      subjectDomain: 'programming',
    });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(404);
    expect(json.error).toBe('No suitable practice template found');
  });

  it('generates practice instance successfully', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const sessionQueryBuilder = mockSupabase.__getQueryForTable('teaching_sessions', 0);
    sessionQueryBuilder.mockResolvedValue({
      data: { id: 'session-1', user_id: 'test-user-id' },
      error: null,
    });

    const templateQueryBuilder = mockSupabase.__getQueryForTable('practice_templates', 0);
    templateQueryBuilder.mockResolvedValue({
      data: [
        {
          id: 'template-1',
          name: 'Loop Practice',
          practice_type: 'guided_exercise',
          subject_domain: 'programming',
          concepts: ['loops'],
          difficulty: 'beginner',
          estimated_minutes: 10,
          template_data: {
            prompt: 'Write a for loop that prints numbers 1 to 5',
            starter_code: 'for (let i = 1; i <= 5; i++) {\n  // TODO\n}',
            solution: 'for (let i = 1; i <= 5; i++) {\n  console.log(i);\n}',
            hints: ['Think about the loop condition', 'Use console.log'],
          },
          validation_spec: {
            keyElements: ['for', 'i <= 5', 'console.log'],
          },
          min_competency_score: 0,
          max_competency_score: 100,
          prerequisite_concepts: [],
          is_built_in: true,
          created_at: '2024-01-01T00:00:00Z',
          updated_at: '2024-01-01T00:00:00Z',
        },
      ],
      error: null,
    });

    const insertQueryBuilder = mockSupabase.__getQueryForTable('practice_instances');
    insertQueryBuilder.mockResolvedValue({
      data: {
        id: 'practice-new',
        user_id: 'test-user-id',
        template_id: 'template-1',
        teaching_session_id: 'session-1',
        prompt: 'Write a for loop that prints numbers 1 to 5',
        starter_code: 'for (let i = 1; i <= 5; i++) {\n  // TODO\n}',
        expected_solution: 'for (let i = 1; i <= 5; i++) {\n  console.log(i);\n}',
        validation_config: {
          keyElements: ['for', 'i <= 5', 'console.log'],
        },
        status: 'pending',
        difficulty_adjustment: 0,
        adapted_for: [],
        started_at: null,
        completed_at: null,
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z',
      },
      error: null,
    });

    const request = createMockRequest('POST', {
      conceptKey: 'loops',
      subjectDomain: 'programming',
      teachingSessionId: 'session-1',
    });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(201);
    expect(json.practiceInstance.prompt).toContain('for loop');
    expect(json.practiceInstance.status).toBe('pending');
  });

  it('adapts practice for easier difficulty', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const sessionQueryBuilder = mockSupabase.__getQueryForTable('teaching_sessions', 0);
    sessionQueryBuilder.mockResolvedValue({
      data: { id: 'session-1', user_id: 'test-user-id' },
      error: null,
    });

    const templateQueryBuilder = mockSupabase.__getQueryForTable('practice_templates', 0);
    templateQueryBuilder.mockResolvedValue({
      data: [
        {
          id: 'template-1',
          name: 'Loop Practice',
          practice_type: 'guided_exercise',
          subject_domain: 'programming',
          concepts: ['loops'],
          difficulty: 'beginner',
          estimated_minutes: 10,
          template_data: {
            prompt: 'Write a for loop that prints numbers 1 to 5',
            starter_code: 'for (let i = 1; i <= 5; i++) {\n  // TODO\n}',
            solution: 'for (let i = 1; i <= 5; i++) {\n  console.log(i);\n}',
            hints: ['Think about the loop condition'],
          },
          validation_spec: {
            keyElements: ['for', 'i <= 5', 'console.log'],
          },
          min_competency_score: 0,
          max_competency_score: 100,
          prerequisite_concepts: [],
          is_built_in: true,
          created_at: '2024-01-01T00:00:00Z',
          updated_at: '2024-01-01T00:00:00Z',
        },
      ],
      error: null,
    });

    const insertQueryBuilder = mockSupabase.__getQueryForTable('practice_instances');
    insertQueryBuilder.mockResolvedValue({
      data: {
        id: 'practice-new',
        user_id: 'test-user-id',
        template_id: 'template-1',
        teaching_session_id: null,
        prompt: 'Write a for loop that prints numbers 1 to 5',
        starter_code: 'for (let i = 1; i <= 5; i++) {\n  // TODO\n}',
        expected_solution: 'for (let i = 1; i <= 5; i++) {\n  console.log(i);\n}',
        validation_config: {
          keyElements: ['for', 'i <= 5', 'console.log'],
        },
        status: 'pending',
        difficulty_adjustment: -1,
        adapted_for: ['difficulty', 'hints'],
        started_at: null,
        completed_at: null,
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z',
      },
      error: null,
    });

    const request = createMockRequest('POST', {
      conceptKey: 'loops',
      subjectDomain: 'programming',
      practiceDifficulty: 'easier',
      hintFrequency: 'frequent',
    });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(201);
    expect(json.practiceInstance.difficulty_adjustment).toBe(-1);
    expect(json.practiceInstance.adapted_for).toContain('difficulty');
    expect(json.practiceInstance.adapted_for).toContain('hints');
  });
});