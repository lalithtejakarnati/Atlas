/**
 * Phase 8: Projects & Portfolio
 * API integration tests for GET/POST /api/portfolio
 */

vi.mock('@/lib/server/supabase-server', () => ({
  createServerClient: vi.fn(),
}));

import { describe, it, expect, vi, beforeEach } from 'vitest';

import { createServerClient } from '@/lib/server/supabase-server';
import { createMockSupabaseClient, createMockRequest } from '@/test/api-helpers';

import { GET, POST } from './route';

describe('GET /api/portfolio', () => {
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

  it('returns portfolio projects', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const portfolioQueryBuilder = mockSupabase.__getQueryForTable('portfolio_projects');
    portfolioQueryBuilder.mockResolvedValue({
      data: [
        {
          id: 'pp-1',
          user_id: 'test-user-id',
          project_id: 'proj-1',
          learner_project_id: 'lp-1',
          title: 'My Portfolio Project',
          slug: 'my-portfolio-project',
          description: 'A great project',
          github_url: 'https://github.com/user/repo',
          live_url: 'https://demo.com',
          visibility: 'public',
          featured: false,
          display_order: 1,
          tags: ['react', 'typescript'],
          created_at: '2024-01-01T00:00:00Z',
          updated_at: '2024-01-01T00:00:00Z',
          projects: { id: 'proj-1', slug: 'project-one', title: 'Project One', domain_slug: 'frontend', difficulty: 'beginner' },
          learner_projects: { id: 'lp-1', status: 'completed', completed_at: '2024-01-05T00:00:00Z', score: 95 },
        },
      ],
      error: null,
    });

    const request = createMockRequest('GET');
    const response = await GET(request);
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.portfolioProjects).toHaveLength(1);
    expect(json.portfolioProjects[0].id).toBe('pp-1');
    expect(json.portfolioProjects[0].title).toBe('My Portfolio Project');
    expect(json.portfolioProjects[0].project.title).toBe('Project One');
  });

  it('filters by visibility when provided', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const portfolioQueryBuilder = mockSupabase.__getQueryForTable('portfolio_projects');
    portfolioQueryBuilder.mockResolvedValue({ data: [], error: null });

    const request = createMockRequest('GET', undefined, { visibility: 'private' });
    await GET(request);

    // Check visibility filter was applied
    const eqCalls = portfolioQueryBuilder.eq.mock.calls;
    expect(eqCalls.some(call => call[0] === 'visibility' && call[1] === 'private')).toBe(true);
  });

  it('filters by featured when provided', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const portfolioQueryBuilder = mockSupabase.__getQueryForTable('portfolio_projects');
    portfolioQueryBuilder.mockResolvedValue({ data: [], error: null });

    const request = createMockRequest('GET', undefined, { featured: 'true' });
    await GET(request);

    const eqCalls = portfolioQueryBuilder.eq.mock.calls;
    expect(eqCalls.some(call => call[0] === 'featured' && call[1] === true)).toBe(true);
  });
});

describe('POST /api/portfolio', () => {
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

    const request = createMockRequest('POST', { title: 'Test', description: 'Test' });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(401);
    expect(json.error).toBe('Unauthorized');
  });

  it('returns 400 when title missing', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const request = createMockRequest('POST', { description: 'Test' });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.error).toBe('Title and description are required');
  });

  it('returns 400 when description missing', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const request = createMockRequest('POST', { title: 'Test' });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.error).toBe('Title and description are required');
  });

  it('returns 400 when neither learnerProjectId nor projectId provided', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const request = createMockRequest('POST', { title: 'Test', description: 'Test' });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.error).toBe('Either learnerProjectId or projectId is required');
  });

  it('returns 404 when learner project not found', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const lpQueryBuilder = mockSupabase.__getQueryForTable('learner_projects');
    lpQueryBuilder.mockResolvedValue({ data: null, error: { message: 'Not found' } });

    const request = createMockRequest('POST', {
      title: 'Test',
      description: 'Test',
      learnerProjectId: 'nonexistent',
    });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(404);
    expect(json.error).toBe('Learner project not found');
  });

  it('returns 400 when learner project not completed', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const lpQueryBuilder = mockSupabase.__getQueryForTable('learner_projects');
    lpQueryBuilder.mockResolvedValue({
      data: { id: 'lp-1', project_id: 'proj-1', status: 'in_progress', projects: { title: 'Project One' } },
      error: null,
    });

    const request = createMockRequest('POST', {
      title: 'Test',
      description: 'Test',
      learnerProjectId: 'lp-1',
    });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.error).toBe('Can only add completed projects to portfolio');
  });

  it('returns 409 when slug already exists', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const lpQueryBuilder = mockSupabase.__getQueryForTable('learner_projects');
    lpQueryBuilder.mockResolvedValue({
      data: { id: 'lp-1', project_id: 'proj-1', status: 'completed', projects: { title: 'Project One' } },
      error: null,
    });

    // First call to portfolio_projects - check slug uniqueness (index 0)
    const slugCheckQueryBuilder = mockSupabase.__getQueryForTable('portfolio_projects', 0);
    slugCheckQueryBuilder.mockResolvedValue({ data: { id: 'pp-existing' }, error: null });

    const request = createMockRequest('POST', {
      title: 'Project One', // Same title as existing -> same slug
      description: 'Test',
      learnerProjectId: 'lp-1',
    });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(409);
    expect(json.error).toBe('Portfolio project with this title already exists');
  });

  it('creates portfolio project successfully', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const lpQueryBuilder = mockSupabase.__getQueryForTable('learner_projects');
    lpQueryBuilder.mockResolvedValue({
      data: { id: 'lp-1', project_id: 'proj-1', status: 'completed', projects: { title: 'Project One' } },
      error: null,
    });

    // First call: slug check (index 0)
    const slugCheckQueryBuilder = mockSupabase.__getQueryForTable('portfolio_projects', 0);
    slugCheckQueryBuilder.mockResolvedValue({ data: null, error: { message: 'Not found' } });

    // Second call: get last display order (index 1)
    const orderQueryBuilder = mockSupabase.__getQueryForTable('portfolio_projects', 1);
    orderQueryBuilder.mockResolvedValue({ data: { display_order: 2 }, error: null });

    // Third call: insert (index 2)
    const insertQueryBuilder = mockSupabase.__getQueryForTable('portfolio_projects', 2);
    insertQueryBuilder.mockResolvedValue({
      data: {
        id: 'pp-new',
        user_id: 'test-user-id',
        project_id: 'proj-1',
        learner_project_id: 'lp-1',
        title: 'Test',
        slug: 'test',
        description: 'Test',
        github_url: null,
        live_url: null,
        visibility: 'public',
        featured: false,
        display_order: 3,
        tags: [],
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z',
      },
      error: null,
    });

    const request = createMockRequest('POST', {
      title: 'Test',
      description: 'Test',
      learnerProjectId: 'lp-1',
    });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(201);
    expect(json.portfolioProject.id).toBe('pp-new');
    expect(json.portfolioProject.title).toBe('Test');
    expect(json.portfolioProject.slug).toBe('test');
  });
});