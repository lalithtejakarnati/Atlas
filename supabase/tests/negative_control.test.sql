-- Negative Control Test
-- This test intentionally fails to verify the test runner detects FAIL assertions.
-- Run separately: ATLAS_TEST_ALLOW_DISPOSABLE_DB=1 node -e "require('./run-db-tests').runNegativeControl()"

\set ON_ERROR_STOP on

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Setup auth schema (minimal)
CREATE SCHEMA IF NOT EXISTS auth;
CREATE TABLE IF NOT EXISTS auth.users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text
);

CREATE OR REPLACE FUNCTION auth.uid()
RETURNS uuid
LANGUAGE sql
STABLE
AS $$
  SELECT (current_setting('request.jwt.claims', true)::jsonb ->> 'sub')::uuid
$$;

INSERT INTO auth.users (id, email) VALUES
  ('11111111-1111-1111-1111-111111111111', 'learner@test.com')
ON CONFLICT (id) DO NOTHING;

-- Test table for negative control
CREATE TABLE test_negative_control (id int PRIMARY KEY);

-- This should pass
DO $$
BEGIN
  RAISE NOTICE 'PASS: Positive control - always passes';
END;
$$;

-- This should FAIL - negative control
DO $$
BEGIN
  RAISE NOTICE 'FAIL: Negative control - intentional failure to verify runner detects failures';
END;
$$;
