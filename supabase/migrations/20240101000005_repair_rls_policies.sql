-- Repair RLS policies for all tables to ensure proper security

-- ============================================================
-- PROFILES
-- ============================================================
-- Already has: select all, update own
-- No changes needed for basic security, but add insert policy for new users
drop policy if exists "profiles_insert_own" on profiles;
create policy "profiles_insert_own" on profiles for insert with check (auth.uid() = id);

-- ============================================================
-- ORGANIZATIONS - Need admin write policies
-- ============================================================
drop policy if exists "organizations_public_read" on organizations;
create policy "organizations_public_read" on organizations for select using (true);
drop policy if exists "organizations_admin_all" on organizations;
create policy "organizations_admin_all" on organizations for all using (
  exists (select 1 from profiles where profiles.id = auth.uid() and profiles.role = 'admin')
);

-- ============================================================
-- DOMAINS, TECHNOLOGIES, LEARNING_PATHS, COURSES, MODULES, LESSONS, CONTENT_BLOCKS
-- Learners read only; admins write
-- ============================================================
-- These already have public read + admin all policies
-- Verify all have proper admin policies - already present in 0001

-- ============================================================
-- LESSON_PROGRESS, COURSE_PROGRESS, BOOKMARKS, NOTES
-- Users manage their own only
-- ============================================================
-- Already have "own" policies with auth.uid() = user_id
-- Add admin policies for inserting other users' progress
drop policy if exists "lesson_progress_admin" on lesson_progress;
create policy "lesson_progress_admin" on lesson_progress for all using (
  exists (select 1 from profiles where profiles.id = auth.uid() and profiles.role = 'admin')
);

drop policy if exists "course_progress_admin" on course_progress;
create policy "course_progress_admin" on course_progress for all using (
  exists (select 1 from profiles where profiles.id = auth.uid() and profiles.role = 'admin')
);

-- ============================================================
-- WORKSPACES, WORKSPACE_FILES
-- Users manage their own
-- ============================================================
-- Already have "own" policies

-- ============================================================
-- PROJECTS, PROJECT_MILESTONES, PROJECT_FILES
-- Projects public read, admin write
-- Project files: users manage their own project files (already exists)
-- ============================================================
-- Already configured

-- ============================================================
-- CHALLENGES
-- Handled in 0004_protect_challenges.sql
-- ============================================================

-- ============================================================
-- CHALLENGE_TESTS
-- Admin only (no public read) - fixed in 0003
-- ============================================================

-- ============================================================
-- ASSESSMENTS
-- Public read, admin write (already in 0001)
-- ============================================================

-- ============================================================
-- ASSESSMENT_SUBMISSIONS
-- Fixed in 0003 - users insert own, users select own, admin select all
-- ============================================================

-- ============================================================
-- COMPETENCY_RECORDS
-- Fixed in 0003 - users select own, admin insert/update/select
-- ============================================================

-- ============================================================
-- ACHIEVEMENTS
-- Users select own (already in 0001)
-- Add insert policy for system to create achievements
-- ============================================================
drop policy if exists "achievements_insert_system" on achievements;
create policy "achievements_insert_system" on achievements for insert with check (auth.uid() = user_id);

-- ============================================================
-- PORTFOLIO_PROJECTS
-- Already has: public read for public portfolios, users manage own
-- ============================================================

-- ============================================================
-- EXTERNAL_RESOURCES, CONTENT_LICENSES
-- Public read, admin write (already in 0001)
-- ============================================================

-- ============================================================
-- NOTIFICATIONS
-- Users manage own (already in 0001)
-- Add insert for system
-- ============================================================
drop policy if exists "notifications_insert_system" on notifications;
create policy "notifications_insert_system" on notifications for insert with check (auth.uid() = user_id);

-- ============================================================
-- AUDIT_LOGS
-- Admin only (already in 0001)
-- ============================================================

-- ============================================================
-- LEARNING_PREFERENCES
-- Already has: users manage own
-- ============================================================

-- ============================================================
-- Ensure no orphaned tables without policies
-- ============================================================
-- Check each table has RLS enabled and at least one policy
-- The following tables were created in 0000 but don't have explicit policies in 0001:
-- domains, technologies, learning_paths, courses, modules, lessons, content_blocks
-- external_resources, content_licenses
--
-- They DO have public read + admin all policies from 0001 lines 43-187
-- No action needed.