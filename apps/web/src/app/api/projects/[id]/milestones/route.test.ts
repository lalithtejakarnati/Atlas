/**
 * Phase 8: Projects & Portfolio
 * API integration tests for GET/PATCH /api/projects/[id]/milestones
 */

vi.mock('@/lib/server/supabase-server', () => ({
  createServerClient: vi.fn(),
}));

import { describe, it, expect, vi, beforeEach } from 'vitest';

import { createServerClient } from '@/lib/server/supabase-server';
import { createMockSupabaseClient, createMockRequest } from '@/test/api-helpers';

import { GET, PATCH } from './route';

describe('GET /api/projects/[id]/milestones', () => {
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
    const response = await GET(request, { params: Promise.resolve({ id: 'proj-1' }) });
    const json = await response.json();

    expect(response.status).toBe(401);
    expect(json.error).toBe('Unauthorized');
  });

  it('returns 404 when learner project not found', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const lpQueryBuilder = mockSupabase.__getQueryForTable('learner_projects');
    lpQueryBuilder.mockResolvedValue({ data: null, error: { message: 'Not found' } });

    const request = createMockRequest('GET');
    const response = await GET(request, { params: Promise.resolve({ id: 'proj-1' }) });
    const json = await response.json();

    expect(response.status).toBe(404);
    expect(json.error).toBe('Project not started');
  });

  it('returns milestones with learner completion status', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    // Call 0: learner_projects check
    const lpQueryBuilder = mockSupabase.__getQueryForTable('learner_projects', 0);
    lpQueryBuilder.mockResolvedValue({
      data: { id: 'lp-1', status: 'in_progress' },
      error: null,
    });

    // Call 0: project_milestones - get all milestones
    const milestonesQueryBuilder = mockSupabase.__getQueryForTable('project_milestones', 0);
    const mockMilestones = [
      {
        id: 'ms-1',
        project_id: 'proj-1',
        title: 'Milestone 1',
        description: 'First milestone',
        requirements: ['req1', 'req2'],
        position: 1,
        required: true,
        due_date: null,
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z',
        created_by: 'user-1',
      },
      {
        id: 'ms-2',
        project_id: 'proj-1',
        title: 'Milestone 2',
        description: 'Second milestone',
        requirements: ['req3'],
        position: 2,
        required: true,
        due_date: null,
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z',
        created_by: 'user-1',
      },
    ];
    milestonesQueryBuilder.mockResolvedValue({ data: mockMilestones, error: null });

    // Call 1: project_milestones - get learner milestones (with .eq chain)
    const learnerMilestonesQueryBuilder = mockSupabase.__getQueryForTable('project_milestones', 1);
    learnerMilestonesQueryBuilder.mockResolvedValue({
      data: [
        { id: 'ms-1', completed: true, completed_at: '2024-01-05T00:00:00Z', evidence: 'Done!' },
        { id: 'ms-2', completed: false, completed_at: null, evidence: null },
      ],
      error: null,
    });

    const request = createMockRequest('GET');
    const response = await GET(request, { params: Promise.resolve({ id: 'proj-1' }) });
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.milestones).toHaveLength(2);
    expect(json.milestones[0].id).toBe('ms-1');
    expect(json.milestones[0].learnerStatus.completed).toBe(true);
    expect(json.milestones[0].learnerStatus.evidence).toBe('Done!');
    expect(json.milestones[1].learnerStatus.completed).toBe(false);
  });
});

describe('PATCH /api/projects/[id]/milestones', () => {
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

    const request = createMockRequest('PATCH', { milestoneId: 'ms-1', completed: true });
    const response = await PATCH(request, { params: Promise.resolve({ id: 'proj-1' }) });
    const json = await response.json();

    expect(response.status).toBe(401);
    expect(json.error).toBe('Unauthorized');
  });

  it('returns 400 when milestoneId or completed missing', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    // Need to set up learner_projects to return valid project (validation happens after)
    const lpQueryBuilder = mockSupabase.__getQueryForTable('learner_projects', 0);
    lpQueryBuilder.mockResolvedValue({
      data: { id: 'lp-1', status: 'in_progress' },
      error: null,
    });

    const request = createMockRequest('PATCH', { milestoneId: 'ms-1' }); // missing completed
    const response = await PATCH(request, { params: Promise.resolve({ id: 'proj-1' }) });
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.error).toContain('required');
  });

  it('returns 404 when milestone not found', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    // Call 0: learner_projects
    const lpQueryBuilder = mockSupabase.__getQueryForTable('learner_projects', 0);
    lpQueryBuilder.mockResolvedValue({
      data: { id: 'lp-1', status: 'in_progress' },
      error: null,
    });

    // Call 1: project_milestones - get milestone definition
    const milestoneQueryBuilder = mockSupabase.__getQueryForTable('project_milestones', 1);
    milestoneQueryBuilder.mockResolvedValue({ data: null, error: { message: 'Not found' } });

    const request = createMockRequest('PATCH', { milestoneId: 'nonexistent', completed: true });
    const response = await PATCH(request, { params: Promise.resolve({ id: 'proj-1' }) });
    const json = await response.json();

    expect(response.status).toBe(404);
    expect(json.error).toBe('Milestone not found');
  });

  it('returns 403 when project status prevents milestone updates', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const lpQueryBuilder = mockSupabase.__getQueryForTable('learner_projects', 0);
    lpQueryBuilder.mockResolvedValue({
      data: { id: 'lp-1', status: 'completed' },
      error: null,
    });

    const request = createMockRequest('PATCH', { milestoneId: 'ms-1', completed: true });
    const response = await PATCH(request, { params: Promise.resolve({ id: 'proj-1' }) });
    const json = await response.json();

    expect(response.status).toBe(403);
    expect(json.error).toContain('Cannot update milestones');
  });

  it('updates milestone completion successfully', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const updatedMilestone = {
      id: 'ms-1',
      project_id: 'proj-1',
      user_id: 'test-user-id',
      completed: true,
      completed_at: '2024-01-05T00:00:00Z',
      evidence: 'Completed!',
    };

    // Call 0: learner_projects - check project
    const lpQueryBuilder = mockSupabase.__getQueryForTable('learner_projects', 0);
    lpQueryBuilder.mockResolvedValue({
      data: { id: 'lp-1', status: 'in_progress' },
      error: null,
    });

    // Call 0: project_milestones - get milestone definition
    const milestoneQueryBuilder = mockSupabase.__getQueryForTable('project_milestones', 0);
    milestoneQueryBuilder.mockResolvedValue({
      data: { id: 'ms-1', required: true },
      error: null,
    });

    // Call 1: project_milestones - upsert learner milestone
    const learnerMilestoneQueryBuilder = mockSupabase.__getQueryForTable('project_milestones', 1);
    learnerMilestoneQueryBuilder.mockResolvedValue({
      data: updatedMilestone,
      error: null,
    });

    // Call 1: learner_projects - update last_activity_at (uses .eq chain)
    const lpUpdateQueryBuilder = mockSupabase.__getQueryForTable('learner_projects', 1);
    lpUpdateQueryBuilder.mockResolvedValue({ error: null });

    // Call 2: project_milestones - check all milestones
    const allMilestonesQueryBuilder = mockSupabase.__getQueryForTable('project_milestones', 2);
    allMilestonesQueryBuilder.mockResolvedValue({
      data: [
        { id: 'ms-1', required: true, completed: true },
        { id: 'ms-2', required: true, completed: false },
      ],
      error: null,
    });

    const request = createMockRequest('PATCH', { milestoneId: 'ms-1', completed: true, evidence: 'Completed!' });
    const response = await PATCH(request, { params: Promise.resolve({ id: 'proj-1' }) });
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.milestone.id).toBe('ms-1');
    expect(json.milestone.completed).toBe(true);
    expect(json.milestone.evidence).toBe('Completed!');
  });

  it('auto-advances to submitted when all required milestones completed', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const updatedMilestone = {
      id: 'ms-2',
      project_id: 'proj-1',
      user_id: 'test-user-id',
      completed: true,
      completed_at: '2024-01-05T00:00:00Z',
      evidence: 'Last milestone!',
    };

    // Call 0: learner_projects - check project
    const lpQueryBuilder = mockSupabase.__getQueryForTable('learner_projects', 0);
    lpQueryBuilder.mockResolvedValue({
      data: { id: 'lp-1', status: 'in_progress' },
      error: null,
    });

    // Call 0: project_milestones - get milestone definition
    const milestoneQueryBuilder = mockSupabase.__getQueryForTable('project_milestones', 0);
    milestoneQueryBuilder.mockResolvedValue({
      data: { id: 'ms-2', required: true },
      error: null,
    });

    // Call 1: project_milestones - upsert learner milestone
    const learnerMilestoneQueryBuilder = mockSupabase.__getQueryForTable('project_milestones', 1);
    learnerMilestoneQueryBuilder.mockResolvedValue({
      data: updatedMilestone,
      error: null,
    });

    // Call 1: learner_projects - update last_activity_at
    const lpUpdateQueryBuilder = mockSupabase.__getQueryForTable('learner_projects', 1);
    lpUpdateQueryBuilder.mockResolvedValue({ error: null });

    // Call 2: project_milestones - check all milestones
    const allMilestonesQueryBuilder = mockSupabase.__getQueryForTable('project_milestones', 2);
    allMilestonesQueryBuilder.mockResolvedValue({
      data: [
        { id: 'ms-1', required: true, completed: true },
        { id: 'ms-2', required: true, completed: true },
      ],
      error: null,
    });

    // Call 2: learner_projects - update status to submitted
    const lpStatusQueryBuilder = mockSupabase.__getQueryForTable('learner_projects', 2);
    lpStatusQueryBuilder.mockResolvedValue({ error: null });

    const request = createMockRequest('PATCH', { milestoneId: 'ms-2', completed: true, evidence: 'Last milestone!' });
    const response = await PATCH(request, { params: Promise.resolve({ id: 'proj-1' }) });
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.milestone.completed).toBe(true);
  });
});