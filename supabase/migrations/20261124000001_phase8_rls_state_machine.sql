-- Phase 8: RLS Fixes, State Machine, Rubrics, and Validation
-- Created: 2026-11-24
-- Fixes missing INSERT policy on project_milestones, adds state machine audit,
-- rubric tables, and validation infrastructure

-- ============================================
-- 1. FIX PROJECT_MILESTONES RLS - ADD MISSING INSERT POLICY
-- ============================================

-- Learners need to be able to INSERT their own milestone tracking records
-- (one row per milestone per user per project)
create policy "project_milestones_learner_insert" on project_milestones
  for insert with check (
    exists (
      select 1 from learner_projects lp
      where lp.project_id = project_milestones.project_id
      and lp.user_id = auth.uid()
      and project_milestones.user_id = auth.uid()
    )
  );

-- ============================================
-- 2. LEARNER PROJECT STATE MACHINE AUDIT TABLE
-- ============================================

create table if not exists learner_project_status_history (
  id uuid primary key default uuid_generate_v4(),
  learner_project_id uuid references learner_projects(id) on delete cascade not null,
  user_id uuid references profiles(id) not null,
  from_status text,
  to_status text not null,
  changed_by uuid references profiles(id) not null,
  change_reason text,
  metadata jsonb default '{}',
  created_at timestamp with time zone default now()
);

create index if not exists idx_learner_project_status_history_learner_project
  on learner_project_status_history(learner_project_id);
create index if not exists idx_learner_project_status_history_user
  on learner_project_status_history(user_id);
create index if not exists idx_learner_project_status_history_created_at
  on learner_project_status_history(created_at);

alter table learner_project_status_history enable row level security;

-- Learner: can read own status history
create policy "learner_project_status_history_own_read" on learner_project_status_history
  for select using (auth.uid() = user_id);

-- Instructor/Admin: can read all status history
create policy "learner_project_status_history_instructor_read" on learner_project_status_history
  for select using (
    exists (
      select 1 from profiles
      where profiles.id = auth.uid()
      and profiles.role in ('instructor', 'admin')
    )
  );

-- System/API: can insert status history (via service role or authenticated user with proper context)
create policy "learner_project_status_history_insert" on learner_project_status_history
  for insert with check (
    auth.uid() = user_id
    or exists (
      select 1 from profiles
      where profiles.id = auth.uid()
      and profiles.role in ('instructor', 'admin')
    )
  );

-- ============================================
-- 3. PROJECT RUBRIC TABLES (prefixed to avoid conflict with assessment rubrics)
-- ============================================

create table if not exists project_rubrics (
  id uuid primary key default uuid_generate_v4(),
  project_id uuid references projects(id) on delete cascade,
  title text not null,
  description text,
  max_score numeric not null default 100,
  passing_score numeric not null default 70,
  is_active boolean default true,
  created_by uuid references profiles(id),
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

create index if not exists idx_project_rubrics_project on project_rubrics(project_id);
create index if not exists idx_project_rubrics_active on project_rubrics(is_active) where is_active = true;

create trigger update_project_rubrics_updated_at
  before update on project_rubrics
  for each row execute function update_updated_at_column();

create table if not exists project_rubric_criteria (
  id uuid primary key default uuid_generate_v4(),
  rubric_id uuid references project_rubrics(id) on delete cascade not null,
  title text not null,
  description text,
  max_score numeric not null,
  weight numeric not null default 1.0,
  is_required boolean default true,
  position integer default 0,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

create index if not exists idx_project_rubric_criteria_rubric on project_rubric_criteria(rubric_id, position);

create trigger update_project_rubric_criteria_updated_at
  before update on project_rubric_criteria
  for each row execute function update_updated_at_column();

create table if not exists project_rubric_evaluations (
  id uuid primary key default uuid_generate_v4(),
  submission_id uuid references project_submissions(id) on delete cascade not null,
  rubric_id uuid references project_rubrics(id) not null,
  evaluator_id uuid references profiles(id) not null,
  total_score numeric,
  max_possible_score numeric,
  percentage numeric,
  status text check (status in ('draft', 'submitted')) default 'draft',
  feedback text,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now(),
  submitted_at timestamp with time zone
);

create index if not exists idx_project_rubric_evaluations_submission on project_rubric_evaluations(submission_id);
create index if not exists idx_project_rubric_evaluations_evaluator on project_rubric_evaluations(evaluator_id);

create trigger update_project_rubric_evaluations_updated_at
  before update on project_rubric_evaluations
  for each row execute function update_updated_at_column();

create table if not exists project_rubric_criterion_scores (
  id uuid primary key default uuid_generate_v4(),
  evaluation_id uuid references project_rubric_evaluations(id) on delete cascade not null,
  criterion_id uuid references project_rubric_criteria(id) not null,
  score numeric not null,
  max_score numeric not null,
  feedback text,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

create index if not exists idx_project_rubric_criterion_scores_evaluation on project_rubric_criterion_scores(evaluation_id);

create trigger update_project_rubric_criterion_scores_updated_at
  before update on project_rubric_criterion_scores
  for each row execute function update_updated_at_column();

-- RLS for Project Rubrics
alter table project_rubrics enable row level security;
alter table project_rubric_criteria enable row level security;
alter table project_rubric_evaluations enable row level security;
alter table project_rubric_criterion_scores enable row level security;

-- Project Rubrics: Instructor/Admin can manage, learners can read for their projects
create policy "project_rubrics_instructor_all" on project_rubrics
  for all using (
    exists (
      select 1 from profiles
      where profiles.id = auth.uid()
      and profiles.role in ('instructor', 'admin')
    )
  );

create policy "project_rubrics_learner_read" on project_rubrics
  for select using (
    exists (
      select 1 from learner_projects lp
      where lp.project_id = project_rubrics.project_id
      and lp.user_id = auth.uid()
    )
  );

-- Project Rubric Criteria: Same as rubrics
create policy "project_rubric_criteria_instructor_all" on project_rubric_criteria
  for all using (
    exists (
      select 1 from profiles
      where profiles.id = auth.uid()
      and profiles.role in ('instructor', 'admin')
    )
  );

create policy "project_rubric_criteria_learner_read" on project_rubric_criteria
  for select using (
    exists (
      select 1 from project_rubrics r
      join learner_projects lp on lp.project_id = r.project_id
      where r.id = project_rubric_criteria.rubric_id
      and lp.user_id = auth.uid()
    )
  );

-- Project Rubric Evaluations: Instructor/Admin manage, learners read own
create policy "project_rubric_evaluations_instructor_all" on project_rubric_evaluations
  for all using (
    exists (
      select 1 from profiles
      where profiles.id = auth.uid()
      and profiles.role in ('instructor', 'admin')
    )
  );

create policy "project_rubric_evaluations_learner_read" on project_rubric_evaluations
  for select using (
    exists (
      select 1 from project_submissions ps
      where ps.id = project_rubric_evaluations.submission_id
      and ps.user_id = auth.uid()
    )
  );

-- Project Rubric Criterion Scores: Same as evaluations
create policy "project_rubric_criterion_scores_instructor_all" on project_rubric_criterion_scores
  for all using (
    exists (
      select 1 from profiles
      where profiles.id = auth.uid()
      and profiles.role in ('instructor', 'admin')
    )
  );

create policy "project_rubric_criterion_scores_learner_read" on project_rubric_criterion_scores
  for select using (
    exists (
      select 1 from project_rubric_evaluations re
      join project_submissions ps on ps.id = re.submission_id
      where re.id = project_rubric_criterion_scores.evaluation_id
      and ps.user_id = auth.uid()
    )
  );

-- ============================================
-- 4. PROJECT VALIDATION INFRASTRUCTURE
-- ============================================

create table if not exists project_validations (
  id uuid primary key default uuid_generate_v4(),
  learner_project_id uuid references learner_projects(id) on delete cascade not null,
  submission_id uuid references project_submissions(id) on delete set null,
  validation_type text check (validation_type in ('automated', 'manual', 'ai_assisted')) not null default 'automated',
  status text check (status in ('pending', 'running', 'passed', 'failed', 'error')) not null default 'pending',
  validation_rules jsonb not null default '{}',
  results jsonb default '{}',
  evidence jsonb default '{}',
  error_message text,
  started_at timestamp with time zone,
  completed_at timestamp with time zone,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

create index if not exists idx_project_validations_learner_project on project_validations(learner_project_id);
create index if not exists idx_project_validations_submission on project_validations(submission_id);
create index if not exists idx_project_validations_status on project_validations(status);

create trigger update_project_validations_updated_at
  before update on project_validations
  for each row execute function update_updated_at_column();

alter table project_validations enable row level security;

-- Learner: can read own validations
create policy "project_validations_learner_read" on project_validations
  for select using (
    exists (
      select 1 from learner_projects lp
      where lp.id = project_validations.learner_project_id
      and lp.user_id = auth.uid()
    )
  );

-- Instructor/Admin: full access
create policy "project_validations_instructor_all" on project_validations
  for all using (
    exists (
      select 1 from profiles
      where profiles.id = auth.uid()
      and profiles.role in ('instructor', 'admin')
    )
  );

-- System/API: can insert/update validations
create policy "project_validations_system_write" on project_validations
  for insert with check (
    exists (
      select 1 from learner_projects lp
      where lp.id = project_validations.learner_project_id
      and lp.user_id = auth.uid()
    )
    or exists (
      select 1 from profiles
      where profiles.id = auth.uid()
      and profiles.role in ('instructor', 'admin')
    )
  );

create policy "project_validations_system_update" on project_validations
  for update using (
    exists (
      select 1 from learner_projects lp
      where lp.id = project_validations.learner_project_id
      and lp.user_id = auth.uid()
    )
    or exists (
      select 1 from profiles
      where profiles.id = auth.uid()
      and profiles.role in ('instructor', 'admin')
    )
  )
  with check (
    exists (
      select 1 from learner_projects lp
      where lp.id = project_validations.learner_project_id
      and lp.user_id = auth.uid()
    )
    or exists (
      select 1 from profiles
      where profiles.id = auth.uid()
      and profiles.role in ('instructor', 'admin')
    )
  );

-- ============================================
-- 5. COMPETENCY EVIDENCE FROM PROJECTS
-- ============================================

-- Add project_id to competency_evidence for linking (if not exists)
-- Project-based evidence has no assessment, so assessment_id must become nullable.
alter table competency_evidence alter column assessment_id drop not null;
alter table competency_evidence add column if not exists project_id uuid references projects(id);
alter table competency_evidence add column if not exists learner_project_id uuid references learner_projects(id);
alter table competency_evidence add column if not exists submission_id uuid references project_submissions(id);
alter table competency_evidence add column if not exists milestone_id uuid references project_milestones(id);

create index if not exists idx_competency_evidence_project on competency_evidence(project_id);
create index if not exists idx_competency_evidence_learner_project on competency_evidence(learner_project_id);
create index if not exists idx_competency_evidence_submission on competency_evidence(submission_id);
create index if not exists idx_competency_evidence_milestone on competency_evidence(milestone_id);

-- ============================================
-- 6. UPDATE LEARNER_PROJECTS STATUS CHECK CONSTRAINT
-- ============================================

-- The current constraint doesn't match the required lifecycle states
-- Required: NOT_STARTED, IN_PROGRESS, SUBMITTED, UNDER_REVIEW, REVISION_REQUIRED, APPROVED, COMPLETED
-- Current: 'not_started', 'in_progress', 'submitted', 'under_review', 'changes_requested', 'approved', 'completed', 'abandoned'

-- We need to align - add REVISION_REQUIRED (alias for changes_requested) and ensure COMPLETED is terminal
-- For now, we'll add a check function to validate transitions instead of modifying the enum

-- ============================================
-- 7. SEED PROJECT RUBRICS FOR EXISTING PROJECTS
-- ============================================

-- Insert default rubrics for the 5 seeded projects
-- Personal Portfolio Website Rubric
insert into project_rubrics (project_id, title, description, max_score, passing_score, created_by)
select p.id, 'Personal Portfolio Website Rubric', 'Evaluation criteria for portfolio website project', 100, 70, (select id from profiles where role = 'admin' limit 1)
from projects p
where p.slug = 'personal-portfolio-website'
and not exists (select 1 from project_rubrics where project_id = p.id);

-- Task Manager API Rubric
insert into project_rubrics (project_id, title, description, max_score, passing_score, created_by)
select p.id, 'Task Manager API Rubric', 'Evaluation criteria for REST API project', 100, 70, (select id from profiles where role = 'admin' limit 1)
from projects p
where p.slug = 'task-manager-api'
and not exists (select 1 from project_rubrics where project_id = p.id);

-- E-commerce Database Rubric
insert into project_rubrics (project_id, title, description, max_score, passing_score, created_by)
select p.id, 'E-commerce Database Design Rubric', 'Evaluation criteria for database design project', 100, 70, (select id from profiles where role = 'admin' limit 1)
from projects p
where p.slug = 'ecommerce-database'
and not exists (select 1 from project_rubrics where project_id = p.id);

-- React Admin Dashboard Rubric
insert into project_rubrics (project_id, title, description, max_score, passing_score, created_by)
select p.id, 'React Admin Dashboard Rubric', 'Evaluation criteria for dashboard project', 100, 70, (select id from profiles where role = 'admin' limit 1)
from projects p
where p.slug = 'react-admin-dashboard'
and not exists (select 1 from project_rubrics where project_id = p.id);

-- SQL Analytics Rubric
insert into project_rubrics (project_id, title, description, max_score, passing_score, created_by)
select p.id, 'SQL Analytics & Reporting Rubric', 'Evaluation criteria for analytics project', 100, 70, (select id from profiles where role = 'admin' limit 1)
from projects p
where p.slug = 'sql-analytics-reporting'
and not exists (select 1 from project_rubrics where project_id = p.id);

-- Seed criteria for each rubric
-- Portfolio Website Criteria
insert into project_rubric_criteria (rubric_id, title, description, max_score, weight, is_required, position)
select r.id, c.title, c.description, c.max_score, c.weight, c.is_required, c.position
from project_rubrics r
cross join (values
  ('HTML Structure & Semantics', 'Proper use of semantic HTML5 elements', 20, 1.0, true, 1),
  ('CSS Styling & Responsiveness', 'Modern CSS with Flexbox/Grid, responsive breakpoints', 25, 1.0, true, 2),
  ('JavaScript Functionality', 'Interactivity: smooth scroll, form validation, filtering', 20, 1.0, true, 3),
  ('Deployment & Accessibility', 'Live URL, no console errors, accessible markup', 20, 1.0, true, 4),
  ('Code Quality & Organization', 'Clean, organized, maintainable code structure', 15, 1.0, false, 5)
) as c(title, description, max_score, weight, is_required, position)
where r.title = 'Personal Portfolio Website Rubric'
and not exists (select 1 from project_rubric_criteria where rubric_id = r.id);

-- Task Manager API Criteria
insert into project_rubric_criteria (rubric_id, title, description, max_score, weight, is_required, position)
select r.id, c.title, c.description, c.max_score, c.weight, c.is_required, c.position
from project_rubrics r
cross join (values
  ('API Design & REST Principles', 'Proper RESTful endpoints, HTTP status codes', 20, 1.0, true, 1),
  ('Authentication & Security', 'JWT auth, password hashing, protected routes', 25, 1.0, true, 2),
  ('CRUD Functionality', 'Complete task CRUD with ownership', 20, 1.0, true, 3),
  ('Data Validation & Error Handling', 'Input validation, proper error responses', 15, 1.0, true, 4),
  ('Testing & Documentation', 'Unit tests, OpenAPI docs', 10, 1.0, false, 5),
  ('Deployment & Operations', 'Live API, production DB, HTTPS, env config', 10, 1.0, false, 6)
) as c(title, description, max_score, weight, is_required, position)
where r.title = 'Task Manager API Rubric'
and not exists (select 1 from project_rubric_criteria where rubric_id = r.id);

-- E-commerce Database Criteria
insert into project_rubric_criteria (rubric_id, title, description, max_score, weight, is_required, position)
select r.id, c.title, c.description, c.max_score, c.weight, c.is_required, c.position
from project_rubrics r
cross join (values
  ('Schema Design & Normalization', '3NF compliance, proper constraints', 25, 1.0, true, 1),
  ('Relationships & Integrity', 'Foreign keys, CASCADE/SET NULL, check constraints', 20, 1.0, true, 2),
  ('Indexes & Performance', 'Appropriate indexes, no redundancy', 15, 1.0, true, 3),
  ('Views & Reporting', 'Useful views for business queries', 15, 1.0, true, 4),
  ('Triggers & Data Integrity', 'Inventory updates, oversell prevention, audit', 15, 1.0, true, 5),
  ('Sample Data & Analytics', 'Realistic data, analytical queries', 10, 1.0, false, 6)
) as c(title, description, max_score, weight, is_required, position)
where r.title = 'E-commerce Database Design Rubric'
and not exists (select 1 from project_rubric_criteria where rubric_id = r.id);

-- React Admin Dashboard Criteria
insert into project_rubric_criteria (rubric_id, title, description, max_score, weight, is_required, position)
select r.id, c.title, c.description, c.max_score, c.weight, c.is_required, c.position
from project_rubrics r
cross join (values
  ('Architecture & Routing', 'Component structure, protected routes, React Router', 15, 1.0, true, 1),
  ('Layout & Navigation', 'Responsive sidebar, header, theme context', 15, 1.0, true, 2),
  ('Dashboard & Visualizations', 'Metric cards, charts (line/bar/pie), activity feed', 20, 1.0, true, 3),
  ('Data Tables', 'Sorting, filtering, pagination, row selection', 15, 1.0, true, 4),
  ('User Management', 'Full CRUD with role assignment', 15, 1.0, true, 5),
  ('Polish & Accessibility', 'Settings, error boundaries, 404, loading states, a11y', 10, 1.0, false, 6),
  ('TypeScript & Build', 'No TS errors, successful production build', 10, 1.0, false, 7)
) as c(title, description, max_score, weight, is_required, position)
where r.title = 'React Admin Dashboard Rubric'
and not exists (select 1 from project_rubric_criteria where rubric_id = r.id);

-- SQL Analytics Criteria
insert into project_rubric_criteria (rubric_id, title, description, max_score, weight, is_required, position)
select r.id, c.title, c.description, c.max_score, c.weight, c.is_required, c.position
from project_rubrics r
cross join (values
  ('Window Functions Mastery', 'ROW_NUMBER, RANK, LAG, LEAD, NTILE usage', 20, 1.0, true, 1),
  ('Advanced CTEs', 'Recursive CTEs, multi-step queries, data cleaning', 20, 1.0, true, 2),
  ('Cohort & Retention Analysis', 'Cohort definitions, retention matrix, churn calculation', 20, 1.0, true, 3),
  ('Performance Optimization', 'EXPLAIN ANALYZE, indexes, materialized views, <100ms', 20, 1.0, true, 4),
  ('Query Correctness & Results', 'All analytical queries return correct results', 10, 1.0, true, 5),
  ('Documentation & Strategy', 'Refresh strategy, index recommendations documented', 10, 1.0, false, 6)
) as c(title, description, max_score, weight, is_required, position)
where r.title = 'SQL Analytics & Reporting Rubric'
and not exists (select 1 from project_rubric_criteria where rubric_id = r.id);