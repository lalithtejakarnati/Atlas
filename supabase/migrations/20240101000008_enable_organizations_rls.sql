-- Enable RLS on Organizations table and establish least-privilege access
-- Created: 2026-11-12 (Phase 4.3.1 corrected)
-- Addresses: Organizations table had RLS disabled with broad grants to anon/authenticated

-- ============================================================
-- 1. ENABLE ROW LEVEL SECURITY
-- ============================================================
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- 2. REVOKE EXCESSIVE TABLE PRIVILEGES
-- ============================================================
-- Remove dangerous broad grants that existed while RLS was disabled
REVOKE ALL ON organizations FROM anon;
REVOKE ALL ON organizations FROM authenticated;
-- Preserve service_role grants (service_role has BYPASSRLS, needs explicit GRANT for table access)
-- postgres superuser retains all privileges automatically

-- ============================================================
-- 3. GRANT MINIMUM NECESSARY TABLE PRIVILEGES
-- ============================================================
-- Public read access for reference data (organization names, slugs)
GRANT SELECT ON organizations TO anon, authenticated;

-- Admin write access requires SQL privileges BEFORE RLS policy evaluation
-- RLS policies only authorize; they don't grant SQL privileges
GRANT INSERT, UPDATE, DELETE ON organizations TO authenticated;
-- NO TRUNCATE grant to anon or authenticated

-- service_role bypasses RLS; retains existing grants (ALL 7 privileges including TRUNCATE)
-- No additional GRANT needed

-- ============================================================
-- 4. DEFINE RLS POLICIES
-- ============================================================

-- Public read: anyone (including anon) can SELECT organizations
-- Scope to authenticated + anon explicitly, not PUBLIC
DROP POLICY IF EXISTS "organizations_public_read" ON organizations;
CREATE POLICY "organizations_public_read" ON organizations
  FOR SELECT
  TO anon, authenticated
  USING (true);

-- Admin write: authenticated admins can INSERT, UPDATE, DELETE
-- Scope to authenticated role only (not PUBLIC)
DROP POLICY IF EXISTS "organizations_admin_all" ON organizations;
CREATE POLICY "organizations_admin_all" ON organizations
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'admin'
    )
  );

-- ============================================================
-- 5. VERIFICATION (no-op, for documentation)
-- ============================================================
-- After this migration:
--   anon:          SELECT only (via organizations_public_read + GRANT SELECT)
--   authenticated: SELECT (via organizations_public_read + GRANT SELECT)
--                  INSERT/UPDATE/DELETE only if profile.role = 'admin'
--                  (via organizations_admin_all + GRANT INSERT/UPDATE/DELETE)
--                  NO TRUNCATE
--   service_role:  ALL 7 privileges (BYPASSRLS, existing grants preserved)
--   postgres:      ALL (superuser)