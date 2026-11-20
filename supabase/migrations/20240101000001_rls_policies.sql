-- Row Level Security Policies for Atlas
-- Created: 2024-01-01

-- Enable RLS on all tables
alter table profiles enable row level security;
alter table learning_preferences enable row level security;
alter table domains enable row level security;
alter table technologies enable row level security;
alter table learning_paths enable row level security;
alter table courses enable row level security;
alter table modules enable row level security;
alter table lessons enable row level security;
alter table content_blocks enable row level security;
alter table lesson_progress enable row level security;
alter table course_progress enable row level security;
alter table bookmarks enable row level security;
alter table notes enable row level security;
alter table workspaces enable row level security;
alter table workspace_files enable row level security;
alter table projects enable row level security;
alter table project_milestones enable row level security;
alter table project_files enable row level security;
alter table challenges enable row level security;
alter table challenge_tests enable row level security;
alter table assessments enable row level security;
alter table assessment_submissions enable row level security;
alter table competency_records enable row level security;
alter table achievements enable row level security;
alter table portfolio_projects enable row level security;
alter table external_resources enable row level security;
alter table content_licenses enable row level security;
alter table notifications enable row level security;
alter table audit_logs enable row level security;

-- Profiles: users can see all profiles, but only update their own
create policy "profiles_select_all" on profiles for select using (true);
create policy "profiles_update_own" on profiles for update using (auth.uid() = id);

-- Learning preferences: users manage their own
create policy "learning_preferences_own" on learning_preferences for all using (auth.uid() = user_id);
-- Public read for portfolio visibility check
create policy "learning_preferences_public_read" on learning_preferences for select using (true);

-- Domains: public read
create policy "domains_public_read" on domains for select using (true);

-- Technologies: public read
create policy "technologies_public_read" on technologies for select using (true);

-- Learning paths: public read
create policy "learning_paths_public_read" on learning_paths for select using (true);

-- Courses: public read
create policy "courses_public_read" on courses for select using (true);

-- Modules: public read
create policy "modules_public_read" on modules for select using (true);

-- Lessons: public read
create policy "lessons_public_read" on lessons for select using (true);

-- Content blocks: public read for published content
create policy "content_blocks_public_read" on content_blocks for select using (true);

-- Lesson progress: users see and manage their own
create policy "lesson_progress_own" on lesson_progress for all using (auth.uid() = user_id);

-- Course progress: users see and manage their own
create policy "course_progress_own" on course_progress for all using (auth.uid() = user_id);

-- Bookmarks: users manage their own
create policy "bookmarks_own" on bookmarks for all using (auth.uid() = user_id);

-- Notes: users manage their own
create policy "notes_own" on notes for all using (auth.uid() = user_id);

-- Workspaces: users manage their own
create policy "workspaces_own" on workspaces for all using (auth.uid() = user_id);

-- Workspace files: users manage their own
create policy "workspace_files_own" on workspace_files for all using (
  exists (select 1 from workspaces where workspaces.id = workspace_files.workspace_id and workspaces.user_id = auth.uid())
);

-- Projects: public read, admins can write
create policy "projects_public_read" on projects for select using (true);
create policy "projects_admin_write" on projects for all using (
  exists (select 1 from profiles where profiles.id = auth.uid() and profiles.role = 'admin')
);

-- Project milestones: public read
create policy "project_milestones_public_read" on project_milestones for select using (true);

-- Project files: users manage their own project files
create policy "project_files_own" on project_files for all using (
  exists (
    select 1 from projects
    where projects.id = project_files.project_id
    and projects.created_by = auth.uid()
  )
);

-- Challenges: public read
create policy "challenges_public_read" on challenges for select using (true);

-- Challenge tests: public read (for verification)
create policy "challenge_tests_public_read" on challenge_tests for select using (true);

-- Assessments: public read
create policy "assessments_public_read" on assessments for select using (true);

-- Assessment submissions: users see their own, admins see all
create policy "assessment_submissions_own" on assessment_submissions for select using (auth.uid() = user_id);
create policy "assessment_submissions_admin" on assessment_submissions for all using (
  exists (select 1 from profiles where profiles.id = auth.uid() and profiles.role = 'admin')
);
create policy "assessment_submissions_insert" on assessment_submissions for insert with check (auth.uid() = user_id);

-- Competency records: users see their own
create policy "competency_records_own" on competency_records for select using (auth.uid() = user_id);
create policy "competency_records_update" on competency_records for update using (auth.uid() = user_id);

-- Achievements: users see their own
create policy "achievements_own" on achievements for select using (auth.uid() = user_id);

-- Portfolio projects: public read for public portfolios, users manage their own
create policy "portfolio_projects_public" on portfolio_projects for select using (
  exists (
    select 1 from profiles
    where profiles.id = portfolio_projects.user_id
    and (
      profiles.id = auth.uid()
      or (select portfolio_visibility from learning_preferences where learning_preferences.user_id = profiles.id) = 'public'
    )
  )
);
create policy "portfolio_projects_own" on portfolio_projects for all using (auth.uid() = user_id);

-- External resources: public read
create policy "external_resources_public_read" on external_resources for select using (true);

-- Content licenses: public read
create policy "content_licenses_public_read" on content_licenses for select using (true);

-- Notifications: users see their own
create policy "notifications_own" on notifications for all using (auth.uid() = user_id);

-- Audit logs: admins only
create policy "audit_logs_admin" on audit_logs for select using (
  exists (select 1 from profiles where profiles.id = auth.uid() and profiles.role = 'admin')
);

-- Admin policies for content management
create policy "domains_admin" on domains for all using (
  exists (select 1 from profiles where profiles.id = auth.uid() and profiles.role = 'admin')
);
create policy "technologies_admin" on technologies for all using (
  exists (select 1 from profiles where profiles.id = auth.uid() and profiles.role = 'admin')
);
create policy "learning_paths_admin" on learning_paths for all using (
  exists (select 1 from profiles where profiles.id = auth.uid() and profiles.role = 'admin')
);
create policy "courses_admin" on courses for all using (
  exists (select 1 from profiles where profiles.id = auth.uid() and profiles.role = 'admin')
);
create policy "modules_admin" on modules for all using (
  exists (select 1 from profiles where profiles.id = auth.uid() and profiles.role = 'admin')
);
create policy "lessons_admin" on lessons for all using (
  exists (select 1 from profiles where profiles.id = auth.uid() and profiles.role = 'admin')
);
create policy "content_blocks_admin" on content_blocks for all using (
  exists (select 1 from profiles where profiles.id = auth.uid() and profiles.role = 'admin')
);
create policy "projects_admin" on projects for all using (
  exists (select 1 from profiles where profiles.id = auth.uid() and profiles.role = 'admin')
);
create policy "challenges_admin" on challenges for all using (
  exists (select 1 from profiles where profiles.id = auth.uid() and profiles.role = 'admin')
);
create policy "assessments_admin" on assessments for all using (
  exists (select 1 from profiles where profiles.id = auth.uid() and profiles.role = 'admin')
);
create policy "external_resources_admin" on external_resources for all using (
  exists (select 1 from profiles where profiles.id = auth.uid() and profiles.role = 'admin')
);
create policy "content_licenses_admin" on content_licenses for all using (
  exists (select 1 from profiles where profiles.id = auth.uid() and profiles.role = 'admin')
);
