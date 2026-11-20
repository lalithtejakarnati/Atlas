-- Migration 0011: Revise audit_logs SELECT privileges and add missing grants
-- Correction: anon should NOT have SELECT on audit_logs (admin-only data)
-- This migration is a forward migration to fix migration 0010 and add missing grants
--
-- REQUIREMENTS:
-- - authenticated: SELECT (via RLS policy allows only admins for audit_logs)
-- - anon: no privileges on audit_logs
-- - bookmarks, notes, notifications: user-own access only
-- - projects, project_milestones, project_files, external_resources, content_licenses: public read only
-- - No INSERT, UPDATE, DELETE for anon on any table

-- Revoke unintended anon SELECT grant from migration 0010
revoke select on public.audit_logs from anon;

-- Ensure authenticated has SELECT on audit_logs (for RLS testing compatibility)
-- Note: RLS policy audit_logs_admin enforces admin-only access
grant select on public.audit_logs to authenticated;

-- ============================================================
-- USER-OWN TABLES: Grants for authenticated only
-- RLS policies enforce user_id = auth.uid() (no anon access)
-- ============================================================

-- Bookmarks: user can manage their own bookmarks
grant select, insert, update, delete on public.bookmarks to authenticated;

-- Notes: user can manage their own notes
grant select, insert, update, delete on public.notes to authenticated;

-- Notifications: service-role only (INSERT via create_notification function)
-- Users cannot fabricate system notifications
-- Only postgres/supabase_admin can call create_notification function
grant select, update, delete on public.notifications to authenticated;
-- Note: INSERT is NOT granted - notifications are created only via server-side functions

-- ============================================================
-- PUBLIC READ TABLES: Grants for both roles
-- RLS policies enforce write restrictions (admin only or own)
-- ============================================================

-- Projects: public read, admin write
-- RLS policy projects_public_read exists for SELECT
-- Need to add or ensure policy for INSERT/UPDATE/DELETE (admin only)
drop policy if exists "projects_admin_write" on projects;
create policy "projects_admin_write" on projects for all using (
  exists (select 1 from profiles where profiles.id = auth.uid() and profiles.role = 'admin')
);
grant select on public.projects to authenticated, anon;
grant insert, update, delete on public.projects to authenticated;

-- Project milestones: public read, admin write
-- RLS policy project_milestones_public_read exists for SELECT
-- Need to add policy for INSERT/UPDATE/DELETE (admin only)
drop policy if exists "project_milestones_admin_write" on project_milestones;
create policy "project_milestones_admin_write" on project_milestones for all using (
  exists (select 1 from profiles where profiles.id = auth.uid() and profiles.role = 'admin')
);
grant select on public.project_milestones to authenticated, anon;
grant insert, update, delete on public.project_milestones to authenticated;

-- Project files: user-own access (authenticated only)
grant select, insert, update, delete on public.project_files to authenticated;

-- External resources: public read, admin write
-- RLS policy external_resources_public_read exists for SELECT
drop policy if exists "external_resources_admin_write" on external_resources;
create policy "external_resources_admin_write" on external_resources for all using (
  exists (select 1 from profiles where profiles.id = auth.uid() and profiles.role = 'admin')
);
grant select on public.external_resources to authenticated, anon;
grant insert, update, delete on public.external_resources to authenticated;

-- Content licenses: public read, admin write
-- RLS policy content_licenses_public_read exists for SELECT
drop policy if exists "content_licenses_admin_write" on content_licenses;
create policy "content_licenses_admin_write" on content_licenses for all using (
  exists (select 1 from profiles where profiles.id = auth.uid() and profiles.role = 'admin')
);
grant select on public.content_licenses to authenticated, anon;
grant insert, update, delete on public.content_licenses to authenticated;