-- Production Security Verification Script
-- Run this AFTER deploying migration 0012_fix_function_privileges.sql
-- Connect via Supabase dashboard SQL editor or psql

\set ON_ERROR_STOP on

\echo '============================================================'
\echo 'PRODUCTION SECURITY VERIFICATION'
\echo '============================================================'
\echo ''
\echo 'This script verifies that migration 0012 has been applied correctly.'
\echo 'Run AFTER the fix has been deployed to production.'
\echo ''

-- ============================================================
-- CHECK 1: Function Privileges
-- ============================================================
\echo '=== CHECK 1: Function Privileges ==='
\echo ''

SELECT 'create_achievement' as func,
  has_function_privilege('authenticated', 'create_achievement(uuid, text, text)', 'execute') as authenticated_can_exec,
  has_function_privilege('service_role', 'create_achievement(uuid, text, text)', 'execute') as service_role_can_exec,
  CASE
    WHEN NOT has_function_privilege('authenticated', 'create_achievement(uuid, text, text)', 'execute')
      AND has_function_privilege('service_role', 'create_achievement(uuid, text, text)', 'execute')
    THEN 'PASS'
    ELSE 'FAIL'
  END as status
UNION ALL
SELECT 'create_notification' as func,
  has_function_privilege('authenticated', 'create_notification(uuid, text, text, text)', 'execute') as authenticated_can_exec,
  has_function_privilege('service_role', 'create_notification(uuid, text, text, text)', 'execute') as service_role_can_exec,
  CASE
    WHEN NOT has_function_privilege('authenticated', 'create_notification(uuid, text, text, text)', 'execute')
      AND has_function_privilege('service_role', 'create_notification(uuid, text, text, text)', 'execute')
    THEN 'PASS'
    ELSE 'FAIL'
  END as status
UNION ALL
SELECT 'validate_challenge_answer' as func,
  has_function_privilege('authenticated', 'validate_challenge_answer(uuid, text)', 'execute') as authenticated_can_exec,
  has_function_privilege('service_role', 'validate_challenge_answer(uuid, text)', 'execute') as service_role_can_exec,
  CASE
    WHEN has_function_privilege('authenticated', 'validate_challenge_answer(uuid, text)', 'execute')
      AND NOT has_function_privilege('service_role', 'validate_challenge_answer(uuid, text)', 'execute')
    THEN 'PASS'
    ELSE 'FAIL'
  END as status;

-- ============================================================
-- CHECK 2: Organizations Table Privileges
-- ============================================================
\echo ''
\echo '=== CHECK 2: Organizations Table Privileges ==='
\echo ''

SELECT
  has_table_privilege('anon', 'organizations', 'SELECT') as anon_select,
  has_table_privilege('anon', 'organizations', 'INSERT') as anon_insert,
  has_table_privilege('authenticated', 'organizations', 'SELECT') as auth_select,
  has_table_privilege('authenticated', 'organizations', 'INSERT') as auth_insert;

-- ============================================================
-- CHECK 3: RLS Status on All Tables
-- ============================================================
\echo ''
\echo '=== CHECK 3: RLS Status on All Tables ==='
\echo ''

SELECT count(*) as tables_with_rls_disabled
FROM pg_class
WHERE relkind = 'r'
  AND relnamespace = 'public'::regnamespace
  AND NOT relrowsecurity;

-- ============================================================
-- SUMMARY
-- ============================================================
\echo ''
\echo '=== SUMMARY ==='
\echo ''
\echo 'All checks should show PASS for production readiness.'
\echo ''
\echo 'Expected results:'
\echo '  - Function privileges: authenticated cannot execute create_achievement/create_notification'
\echo '  - Organizations: anon has SELECT, neither has INSERT (RLS blocks)'
\echo '  - RLS: All tables enabled (count should be 0)'
\echo ''
\echo '============================================================'