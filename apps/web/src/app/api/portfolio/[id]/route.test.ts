/**
 * Phase 8: Projects & Portfolio
 * API integration tests for GET/PATCH/DELETE /api/portfolio/[id]
 */

vi.mock('@/lib/server/supabase-server', () => ({
  createServerClient: vi.fn(),
}));

import { describe, it, expect, vi, beforeEach } from 'vitest';

import { createServerClient } from '@/lib/server/supabase-server';
import { createMockSupabaseClient, createMockRequest } from '@/test/api-helpers';

import { GET, PATCH, DELETE } from './route';

describe('GET /api/portfolio/[id]', () => {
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
    const response = await GET(request, { params: Promise.resolve({ id: 'pp-1' }) });
    const json = await response.json();

    expect(response.status).toBe(401);
    expect(json.error).toBe('Unauthorized');
  });

  it('returns 404 when portfolio project not found', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    // Call 0: portfolio_projects - fetch existing
    const portfolioQueryBuilder = mockSupabase.__getQueryForTable('portfolio_projects', 0);
    portfolioQueryBuilder.mockResolvedValue({ data: null, error: { message: 'Not found' } });

    const request = createMockRequest('GET');
    const response = await GET(request, { params: Promise.resolve({ id: 'nonexistent' }) });
    const json = await response.json();

    expect(response.status).toBe(404);
    expect(json.error).toBe('Portfolio project not found');
  });

  it('returns portfolio project with submission files', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    // Call 0: portfolio_projects - fetch existing
    const portfolioQueryBuilder = mockSupabase.__getQueryForTable('portfolio_projects', 0);
    portfolioQueryBuilder.mockResolvedValue({
      data: {
        id: 'pp-1',
        user_id: 'test-user-id',
        project_id: 'proj-1',
        learner_project_id: 'lp-1',
        title: 'Test Project',
        slug: 'test-project',
        description: 'A test project',
        github_url: 'https://github.com/user/repo',
        live_url: null,
        visibility: 'public',
        featured: false,
        display_order: 1,
        tags: ['react'],
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z',
        projects: { id: 'proj-1', slug: 'project-one', title: 'Project One', description: 'Desc', domain_slug: 'frontend', difficulty: 'beginner', technologies: ['React'] },
        learner_projects: { id: 'lp-1', status: 'completed', completed_at: '2024-01-05T00:00:00Z', score: 95, project_milestones: [] },
      },
      error: null,
    });

    // Call 0: project_submissions - get submission files
    const submissionQueryBuilder = mockSupabase.__getQueryForTable('project_submissions', 0);
    submissionQueryBuilder.mockResolvedValue({
      data: {
        submission_data: {
          files: [
            { path: 'main.py', content: 'print("hello")', language: 'python', sizeBytes: 20, hash: 'abc123' },
          ],
        },
      },
      error: null,
    });

    const request = createMockRequest('GET');
    const response = await GET(request, { params: Promise.resolve({ id: 'pp-1' }) });
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.portfolioProject.id).toBe('pp-1');
    expect(json.portfolioProject.submissionFiles).toHaveLength(1);
    expect(json.portfolioProject.submissionFiles[0].path).toBe('main.py');
  });
});

describe('PATCH /api/portfolio/[id]', () => {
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

    const request = createMockRequest('PATCH', { title: 'Updated' });
    const response = await PATCH(request, { params: Promise.resolve({ id: 'pp-1' }) });
    const json = await response.json();

    expect(response.status).toBe(401);
    expect(json.error).toBe('Unauthorized');
  });

  it('returns 404 when portfolio project not found', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    // Call 0: portfolio_projects - fetch existing
    const portfolioQueryBuilder = mockSupabase.__getQueryForTable('portfolio_projects', 0);
    portfolioQueryBuilder.mockResolvedValue({ data: null, error: { message: 'Not found' } });

    const request = createMockRequest('PATCH', { title: 'Updated' });
    const response = await PATCH(request, { params: Promise.resolve({ id: 'nonexistent' }) });
    const json = await response.json();

    expect(response.status).toBe(404);
    expect(json.error).toBe('Portfolio project not found');
  });

  it('returns 400 when no valid fields to update', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    // Call 0: portfolio_projects - fetch existing
    const portfolioQueryBuilder = mockSupabase.__getQueryForTable('portfolio_projects', 0);
    portfolioQueryBuilder.mockResolvedValue({
      data: { id: 'pp-1', user_id: 'test-user-id', slug: 'test', title: 'Test' },
      error: null,
    });

    const request = createMockRequest('PATCH', {});
    const response = await PATCH(request, { params: Promise.resolve({ id: 'pp-1' }) });
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.error).toBe('No valid fields to update');
  });

  it('returns 409 when slug conflict on title change', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    // Call 0: portfolio_projects - fetch existing
    const portfolioQueryBuilder = mockSupabase.__getQueryForTable('portfolio_projects', 0);
    portfolioQueryBuilder.mockResolvedValue({
      data: { id: 'pp-1', user_id: 'test-user-id', slug: 'test', title: 'Test' },
      error: null,
    });

    // Call 1: portfolio_projects - check slug conflict
    const slugCheckQueryBuilder = mockSupabase.__getQueryForTable('portfolio_projects', 1);
    slugCheckQueryBuilder.mockResolvedValue({ data: { id: 'pp-other' }, error: null });

    const request = createMockRequest('PATCH', { title: 'Other Title' });
    const response = await PATCH(request, { params: Promise.resolve({ id: 'pp-1' }) });
    const json = await response.json();

    expect(response.status).toBe(409);
    expect(json.error).toBe('Portfolio project with this title already exists');
  });

  it('updates portfolio project successfully', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    // Call 0: portfolio_projects - fetch existing
    const portfolioQueryBuilder = mockSupabase.__getQueryForTable('portfolio_projects', 0);
    portfolioQueryBuilder.mockResolvedValue({
      data: { id: 'pp-1', user_id: 'test-user-id', slug: 'test', title: 'Test' },
      error: null,
    });

    // Call 1: portfolio_projects - check slug conflict
    const slugCheckQueryBuilder = mockSupabase.__getQueryForTable('portfolio_projects', 1);
    slugCheckQueryBuilder.mockResolvedValue({ data: null, error: { message: 'Not found' } });

    // Call 2: portfolio_projects - update
    const updateQueryBuilder = mockSupabase.__getQueryForTable('portfolio_projects', 2);
    updateQueryBuilder.mockResolvedValue({
      data: {
        id: 'pp-1',
        user_id: 'test-user-id',
        title: 'Updated Title',
        slug: 'updated-title',
        visibility: 'public',
        featured: false,
        display_order: 1,
      },
      error: null,
    });

    const request = createMockRequest('PATCH', { title: 'Updated Title', visibility: 'private' });
    const response = await PATCH(request, { params: Promise.resolve({ id: 'pp-1' }) });
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.portfolioProject.id).toBe('pp-1');
    expect(json.portfolioProject.title).toBe('Updated Title');
    expect(json.portfolioProject.slug).toBe('updated-title');
  });
});

describe('DELETE /api/portfolio/[id]', () => {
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
    const response = await DELETE(request, { params: Promise.resolve({ id: 'pp-1' }) });
    const json = await response.json();

    expect(response.status).toBe(401);
    expect(json.error).toBe('Unauthorized');
  });

  it('returns 404 when portfolio project not found', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    // Call 0: portfolio_projects - fetch existing
    const portfolioQueryBuilder = mockSupabase.__getQueryForTable('portfolio_projects', 0);
    portfolioQueryBuilder.mockResolvedValue({ data: null, error: { message: 'Not found' } });

    const request = createMockRequest('DELETE');
    const response = await DELETE(request, { params: Promise.resolve({ id: 'nonexistent' }) });
    const json = await response.json();

    expect(response.status).toBe(404);
    expect(json.error).toBe('Portfolio project not found');
  });

  it('deletes portfolio project successfully', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    // Call 0: portfolio_projects - fetch existing
    const portfolioQueryBuilder = mockSupabase.__getQueryForTable('portfolio_projects', 0);
    portfolioQueryBuilder.mockResolvedValue({
      data: { id: 'pp-1' },
      error: null,
    });

    // Call 1: portfolio_projects - delete
    const deleteQueryBuilder = mockSupabase.__getQueryForTable('portfolio_projects', 1);
    deleteQueryBuilder.mockResolvedValue({ error: null });

    const request = createMockRequest('DELETE');
    const response = await DELETE(request, { params: Promise.resolve({ id: 'pp-1' }) });
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.success).toBe(true);
  });
});