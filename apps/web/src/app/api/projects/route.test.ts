/**
 * Phase 8: Projects & Portfolio
 * API integration tests for GET /api/projects
 */

vi.mock('@/lib/server/supabase-server', () => ({
  createServerClient: vi.fn(),
}));

import { describe, it, expect, vi, beforeEach } from 'vitest';

import { createServerClient } from '@/lib/server/supabase-server';
import { createMockSupabaseClient, createMockRequest } from '@/test/api-helpers';

import { GET } from './route';

describe('GET /api/projects', () => {
  let mockSupabase: ReturnType<typeof createMockSupabaseClient>;

  beforeEach(() => {
    vi.clearAllMocks();
    mockSupabase = createMockSupabaseClient();
    (createServerClient as vi.Mock).mockResolvedValue(mockSupabase);
  });

  it('returns published projects when not authenticated', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: null },
      error: { message: 'Unauthorized' },
    });

    const projectsQueryBuilder = mockSupabase.__getQueryForTable('projects', 0);
    const mockProjects = [
      {
        id: 'proj-1',
        slug: 'project-one',
        title: 'Project One',
        description: 'First project',
        domain_slug: 'frontend',
        difficulty: 'beginner',
        estimated_hours: 10,
        technologies: ['React', 'TypeScript'],
        published: true,
        status: 'published',
        created_by: 'user-1',
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z',
        project_milestones: [{ id: 'ms-1', title: 'M1', required: true, position: 1 }],
      },
    ];
    projectsQueryBuilder.mockResolvedValue({ data: mockProjects, error: null, count: 1 });

    const lpQueryBuilder = mockSupabase.__getQueryForTable('learner_projects', 0);
    lpQueryBuilder.mockResolvedValue({ data: [], error: null });

    const request = createMockRequest('GET');
    const response = await GET(request);
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.projects).toHaveLength(1);
    expect(json.projects[0].id).toBe('proj-1');
  });

  it('returns projects list when authenticated', async () => {
    const mockProjects = [
      {
        id: 'proj-1',
        slug: 'project-one',
        title: 'Project One',
        description: 'First project',
        domain_slug: 'frontend',
        difficulty: 'beginner',
        estimated_hours: 10,
        technologies: ['React', 'TypeScript'],
        published: true,
        status: 'published',
        created_by: 'user-1',
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z',
        project_milestones: [{ id: 'ms-1', title: 'M1', required: true, position: 1 }],
      },
      {
        id: 'proj-2',
        slug: 'project-two',
        title: 'Project Two',
        description: 'Second project',
        domain_slug: 'backend',
        difficulty: 'intermediate',
        estimated_hours: 20,
        technologies: ['Node.js', 'PostgreSQL'],
        published: true,
        status: 'published',
        created_by: 'user-1',
        created_at: '2024-01-02T00:00:00Z',
        updated_at: '2024-01-02T00:00:00Z',
        project_milestones: [{ id: 'ms-2', title: 'M2', required: true, position: 1 }],
      },
    ];

    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    // Call 0: projects - main query
    const projectsQueryBuilder = mockSupabase.__getQueryForTable('projects', 0);
    projectsQueryBuilder.mockResolvedValue({ data: mockProjects, error: null, count: 2 });

    // Call 1: learner_projects - learner progress (empty)
    const lpQueryBuilder = mockSupabase.__getQueryForTable('learner_projects', 0);
    lpQueryBuilder.mockResolvedValue({ data: [], error: null });

    const request = createMockRequest('GET');
    const response = await GET(request);
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.projects).toHaveLength(2);
    expect(json.projects[0].id).toBe('proj-1');
    expect(json.projects[1].id).toBe('proj-2');
  });

  it('filters by domain when domain parameter provided', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const projectsQueryBuilder = mockSupabase.__getQueryForTable('projects', 0);
    projectsQueryBuilder.mockResolvedValue({ data: [], error: null, count: 0 });

    const lpQueryBuilder = mockSupabase.__getQueryForTable('learner_projects', 0);
    lpQueryBuilder.mockResolvedValue({ data: [], error: null });

    const request = createMockRequest('GET', undefined, { domain: 'frontend' });
    await GET(request);

    // Verify eq was called with domain filter
    expect(projectsQueryBuilder.eq).toHaveBeenCalledWith('domain_slug', 'frontend');
  });

  it('filters by difficulty when difficulty parameter provided', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const projectsQueryBuilder = mockSupabase.__getQueryForTable('projects', 0);
    projectsQueryBuilder.mockResolvedValue({ data: [], error: null, count: 0 });

    const lpQueryBuilder = mockSupabase.__getQueryForTable('learner_projects', 0);
    lpQueryBuilder.mockResolvedValue({ data: [], error: null });

    const request = createMockRequest('GET', undefined, { difficulty: 'beginner' });
    await GET(request);

    expect(projectsQueryBuilder.eq).toHaveBeenCalledWith('difficulty', 'beginner');
  });

  it('supports pagination with page and pageSize', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const projectsQueryBuilder = mockSupabase.__getQueryForTable('projects', 0);
    projectsQueryBuilder.mockResolvedValue({ data: [], error: null, count: 0 });

    const lpQueryBuilder = mockSupabase.__getQueryForTable('learner_projects', 0);
    lpQueryBuilder.mockResolvedValue({ data: [], error: null });

    const request = createMockRequest('GET', undefined, { page: '2', pageSize: '5' });
    await GET(request);

    // range should be called with (5, 9) for page 2 with pageSize 5 (0-indexed)
    expect(projectsQueryBuilder.range).toHaveBeenCalledWith(5, 9);
  });

  it('returns 500 on database error', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const projectsQueryBuilder = mockSupabase.__getQueryForTable('projects', 0);
    projectsQueryBuilder.mockResolvedValue({ data: null, error: { message: 'DB error' }, count: null });

    const lpQueryBuilder = mockSupabase.__getQueryForTable('learner_projects', 0);
    lpQueryBuilder.mockResolvedValue({ data: [], error: null });

    const request = createMockRequest('GET');
    const response = await GET(request);
    const json = await response.json();

    expect(response.status).toBe(500);
    expect(json.error).toBe('Failed to fetch projects');
  });
});