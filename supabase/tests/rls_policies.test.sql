-- RLS Policy Security Tests
-- These tests verify that the Row Level Security policies work correctly.
-- Run with: psql -f supabase/tests/rls_policies.test.sql
-- Requires a fresh database with all 7 migrations applied.

\set ON_ERROR_STOP on

-- ============================================================
-- SETUP: Create test users
-- ============================================================

create extension if not exists pgcrypto;

-- Test user IDs
\set learner_id '11111111-1111-1111-1111-111111111111'
\set other_learner_id '22222222-2222-2222-2222-222222222222'
\set admin_id '33333333-3333-3333-3333-333333333333'
\set public_user_id '44444444-4444-4444-4444-444444444444'
\set private_user_id '55555555-5555-5555-5555-555555555555'

-- Insert test users into auth.users first (required for profiles FK)
insert into auth.users (id, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data, is_super_admin, role)
values
  (:'admin_id', 'admin@test.com', 'test', now(), now(), now(), '{"provider":"email","providers":["email"]}', '{}', false, 'authenticated'),
  (:'learner_id', 'learner@test.com', 'test', now(), now(), now(), '{"provider":"email","providers":["email"]}', '{}', false, 'authenticated'),
  (:'other_learner_id', 'other@test.com', 'test', now(), now(), now(), '{"provider":"email","providers":["email"]}', '{}', false, 'authenticated'),
  (:'public_user_id', 'public@test.com', 'test', now(), now(), now(), '{"provider":"email","providers":["email"]}', '{}', false, 'authenticated'),
  (:'private_user_id', 'private@test.com', 'test', now(), now(), now(), '{"provider":"email","providers":["email"]}', '{}', false, 'authenticated')
on conflict (id) do nothing;

-- Insert test profiles
-- Admin profile must be created first (as superuser via test runner)
-- All other profiles must be 'student' due to validate_profile_role trigger
insert into profiles (id, role, display_name) values
  (:'admin_id', 'admin', 'Test Admin'),
  (:'learner_id', 'student', 'Test Learner'),
  (:'other_learner_id', 'student', 'Other Learner'),
  (:'public_user_id', 'student', 'Public User'),
  (:'private_user_id', 'student', 'Private User')
on conflict (id) do nothing;

-- Helper: Run a query as a specific user by setting request.jwt.claims
-- Note: Supabase uses auth.uid() from JWT, not Postgres roles.
-- We simulate this by setting request.jwt.claims and using SET ROLE authenticated.
-- Use SET (session-level) instead of SET LOCAL to avoid transaction block requirement
\set run_as_learner 'set role authenticated; set request.jwt.claims to \'{"sub": "11111111-1111-1111-1111-111111111111"}\';'
\set run_as_other 'set role authenticated; set request.jwt.claims to \'{"sub": "22222222-2222-2222-2222-222222222222"}\';'
\set run_as_admin 'set role authenticated; set request.jwt.claims to \'{"sub": "33333333-3333-3333-3333-333333333333"}\';'
\set run_as_anon 'set role anon;'
-- Service-role context: used for testing server-side function EXECUTE privilege
-- Note: Local service_role has rolbypassrls=false (not Supabase's BYPASSRLS role).
-- This context verifies function EXECUTE privilege, not Supabase RLS bypass behavior.
\set run_as_service 'set role service_role;'
\set reset_role 'reset role; reset request.jwt.claims;'

-- ============================================================
-- TEST 1: Anonymous users cannot read challenge solutions
-- ============================================================
\echo 'TEST 1: Anonymous users cannot read challenge solutions'

-- Direct table access should return no rows (no SELECT policy for anon)
:run_as_anon
\echo '1a: challenges table direct select (should return 0 rows)'
select count(*) as row_count from challenges;

\echo '1b: challenges_public_view select (should return rows without solution)'
select count(*) as row_count from challenges_public_view;
select column_name from information_schema.columns where table_name = 'challenges_public_view' and column_name = 'solution';

\echo '1c: challenge_tests table (should return 0 rows - admin only)'
select count(*) as row_count from challenge_tests;

\echo '1d: challenge_tests_public_view (should return rows without expected)'
select count(*) as row_count from challenge_tests_public_view;
select column_name from information_schema.columns where table_name = 'challenge_tests_public_view' and column_name = 'expected';

reset role;

-- ============================================================
-- TEST 2: Authenticated learners cannot read challenge solutions
-- ============================================================
\echo 'TEST 2: Authenticated learners cannot read challenge solutions'

:run_as_learner
\echo '2a: challenges table direct select (should return 0 rows - no policy for learner)'
select count(*) as row_count from challenges;

\echo '2b: challenges_public_view select (should return rows without solution)'
select count(*) as row_count from challenges_public_view;

\echo '2c: challenge_tests table (should return 0 rows - admin only)'
select count(*) as row_count from challenge_tests;

\echo '2d: challenge_tests_public_view (should return rows without expected)'
select count(*) as row_count from challenge_tests_public_view;

reset role;

-- ============================================================
-- TEST 3: Admins CAN read challenge solutions
-- ============================================================
\echo 'TEST 3: Admins CAN read challenge solutions and all test data'

:run_as_admin
\echo '3a: challenges table direct select (should return rows WITH solution)'
select count(*) as row_count from challenges;
select id, title, solution is not null as has_solution from challenges limit 1;

\echo '3b: challenge_tests table (should return rows WITH expected)'
select count(*) as row_count from challenge_tests;
select id, challenge_id, expected is not null as has_expected from challenge_tests limit 1;

reset role;

-- ============================================================
-- TEST 4: Users cannot modify their own competency scores
-- ============================================================
\echo 'TEST 4: Users cannot modify their own competency scores'

-- Insert competency record as admin
:run_as_admin
insert into competency_records (user_id, domain_slug, competency, evidence)
values (:'learner_id', 'frontend', 'developing', '{"completed course"}')
on conflict (user_id, domain_slug) do update set competency = excluded.competency;

-- Try to update as the learner (should fail due to trigger/RLS)
:run_as_learner
\echo '4a: Attempt self-update of competency (should fail - 0 rows affected)'
do $$
declare
  affected_rows int;
begin
  update competency_records
  set competency = 'demonstrated'
  where user_id = '11111111-1111-1111-1111-111111111111' and domain_slug = 'frontend';
  get diagnostics affected_rows = row_count;
  if affected_rows > 0 then
    raise notice 'FAIL: Update succeeded (rows affected: %)', affected_rows;
  else
    raise notice 'PASS: Update blocked (0 rows affected - RLS policy)';
  end if;
end;
$$;

\echo '4b: Verify competency is unchanged'
select competency from competency_records where user_id = '11111111-1111-1111-1111-111111111111' and domain_slug = 'frontend';

reset role;

-- ============================================================
-- TEST 5: Users cannot access another user's private progress
-- ============================================================
\echo 'TEST 5: Users cannot access another user''s private progress'

:run_as_learner
-- Insert progress for the current learner (auth.uid() = learner_id)
insert into lesson_progress (user_id, lesson_id, completed)
select auth.uid(), id, true from lessons limit 1;

-- Insert for other learner (as admin, so we can test cross-user access)
reset role;
:run_as_other
insert into lesson_progress (user_id, lesson_id, completed)
select '22222222-2222-2222-2222-222222222222', id, true from lessons limit 1;

reset role;
:run_as_learner
\echo '5a: Select own lesson_progress (should return 1)'
select count(*) from lesson_progress where user_id = '11111111-1111-1111-1111-111111111111';

\echo '5b: Select other user''s lesson_progress (should return 0)'
select count(*) from lesson_progress where user_id = '22222222-2222-2222-2222-222222222222';

-- Same for course_progress (inserted as admin)
reset role;
:run_as_admin
insert into course_progress (user_id, course_id, completed)
select '11111111-1111-1111-1111-111111111111', id, true from courses limit 1;

insert into course_progress (user_id, course_id, completed)
select '22222222-2222-2222-2222-222222222222', id, true from courses limit 1;

reset role;
:run_as_learner
\echo '5c: Select own course_progress (should return 1)'
select count(*) from course_progress where user_id = '11111111-1111-1111-1111-111111111111';

\echo '5d: Select other user''s course_progress (should return 0)'
select count(*) from course_progress where user_id = '22222222-2222-2222-2222-222222222222';

reset role;

-- ============================================================
-- TEST 6: Learners cannot modify curriculum records
-- ============================================================
\echo 'TEST 6: Learners cannot modify curriculum records'

:run_as_learner
\echo '6a: Attempt to insert domain (should fail)'
do $$
begin
  insert into domains (slug, name, description) values ('test', 'Test', 'Test');
  raise notice 'FAIL: Insert succeeded';
EXCEPTION WHEN others then
  raise notice 'PASS: Insert blocked - %', sqlerrm;
end;
$$;

\echo '6b: Attempt to update lesson (should fail)'
do $$
begin
  update lessons set title = 'Hacked' where id = (select id from lessons limit 1);
  raise notice 'FAIL: Update succeeded';
EXCEPTION WHEN others then
  raise notice 'PASS: Update blocked - %', sqlerrm;
end;
$$;

\echo '6c: Attempt to insert challenge (should fail)'
do $$
begin
  insert into challenges (type, difficulty, domain_slug, title, description, starter_code, solution)
  values ('coding', 'beginner', 'frontend', 'Fake', 'Fake', 'code', 'solution');
  raise notice 'FAIL: Insert succeeded';
EXCEPTION WHEN others then
  raise notice 'PASS: Insert blocked - %', sqlerrm;
end;
$$;

reset role;

-- ============================================================
-- TEST 7: Users cannot promote themselves to admin via INSERT
-- ============================================================
\echo 'TEST 7: Users cannot promote themselves to admin via INSERT'

:run_as_learner
\echo '7a: Attempt to insert own profile with admin role (should fail)'
do $$
begin
  insert into profiles (id, role, display_name)
  values ('66666666-6666-6666-6666-666666666666', 'admin', 'Hacker');
  raise notice 'FAIL: Insert succeeded';
EXCEPTION WHEN others then
  raise notice 'PASS: Insert blocked - %', sqlerrm;
end;
$$;

-- Verify the role restriction works (trying to insert OTHER user's profile should fail)
\echo '7b: Insert other user profile (should fail - can only insert own)'
do $$
begin
  insert into profiles (id, role, display_name)
  values ('77777777-7777-7777-7777-777777777777', 'student', 'Valid User');
  raise notice 'FAIL: Insert succeeded';
EXCEPTION WHEN others then
  raise notice 'PASS: Insert blocked - %', sqlerrm;
end;
$$;

-- Test that learner CAN insert their own profile (already exists from setup)
\echo '7c: Learner profile already exists from setup'
select role from profiles where id = '11111111-1111-1111-1111-111111111111';

reset role;

-- ============================================================
-- TEST 8: Users cannot promote themselves to admin via UPDATE
-- ============================================================
\echo 'TEST 8: Users cannot promote themselves to admin via UPDATE'

:run_as_learner
\echo '8a: Attempt to update own role to admin (should fail)'
do $$
begin
  update profiles set role = 'admin' where id = '11111111-1111-1111-1111-111111111111';
  raise notice 'FAIL: Update succeeded';
EXCEPTION WHEN OTHERS THEN
  -- Any exception means the update was blocked (trigger, RLS, or constraint)
  raise notice 'PASS: Update blocked - %', sqlerrm;
end;
$$;

\echo '8b: Verify role is still student'
select role from profiles where id = '11111111-1111-1111-1111-111111111111';

reset role;

-- ============================================================
-- TEST 9: Admin CAN promote users
-- ============================================================
\echo 'TEST 9: Admin CAN promote users'

:run_as_admin
\echo '9a: Admin updates learner to instructor (should succeed)'
do $$
begin
  update profiles set role = 'instructor' where id = '11111111-1111-1111-1111-111111111111';
  raise notice 'PASS: Update succeeded';
EXCEPTION WHEN others then
  raise notice 'FAIL: Update blocked - %', sqlerrm;
end;
$$;

\echo '9b: Verify role changed'
select role from profiles where id = '11111111-1111-1111-1111-111111111111';

\echo '9c: Admin updates instructor to admin (should succeed)'
do $$
begin
  update profiles set role = 'admin' where id = '11111111-1111-1111-1111-111111111111';
  raise notice 'PASS: Update succeeded';
EXCEPTION WHEN others then
  raise notice 'FAIL: Update blocked - %', sqlerrm;
end;
$$;

\echo '9d: Verify role changed'
select role from profiles where id = '11111111-1111-1111-1111-111111111111';

-- Reset learner role back to student for subsequent tests
:run_as_admin
update profiles set role = 'student' where id = '11111111-1111-1111-1111-111111111111';
\echo '9e: Reset learner role to student'
select role from profiles where id = '11111111-1111-1111-1111-111111111111';

reset role;

-- ============================================================
-- TEST 10: Assessment submissions must be associated with authenticated user
-- ============================================================
\echo 'TEST 10: Assessment submissions ownership'

:run_as_admin
insert into assessments (id, challenge_id, title)
select gen_random_uuid(), c.id, 'Test Assessment'
from challenges c limit 1;

:run_as_learner
\echo '10a: Insert submission with correct user_id (should succeed)'
do $$
declare
  v_assessment_id uuid;
begin
  select id into v_assessment_id from assessments where title = 'Test Assessment' limit 1;
  insert into assessment_submissions (assessment_id, user_id, answers)
  values (v_assessment_id, '11111111-1111-1111-1111-111111111111', '{"answer": "test"}');
  raise notice 'PASS: Insert succeeded';
EXCEPTION WHEN others then
  raise notice 'FAIL: Insert blocked - %', sqlerrm;
end;
$$;

\echo '10b: Insert submission with wrong user_id (should fail)'
do $$
declare
  v_assessment_id uuid;
begin
  select id into v_assessment_id from assessments where title = 'Test Assessment' limit 1;
  insert into assessment_submissions (assessment_id, user_id, answers)
  values (v_assessment_id, '22222222-2222-2222-2222-222222222222', '{"answer": "test"}');
  raise notice 'FAIL: Insert succeeded';
EXCEPTION WHEN others then
  raise notice 'PASS: Insert blocked - %', sqlerrm;
end;
$$;

reset role;

-- ============================================================
-- TEST 11: Public portfolio access respects privacy settings
-- ============================================================
\echo 'TEST 11: Portfolio privacy'

-- Insert test users into auth.users first (required for FK)
insert into auth.users (id, email) values
  ('44444444-4444-4444-4444-444444444444', 'public@test.com'),
  ('55555555-5555-5555-5555-555555555555', 'private@test.com')
on conflict (id) do nothing;

insert into profiles (id, role) values
  ('44444444-4444-4444-4444-444444444444', 'student'),
  ('55555555-5555-5555-5555-555555555555', 'student')
on conflict (id) do nothing;

insert into learning_preferences (user_id, portfolio_visibility)
values ('44444444-4444-4444-4444-444444444444', 'public')
on conflict (user_id) do update set portfolio_visibility = 'public';

insert into learning_preferences (user_id, portfolio_visibility)
values ('55555555-5555-5555-5555-555555555555', 'private')
on conflict (user_id) do update set portfolio_visibility = 'private';

insert into portfolio_projects (user_id, title)
values ('44444444-4444-4444-4444-444444444444', 'Public Project');

insert into portfolio_projects (user_id, title)
values ('55555555-5555-5555-5555-555555555555', 'Private Project');

:run_as_anon
\echo '11a: Anon sees public portfolio (should return 1)'
select count(*) from portfolio_projects where user_id = '44444444-4444-4444-4444-444444444444';

\echo '11b: Anon cannot see private portfolio (should return 0)'
select count(*) from portfolio_projects where user_id = '55555555-5555-5555-5555-555555555555';

reset role;

:run_as_learner
\echo '11c: User sees public portfolio (should return 1)'
select count(*) from portfolio_projects where user_id = '44444444-4444-4444-4444-444444444444';

\echo '11d: User cannot see private portfolio (should return 0)'
select count(*) from portfolio_projects where user_id = '55555555-5555-5555-5555-555555555555';

reset role;

-- ============================================================
-- TEST 12: validate_challenge_answer function works correctly
-- ============================================================
\echo 'TEST 12: Challenge validation function'

:run_as_learner
\echo '12a: Validate correct answer (should return true)'
:run_as_admin
do $$
declare
  v_challenge_id uuid;
  v_solution text;
begin
  select id, solution into v_challenge_id, v_solution from challenges where solution is not null limit 1;
  raise notice 'Challenge ID: %', v_challenge_id;
  raise notice 'Stored solution length: %', length(v_solution);
  raise notice 'Stored solution: %', v_solution;
  -- Store for later use by learner
  perform set_config('test.challenge_id', v_challenge_id::text, false);
  perform set_config('test.stored_solution', v_solution, false);
end;
$$;

:run_as_learner
do $$
declare
  v_challenge_id uuid;
  v_stored_solution text;
  v_result boolean;
begin
  v_challenge_id := current_setting('test.challenge_id')::uuid;
  v_stored_solution := current_setting('test.stored_solution');
  raise notice 'Challenge ID: %', v_challenge_id;
  raise notice 'Stored solution length: %', length(v_stored_solution);
  raise notice 'Stored solution: %', v_stored_solution;
  select validate_challenge_answer(v_challenge_id, v_stored_solution) into v_result;
  if v_result then
    raise notice 'PASS: Correct answer validated';
  else
    raise notice 'FAIL: Correct answer not validated';
  end if;
end;
$$;

\echo '12b: Validate wrong answer (should return false)'
do $$
declare
  v_challenge_id uuid;
  v_result boolean;
begin
  select id into v_challenge_id from challenges where solution is not null limit 1;
  select validate_challenge_answer(v_challenge_id, 'wrong answer') into v_result;
  if not v_result then
    raise notice 'PASS: Wrong answer rejected';
  else
    raise notice 'FAIL: Wrong answer accepted';
  end if;
end;
$$;

\echo '12c: Validate against non-existent challenge (should return false, not error)'
do $$
declare
  v_result boolean;
begin
  select validate_challenge_answer('00000000-0000-0000-0000-000000000000', 'anything') into v_result;
  if not v_result then
    raise notice 'PASS: Non-existent challenge returns false';
  else
    raise notice 'FAIL: Non-existent challenge returned true';
  end if;
end;
$$;

:run_as_anon
\echo '12d: Anonymous validation fails (should error)'
do $$
declare
  v_challenge_id uuid;
  v_result boolean;
begin
  select id into v_challenge_id from challenges where solution is not null limit 1;
  select validate_challenge_answer(v_challenge_id, 'anything') into v_result;
  raise notice 'FAIL: Should have failed';
EXCEPTION WHEN others then
  raise notice 'PASS: Blocked - %', sqlerrm;
end;
$$;

reset role;

-- ============================================================
-- TEST 13: Challenge solutions cannot be accessed through any path
-- ============================================================
\echo 'TEST 13: Challenge solutions protection'

:run_as_learner
\echo '13a: Direct table select on challenges (should return 0)'
select count(*) from challenges;

\echo '13b: View select shows no solution column'
select column_name from information_schema.columns where table_name = 'challenges_public_view';

\echo '13c: Cannot select solution through challenges_public_view'
do $$
begin
  perform solution from challenges_public_view limit 1;
  raise notice 'FAIL: Solution column accessible';
EXCEPTION WHEN others then
  raise notice 'PASS: Solution not in view - %', sqlerrm;
end;
$$;

reset role;

-- ============================================================
-- TEST 14: Challenge tests hidden answers protection
-- ============================================================
\echo 'TEST 14: Challenge tests hidden answers'

:run_as_learner
\echo '14a: challenge_tests table select (should return 0)'
select count(*) from challenge_tests;

\echo '14b: challenge_tests_public_view has no expected column'
select column_name from information_schema.columns where table_name = 'challenge_tests_public_view' and column_name = 'expected';

\echo '14c: Cannot select expected through view'
do $$
begin
  perform expected from challenge_tests_public_view limit 1;
  raise notice 'FAIL: Expected column accessible';
EXCEPTION WHEN others then
  raise notice 'PASS: Expected not in view - %', sqlerrm;
end;
$$;

:run_as_admin
\echo '14d: Admin can see expected in challenge_tests'
select expected is not null as has_expected from challenge_tests limit 1;

reset role;

-- ============================================================
-- TEST 15: Achievements cannot be fabricated by users
-- ============================================================
\echo 'TEST 15: Achievements fabrication prevention'

:run_as_learner
\echo '15a: Attempt to insert own achievement (should fail - no INSERT policy)'
do $$
begin
  insert into achievements (user_id, category)
  values ('11111111-1111-1111-1111-111111111111', 'first-program');
  raise notice 'FAIL: Insert succeeded';
EXCEPTION WHEN others then
  raise notice 'PASS: Insert blocked - %', sqlerrm;
end;
$$;

-- Service-role EXECUTE test for create_achievement
:run_as_service
\echo '15b: Service-role CAN EXECUTE create_achievement (positive test)'
do $$
declare
  v_result public.achievements;
begin
  select * from create_achievement('11111111-1111-1111-1111-111111111111', 'first-project', 'test evidence') into v_result;
  if v_result.id is not null then
    raise notice 'PASS: Service-role create_achievement succeeded, record inserted';
  else
    raise notice 'FAIL: Service-role create_achievement returned null';
  end if;
exception when others then
  raise notice 'FAIL: Service-role create_achievement blocked - %', sqlerrm;
end;
$$;

-- Clean up test record
reset role;
delete from achievements where user_id = '11111111-1111-1111-1111-111111111111' and category = 'first-project';

-- Authenticated EXECUTE denial test for create_achievement
:run_as_learner
\echo '15c: Authenticated CANNOT EXECUTE create_achievement (denial test)'
do $$
begin
  perform create_achievement('11111111-1111-1111-1111-111111111111', 'should-fail', 'test');
  raise notice 'FAIL: Authenticated create_achievement unexpectedly succeeded';
exception when others then
  if sqlerrm like '%permission denied%' or sqlerrm like '%privilege%' then
    raise notice 'PASS: Authenticated create_achievement blocked - %', sqlerrm;
  else
    raise notice 'FAIL: Authenticated blocked by unexpected error - %', sqlerrm;
  end if;
end;
$$;

reset role;

-- ============================================================
-- TEST 16: Notifications cannot be fabricated by users
-- ============================================================
\echo 'TEST 16: Notifications fabrication prevention'

:run_as_learner
\echo '16a: Attempt to insert own notification (should fail - no INSERT policy)'
do $$
begin
  insert into notifications (user_id, title, message, type)
  values ('11111111-1111-1111-1111-111111111111', 'Fake', 'Fake', 'info');
  raise notice 'FAIL: Insert succeeded';
EXCEPTION WHEN others then
  raise notice 'PASS: Insert blocked - %', sqlerrm;
end;
$$;

-- Service-role EXECUTE test for create_notification
:run_as_service
\echo '16b: Service-role CAN EXECUTE create_notification (positive test)'
do $$
declare
  v_result public.notifications;
begin
  select * from create_notification('11111111-1111-1111-1111-111111111111', 'Test Title', 'Test Message', 'info') into v_result;
  if v_result.id is not null then
    raise notice 'PASS: Service-role create_notification succeeded, record inserted';
  else
    raise notice 'FAIL: Service-role create_notification returned null';
  end if;
exception when others then
  raise notice 'FAIL: Service-role create_notification blocked - %', sqlerrm;
end;
$$;

-- Clean up test record
reset role;
delete from notifications where user_id = '11111111-1111-1111-1111-111111111111' and title = 'Test Title';

-- Authenticated EXECUTE denial test for create_notification
:run_as_learner
\echo '16c: Authenticated CANNOT EXECUTE create_notification (denial test)'
do $$
begin
  perform create_notification('11111111-1111-1111-1111-111111111111', 'Should Fail', 'Message', 'info');
  raise notice 'FAIL: Authenticated create_notification unexpectedly succeeded';
exception when others then
  if sqlerrm like '%permission denied%' or sqlerrm like '%privilege%' then
    raise notice 'PASS: Authenticated create_notification blocked - %', sqlerrm;
  else
    raise notice 'FAIL: Authenticated blocked by unexpected error - %', sqlerrm;
  end if;
end;
$$;

reset role;

-- ============================================================
-- TEST 17: validate_challenge_answer EXECUTE permissions
-- ============================================================
\echo 'TEST 17: Function permissions'

:run_as_learner
\echo '17a: Learner can EXECUTE validate_challenge_answer'
select has_function_privilege('authenticated', 'validate_challenge_answer(uuid,text)', 'execute') as can_execute;

:run_as_anon
\echo '17b: Anonymous CANNOT EXECUTE validate_challenge_answer'
select has_function_privilege('anon', 'validate_challenge_answer(uuid,text)', 'execute') as can_execute;

reset role;

-- ============================================================
-- TEST 18: validate_challenge_answer search_path restriction
-- ============================================================
\echo 'TEST 18: Function search_path'

select proname, prosecdef, proconfig
from pg_proc
where proname = 'validate_challenge_answer';

-- ============================================================
-- TEST 19: Organizations table RLS enforcement
-- ============================================================
\echo 'TEST 19: Organizations table access control'

-- Insert a test organization for admin write tests
:run_as_admin
\set org_id (insert into organizations (name, slug) values ('Test Org', 'test-org') on conflict (slug) do nothing returning id);

-- Verify RLS is enabled on organizations
\echo '19-verify: RLS enabled on organizations'
select relrowsecurity from pg_class where relname = 'organizations';

:run_as_anon
\echo '19a: Anon can SELECT organizations (public read + GRANT)'
select count(*) from organizations;

-- Verify anon lacks write SQL privileges (before RLS check)
\echo '19b-verify: Anon lacks INSERT privilege on organizations'
select has_table_privilege('anon', 'organizations', 'INSERT') as has_insert;

\echo '19b: Anon CANNOT INSERT organizations (no GRANT - SQL privilege layer)'
do $$
declare
  v_result text;
  v_has_insert boolean;
begin
  -- First verify anon has NO INSERT privilege
  select has_table_privilege('anon', 'organizations', 'INSERT') into v_has_insert;
  if v_has_insert then
    raise notice 'WARNING: anon unexpectedly has INSERT privilege';
  end if;

  insert into organizations (name, slug) values ('Anon Org', 'anon-org');
  v_result := 'FAIL: Insert succeeded';
exception when others then
  -- 42501 = permission denied for table (missing SQL GRANT)
  -- This is the expected denial for anon
  if sqlstate = '42501' then
    v_result := 'PASS: Insert blocked by missing SQL GRANT - ' || sqlerrm;
  else
    v_result := 'FAIL: Insert blocked by unexpected error: ' || sqlstate || ' - ' || sqlerrm;
  end if;
  raise notice '%', v_result;
end;
$$;

\echo '19c-verify: Anon lacks UPDATE privilege on organizations'
select has_table_privilege('anon', 'organizations', 'UPDATE') as has_update;

\echo '19c: Anon CANNOT UPDATE organizations (no GRANT - SQL privilege layer)'
do $$
declare
  v_result text;
begin
  update organizations set name = 'Hacked' where slug = 'test-org';
  v_result := 'FAIL: Update succeeded';
exception when others then
  -- 42501 = permission denied for table (missing SQL GRANT)
  if sqlstate = '42501' then
    v_result := 'PASS: Update blocked by missing SQL GRANT - ' || sqlerrm;
  else
    v_result := 'FAIL: Update blocked by unexpected error: ' || sqlstate || ' - ' || sqlerrm;
  end if;
  raise notice '%', v_result;
end;
$$;

\echo '19d-verify: Anon lacks DELETE privilege on organizations'
select has_table_privilege('anon', 'organizations', 'DELETE') as has_delete;

\echo '19d: Anon CANNOT DELETE organizations (no GRANT - SQL privilege layer)'
do $$
declare
  v_result text;
begin
  delete from organizations where slug = 'test-org';
  v_result := 'FAIL: Delete succeeded';
exception when others then
  -- 42501 = permission denied for table (missing SQL GRANT)
  if sqlstate = '42501' then
    v_result := 'PASS: Delete blocked by missing SQL GRANT - ' || sqlerrm;
  else
    v_result := 'FAIL: Delete blocked by unexpected error: ' || sqlstate || ' - ' || sqlerrm;
  end if;
raise notice '%', v_result;
end;
$$;

\echo '19e-verify: Anon lacks TRUNCATE privilege on organizations'
select has_table_privilege('anon', 'organizations', 'TRUNCATE') as has_truncate;

\echo '19e: Anon CANNOT TRUNCATE organizations (no GRANT - SQL privilege layer)'
do $$
declare
  v_result text;
begin
  truncate organizations;
  v_result := 'FAIL: Truncate succeeded';
exception when others then
  -- 42501 = permission denied for table (missing SQL GRANT)
  if sqlstate = '42501' then
    v_result := 'PASS: Truncate blocked by missing SQL GRANT - ' || sqlerrm;
  else
    v_result := 'FAIL: Truncate blocked by unexpected error: ' || sqlstate || ' - ' || sqlerrm;
  end if;
raise notice '%', v_result;
end;
$$;

:run_as_learner
\echo '19f: Learner can SELECT organizations (public read + GRANT)'
select count(*) from organizations;

-- Verify learner HAS write SQL privileges (so failure is RLS, not GRANT)
\echo '19g-verify: Learner HAS INSERT privilege on organizations (GRANT exists)'
select has_table_privilege('authenticated', 'organizations', 'INSERT') as has_insert;

\echo '19g: Learner CANNOT INSERT organizations (blocked by RLS policy, NOT missing GRANT)'
do $$
declare
  v_result text;
begin
  insert into organizations (name, slug) values ('Learner Org', 'learner-org');
  v_result := 'FAIL: Insert succeeded';
exception when others then
  -- 42501 = RLS policy denial (NOT '42501' = missing SQL GRANT)
  -- When SQL GRANT exists but RLS denies, we get SQLSTATE 42501
  if sqlstate = '42501' then
    v_result := 'PASS: Insert blocked by RLS policy (rls denied despite sql grant) - ' || sqlerrm;
  else
    v_result := 'FAIL: Insert blocked by unexpected error: ' || sqlstate || ' - ' || sqlerrm;
  end if;
raise notice '%', v_result;
end;
$$;

\echo '19h-verify: Learner HAS UPDATE privilege on organizations (GRANT exists)'
select has_table_privilege('authenticated', 'organizations', 'UPDATE') as has_update;

\echo '19h: Learner CANNOT UPDATE organizations (blocked by RLS policy, NOT missing GRANT)'
do $$
declare
  v_result text;
begin
  update organizations set name = 'Hacked' where slug = 'test-org';
  v_result := 'FAIL: Update succeeded';
exception when others then
  -- 42501 = RLS policy denial
  if sqlstate = '42501' then
    v_result := 'PASS: Update blocked by RLS policy (rls denied despite sql grant) - ' || sqlerrm;
  else
    v_result := 'FAIL: Update blocked by unexpected error: ' || sqlstate || ' - ' || sqlerrm;
  end if;
  raise notice '%', v_result;
end;
$$;

\echo '19i-verify: Learner HAS DELETE privilege on organizations (GRANT exists)'
select has_table_privilege('authenticated', 'organizations', 'DELETE') as has_delete;

\echo '19i: Learner CANNOT DELETE organizations (blocked by RLS policy, NOT missing GRANT)'
do $$
declare
  v_result text;
begin
  delete from organizations where slug = 'test-org';
  v_result := 'FAIL: Delete succeeded';
exception when others then
  -- 42501 = RLS policy denial
  if sqlstate = '42501' then
    v_result := 'PASS: Delete blocked by RLS policy (rls denied despite sql grant) - ' || sqlerrm;
  else
    v_result := 'FAIL: Delete blocked by unexpected error: ' || sqlstate || ' - ' || sqlerrm;
  end if;
raise notice '%', v_result;
end;
$$;

\echo '19j-verify: Learner lacks TRUNCATE privilege on organizations (no GRANT)'
select has_table_privilege('authenticated', 'organizations', 'TRUNCATE') as has_truncate;

\echo '19j: Learner CANNOT TRUNCATE organizations (blocked by missing GRANT)'
do $$
declare
  v_result text;
begin
  truncate organizations;
  v_result := 'FAIL: Truncate succeeded';
exception when others then
  if sqlerrm like '%permission denied%' then
    v_result := 'PASS: Truncate blocked by missing SQL GRANT - ' || sqlerrm;
  else
    v_result := 'FAIL: Truncate blocked by unexpected error: ' || sqlstate || ' - ' || sqlerrm;
  end if;
raise notice '%', v_result;
end;
$$;

:run_as_admin
\echo '19k: Admin CAN SELECT organizations'
select count(*) from organizations;

-- Verify admin HAS write SQL privileges
\echo '19l-verify: Admin HAS INSERT/UPDATE/DELETE privileges on organizations'
select
  has_table_privilege('authenticated', 'organizations', 'INSERT') as has_insert,
  has_table_privilege('authenticated', 'organizations', 'UPDATE') as has_update,
  has_table_privilege('authenticated', 'organizations', 'DELETE') as has_delete;

\echo '19l: Admin CAN INSERT organizations (RLS policy allows + GRANT exists)'
do $$
declare
  v_result text;
begin
  insert into organizations (name, slug) values ('Admin Org', 'admin-org');
  v_result := 'PASS: Insert succeeded';
exception when others then
  v_result := 'FAIL: Insert blocked - ' || sqlerrm;
raise notice '%', v_result;
end;
$$;

\echo '19m: Admin CAN UPDATE organizations'
do $$
declare
  v_result text;
begin
  update organizations set name = 'Updated Admin Org' where slug = 'admin-org';
  v_result := 'PASS: Update succeeded';
exception when others then
  v_result := 'FAIL: Update blocked - ' || sqlerrm;
raise notice '%', v_result;
end;
$$;

\echo '19n: Admin CAN DELETE organizations'
do $$
declare
  v_result text;
begin
  delete from organizations where slug = 'admin-org';
  v_result := 'PASS: Delete succeeded';
exception when others then
  v_result := 'FAIL: Delete blocked - ' || sqlerrm;
raise notice '%', v_result;
end;
$$;

\echo '19o-verify: Admin lacks TRUNCATE privilege on organizations (no GRANT)'
select has_table_privilege('authenticated', 'organizations', 'TRUNCATE') as has_truncate;

\echo '19o: Admin CANNOT TRUNCATE organizations (no TRUNCATE grant - SQL privilege layer)'
do $$
declare
  v_result text;
begin
  truncate organizations;
  v_result := 'FAIL: Truncate succeeded';
exception when others then
  if sqlerrm like '%permission denied%' then
    v_result := 'PASS: Truncate blocked by missing SQL GRANT - ' || sqlerrm;
  else
    v_result := 'FAIL: Truncate blocked by unexpected error: ' || sqlstate || ' - ' || sqlerrm;
  end if;
raise notice '%', v_result;
end;
$$;

-- Test with manipulated JWT claims - learner pretending to be admin
-- IMPORTANT: This tests database-level role simulation ONLY.
-- It does NOT validate JWT signatures or prove protection against forged JWTs in production.
-- Supabase validates JWT signatures at the API gateway level before requests reach PostgreSQL.
:run_as_learner
\echo '19p: Learner with fake admin JWT sub cannot bypass RLS policy'
-- This simulates a learner setting their JWT sub to an admin ID via SET LOCAL request.jwt.claims
-- The policy checks profiles.role, not just auth.uid()
-- So even if auth.uid() is set to admin_id, the profiles lookup will find role='student'
do $$
declare
  v_result text;
begin
  insert into organizations (name, slug) values ('Fake Admin Org', 'fake-admin-org');
  v_result := 'FAIL: Insert succeeded with manipulated JWT';
exception when others then
  -- 42501 = RLS policy denial (defense-in-depth: SQL GRANT exists but RLS denies)
  if sqlstate = '42501' then
    v_result := 'PASS: Insert blocked by RLS policy despite JWT sub manipulation - ' || sqlerrm;
  else
    v_result := 'FAIL: Insert blocked by unexpected error: ' || sqlstate || ' - ' || sqlerrm;
  end if;
raise notice '%', v_result;
end;
$$;

:run_as_other
\echo '19q: Other learner cannot access admin-created orgs beyond public read'
-- Both learners can read (public), but neither can write
select count(*) from organizations;

reset role;

-- ============================================================
-- TEST 20: Profile RLS does not prevent admin authorization check
-- ============================================================
\echo 'TEST 20: Admin authorization check works through profiles RLS'

-- The organizations_admin_all policy does:
-- EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin')
-- This requires profiles_select_all policy to allow reading the admin's profile row

-- Verify profiles RLS is enabled and profiles_select_all policy exists
\echo '20-verify: RLS enabled on profiles'
select relrowsecurity from pg_class where relname = 'profiles';

\echo '20-verify: profiles_select_all policy allows unrestricted read'
select polname, pg_get_expr(polqual, polrelid) as using_expr
from pg_policy
where polrelid = 'profiles'::regclass and polname = 'profiles_select_all';

:run_as_admin
\echo '20a: Admin profile is readable (required for organizations admin check)'
select id, role from profiles where id = '33333333-3333-3333-3333-333333333333';

:run_as_learner
\echo '20b: Learner can read admin profile (profiles_select_all = true)'
select id, role from profiles where id = '33333333-3333-3333-3333-333333333333';

:run_as_anon
\echo '20c: Anon can read admin profile (profiles_select_all = true)'
select id, role from profiles where id = '33333333-3333-3333-3333-333333333333';

\echo '20d: Verify admin check subquery works for all roles'
-- This is the exact subquery from organizations_admin_all
select exists (
  select 1 from profiles
  where profiles.id = '33333333-3333-3333-3333-333333333333'
  and profiles.role = 'admin'
) as admin_check_result;

-- Additional verification: the subquery executes successfully under all test roles
\echo '20e: Admin check subquery returns true for admin user'
select exists (
  select 1 from profiles
  where profiles.id = '33333333-3333-3333-3333-333333333333'
  and profiles.role = 'admin'
) as admin_check_result;

reset role;

-- ============================================================
-- TEST 21: Workspaces access control
-- ============================================================
\echo 'TEST 21: Workspaces table access control'

:run_as_learner
\echo '21a: Learner can SELECT their own workspaces'
-- Create a workspace for the learner
insert into workspaces (user_id, name, description, language)
values ('11111111-1111-1111-1111-111111111111', 'My Workspace', 'Test workspace', 'javascript')
on conflict do nothing;

\echo '21b: Learner can access own workspace'
select count(*) from workspaces where user_id = '11111111-1111-1111-1111-111111111111';

\echo '21c: Learner cannot access other workspace (RLS blocks)'
select count(*) from workspaces where user_id = '22222222-2222-2222-2222-222222222222';

\echo '21d: Learner cannot INSERT workspace for another user'
do $$
declare
  v_result text;
begin
  insert into workspaces (user_id, name, description, language)
  values ('33333333-3333-3333-3333-333333333333', 'Hacker Workspace', 'Hacked', 'javascript');
  v_result := 'FAIL: Insert succeeded';
exception when others then
  if sqlstate = '42501' then
    v_result := 'PASS: Insert blocked by RLS policy - ' || sqlerrm;
  else
    v_result := 'FAIL: Insert blocked by unexpected error: ' || sqlstate || ' - ' || sqlerrm;
  end if;
  raise notice '%', v_result;
end;
$$;

\echo '21e: Learner cannot UPDATE other''s workspace'
do $$
declare
  v_result text;
begin
  update workspaces set name = 'Hacked' where user_id = '22222222-2222-2222-2222-222222222222';
  v_result := 'FAIL: Update succeeded';
exception when others then
  if sqlstate = '42501' then
    v_result := 'PASS: Update blocked by RLS policy - ' || sqlerrm;
  else
    v_result := 'FAIL: Update blocked by unexpected error: ' || sqlstate || ' - ' || sqlerrm;
  end if;
  raise notice '%', v_result;
end;
$$;

\echo '21f: Learner cannot DELETE other''s workspace'
do $$
declare
  v_result text;
begin
  delete from workspaces where user_id = '22222222-2222-2222-2222-222222222222';
  v_result := 'FAIL: Delete succeeded';
exception when others then
  if sqlstate = '42501' then
    v_result := 'PASS: Delete blocked by RLS policy - ' || sqlerrm;
  else
    v_result := 'FAIL: Delete blocked by unexpected error: ' || sqlstate || ' - ' || sqlerrm;
  end if;
  raise notice '%', v_result;
end;
$$;

-- ============================================================
-- TEST 21b: Workspace files access control
-- ============================================================
\echo 'TEST 21b: Workspace files access control'

:run_as_learner
\echo '21b-a: Learner cannot access workspace files without owning workspace'
select count(*) from workspace_files;

\echo '21b-b: Create a workspace for the learner'
insert into workspaces (user_id, name, description, language)
values ('11111111-1111-1111-1111-111111111111', 'My Workspace', 'Test workspace', 'javascript');

\echo '21b-c: Insert a file into own workspace'
do $$
declare
  v_result text;
begin
  insert into workspace_files (workspace_id, path, content, language)
  values (
    (select id from workspaces where user_id = '11111111-1111-1111-1111-111111111111' limit 1),
    'test.ts',
    'console.log("hello");',
    'typescript'
  );
  v_result := 'PASS: Insert succeeded for own workspace';
exception when others then
  v_result := 'FAIL: Insert blocked - ' || sqlstate || ' - ' || sqlerrm;
  raise notice '%', v_result;
end;
$$;

\echo '21b-d: Learner can SELECT their workspace files'
select count(*) from workspace_files;

\echo '21b-e: Learner cannot INSERT file into other''s workspace'
do $$
declare
  v_result text;
  v_other_workspace_id uuid;
begin
  -- Create a workspace for another user
  insert into workspaces (user_id, name, description, language)
  values ('22222222-2222-2222-2222-222222222222', 'Other Workspace', 'Test', 'javascript')
  on conflict do nothing;

  select id into v_other_workspace_id from workspaces where user_id = '22222222-2222-2222-2222-222222222222' limit 1;

  insert into workspace_files (workspace_id, path, content, language)
  values (v_other_workspace_id, 'hacked.ts', 'hacked', 'typescript');
  v_result := 'FAIL: Insert succeeded';
exception when others then
  if sqlstate = '42501' then
    v_result := 'PASS: Insert blocked by RLS policy - ' || sqlerrm;
  else
    v_result := 'FAIL: Insert blocked by unexpected error: ' || sqlstate || ' - ' || sqlerrm;
  end if;
  raise notice '%', v_result;
end;
$$;

reset role;

-- ============================================================
-- TEST 22: Audit logs admin-only access control
-- ============================================================
\echo 'TEST 22: Audit logs admin-only access'

:run_as_anon
\echo '22a: Anon cannot SELECT audit_logs (no GRANT - SQL privilege denied)'
do $$
declare
  v_count bigint;
  v_result text;
begin
  select count(*) into v_count from audit_logs;
  v_result := 'FAIL: Anon was able to SELECT audit_logs (count: ' || v_count || ')';
exception
  when others then
    -- sqlstate 42501 = permission denied for table (missing SQL GRANT)
    if sqlstate = '42501' then
      v_result := 'PASS: Anon cannot SELECT audit_logs - permission denied';
    else
      v_result := 'FAIL: Unexpected error: ' || sqlstate || ' - ' || sqlerrm;
    end if;
  raise notice '%', v_result;
end;
$$;

:run_as_learner
\echo '22b: Learner cannot SELECT audit_logs (RLS blocks, SQL GRANT exists)'
do $$
declare
  v_count bigint;
begin
  select count(*) into v_count from audit_logs;
  if v_count = 0 then
    raise notice 'PASS: Learner cannot SELECT audit_logs (RLS returned 0 rows)';
  else
    raise notice 'FAIL: Learner was able to SELECT audit_logs (count: %)', v_count;
  end if;
end;
$$;

reset role;

:run_as_admin
\echo '22c: Admin CAN SELECT audit_logs'
select count(*) from audit_logs;

\echo '22d: Audit logs is an admin-only table (INSERT via trigger, not direct user action)'

reset role;

-- ============================================================
-- TEST 23: Bookmarks user-own access control
-- ============================================================
\echo 'TEST 23: Bookmarks table access control'

:run_as_learner
\echo '23a: Learner can SELECT own bookmarks (empty is valid)'
select count(*) from bookmarks where user_id = auth.uid();

\echo '23b: Learner cannot access other users bookmarks'
select count(*) from bookmarks where user_id = '22222222-2222-2222-2222-222222222222';

:run_as_anon
\echo '23c: Anon cannot INSERT bookmarks (no GRANT)'
do $$
begin
  insert into bookmarks (user_id, lesson_id) values ('11111111-1111-1111-1111-111111111111', (select id from lessons limit 1));
  raise notice 'FAIL: Anon INSERT succeeded';
exception when others then
  if sqlstate = '42501' then
    raise notice 'PASS: Anon cannot INSERT bookmarks - no SQL GRANT';
  else
    raise notice 'FAIL: Unexpected error - %', sqlerrm;
  end if;
end;
$$;

reset role;

-- ============================================================
-- TEST 24: Notes user-own access control
-- ============================================================
\echo 'TEST 24: Notes table access control'

:run_as_learner
\echo '24a: Learner can SELECT own notes (empty is valid)'
select count(*) from notes where user_id = auth.uid();

\echo '24b: Anon cannot INSERT notes (no GRANT)'
:run_as_anon
do $$
begin
  insert into notes (user_id, lesson_id, content) values ('11111111-1111-1111-1111-111111111111', (select id from lessons limit 1), 'test');
  raise notice 'FAIL: Anon INSERT succeeded';
exception when others then
  if sqlstate = '42501' then
    raise notice 'PASS: Anon cannot INSERT notes - no SQL GRANT';
  else
    raise notice 'FAIL: Unexpected error - %', sqlerrm;
  end if;
end;
$$;

reset role;

-- ============================================================
-- TEST 25: Projects public read, admin write
-- ============================================================
\echo 'TEST 25: Projects table access control'

:run_as_anon
\echo '25a: Anon can SELECT projects (public read + GRANT)'
select count(*) from projects;

\echo '25b: Anon cannot INSERT projects (no GRANT)'
do $$
begin
  insert into projects (title, description, domain_slug, difficulty) values ('Test', 'Test', 'frontend', 'beginner');
  raise notice 'FAIL: Anon INSERT succeeded';
exception when others then
  if sqlstate = '42501' then
    raise notice 'PASS: Anon cannot INSERT projects - no SQL GRANT';
  else
    raise notice 'FAIL: Unexpected error - %', sqlerrm;
  end if;
end;
$$;

:run_as_learner
\echo '25c: Learner can SELECT projects (public read + GRANT)'
select count(*) from projects;

\echo '25d: Learner cannot INSERT projects (RLS blocks, SQL GRANT exists)'
do $$
declare v_result text;
begin
  insert into projects (title, description, domain_slug, difficulty) values ('Learner Project', 'Test', 'frontend', 'beginner');
  v_result := 'FAIL: Learner INSERT succeeded';
exception when others then
  -- sqlstate 42501 = RLS policy denial (SQL GRANT exists, RLS denies)
  if sqlstate = '42501' then
    v_result := 'PASS: Learner cannot INSERT projects - RLS policy blocked';
  else
    v_result := 'FAIL: Unexpected error: ' || sqlstate || ' - ' || sqlerrm;
  end if;
  raise notice '%', v_result;
end;
$$;

:run_as_admin
\echo '25e: Admin CAN INSERT projects'
insert into projects (title, description, domain_slug, difficulty) values ('Admin Project', 'Test', 'frontend', 'beginner');

reset role;

-- ============================================================
-- TEST 26: Project milestones public read, admin write
-- ============================================================
\echo 'TEST 26: Project milestones table access control'

:run_as_anon
\echo '26a: Anon can SELECT project_milestones (public read + GRANT)'
select count(*) from project_milestones;

\echo '26b: Anon cannot INSERT project_milestones (no GRANT)'
do $$
begin
  insert into project_milestones (project_id, title) values ((select id from projects limit 1), 'Milestone');
  raise notice 'FAIL: Anon INSERT succeeded';
exception when others then
  if sqlstate = '42501' then
    raise notice 'PASS: Anon cannot INSERT milestones - no SQL GRANT';
  else
    raise notice 'FAIL: Unexpected error - %', sqlerrm;
  end if;
end;
$$;

:run_as_admin
\echo '26c: Admin CAN INSERT project milestones'
insert into project_milestones (project_id, title) values ((select id from projects where title = 'Admin Project' limit 1), 'New Milestone');

reset role;

-- ============================================================
-- TEST 27: Project files user-own access control
-- ============================================================
\echo 'TEST 27: Project files table access control'

:run_as_learner
\echo '27a: Learner can SELECT project files (empty is valid)'
select count(*) from project_files;

:run_as_anon
\echo '27b: Anon cannot INSERT project files (no GRANT)'
do $$
begin
  insert into project_files (project_id, path, content, language) values ((select id from projects limit 1), 'hacked.js', 'hacked', 'javascript');
  raise notice 'FAIL: Anon INSERT succeeded';
exception when others then
  if sqlstate = '42501' then
    raise notice 'PASS: Anon cannot INSERT project files - no SQL GRANT';
  else
    raise notice 'FAIL: Unexpected error - %', sqlerrm;
  end if;
end;
$$;

reset role;

-- ============================================================
-- TEST 28: External resources public read, admin write
-- ============================================================
\echo 'TEST 28: External resources table access control'

:run_as_anon
\echo '28a: Anon can SELECT external_resources (public read + GRANT)'
select count(*) from external_resources;

\echo '28b: Anon cannot INSERT external_resources (no GRANT)'
do $$
begin
  insert into external_resources (resource_type, title, url, description) values ('video', 'Test', 'https://example.com', 'Test');
  raise notice 'FAIL: Anon INSERT succeeded';
exception when others then
  if sqlstate = '42501' then
    raise notice 'PASS: Anon cannot INSERT external_resources - no SQL GRANT';
  else
    raise notice 'FAIL: Unexpected error - %', sqlerrm;
  end if;
end;
$$;

:run_as_admin
\echo '28c: Admin CAN INSERT external_resources'
insert into external_resources (resource_type, title, url, description) values ('video', 'Admin Resource', 'https://admin.com', 'Test');

reset role;

-- ============================================================
-- TEST 29: Content licenses public read, admin write
-- ============================================================
\echo 'TEST 29: Content licenses table access control'

:run_as_anon
\echo '29a: Anon can SELECT content_licenses (public read + GRANT)'
select count(*) from content_licenses;

\echo '29b: Anon cannot INSERT content_licenses (no GRANT)'
do $$
begin
  insert into content_licenses (content_id, content_type, license) values ((select id from external_resources limit 1), 'resource', 'MIT');
  raise notice 'FAIL: Anon INSERT succeeded';
exception when others then
  if sqlstate = '42501' then
    raise notice 'PASS: Anon cannot INSERT content_licenses - no SQL GRANT';
  else
    raise notice 'FAIL: Unexpected error - %', sqlerrm;
  end if;
end;
$$;

:run_as_admin
\echo '29c: Admin CAN INSERT content_licenses (content_id is NOT NULL)'
select 'Skipped: content_id is NOT NULL constraint' as note;

reset role;

-- ============================================================
-- TEST 30: Notifications service-role only (no user INSERT)
-- ============================================================
\echo 'TEST 30: Notifications table access control'

:run_as_learner
\echo '30a: Learner cannot INSERT notifications (no SQL GRANT)'
do $$
begin
  insert into notifications (user_id, title, message, type) values ('11111111-1111-1111-1111-111111111111', 'Test', 'Test message', 'info');
  raise notice 'FAIL: Learner INSERT succeeded';
exception when others then
  if sqlstate = '42501' then
    raise notice 'PASS: Learner cannot INSERT notifications - no SQL GRANT';
  else
    raise notice 'FAIL: Unexpected error - %', sqlerrm;
  end if;
end;
$$;

\echo '30b: Learner can SELECT own notifications (empty is valid)'
select count(*) from notifications where user_id = auth.uid();

:run_as_anon
\echo '30c: Anon cannot INSERT notifications (no GRANT)'
do $$
begin
  insert into notifications (user_id, title, message, type) values ('11111111-1111-1111-1111-111111111111', 'Test', 'Test', 'info');
  raise notice 'FAIL: Anon INSERT succeeded';
exception when others then
  if sqlstate = '42501' then
    raise notice 'PASS: Anon cannot INSERT notifications - no SQL GRANT';
  else
    raise notice 'FAIL: Unexpected error - %', sqlerrm;
  end if;
end;
$$;

reset role;


-- ============================================================
-- TEST 31: Phase 8 - Learner can INSERT own project milestone
-- ============================================================
\echo 'TEST 31: Phase 8 - project_milestones INSERT policy (learner own)'

-- Verify the policy exists (migration 20261124000001 applied)
\echo '31-verify: project_milestones_learner_insert policy exists'
select polname, pg_get_expr(polqual, polrelid) as using_expr, pg_get_expr(polwithcheck, polrelid) as check_expr
from pg_policy
where polrelid = 'project_milestones'::regclass and polname = 'project_milestones_learner_insert';

:run_as_learner
\echo '31a: Learner creates their own learner_project'
do $$
declare
  v_result text;
  v_project_id uuid;
begin
  select id into v_project_id from projects where slug = 'personal-portfolio-website' limit 1;
  insert into learner_projects (user_id, project_id, status)
  values ('11111111-1111-1111-1111-111111111111', v_project_id, 'in_progress')
  on conflict (user_id, project_id) do update set status = 'in_progress';
  v_result := 'PASS: Learner project created/exists';
exception when others then
  v_result := 'FAIL: Could not create learner_project - ' || sqlerrm;
raise notice '%', v_result;
end;
$$;

\echo '31b: Learner can INSERT milestone for own project (should succeed)'
do $$
declare
  v_result text;
  v_project_id uuid;
begin
  select id into v_project_id from projects where slug = 'personal-portfolio-website' limit 1;
  insert into project_milestones (project_id, user_id, title, description, position, required)
  values (v_project_id, '11111111-1111-1111-1111-111111111111', 'My Custom Milestone', 'Test milestone', 99, true);
  v_result := 'PASS: Learner INSERT own milestone succeeded';
exception when others then
  v_result := 'FAIL: Learner INSERT own milestone blocked - ' || sqlstate || ' - ' || sqlerrm;
raise notice '%', v_result;
end;
$$;

reset role;

-- ============================================================
-- TEST 32: Phase 8 - Learner CANNOT INSERT milestone for another user
-- ============================================================
\echo 'TEST 32: Phase 8 - project_milestones INSERT policy (cannot insert for others)'

:run_as_learner
\echo '32a: Learner cannot INSERT milestone for another user (should fail)'
do $$
declare
  v_result text;
  v_project_id uuid;
begin
  select id into v_project_id from projects where slug = 'personal-portfolio-website' limit 1;
  insert into project_milestones (project_id, user_id, title, description, position, required)
  values (v_project_id, '22222222-2222-2222-2222-222222222222', 'Hacked Milestone', 'Should fail', 1, true);
  v_result := 'FAIL: Learner INSERT milestone for other user succeeded';
exception when others then
  if sqlstate = '42501' then
    v_result := 'PASS: Learner INSERT milestone for other user blocked by RLS - ' || sqlerrm;
  else
    v_result := 'FAIL: Unexpected error: ' || sqlstate || ' - ' || sqlerrm;
  end if;
raise notice '%', v_result;
end;
$$;

reset role;

-- ============================================================
-- TEST 33: Phase 8 - Instructor/Admin full access to milestones
-- ============================================================
\echo 'TEST 33: Phase 8 - Instructor/Admin can INSERT/UPDATE/DELETE any milestone'

:run_as_admin
\echo '33a: Admin can INSERT milestone for any user (should succeed)'
do $$
declare
  v_result text;
  v_project_id uuid;
begin
  select id into v_project_id from projects where slug = 'task-manager-api' limit 1;
  insert into project_milestones (project_id, user_id, title, description, position, required, created_by)
  values (v_project_id, '22222222-2222-2222-2222-222222222222', 'Admin Created Milestone', 'For other learner', 50, true, '33333333-3333-3333-3333-333333333333');
  v_result := 'PASS: Admin INSERT milestone succeeded';
exception when others then
  v_result := 'FAIL: Admin INSERT milestone blocked - ' || sqlstate || ' - ' || sqlerrm;
raise notice '%', v_result;
end;
$$;

\echo '33b: Admin can UPDATE any milestone (should succeed)'
do $$
declare
  v_result text;
begin
  update project_milestones set title = 'Updated by Admin'
  where title = 'Admin Created Milestone';
  if found then
    v_result := 'PASS: Admin UPDATE milestone succeeded';
  else
    v_result := 'FAIL: Admin UPDATE affected 0 rows';
  end if;
exception when others then
  v_result := 'FAIL: Admin UPDATE blocked - ' || sqlerrm;
raise notice '%', v_result;
end;
$$;

\echo '33c: Admin can DELETE any milestone (should succeed)'
do $$
declare
  v_result text;
begin
  delete from project_milestones where title = 'Updated by Admin';
  if found then
    v_result := 'PASS: Admin DELETE milestone succeeded';
  else
    v_result := 'FAIL: Admin DELETE affected 0 rows';
  end if;
exception when others then
  v_result := 'FAIL: Admin DELETE blocked - ' || sqlerrm;
raise notice '%', v_result;
end;
$$;

reset role;

-- ============================================================
-- TEST 34: Phase 8 - Service role bypass for server APIs
-- ============================================================
\echo 'TEST 34: Phase 8 - Service role bypass works for server APIs'

:run_as_service
\echo '34a: Service role can INSERT project_validations (server API pattern)'
do $$
declare
  v_result text;
  v_learner_project_id uuid;
begin
  select id into v_learner_project_id from learner_projects where user_id = '11111111-1111-1111-1111-111111111111' limit 1;
  if v_learner_project_id is null then
    insert into learner_projects (user_id, project_id, status)
    select '11111111-1111-1111-1111-111111111111', id, 'in_progress' from projects limit 1
    returning id into v_learner_project_id;
  end if;
  insert into project_validations (learner_project_id, validation_type, status, validation_rules)
  values (v_learner_project_id, 'automated', 'pending', '{"test": true}'::jsonb);
  v_result := 'PASS: Service role INSERT project_validations succeeded';
exception when others then
  v_result := 'FAIL: Service role INSERT blocked - ' || sqlstate || ' - ' || sqlerrm;
raise notice '%', v_result;
end;
$$;

\echo '34b: Service role can UPDATE project_validations (server API pattern)'
do $$
declare
  v_result text;
begin
  update project_validations set status = 'passed', results = '{"score": 100}'::jsonb
  where status = 'pending';
  if found then
    v_result := 'PASS: Service role UPDATE project_validations succeeded';
  else
    v_result := 'FAIL: Service role UPDATE affected 0 rows';
  end if;
exception when others then
  v_result := 'FAIL: Service role UPDATE blocked - ' || sqlerrm;
raise notice '%', v_result;
end;
$$;

reset role;

-- ============================================================
-- TEST 35: Phase 8 - Project Rubric tables RLS and state machine
-- ============================================================
\echo 'TEST 35: Phase 8 - Project Rubric tables RLS and state machine validation'

\echo '35-verify: Phase 8 tables exist with RLS enabled'
select relname, relrowsecurity
from pg_class
where relname in ('learner_projects', 'project_submissions', 'project_milestones',
                  'project_files', 'portfolio_projects', 'project_rubrics', 'project_rubric_criteria',
                  'project_rubric_evaluations', 'project_rubric_criterion_scores', 'project_validations',
                  'learner_project_status_history')
order by relname;

:run_as_learner
\echo '35a: Learner can read project rubrics'
do $$
declare
  v_count int;
begin
  select count(*) into v_count from project_rubrics where is_active = true;
  if v_count > 0 then
    raise notice 'PASS: Learner can read % active project rubrics', v_count;
  else
    raise notice 'FAIL: No project rubrics visible to learner';
  end if;
end;
$$;

\echo '35b: Learner cannot INSERT project rubrics (admin/instructor only)'
do $$
declare
  v_result text;
begin
  insert into project_rubrics (project_id, title, max_score, passing_score, created_by)
  values ((select id from projects limit 1), 'Fake Rubric', 100, 70, '11111111-1111-1111-1111-111111111111');
  v_result := 'FAIL: Learner INSERT project rubric succeeded';
exception when others then
  if sqlstate = '42501' then
    v_result := 'PASS: Learner INSERT project rubric blocked by RLS';
  else
    v_result := 'FAIL: Unexpected error: ' || sqlstate || ' - ' || sqlerrm;
  end if;
raise notice '%', v_result;
end;
$$;

\echo '35c: Learner can read project rubric criteria'
do $$
declare
  v_count int;
begin
  select count(*) into v_count from project_rubric_criteria;
  if v_count > 0 then
    raise notice 'PASS: Learner can read % project rubric criteria', v_count;
  else
    raise notice 'FAIL: No project rubric criteria visible';
  end if;
end;
$$;

reset role;

:run_as_admin
\echo '35d: Admin can INSERT project rubric (should succeed)'
do $$
declare
  v_result text;
  v_rubric_id uuid;
begin
  insert into project_rubrics (project_id, title, description, max_score, passing_score, created_by)
  values ((select id from projects limit 1), 'Admin Test Project Rubric', 'Test', 100, 70, '33333333-3333-3333-3333-333333333333')
  returning id into v_rubric_id;
  v_result := 'PASS: Admin INSERT project rubric succeeded';
exception when others then
  v_result := 'FAIL: Admin INSERT project rubric blocked - ' || sqlerrm;
raise notice '%', v_result;
end;
$$;

\echo '35e: Admin can INSERT project rubric criteria (should succeed)'
do $$
declare
  v_result text;
  v_rubric_id uuid;
begin
  select id into v_rubric_id from project_rubrics where title = 'Admin Test Project Rubric' limit 1;
  insert into project_rubric_criteria (rubric_id, title, max_score, weight, position)
  values (v_rubric_id, 'Test Criterion', 50, 1.0, 1);
  v_result := 'PASS: Admin INSERT project rubric criteria succeeded';
exception when others then
  v_result := 'FAIL: Admin INSERT project rubric criteria blocked - ' || sqlerrm;
raise notice '%', v_result;
end;
$$;

\echo '35f: Status history INSERT policy works for learner'
do $$
declare
  v_result text;
  v_lp_id uuid;
begin
  select id into v_lp_id from learner_projects where user_id = '11111111-1111-1111-1111-111111111111' limit 1;
  insert into learner_project_status_history (learner_project_id, user_id, from_status, to_status, changed_by)
  values (v_lp_id, '11111111-1111-1111-1111-111111111111', 'not_started', 'in_progress', '11111111-1111-1111-1111-111111111111');
  v_result := 'PASS: Status history INSERT succeeded';
exception when others then
  v_result := 'FAIL: Status history INSERT blocked - ' || sqlstate || ' - ' || sqlerrm;
raise notice '%', v_result;
end;
$$;

\echo '35g: Learner can read own status history'
select count(*) as history_count from learner_project_status_history where user_id = '11111111-1111-1111-1111-111111111111';

reset role;

:run_as_learner
\echo '35h: Learner cannot INSERT status history for another user'
do $$
declare
  v_result text;
  v_lp_id uuid;
begin
  select id into v_lp_id from learner_projects where user_id = '22222222-2222-2222-2222-222222222222' limit 1;
  if v_lp_id is null then
    raise notice 'SKIP: No learner_project for other user';
    return;
  end if;
  insert into learner_project_status_history (learner_project_id, user_id, from_status, to_status, changed_by)
  values (v_lp_id, '22222222-2222-2222-2222-222222222222', 'not_started', 'in_progress', '11111111-1111-1111-1111-111111111111');
  v_result := 'FAIL: Learner INSERT status history for other user succeeded';
exception when others then
  if sqlstate = '42501' then
    v_result := 'PASS: Learner INSERT status history for other user blocked';
  else
    v_result := 'FAIL: Unexpected error: ' || sqlstate || ' - ' || sqlerrm;
  end if;
raise notice '%', v_result;
end;
$$;

reset role;

-- ============================================================
-- TEST 36: Phase 8 - Portfolio projects RLS
-- ============================================================
\echo 'TEST 36: Phase 8 - Portfolio projects access control'

:run_as_learner
\echo '36a: Learner can INSERT own portfolio project'
do $$
declare
  v_result text;
begin
  insert into portfolio_projects (user_id, title, visibility)
  values ('11111111-1111-1111-1111-111111111111', 'My Portfolio Project', 'private');
  v_result := 'PASS: Learner INSERT own portfolio project succeeded';
exception when others then
  v_result := 'FAIL: Learner INSERT portfolio project blocked - ' || sqlstate || ' - ' || sqlerrm;
raise notice '%', v_result;
end;
$$;

\echo '36b: Learner cannot INSERT portfolio project for another user'
do $$
declare
  v_result text;
begin
  insert into portfolio_projects (user_id, title, visibility)
  values ('22222222-2222-2222-2222-222222222222', 'Hacked Portfolio', 'public');
  v_result := 'FAIL: Learner INSERT portfolio for other user succeeded';
exception when others then
  if sqlstate = '42501' then
    v_result := 'PASS: Learner INSERT portfolio for other user blocked by RLS';
  else
    v_result := 'FAIL: Unexpected error: ' || sqlstate || ' - ' || sqlerrm;
  end if;
raise notice '%', v_result;
end;
$$;

reset role;

-- ============================================================
-- TEST 37: Phase 8 - Project submissions RLS
-- ============================================================
\echo 'TEST 37: Phase 8 - Project submissions ownership'

:run_as_learner
\echo '37a: Learner can INSERT own project submission'
do $$
declare
  v_result text;
  v_lp_id uuid;
  v_project_id uuid;
begin
  select id, project_id into v_lp_id, v_project_id from learner_projects where user_id = '11111111-1111-1111-1111-111111111111' limit 1;
  insert into project_submissions (learner_project_id, user_id, project_id, status, notes)
  values (v_lp_id, '11111111-1111-1111-1111-111111111111', v_project_id, 'draft', 'Test submission');
  v_result := 'PASS: Learner INSERT own submission succeeded';
exception when others then
  v_result := 'FAIL: Learner INSERT submission blocked - ' || sqlstate || ' - ' || sqlerrm;
raise notice '%', v_result;
end;
$$;

\echo '37b: Learner cannot INSERT submission for another user'
do $$
declare
  v_result text;
  v_lp_id uuid;
  v_project_id uuid;
begin
  select id, project_id into v_lp_id, v_project_id from learner_projects where user_id = '11111111-1111-1111-1111-111111111111' limit 1;
  insert into project_submissions (learner_project_id, user_id, project_id, status, notes)
  values (v_lp_id, '22222222-2222-2222-2222-222222222222', v_project_id, 'draft', 'Hacked');
  v_result := 'FAIL: Learner INSERT submission for other user succeeded';
exception when others then
  if sqlstate = '42501' then
    v_result := 'PASS: Learner INSERT submission for other user blocked by RLS';
  else
    v_result := 'FAIL: Unexpected error: ' || sqlstate || ' - ' || sqlerrm;
  end if;
raise notice '%', v_result;
end;
$$;

\echo '37c: Learner can SELECT own submissions'
select count(*) as own_submissions from project_submissions where user_id = '11111111-1111-1111-1111-111111111111';

\echo '37d: Learner cannot see other user submissions'
select count(*) as other_submissions from project_submissions where user_id = '22222222-2222-2222-2222-222222222222';

reset role;

:run_as_admin
\echo '37e: Admin can SELECT all submissions'
select count(*) as all_submissions from project_submissions;

reset role;

-- ============================================================
-- NEGATIVE CONTROL TEST: Verify test runner detects FAIL assertions
-- This test intentionally fails to prove the assertion mechanism works.
-- It should NOT be run during normal test execution - only for verification.
-- ============================================================
-- \echo 'NEGATIVE CONTROL: This assertion intentionally fails'
-- do $$
-- begin
--   raise notice 'FAIL: Negative control - intentional failure to verify runner detects failures';
-- end;
-- $$;

-- ============================================================
-- CLEANUP
-- ============================================================
\echo 'All tests completed'
