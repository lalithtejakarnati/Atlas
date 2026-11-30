/**
 * Phase 8: Projects & Portfolio
 * API integration tests for GET/POST/PATCH /api/project-submissions
 */

vi.mock('@/lib/server/supabase-server', () => ({
  createServerClient: vi.fn(),
}));

import { describe, it, expect, vi, beforeEach } from 'vitest';

import { createServerClient } from '@/lib/server/supabase-server';
import { createMockSupabaseClient, createMockRequest } from '@/test/api-helpers';

import { GET, POST, PATCH } from './route';

describe('GET /api/project-submissions', () => {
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

  it('returns learner submissions for regular user', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    // Call 0: profiles - check role
    const profilesQueryBuilder = mockSupabase.__getQueryForTable('profiles', 0);
    profilesQueryBuilder.mockResolvedValue({ data: { role: 'student' }, error: null });

    // Call 0: project_submissions - get submissions
    const submissionsQueryBuilder = mockSupabase.__getQueryForTable('project_submissions', 0);
    submissionsQueryBuilder.mockResolvedValue({
      data: [
        {
          id: 'sub-1',
          learner_project_id: 'lp-1',
          user_id: 'test-user-id',
          project_id: 'proj-1',
          status: 'submitted',
          submission_data: { files: [], totalSizeBytes: 100, fileCount: 1, languages: ['typescript'], manifestVersion: 1 },
          github_url: null,
          live_url: null,
          notes: null,
          submitted_at: '2024-01-05T00:00:00Z',
          reviewed_at: null,
          reviewer_id: null,
          review_notes: null,
          score: null,
          rubric_scores: [],
          created_at: '2024-01-05T00:00:00Z',
          updated_at: '2024-01-05T00:00:00Z',
          learner_projects: {
            id: 'lp-1',
            user_id: 'test-user-id',
            project_id: 'proj-1',
            projects: { title: 'Project One', slug: 'project-one' },
          },
        },
      ],
      error: null,
    });

    const request = createMockRequest('GET');
    const response = await GET(request);
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.submissions).toHaveLength(1);
    expect(json.submissions[0].id).toBe('sub-1');
    expect(json.submissions[0].status).toBe('submitted');
  });

  it('returns submissions for review when instructor and forReview=true', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'instructor-id' } },
      error: null,
    });

    const profilesQueryBuilder = mockSupabase.__getQueryForTable('profiles', 0);
    profilesQueryBuilder.mockResolvedValue({ data: { role: 'instructor' }, error: null });

    const submissionsQueryBuilder = mockSupabase.__getQueryForTable('project_submissions', 0);
    submissionsQueryBuilder.mockResolvedValue({
      data: [],
      error: null,
    });

    const request = createMockRequest('GET', undefined, { forReview: 'true' });
    await GET(request);

    // Should filter by status for review
    expect(submissionsQueryBuilder.in).toHaveBeenCalledWith('status', ['submitted', 'under_review']);
  });
});

describe('POST /api/project-submissions', () => {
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

    const request = createMockRequest('POST', { files: [] });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.error).toBe('learnerProjectId is required');
  });

  it('returns 400 when no files provided', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const request = createMockRequest('POST', { learnerProjectId: 'lp-1', files: [] });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.error).toBe('At least one file is required for submission');
  });

  it('returns 404 when learner project not found', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    // Call 0: learner_projects - check learner project
    const lpQueryBuilder = mockSupabase.__getQueryForTable('learner_projects', 0);
    lpQueryBuilder.mockResolvedValue({ data: null, error: { message: 'Not found' } });

    const request = createMockRequest('POST', {
      learnerProjectId: 'nonexistent',
      files: [{ path: 'main.py', content: 'print("hello")', language: 'python', sizeBytes: 20 }],
    });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(404);
    expect(json.error).toBe('Learner project not found');
  });

  it('returns 403 when project not in submittable state', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    // Call 0: learner_projects - check learner project
    const lpQueryBuilder = mockSupabase.__getQueryForTable('learner_projects', 0);
    lpQueryBuilder.mockResolvedValue({
      data: { id: 'lp-1', project_id: 'proj-1', status: 'not_started', submission_count: 0 },
      error: null,
    });

    const request = createMockRequest('POST', {
      learnerProjectId: 'lp-1',
      files: [{ path: 'main.py', content: 'print("hello")', language: 'python', sizeBytes: 20 }],
    });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(403);
    expect(json.error).toBe('Project cannot be submitted in current state');
  });

  it('returns 400 when required milestones incomplete', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    // Call 0: learner_projects - check learner project
    const lpQueryBuilder = mockSupabase.__getQueryForTable('learner_projects', 0);
    lpQueryBuilder.mockResolvedValue({
      data: { id: 'lp-1', project_id: 'proj-1', status: 'in_progress', submission_count: 0 },
      error: null,
    });

    // Call 0: project_milestones - check milestones
    const milestonesQueryBuilder = mockSupabase.__getQueryForTable('project_milestones', 0);
    milestonesQueryBuilder.mockResolvedValue({
      data: [
        { id: 'ms-1', required: true, completed: true },
        { id: 'ms-2', required: true, completed: false },
      ],
      error: null,
    });

    const request = createMockRequest('POST', {
      learnerProjectId: 'lp-1',
      files: [{ path: 'main.py', content: 'print("hello")', language: 'python', sizeBytes: 20 }],
    });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.error).toContain('required milestones');
    expect(json.incompleteMilestones).toContain('ms-2');
  });

  it('creates submission successfully', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    // Call 0: learner_projects - check learner project
    const lpQueryBuilder = mockSupabase.__getQueryForTable('learner_projects', 0);
    lpQueryBuilder.mockResolvedValue({
      data: { id: 'lp-1', project_id: 'proj-1', status: 'in_progress', submission_count: 0 },
      error: null,
    });

    // Call 0: project_milestones - check milestones
    const milestonesQueryBuilder = mockSupabase.__getQueryForTable('project_milestones', 0);
    milestonesQueryBuilder.mockResolvedValue({
      data: [{ id: 'ms-1', required: true, completed: true }],
      error: null,
    });

    // Call 0: projects - get validation rules
    const projectQueryBuilder = mockSupabase.__getQueryForTable('projects', 0);
    projectQueryBuilder.mockResolvedValue({
      data: { validation_rules: {} },
      error: null,
    });

    // Call 0: project_submissions - insert submission
    const submissionQueryBuilder = mockSupabase.__getQueryForTable('project_submissions', 0);
    submissionQueryBuilder.mockResolvedValue({
      data: {
        id: 'sub-new',
        learner_project_id: 'lp-1',
        user_id: 'test-user-id',
        project_id: 'proj-1',
        status: 'submitted',
        submission_data: { files: [], totalSizeBytes: 20, fileCount: 1, languages: ['python'], manifestVersion: 1 },
        github_url: null,
        live_url: null,
        notes: null,
        submitted_at: '2024-01-05T00:00:00Z',
        rubric_scores: [],
        created_at: '2024-01-05T00:00:00Z',
        updated_at: '2024-01-05T00:00:00Z',
      },
      error: null,
    });

    // Call 1: learner_projects - update submission count
    const lpUpdateQueryBuilder = mockSupabase.__getQueryForTable('learner_projects', 1);
    lpUpdateQueryBuilder.mockResolvedValue({ error: null });

    const request = createMockRequest('POST', {
      learnerProjectId: 'lp-1',
      files: [{ path: 'main.py', content: 'print("hello")', language: 'python', sizeBytes: 20 }],
    });
    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(201);
    expect(json.submission.id).toBe('sub-new');
    expect(json.submission.status).toBe('submitted');
  });
});

describe('PATCH /api/project-submissions', () => {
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

    const request = createMockRequest('PATCH', { action: 'withdraw' }, { id: 'sub-1' });
    const response = await PATCH(request);
    const json = await response.json();

    expect(response.status).toBe(401);
    expect(json.error).toBe('Unauthorized');
  });

  it('returns 400 when submission ID missing', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    const request = createMockRequest('PATCH', { action: 'withdraw' });
    const response = await PATCH(request);
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.error).toBe('Submission ID is required');
  });

  it('allows owner to withdraw submission', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    // Call 0: project_submissions - fetch submission
    const submissionQueryBuilder = mockSupabase.__getQueryForTable('project_submissions', 0);
    submissionQueryBuilder.mockResolvedValue({
      data: { id: 'sub-1', user_id: 'test-user-id', status: 'submitted', learner_project_id: 'lp-1' },
      error: null,
    });

    // Call 1: profiles - check role
    const profilesQueryBuilder = mockSupabase.__getQueryForTable('profiles', 1);
    profilesQueryBuilder.mockResolvedValue({ data: { role: 'student' }, error: null });

    // Call 2: project_submissions - update submission
    const submissionUpdateQueryBuilder = mockSupabase.__getQueryForTable('project_submissions', 2);
    submissionUpdateQueryBuilder.mockResolvedValue({ error: null });

    // Call 3: learner_projects - update status
    const lpUpdateQueryBuilder = mockSupabase.__getQueryForTable('learner_projects', 3);
    lpUpdateQueryBuilder.mockResolvedValue({ error: null });

    const request = createMockRequest('PATCH', { action: 'withdraw' }, { id: 'sub-1' });
    const response = await PATCH(request);
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.success).toBe(true);
  });

  it('rejects withdrawal for non-submittable status', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'test-user-id' } },
      error: null,
    });

    // Call 0: project_submissions - fetch submission
    const submissionQueryBuilder = mockSupabase.__getQueryForTable('project_submissions', 0);
    submissionQueryBuilder.mockResolvedValue({
      data: { id: 'sub-1', user_id: 'test-user-id', status: 'approved', learner_project_id: 'lp-1' },
      error: null,
    });

    // Call 1: profiles - check role
    const profilesQueryBuilder = mockSupabase.__getQueryForTable('profiles', 1);
    profilesQueryBuilder.mockResolvedValue({ data: { role: 'student' }, error: null });

    const request = createMockRequest('PATCH', { action: 'withdraw' }, { id: 'sub-1' });
    const response = await PATCH(request);
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.error).toContain('Cannot withdraw');
  });
});