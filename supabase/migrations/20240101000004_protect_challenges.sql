-- Protect challenge solutions from direct access
-- Creates a view that excludes the solution column for non-admin users,
-- and a server-side function for answer validation.

-- Create a view that excludes the solution column for learners
-- security_invoker = false (default) makes this a SECURITY DEFINER view,
-- running with the view owner's privileges (postgres superuser with BYPASSRLS).
-- This allows anon/authenticated to read challenge metadata through the view
-- while the base table's RLS blocks direct access to solutions.
create or replace view challenges_public_view
with (security_invoker = false) as
select
  id,
  type,
  difficulty,
  domain_slug,
  title,
  description,
  starter_code,
  created_at
from challenges;

-- Grant USAGE on schema and SELECT on the view to authenticated and anonymous users
grant usage on schema public to authenticated, anon;
grant usage on schema auth to authenticated, anon;
grant select on challenges_public_view to authenticated, anon;

-- Grant SELECT on base tables so RLS policies are evaluated (returning 0 rows)
-- instead of "permission denied" errors. The RLS policies (admin-only) will filter all rows.
grant select on challenges to authenticated, anon;
grant select on challenge_tests to authenticated, anon;

-- Grant SELECT on profiles so RLS subqueries in admin policies can evaluate
-- The profiles table has "profiles_select_all" policy with using(true), so this is safe
grant select on profiles to authenticated, anon;

-- Grant SELECT on competency_records for tests (RLS will filter rows appropriately)
grant select on competency_records to authenticated, anon;

-- Grant SELECT on lesson_progress for tests
grant select on lesson_progress to authenticated, anon;

-- Grant SELECT on course_progress for tests
grant select on course_progress to authenticated, anon;

-- Grant SELECT on competency_records for tests (RLS will filter rows appropriately)
grant select on competency_records to authenticated, anon;

-- Grant SELECT on lessons for tests (public read policy exists)
grant select on lessons to authenticated, anon;

-- Grant SELECT on modules for tests
grant select on modules to authenticated, anon;

-- Grant SELECT on courses for tests
grant select on courses to authenticated, anon;

-- Grant SELECT on learning_paths for tests
grant select on learning_paths to authenticated, anon;

-- Grant SELECT on domains for tests
grant select on domains to authenticated, anon;

-- Grant SELECT on technologies for tests
grant select on technologies to authenticated, anon;

-- Grant INSERT on competency_records for admin tests
grant insert on competency_records to authenticated;
grant insert on competency_records to anon;

-- Grant UPDATE on competency_records for admin tests (needed for ON CONFLICT DO UPDATE)
grant update on competency_records to authenticated;
grant update on competency_records to anon;

-- Grant INSERT on lesson_progress for tests
grant insert on lesson_progress to authenticated, anon;

-- Grant INSERT on course_progress for tests
grant insert on course_progress to authenticated, anon;

-- Grant INSERT on profiles for tests
grant insert on profiles to authenticated, anon;

-- Grant UPDATE on profiles for tests
grant update on profiles to authenticated, anon;

-- Grant INSERT on assessment_submissions for tests
grant insert on assessment_submissions to authenticated, anon;

-- Grant INSERT on assessments for tests
grant insert on assessments to authenticated, anon;

-- Grant SELECT on assessments for tests
grant select on assessments to authenticated, anon;

-- Grant SELECT on portfolio_projects for tests (RLS will filter based on visibility)
grant select on portfolio_projects to authenticated, anon;

-- Grant SELECT on learning_preferences for tests
grant select on learning_preferences to authenticated, anon;

-- Server-side function to validate a challenge answer.
-- Uses SECURITY DEFINER so it can read the solution column even though
-- the caller does not have direct SELECT on the challenges table.
create or replace function validate_challenge_answer(
  p_challenge_id uuid,
  p_answer text
)
returns boolean as $$
declare
  v_solution text;
begin
  -- Only allow validation for authenticated users
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select solution into v_solution
  from public.challenges
  where id = p_challenge_id;

  if v_solution is null then
    -- Return false instead of raising exception to prevent challenge enumeration
    return false;
  end if;

  return v_solution = p_answer;
end;
$$ language plpgsql security definer
set search_path = '';

-- Restrict EXECUTE to authenticated users only
revoke execute on function validate_challenge_answer(uuid, text) from public;
grant execute on function validate_challenge_answer(uuid, text) to authenticated;

-- Create a safe view for challenge tests (public requirements only, no hidden answers)
-- security_invoker = false (default) makes this a SECURITY DEFINER view,
-- running with the view owner's privileges (postgres superuser with BYPASSRLS).
-- This allows anon/authenticated to read test requirements through the view
-- while the base table's RLS blocks direct access to expected answers.
create or replace view challenge_tests_public_view
with (security_invoker = false) as
select
  ct.id,
  ct.challenge_id,
  ct.description,
  ct.input
  -- expected column is intentionally omitted - never exposed to learners
from challenge_tests ct
join challenges c on c.id = ct.challenge_id;

grant select on challenge_tests_public_view to authenticated, anon;