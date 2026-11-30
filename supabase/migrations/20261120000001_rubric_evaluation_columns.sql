-- Phase 7: Add rubric evaluation columns
-- Created: 2026-11-20

-- Add rubric evaluation columns to assessment_attempts
alter table assessment_attempts
  add column if not exists rubric_score numeric,
  add column if not exists rubric_passed boolean,
  add column if not exists rubric_evaluated_at timestamp with time zone,
  add column if not exists rubric_evaluated_by uuid references profiles(id);

-- Add grader_id to assessment_rubric_scores
alter table assessment_rubric_scores
  add column if not exists grader_id uuid references profiles(id);

-- Create index for rubric evaluation queries
create index if not exists idx_assessment_attempts_rubric on assessment_attempts(rubric_evaluated_at);
create index if not exists idx_rubric_scores_grader on assessment_rubric_scores(grader_id);

-- Update RLS policies for rubric scores to allow instructors to manage
create policy "rubric_scores_instructor" on assessment_rubric_scores
  for all using (
    exists (select 1 from profiles where profiles.id = auth.uid() and profiles.role in ('admin', 'instructor'))
  );

-- Allow instructors to update attempts for rubric evaluation
create policy "assessment_attempts_instructor_rubric" on assessment_attempts
  for update using (
    exists (select 1 from profiles where profiles.id = auth.uid() and profiles.role in ('admin', 'instructor'))
  )
  with check (
    exists (select 1 from profiles where profiles.id = auth.uid() and profiles.role in ('admin', 'instructor'))
  );