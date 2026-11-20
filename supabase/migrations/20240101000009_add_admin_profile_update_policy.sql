-- Migration 0009: Add admin-only profile UPDATE policy
-- Allows administrators to update other users' profile roles
-- Required for admin promotion/demotion functionality
-- Preserves existing profiles_update_own policy for self-updates

-- ============================================
-- Admin profile UPDATE authorization
-- ============================================

DROP POLICY IF EXISTS "profiles_admin_promote" ON public.profiles;

-- Policy allows authenticated admins to UPDATE any profile
-- The UPDATE itself must still pass WITH CHECK policies if they exist
CREATE POLICY "profiles_admin_promote"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles
      WHERE profiles.id = auth.uid()
        AND profiles.role = 'admin'
    )
  );

-- ============================================
-- Verification
-- ============================================
-- After this migration:
--   - Learners: cannot UPDATE own role (trigger blocks, RLS restricts)
--   - Learners: cannot UPDATE other profiles (RLS: policies only allow self-update)
--   - Admins: CAN UPDATE any profile to change roles (for promotion/demotion)
--   - service_role: BYPASSRLS (retains all privileges)
--   - postgres: superuser (retains all privileges)