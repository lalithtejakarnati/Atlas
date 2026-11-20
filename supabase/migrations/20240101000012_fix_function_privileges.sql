-- Migration 0012: Fix security vulnerability in SYSTEM FUNCTIONS
--
-- SECURITY ISSUE IDENTIFIED:
-- Migration 0007 (restrict_system_tables.sql) granted EXECUTE privilege on
-- create_achievement and create_notification to BOTH service_role AND authenticated.
--
-- This is a vulnerability because:
-- 1. These are SECURITY DEFINER functions running as postgres
-- 2. authenticated users could call them to bypass system controls
-- 3. Although the functions check current_user, the logic was:
--    IF current_user != 'postgres' AND current_user != 'supabase_admin' THEN RAISE EXCEPTION
--    This would block authenticated users, BUT the grant itself was excessive
--
-- THE FIX:
-- Remove authenticated from the EXECUTE grant, keeping only service_role.
-- Service role functions as intended: server-side operations only.
--
-- REFERENCE: Atlas Stage 5 Security Audit Report
-- Issue: VULN-001 - Function EXECUTE privilege leakage to authenticated role

-- ============================================================
-- REVOKE excessive EXECUTE privileges from authenticated role
-- ============================================================

-- create_achievement: Remove authenticated, keep service_role
REVOKE EXECUTE ON FUNCTION create_achievement(uuid, text, text) FROM authenticated;
GRANT EXECUTE ON FUNCTION create_achievement(uuid, text, text) TO service_role;

-- create_notification: Remove authenticated, keep service_role
REVOKE EXECUTE ON FUNCTION create_notification(uuid, text, text, text) FROM authenticated;
GRANT EXECUTE ON FUNCTION create_notification(uuid, text, text, text) TO service_role;

-- ============================================================
-- VERIFICATION
-- ============================================================
-- After this migration:
-- - service_role: CAN execute create_achievement and create_notification
-- - authenticated: CANNOT execute these functions
-- - anon: CANNOT execute these functions
-- - postgres/superuser: CAN execute (via superuser privileges)

-- ============================================================
-- RELATED POLICIES
-- ============================================================
-- Note: The INSERT policies on achievements and notifications table
-- already restrict direct INSERT to RLS-protected operations.
-- These functions are the ONLY authorized INSERT path for these tables
-- (called by server-side processes via service_role).
