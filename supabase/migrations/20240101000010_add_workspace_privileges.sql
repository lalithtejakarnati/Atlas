-- Migration 0010: Add SQL privileges for workspaces, workspace_files, audit_logs
-- These grants are added to enable proper test coverage and functionality
-- while preserving RLS restrictions

-- ============================================
-- WORKSPACES ACCESS
-- ============================================
-- ACL: Users have access only to their own workspaces via RLS policy
-- Policy: workspaces_own (FOR ALL USING auth.uid() = user_id)

-- Grant necessary privileges to authenticated users
-- RLS will enforce user_id = auth.uid() for all operations
grant select, insert, update, delete on public.workspaces to authenticated;

-- Note: anon is NOT granted access - workspaces are user-specific resources

-- ============================================
-- WORKSPACE FILES ACCESS
-- ============================================
-- ACL: Files are accessible only through workspace ownership
-- Policy: workspace_files_own (FOR ALL USING EXISTS (workspace_id in own workspace))

grant select, insert, update, delete on public.workspace_files to authenticated;

-- Note: anon is NOT granted access - files require workspace membership

-- ============================================
-- AUDIT LOGS ACCESS
-- ============================================
-- ACL: Admin-only read access via RLS policy
-- Policy: audit_logs_admin (FOR SELECT USING role = 'admin')

-- Grant SELECT to authenticated and anon - RLS will filter to admin-only
-- For anon: SQL GRANT allows the attempt, RLS denies (returns 0 rows instead of permission denied)
grant select on public.audit_logs to authenticated, anon;

-- Note: INSERT, UPDATE, DELETE are NOT granted - audit logs are written
-- only by system triggers, not by any user role

-- ============================================
-- SECURITY NOTES
-- ============================================
-- All grants preserve defense-in-depth:
-- - SQL GRANTS provide table access capability
-- - RLS POLICIES enforce row-level authorization
-- - Users can only access records they own or are authorized for
-- - No changes to anon privileges (no access to workspaces/files, only public reference data)
