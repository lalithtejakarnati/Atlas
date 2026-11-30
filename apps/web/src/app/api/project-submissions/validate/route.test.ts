/**
 * Phase 8: Projects & Portfolio
 * API integration tests for POST /api/project-submissions/validate
 */

vi.mock('@/lib/server/supabase-server', () => ({
  createServerClient: vi.fn(),
}));

import { describe, it, expect, vi, beforeEach } from 'vitest';

import { createServerClient } from '@/lib/server/supabase-server';
import { createMockSupabaseClient, createMockRequest } from '@/test/api-helpers';

import { POST } from './route';

describe('POST /api/project-submissions/validate', () => {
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

    const request = createMockRequest('POST', { learnerProjectId: 'lp-1', files: [] });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(401);
    expect(json.error).toBe('Unauthorized');
  });

  it('returns 400 when learnerProjectId missing', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const request = createMockRequest('POST', { files: [{ path: 'test.py', content: 'print("hello")', language: 'python' }] });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.error).toBe('learnerProjectId is required');
  });

  it('returns 400 when files array missing', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const request = createMockRequest('POST', { learnerProjectId: 'lp-1' });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.error).toBe('At least one file is required for validation');
  });

  it('returns 400 when files array is empty', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const request = createMockRequest('POST', { learnerProjectId: 'lp-1', files: [] });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.error).toBe('At least one file is required for validation');
  });

  it('returns 404 when learner project not found', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    // Mock learner_projects query returning null
    const learnerProjectQuery = mockSupabase.__getQueryForTable('learner_projects', 0);
    learnerProjectQuery.mockResolvedValue({
      data: null,
      error: { message: 'Not found' },
    });

    const request = createMockRequest('POST', {
      learnerProjectId: 'lp-nonexistent',
      files: [{ path: 'main.py', content: 'print("hello")', language: 'python' }],
    });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(404);
    expect(json.error).toBe('Learner project not found');
  });

  it('returns 403 when user does not own learner project and is not instructor', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    // Mock learner_projects query returning project owned by someone else
    const learnerProjectQuery = mockSupabase.__getQueryForTable('learner_projects', 0);
    learnerProjectQuery.mockResolvedValue({
      data: { id: 'lp-1', user_id: 'other-user', project_id: 'proj-1', status: 'in_progress' },
      error: null,
    });

    // Mock profiles query returning learner role
    const profileQuery = mockSupabase.__getQueryForTable('profiles', 0);
    profileQuery.mockResolvedValue({
      data: { role: 'learner' },
      error: null,
    });

    const request = createMockRequest('POST', {
      learnerProjectId: 'lp-1',
      files: [{ path: 'main.py', content: 'print("hello")', language: 'python' }],
    });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(403);
    expect(json.error).toBe('Forbidden');
  });

  it('validates files and returns results', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    // Mock learner_projects query (first call)
    const learnerProjectQuery = mockSupabase.__getQueryForTable('learner_projects', 0);
    learnerProjectQuery.mockResolvedValue({
      data: { id: 'lp-1', user_id: 'test-user-id', project_id: 'proj-1', status: 'in_progress' },
      error: null,
    });

    // Mock projects query for validation rules
    const projectsQuery = mockSupabase.__getQueryForTable('projects', 0);
    projectsQuery.mockResolvedValue({
      data: { validation_rules: { requiredFiles: ['main.py'], requiredFunctions: ['main'] } },
      error: null,
    });

    // Mock project_validations insert (createValidationRecord)
    const validationsInsertQuery = mockSupabase.__getQueryForTable('project_validations', 0);
    validationsInsertQuery.mockResolvedValue({
      data: { id: 'val-1' },
      error: null,
    });

    // Mock project_validations update (updateValidationRunning)
    const validationsUpdateQuery = mockSupabase.__getQueryForTable('project_validations', 1);
    validationsUpdateQuery.mockResolvedValue({
      data: { id: 'val-1' },
      error: null,
    });

    // Mock project_validations update (updateValidationResults)
    const validationsUpdateQuery2 = mockSupabase.__getQueryForTable('project_validations', 2);
    validationsUpdateQuery2.mockResolvedValue({
      data: { id: 'val-1' },
      error: null,
    });

    const request = createMockRequest('POST', {
      learnerProjectId: 'lp-1',
      files: [{ path: 'main.py', content: 'def main():\n    print("hello")', language: 'python' }],
    });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.validation).toBeDefined();
    expect(json.validation.valid).toBe(true);
    expect(json.validation.checks).toBeDefined();
  });

  it('fails validation when required files missing', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    // Mock learner_projects query (first call)
    const learnerProjectQuery = mockSupabase.__getQueryForTable('learner_projects', 0);
    learnerProjectQuery.mockResolvedValue({
      data: { id: 'lp-1', user_id: 'test-user-id', project_id: 'proj-1', status: 'in_progress' },
      error: null,
    });

    // Mock projects query for validation rules
    const projectsQuery = mockSupabase.__getQueryForTable('projects', 0);
    projectsQuery.mockResolvedValue({
      data: { validation_rules: { requiredFiles: ['main.py'] } },
      error: null,
    });

    // Mock project_validations insert (createValidationRecord)
    const validationsInsertQuery = mockSupabase.__getQueryForTable('project_validations', 0);
    validationsInsertQuery.mockResolvedValue({
      data: { id: 'val-1' },
      error: null,
    });

    // Mock project_validations update (updateValidationRunning)
    const validationsUpdateQuery = mockSupabase.__getQueryForTable('project_validations', 1);
    validationsUpdateQuery.mockResolvedValue({
      data: { id: 'val-1' },
      error: null,
    });

    // Mock project_validations update (updateValidationResults)
    const validationsUpdateQuery2 = mockSupabase.__getQueryForTable('project_validations', 2);
    validationsUpdateQuery2.mockResolvedValue({
      data: { id: 'val-1' },
      error: null,
    });

    const request = createMockRequest('POST', {
      learnerProjectId: 'lp-1',
      files: [{ path: 'other.py', content: 'print("hello")', language: 'python' }],
    });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.validation.valid).toBe(false);
    expect(json.validation.checks.some((c: any) => !c.passed)).toBe(true);
  });
});