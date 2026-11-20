-- Fix RLS policies for improved security

-- Drop existing vulnerable policies
drop policy if exists "challenge_tests_public_read" on challenge_tests;
drop policy if exists "competency_records_own" on competency_records;
drop policy if exists "competency_records_update" on competency_records;
drop policy if exists "assessment_submissions_insert" on assessment_submissions;

-- Drop the old challenges public read policy (solutions must not be exposed)
drop policy if exists "challenges_public_read" on challenges;

-- Challenge tests: No public read - admins only (protects answer keys)
create policy "challenge_tests_admin_select" on challenge_tests for select using (
  exists (select 1 from profiles where profiles.id = auth.uid() and profiles.role = 'admin')
);

-- Challenges: Admins can read/write full table including solutions.
-- Learners read challenge metadata only via the challenges_public_view,
-- which excludes the solution column. No direct SELECT on the base table
-- for non-admins, so the solution text is never exposed through RLS.
create policy "challenges_admin_all" on challenges for all using (
  exists (select 1 from profiles where profiles.id = auth.uid() and profiles.role = 'admin')
);

-- Competency records: Users can SELECT their own, but only admins can INSERT/UPDATE
-- This prevents students from self-promoting their competency scores
create or replace function update_competency_record()
returns trigger as $$
begin
  -- Admins can insert/update any competency record
  if exists (select 1 from profiles where profiles.id = auth.uid() and profiles.role = 'admin') then
    return new;
  end if;

  -- Non-admins cannot insert or update competency records at all
  raise exception 'Only admins can insert or update competency records';

  return new;
end;
$$ language plpgsql security definer;

-- Attach the trigger so the function actually enforces the rule
drop trigger if exists trg_competency_records_secure on competency_records;
create trigger trg_competency_records_secure
  before insert or update on competency_records
  for each row
  execute function update_competency_record();

create policy "competency_records_admin_select" on competency_records for select using (
  exists (select 1 from profiles where profiles.id = auth.uid() and profiles.role = 'admin')
);
create policy "competency_records_own_select" on competency_records for select using (
  auth.uid() = user_id
);
create policy "competency_records_admin_insert" on competency_records for insert with check (
  exists (select 1 from profiles where profiles.id = auth.uid() and profiles.role = 'admin')
);
create policy "competency_records_admin_update" on competency_records for update using (
  exists (select 1 from profiles where profiles.id = auth.uid() and profiles.role = 'admin')
);

-- Assessment submissions: Enhanced validation and ownership
create policy "assessment_submissions_own_select" on assessment_submissions for select using (
  auth.uid() = user_id
);
create policy "assessment_submissions_admin_select" on assessment_submissions for select using (
  exists (select 1 from profiles where profiles.id = auth.uid() and profiles.role = 'admin')
);
create policy "assessment_submissions_insert" on assessment_submissions for insert with check (
  auth.uid() = user_id
);

-- Add index for performance on auth.uid queries
create index if not exists idx_profiles_uid on profiles(id);
