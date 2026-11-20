-- Stage 5 Comprehensive Validation Script
-- This script validates all security assertions independently

\set ON_ERROR_STOP on

-- ============================================================
-- SECTION 1: Database Identity Verification
-- ============================================================
\echo '=== SECTION 1: DATABASE IDENTITY VERIFICATION ==='

-- Verify we're on a disposable test database
SELECT current_database() as database_name;

-- Verify server port
SELECT inet_server_port() as server_port;

-- Verify we're not on the recovered database
SELECT
  CASE
    WHEN inet_server_port() = 54322 THEN 'ERROR: Connected to recovered database port!'
    ELSE 'OK: Not connected to recovered database port'
  END as port_check;

-- ============================================================
-- SECTION 2: Table Inventory and RLS Status
-- ============================================================
\echo '=== SECTION 2: TABLE INVENTORY AND RLS STATUS ==='

-- Count all user tables (excluding system schemas)
SELECT
  count(*) as total_tables
FROM pg_tables
WHERE schemaname = 'public';

-- Verify RLS is enabled on all tables
SELECT
  relname as table_name,
  relrowsecurity as rls_enabled
FROM pg_class
WHERE relkind = 'r'
  AND relnamespace = 'public'::regnamespace
ORDER BY relname;

-- Find any table WITHOUT RLS enabled
SELECT
  relname as table_without_rls
FROM pg_class
WHERE relkind = 'r'
  AND relnamespace = 'public'::regnamespace
  AND NOT relrowsecurity;

-- ============================================================
-- SECTION 3: Role Privileges Verification
-- ============================================================
\echo '=== SECTION 3: ROLE PRIVILEGES VERIFICATION ==='

-- Check postgres superuser privileges
\echo '--- postgres role privileges on organizations ---'
SELECT
  has_table_privilege('postgres', 'organizations', 'SELECT') as has_select,
  has_table_privilege('postgres', 'organizations', 'INSERT') as has_insert,
  has_table_privilege('postgres', 'organizations', 'UPDATE') as has_update,
  has_table_privilege('postgres', 'organizations', 'DELETE') as has_delete;

\echo '--- Service role privileges on organizations ---'
SELECT
  has_table_privilege('service_role', 'organizations', 'SELECT') as has_select,
  has_table_privilege('service_role', 'organizations', 'INSERT') as has_insert,
  has_table_privilege('service_role', 'organizations', 'UPDATE') as has_update,
  has_table_privilege('service_role', 'organizations', 'DELETE') as has_delete;

\echo '--- Authenticated role privileges on organizations ---'
SELECT
  has_table_privilege('authenticated', 'organizations', 'SELECT') as has_select,
  has_table_privilege('authenticated', 'organizations', 'INSERT') as has_insert,
  has_table_privilege('authenticated', 'organizations', 'UPDATE') as has_update,
  has_table_privilege('authenticated', 'organizations', 'DELETE') as has_delete;

\echo '--- Anonymous role privileges on organizations ---'
SELECT
  has_table_privilege('anon', 'organizations', 'SELECT') as has_select,
  has_table_privilege('anon', 'organizations', 'INSERT') as has_insert;

-- ============================================================
-- SECTION 4: Function Definitions and Privileges
-- ============================================================
\echo '=== SECTION 4: FUNCTION DEFINITIONS AND PRIVILEGES ==='

-- List all functions in public schema
SELECT
  proname as function_name,
  prosecdef as is_security_definer,
  pg_get_functiondef(p.oid) as definition_preview
FROM pg_proc p
JOIN pg_namespace n ON p.pronamespace = n.oid
WHERE n.nspname = 'public'
ORDER BY proname;

-- Check EXECUTE privileges on create_achievement
\echo '--- EXECUTE privileges on create_achievement ---'
SELECT
  has_function_privilege('anon', 'create_achievement(uuid, text, text)', 'execute') as anon_can_execute,
  has_function_privilege('authenticated', 'create_achievement(uuid, text, text)', 'execute') as authenticated_can_execute,
  has_function_privilege('service_role', 'create_achievement(uuid, text, text)', 'execute') as service_role_can_execute;

-- Check EXECUTE privileges on create_notification
\echo '--- EXECUTE privileges on create_notification ---'
SELECT
  has_function_privilege('anon', 'create_notification(uuid, text, text, text)', 'execute') as anon_can_execute,
  has_function_privilege('authenticated', 'create_notification(uuid, text, text, text)', 'execute') as authenticated_can_execute,
  has_function_privilege('service_role', 'create_notification(uuid, text, text, text)', 'execute') as service_role_can_execute;

-- Check validate_challenge_answer privileges
\echo '--- EXECUTE privileges on validate_challenge_answer ---'
SELECT
  has_function_privilege('anon', 'validate_challenge_answer(uuid, text)', 'execute') as anon_can_execute,
  has_function_privilege('authenticated', 'validate_challenge_answer(uuid, text)', 'execute') as authenticated_can_execute,
  has_function_privilege('service_role', 'validate_challenge_answer(uuid, text)', 'execute') as service_role_can_execute;

-- ============================================================
-- SECTION 5: search_path Configuration
-- ============================================================
\echo '=== SECTION 5: search_path CONFIGURATION ==='

-- Check search_path for SECURITY DEFINER functions
SELECT
  proname as function_name,
  proconfig as function_config
FROM pg_proc
WHERE pronamespace = 'public'::regnamespace
  AND prosecdef
  AND proname IN ('validate_challenge_answer', 'create_achievement', 'create_notification', 'validate_profile_role', 'update_competency_record');

-- ============================================================
-- SECTION 6: Policy Verification
-- ============================================================
\echo '=== SECTION 6: POLICY VERIFICATION ==='

-- Verify all policies for challenges table
SELECT
  polname as policy_name,
  polrole as policy_role,
  pg_get_expr(polqual, polrelid) as policy_qual
FROM pg_policy
WHERE polrelid = 'challenges'::regclass
ORDER BY polname;

-- Verify organizations policies
SELECT
  polname as policy_name,
  polrole as policy_role,
  pg_get_expr(polqual, polrelid) as policy_qual
FROM pg_policy
WHERE polrelid = 'organizations'::regclass
ORDER BY polname;

-- Verify profiles policies
SELECT
  polname as policy_name,
  polrole as policy_role,
  pg_get_expr(polqual, polrelid) as policy_qual
FROM pg_policy
WHERE polrelid = 'profiles'::regclass
ORDER BY polname;

-- ============================================================
-- SECTION 7: View Security Verification
-- ============================================================
\echo '=== SECTION 7: VIEW SECURITY VERIFICATION ==='

-- Check challenges_public_view structure
SELECT
  table_name,
  column_name,
  is_nullable
FROM information_schema.columns
WHERE table_name = 'challenges_public_view'
ORDER BY ordinal_position;

-- Check challenge_tests_public_view structure
SELECT
  table_name,
  column_name,
  is_nullable
FROM information_schema.columns
WHERE table_name = 'challenge_tests_public_view'
ORDER BY ordinal_position;

-- Verify views are SECURITY DEFINER
SELECT
  viewname,
  definition
FROM pg_views
WHERE schemaname = 'public'
  AND viewname IN ('challenges_public_view', 'challenge_tests_public_view');