/**
 * Phase 8: Projects & Portfolio
 * API integration tests for GET/POST /api/learner-projects
 */

vi.mock('@/lib/server/supabase-server', () => ({
  createServerClient: vi.fn(),
}));

import { describe, it, expect, vi, beforeEach } from 'vitest';

import { createServerClient } from '@/lib/server/supabase-server';
import { createMockSupabaseClient, createMockRequest } from '@/test/api-helpers';

import { GET, POST } from './route';

describe('GET /api/learner-projects', () => {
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

  it('returns learner projects with progress', async () => {
    const mockLearnerProjects = [
      {
        id: 'lp-1',
        user_id: 'test-user-id',
        project_id: 'proj-1',
        status: 'in_progress',
        started_at: '2024-01-01T00:00:00Z',
        last_activity_at: '2024-01-05T00:00:00Z',
        completed_at: null,
        submitted_at: null,
        submission_count: 0,
        current_milestone_id: 'ms-1',
        score: null,
        evaluator_id: null,
        evaluated_at: null,
        evaluation_notes: null,
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z',
        projects: {
          id: 'proj-1',
          slug: 'project-one',
          title: 'Project One',
          description: 'First project',
          domain_slug: 'frontend',
          difficulty: 'beginner',
          estimated_hours: 10,
          technologies: ['React'],
          published: true,
          status: 'published',
        },
        project_milestones: [
          { id: 'ms-1', title: 'Milestone 1', required: true, completed: true },
          { id: 'ms-2', title: 'Milestone 2', required: true, completed: false },
        ],
      },
    ];

    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    // Call 0: learner_projects - main query
    const lpQueryBuilder = mockSupabase.__getQueryForTable('learner_projects', 0);
    lpQueryBuilder.mockResolvedValue({ data: mockLearnerProjects, error: null });

    // Call 0: project_milestones - for milestone progress
    const milestonesQueryBuilder = mockSupabase.__getQueryForTable('project_milestones', 0);
    milestonesQueryBuilder.mockResolvedValue({ data: mockLearnerProjects[0].project_milestones, error: null });

    const request = createMockRequest('GET');
    const response = await GET(request);
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.learnerProjects).toHaveLength(1);
    expect(json.learnerProjects[0].id).toBe('lp-1');
    expect(json.learnerProjects[0].progress.milestonesTotal).toBe(2);
    expect(json.learnerProjects[0].progress.milestonesCompleted).toBe(1);
    expect(json.learnerProjects[0].progress.milestoneProgress).toBe(50);
  });

  it('filters by status when status parameter provided', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    // Call 0: learner_projects - main query
    const lpQueryBuilder = mockSupabase.__getQueryForTable('learner_projects', 0);
    lpQueryBuilder.mockResolvedValue({ data: [], error: null });

    const request = createMockRequest('GET', undefined, { status: 'in_progress' });
    await GET(request);

    // Check that status filter was applied (second eq call after user_id)
    expect(lpQueryBuilder.eq).toHaveBeenCalledWith('status', 'in_progress');
  });
});

describe('POST /api/learner-projects', () => {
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

    const request = createMockRequest('POST', { projectId: 'proj-1' });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(401);
    expect(json.error).toBe('Unauthorized');
  });

  it('returns 400 when projectId missing', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const request = createMockRequest('POST', {});
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.error).toBe('projectId is required');
  });

  it('returns 404 when project not found or not available', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    // Call 0: projects - verify project exists
    const projectQueryBuilder = mockSupabase.__getQueryForTable('projects', 0);
    projectQueryBuilder.mockResolvedValue({ data: null, error: { message: 'Not found' } });

    const request = createMockRequest('POST', { projectId: 'nonexistent' });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(404);
    expect(json.error).toBe('Project not found or not available');
  });

  it('returns 409 when project already started', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    // Call 0: projects - verify project exists
    const projectQueryBuilder = mockSupabase.__getQueryForTable('projects', 0);
    projectQueryBuilder.mockResolvedValue({
      data: { id: 'proj-1', status: 'published', published: true, starter_files: {} },
      error: null,
    });

    // Call 0: learner_projects - check existing
    const lpQueryBuilder = mockSupabase.__getQueryForTable('learner_projects', 0);
    lpQueryBuilder.mockResolvedValue({ data: { id: 'lp-existing' }, error: null });

    const request = createMockRequest('POST', { projectId: 'proj-1' });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(409);
    expect(json.error).toBe('Project already started');
    expect(json.learnerProjectId).toBe('lp-existing');
  });

  it('creates learner project successfully', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const newLearnerProject = {
      id: 'lp-new',
      user_id: 'test-user-id',
      project_id: 'proj-1',
      status: 'in_progress',
      started_at: '2024-01-01T00:00:00Z',
      last_activity_at: '2024-01-01T00:00:00Z',
      current_milestone_id: 'ms-1',
      submission_count: 0,
      created_at: '2024-01-01T00:00:00Z',
    };

    // Call 0: projects - verify project exists
    const projectQueryBuilder = mockSupabase.__getQueryForTable('projects', 0);
    projectQueryBuilder.mockResolvedValue({
      data: { id: 'proj-1', status: 'published', published: true, starter_files: {} },
      error: null,
    });

    // Call 0: learner_projects - check existing (first call)
    const lpQueryBuilder1 = mockSupabase.__getQueryForTable('learner_projects', 0);
    lpQueryBuilder1.mockResolvedValue({ data: null, error: { message: 'Not found' } });

    // Call 0: project_milestones - get first milestone
    const milestonesQueryBuilder = mockSupabase.__getQueryForTable('project_milestones', 0);
    milestonesQueryBuilder.mockResolvedValue({ data: { id: 'ms-1' }, error: null });

    // Call 1: learner_projects - insert new project
    const lpQueryBuilder2 = mockSupabase.__getQueryForTable('learner_projects', 1);
    lpQueryBuilder2.mockResolvedValue({ data: newLearnerProject, error: null });

    // Call 0: project_files - copy starter files (no starter files in this test)
    const filesQueryBuilder = mockSupabase.__getQueryForTable('project_files', 0);
    filesQueryBuilder.mockResolvedValue({ error: null });

    // Call 1: project_milestones - initialize milestone tracking
    const milestonesQueryBuilder2 = mockSupabase.__getQueryForTable('project_milestones', 1);
    milestonesQueryBuilder2.mockResolvedValue({ data: [{ id: 'ms-1' }], error: null });

    const request = createMockRequest('POST', { projectId: 'proj-1' });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(201);
    expect(json.learnerProject.id).toBe('lp-new');
    expect(json.learnerProject.status).toBe('in_progress');
    expect(json.learnerProject.currentMilestoneId).toBe('ms-1');
  });
});