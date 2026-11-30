-- Phase 7: Assessment & Competency Tracking
-- Complete assessment system with questions, attempts, rubrics, and competencies
-- Created: 2026-11-20

-- Enable UUID extension if not exists
create extension if not exists "uuid-ossp";

-- =====================================================================
-- 1. MODIFY EXISTING assessments TABLE
-- =====================================================================

alter table assessments
  add column if not exists assessment_type text check (assessment_type in ('formative', 'summative', 'practice')) default 'formative',
  add column if not exists time_limit_minutes integer,
  add column if not exists max_attempts integer default 3,
  add column if not exists passing_score numeric default 70,
  add column if not exists shuffle_questions boolean default false,
  add column if not exists shuffle_options boolean default false,
  add column if not exists show_results_immediately boolean default true,
  add column if not exists allow_review boolean default true,
  add column if not exists status text check (status in ('draft', 'published', 'archived')) default 'draft',
  add column if not exists course_id uuid references courses(id),
  add column if not exists module_id uuid references modules(id),
  add column if not exists lesson_id uuid references lessons(id),
  add column if not exists position integer default 0,
  add column if not exists updated_at timestamp with time zone default now();

-- Index for assessment discovery
create index if not exists idx_assessments_course on assessments(course_id);
create index if not exists idx_assessments_module on assessments(module_id);
create index if not exists idx_assessments_lesson on assessments(lesson_id);
create index if not exists idx_assessments_status on assessments(status);
create index if not exists idx_assessments_type on assessments(assessment_type);

-- =====================================================================
-- 2. ASSESSMENT SECTIONS
-- =====================================================================

create table if not exists assessment_sections (
  id uuid primary key default uuid_generate_v4(),
  assessment_id uuid references assessments(id) on delete cascade not null,
  title text not null,
  description text,
  position integer not null default 0,
  time_limit_minutes integer,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

create index if not exists idx_assessment_sections_assessment on assessment_sections(assessment_id);

-- =====================================================================
-- 3. ASSESSMENT QUESTIONS
-- =====================================================================

create type assessment_question_type as enum (
  'multiple_choice',
  'multiple_select',
  'true_false',
  'short_answer',
  'code'
);

create table if not exists assessment_questions (
  id uuid primary key default uuid_generate_v4(),
  section_id uuid references assessment_sections(id) on delete cascade not null,
  type assessment_question_type not null,
  prompt text not null,
  explanation text,
  position integer not null default 0,
  points integer not null default 1,
  partial_credit boolean default false,
  required boolean default true,
  config jsonb not null default '{}',
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

create index if not exists idx_assessment_questions_section on assessment_questions(section_id);

-- =====================================================================
-- 4. ASSESSMENT ATTEMPTS
-- =====================================================================

create type assessment_attempt_status as enum (
  'in_progress',
  'submitted',
  'timed_out',
  'abandoned'
);

create table if not exists assessment_attempts (
  id uuid primary key default uuid_generate_v4(),
  assessment_id uuid references assessments(id) on delete cascade not null,
  user_id uuid references profiles(id) on delete cascade not null,
  started_at timestamp with time zone default now(),
  submitted_at timestamp with time zone,
  time_remaining_seconds integer,
  status assessment_attempt_status not null default 'in_progress',
  score numeric,
  total_points integer,
  earned_points integer,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now(),
  unique(assessment_id, user_id, started_at) -- allow multiple attempts
);

create index if not exists idx_assessment_attempts_assessment on assessment_attempts(assessment_id);
create index if not exists idx_assessment_attempts_user on assessment_attempts(user_id);
create index if not exists idx_assessment_attempts_status on assessment_attempts(status);

-- =====================================================================
-- 5. ASSESSMENT ANSWERS
-- =====================================================================

create table if not exists assessment_answers (
  id uuid primary key default uuid_generate_v4(),
  attempt_id uuid references assessment_attempts(id) on delete cascade not null,
  question_id uuid references assessment_questions(id) on delete cascade not null,
  answer jsonb not null default '{}',
  is_correct boolean,
  points_earned integer,
  grader_notes text,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now(),
  unique(attempt_id, question_id)
);

create index if not exists idx_assessment_answers_attempt on assessment_answers(attempt_id);
create index if not exists idx_assessment_answers_question on assessment_answers(question_id);

-- =====================================================================
-- 6. RUBRICS
-- =====================================================================

create table if not exists rubrics (
  id uuid primary key default uuid_generate_v4(),
  assessment_id uuid references assessments(id) on delete cascade not null unique,
  title text not null,
  description text,
  total_points integer not null default 0,
  passing_score numeric not null default 70,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

-- =====================================================================
-- 7. RUBRIC CRITERIA
-- =====================================================================

create table if not exists rubric_criteria (
  id uuid primary key default uuid_generate_v4(),
  rubric_id uuid references rubrics(id) on delete cascade not null,
  name text not null,
  description text,
  weight numeric not null default 0, -- percentage weight
  levels jsonb not null default '[]', -- [{level, label, min_score, max_score, description}]
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

create index if not exists idx_rubric_criteria_rubric on rubric_criteria(rubric_id);

-- =====================================================================
-- 8. ASSESSMENT RUBRIC SCORES
-- =====================================================================

create table if not exists assessment_rubric_scores (
  id uuid primary key default uuid_generate_v4(),
  attempt_id uuid references assessment_attempts(id) on delete cascade not null,
  criterion_id uuid references rubric_criteria(id) on delete cascade not null,
  level_achieved text,
  score numeric,
  evidence text,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now(),
  unique(attempt_id, criterion_id)
);

create index if not exists idx_rubric_scores_attempt on assessment_rubric_scores(attempt_id);

-- =====================================================================
-- 9. COMPETENCIES
-- =====================================================================

create type competency_level as enum ('beginner', 'intermediate', 'advanced');

create table if not exists competencies (
  id uuid primary key default uuid_generate_v4(),
  domain_slug text references domains(slug) on delete cascade not null,
  code text not null unique, -- e.g., 'frontend.react.hooks'
  name text not null,
  description text,
  level competency_level not null default 'beginner',
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

create index if not exists idx_competencies_domain on competencies(domain_slug);

-- =====================================================================
-- SEED DOMAINS (required for competency foreign keys)
-- =====================================================================

insert into domains (slug, name, description, icon) values
  ('frontend', 'Frontend Development', 'Client-side web development including HTML, CSS, JavaScript, and modern frameworks', 'monitor'),
  ('backend', 'Backend Development', 'Server-side development including APIs, databases, and server infrastructure', 'server'),
  ('database', 'Database Engineering', 'Database design, optimization, and data engineering', 'database')
on conflict (slug) do nothing;

-- =====================================================================
-- 10. COMPETENCY EVIDENCE (Assessment -> Competency Mappings)
-- =====================================================================

create table if not exists competency_evidence (
  id uuid primary key default uuid_generate_v4(),
  competency_id uuid references competencies(id) on delete cascade not null,
  assessment_id uuid references assessments(id) on delete cascade not null,
  question_ids uuid[] not null default '{}',
  min_score_threshold numeric not null default 70, -- percentage needed
  weight numeric not null default 1, -- relative weight
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

create index if not exists idx_competency_evidence_competency on competency_evidence(competency_id);
create index if not exists idx_competency_evidence_assessment on competency_evidence(assessment_id);

-- =====================================================================
-- 11. USER COMPETENCIES (Per-user competency tracking)
-- =====================================================================

create type user_competency_status as enum (
  'not-assessed',
  'needs-practice',
  'developing',
  'demonstrated'
);

create table if not exists user_competencies (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references profiles(id) on delete cascade not null,
  competency_id uuid references competencies(id) on delete cascade not null,
  status user_competency_status not null default 'not-assessed',
  score numeric not null default 0, -- 0-100
  evidence_count integer not null default 0,
  last_assessed_at timestamp with time zone,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now(),
  unique(user_id, competency_id)
);

create index if not exists idx_user_competencies_user on user_competencies(user_id);
create index if not exists idx_user_competencies_competency on user_competencies(competency_id);
create index if not exists idx_user_competencies_status on user_competencies(status);

-- =====================================================================
-- 12. USER COMPETENCY EVIDENCE (Individual evidence records)
-- =====================================================================

create table if not exists user_competency_evidence (
  id uuid primary key default uuid_generate_v4(),
  user_competency_id uuid references user_competencies(id) on delete cascade not null,
  attempt_id uuid references assessment_attempts(id) on delete set null,
  assessment_id uuid references assessments(id) on delete cascade not null,
  question_ids uuid[] not null default '{}',
  score_achieved numeric not null,
  awarded_at timestamp with time zone default now(),
  notes text
);

create index if not exists idx_user_comp_evidence_user_comp on user_competency_evidence(user_competency_id);
create index if not exists idx_user_comp_evidence_attempt on user_competency_evidence(attempt_id);

-- =====================================================================
-- 13. ENABLE RLS ON ALL NEW TABLES
-- =====================================================================

alter table assessment_sections enable row level security;
alter table assessment_questions enable row level security;
alter table assessment_attempts enable row level security;
alter table assessment_answers enable row level security;
alter table rubrics enable row level security;
alter table rubric_criteria enable row level security;
alter table assessment_rubric_scores enable row level security;
alter table competencies enable row level security;
alter table competency_evidence enable row level security;
alter table user_competencies enable row level security;
alter table user_competency_evidence enable row level security;

-- =====================================================================
-- 14. RLS POLICIES
-- =====================================================================

-- Assessment Sections: Public read for published assessments
create policy "assessment_sections_public_read" on assessment_sections
  for select using (
    exists (
      select 1 from assessments
      where assessments.id = assessment_sections.assessment_id
      and assessments.status = 'published'
    )
  );

create policy "assessment_sections_admin" on assessment_sections
  for all using (
    exists (select 1 from profiles where profiles.id = auth.uid() and profiles.role = 'admin')
  );

-- Assessment Questions: Public read for published assessments (but answers hidden until attempt)
create policy "assessment_questions_public_read" on assessment_questions
  for select using (
    exists (
      select 1 from assessment_sections
      join assessments on assessments.id = assessment_sections.assessment_id
      where assessment_sections.id = assessment_questions.section_id
      and assessments.status = 'published'
    )
  );

create policy "assessment_questions_admin" on assessment_questions
  for all using (
    exists (select 1 from profiles where profiles.id = auth.uid() and profiles.role = 'admin')
  );

-- Assessment Attempts: Users see their own, admins see all
create policy "assessment_attempts_own" on assessment_attempts
  for select using (auth.uid() = user_id);

create policy "assessment_attempts_insert" on assessment_attempts
  for insert with check (auth.uid() = user_id);

create policy "assessment_attempts_update" on assessment_attempts
  for update using (auth.uid() = user_id);

create policy "assessment_attempts_admin" on assessment_attempts
  for all using (
    exists (select 1 from profiles where profiles.id = auth.uid() and profiles.role = 'admin')
  );

-- Assessment Answers: Users manage their own answers
create policy "assessment_answers_own" on assessment_answers
  for all using (
    exists (
      select 1 from assessment_attempts
      where assessment_attempts.id = assessment_answers.attempt_id
      and assessment_attempts.user_id = auth.uid()
    )
  );

create policy "assessment_answers_admin" on assessment_answers
  for all using (
    exists (select 1 from profiles where profiles.id = auth.uid() and profiles.role = 'admin')
  );

-- Rubrics: Public read for published assessments
create policy "rubrics_public_read" on rubrics
  for select using (
    exists (
      select 1 from assessments
      where assessments.id = rubrics.assessment_id
      and assessments.status = 'published'
    )
  );

create policy "rubrics_admin" on rubrics
  for all using (
    exists (select 1 from profiles where profiles.id = auth.uid() and profiles.role = 'admin')
  );

-- Rubric Criteria: Public read for published assessments
create policy "rubric_criteria_public_read" on rubric_criteria
  for select using (
    exists (
      select 1 from rubrics
      join assessments on assessments.id = rubrics.assessment_id
      where rubrics.id = rubric_criteria.rubric_id
      and assessments.status = 'published'
    )
  );

create policy "rubric_criteria_admin" on rubric_criteria
  for all using (
    exists (select 1 from profiles where profiles.id = auth.uid() and profiles.role = 'admin')
  );

-- Assessment Rubric Scores: Users see their own, admins/instructors see all
create policy "rubric_scores_own" on assessment_rubric_scores
  for select using (
    exists (
      select 1 from assessment_attempts
      where assessment_attempts.id = assessment_rubric_scores.attempt_id
      and assessment_attempts.user_id = auth.uid()
    )
  );

create policy "rubric_scores_admin" on assessment_rubric_scores
  for all using (
    exists (select 1 from profiles where profiles.id = auth.uid() and profiles.role = 'admin')
  );

-- Competencies: Public read
create policy "competencies_public_read" on competencies
  for select using (true);

create policy "competencies_admin" on competencies
  for all using (
    exists (select 1 from profiles where profiles.id = auth.uid() and profiles.role = 'admin')
  );

-- Competency Evidence: Public read
create policy "competency_evidence_public_read" on competency_evidence
  for select using (true);

create policy "competency_evidence_admin" on competency_evidence
  for all using (
    exists (select 1 from profiles where profiles.id = auth.uid() and profiles.role = 'admin')
  );

-- User Competencies: Users see their own, admins see all
create policy "user_competencies_own" on user_competencies
  for select using (auth.uid() = user_id);

create policy "user_competencies_admin" on user_competencies
  for all using (
    exists (select 1 from profiles where profiles.id = auth.uid() and profiles.role = 'admin')
  );

-- User Competency Evidence: Users see their own, admins see all
create policy "user_comp_evidence_own" on user_competency_evidence
  for select using (
    exists (
      select 1 from user_competencies
      where user_competencies.id = user_competency_evidence.user_competency_id
      and user_competencies.user_id = auth.uid()
    )
  );

create policy "user_comp_evidence_admin" on user_competency_evidence
  for all using (
    exists (select 1 from profiles where profiles.id = auth.uid() and profiles.role = 'admin')
  );

-- =====================================================================
-- 15. GRANT PERMISSIONS
-- =====================================================================

grant select on assessment_sections to authenticated, anon;
grant select, insert, update, delete on assessment_sections to service_role;

grant select on assessment_questions to authenticated, anon;
grant select, insert, update, delete on assessment_questions to service_role;

grant select, insert, update on assessment_attempts to authenticated;
grant select, insert, update, delete on assessment_attempts to service_role;

grant select, insert, update on assessment_answers to authenticated;
grant select, insert, update, delete on assessment_answers to service_role;

grant select on rubrics to authenticated, anon;
grant select, insert, update, delete on rubrics to service_role;

grant select on rubric_criteria to authenticated, anon;
grant select, insert, update, delete on rubric_criteria to service_role;

grant select, insert, update on assessment_rubric_scores to authenticated;
grant select, insert, update, delete on assessment_rubric_scores to service_role;

grant select on competencies to authenticated, anon;
grant select, insert, update, delete on competencies to service_role;

grant select on competency_evidence to authenticated, anon;
grant select, insert, update, delete on competency_evidence to service_role;

grant select, insert, update on user_competencies to authenticated;
grant select, insert, update, delete on user_competencies to service_role;

grant select, insert on user_competency_evidence to authenticated;
grant select, insert, update, delete on user_competency_evidence to service_role;

-- =====================================================================
-- 16. HELPER FUNCTIONS
-- =====================================================================

-- Function to calculate competency score for a user
create or replace function calculate_user_competency_score(
  p_user_id uuid,
  p_competency_id uuid
) returns numeric language plpgsql as $$
declare
  v_total_weight numeric := 0;
  v_weighted_score numeric := 0;
  v_evidence_count integer := 0;
  v_last_assessed timestamp with time zone;
  v_status user_competency_status;
  v_evidence record;
begin
  -- Get all evidence mappings for this competency
  for v_evidence in (
    select ce.*, a.id as assessment_id
    from competency_evidence ce
    join assessments a on a.id = ce.assessment_id
    where ce.competency_id = p_competency_id
  ) loop
    -- Get the user's best attempt for this assessment
    select into v_weighted_score
      coalesce(max(att.score), 0) * v_evidence.weight
    from assessment_attempts att
    where att.assessment_id = v_evidence.assessment_id
      and att.user_id = p_user_id
      and att.status = 'submitted';

    v_total_weight := v_total_weight + v_evidence.weight;

    -- Count evidence items where threshold met
    if exists (
      select 1 from assessment_attempts att
      where att.assessment_id = v_evidence.assessment_id
        and att.user_id = p_user_id
        and att.status = 'submitted'
        and att.score >= v_evidence.min_score_threshold
    ) then
      v_evidence_count := v_evidence_count + 1;

      -- Track latest assessment time
      select into v_last_assessed
        max(att.submitted_at)
      from assessment_attempts att
      where att.assessment_id = v_evidence.assessment_id
        and att.user_id = p_user_id
        and att.status = 'submitted';
    end if;
  end loop;

  -- Calculate final score
  if v_total_weight > 0 then
    return round(v_weighted_score / v_total_weight, 2);
  else
    return 0;
  end if;
end;
$$;

-- Function to determine competency status from score
create or replace function determine_competency_status(p_score numeric)
returns user_competency_status language sql as $$
  select case
    when p_score >= 90 then 'demonstrated'::user_competency_status
    when p_score >= 70 then 'developing'::user_competency_status
    when p_score > 0 then 'needs-practice'::user_competency_status
    else 'not-assessed'::user_competency_status
  end;
$$;

-- Trigger function to update user_competencies after attempt submission
create or replace function update_user_competency_on_submission()
returns trigger language plpgsql as $$
declare
  v_competency_id uuid;
  v_score numeric;
  v_status user_competency_status;
  v_evidence_count integer;
  v_last_assessed timestamp with time zone;
begin
  -- Only act on attempt submission
  if NEW.status != 'submitted' or OLD.status = 'submitted' then
    return NEW;
  end if;

  -- Find competencies linked to this assessment
  for v_competency_id in (
    select distinct ce.competency_id
    from competency_evidence ce
    where ce.assessment_id = NEW.assessment_id
  ) loop
    -- Calculate new score
    v_score := calculate_user_competency_score(NEW.user_id, v_competency_id);
    v_status := determine_competency_status(v_score);

    -- Count evidence
    select into v_evidence_count count(*)
    from competency_evidence ce
    where ce.competency_id = v_competency_id
      and exists (
        select 1 from assessment_attempts att
        where att.assessment_id = ce.assessment_id
          and att.user_id = NEW.user_id
          and att.status = 'submitted'
          and att.score >= ce.min_score_threshold
      );

    -- Get latest assessment time
    select into v_last_assessed max(att.submitted_at)
    from assessment_attempts att
    join competency_evidence ce on ce.assessment_id = att.assessment_id
    where ce.competency_id = v_competency_id
      and att.user_id = NEW.user_id
      and att.status = 'submitted';

    -- Upsert user_competencies
    insert into user_competencies (user_id, competency_id, status, score, evidence_count, last_assessed_at)
    values (NEW.user_id, v_competency_id, v_status, v_score, v_evidence_count, v_last_assessed)
    on conflict (user_id, competency_id) do update set
      status = EXCLUDED.status,
      score = EXCLUDED.score,
      evidence_count = EXCLUDED.evidence_count,
      last_assessed_at = EXCLUDED.last_assessed_at,
      updated_at = now();

    -- Record evidence if threshold met for this attempt
    if NEW.score >= (
      select min_score_threshold from competency_evidence
      where competency_id = v_competency_id and assessment_id = NEW.assessment_id
      limit 1
    ) then
      insert into user_competency_evidence (
        user_competency_id,
        attempt_id,
        assessment_id,
        question_ids,
        score_achieved,
        awarded_at,
        notes
      )
      select
        uc.id,
        NEW.id,
        NEW.assessment_id,
        array_agg(aq.id),
        NEW.score,
        NEW.submitted_at,
        'Assessment submission'
      from assessment_questions aq
      join assessment_sections asec on asec.id = aq.section_id
      where asec.assessment_id = NEW.assessment_id
      and uc.user_id = NEW.user_id
      and uc.competency_id = v_competency_id
      on conflict do nothing;
    end if;
  end loop;

  return NEW;
end;
$$;

-- Trigger on assessment_attempts for submission
drop trigger if exists trigger_update_user_competency on assessment_attempts;
create trigger trigger_update_user_competency
  after update on assessment_attempts
  for each row
  execute function update_user_competency_on_submission();

-- =====================================================================
-- 17. SEED INITIAL COMPETENCIES
-- =====================================================================

-- Frontend Competencies
insert into competencies (domain_slug, code, name, description, level) values
  ('frontend', 'frontend.html.semantic', 'Semantic HTML', 'Use semantic HTML elements correctly for accessibility and SEO', 'beginner'),
  ('frontend', 'frontend.css.flexbox', 'CSS Flexbox', 'Create flexible layouts using Flexbox', 'beginner'),
  ('frontend', 'frontend.css.grid', 'CSS Grid', 'Create two-dimensional layouts using CSS Grid', 'intermediate'),
  ('frontend', 'frontend.js.variables', 'JavaScript Variables & Types', 'Declare and use variables with proper types', 'beginner'),
  ('frontend', 'frontend.js.control-flow', 'JavaScript Control Flow', 'Use conditionals, loops, and branching logic', 'beginner'),
  ('frontend', 'frontend.js.functions', 'JavaScript Functions', 'Create and use functions including arrow functions and closures', 'beginner'),
  ('frontend', 'frontend.js.dom', 'DOM Manipulation', 'Select, create, and modify DOM elements', 'intermediate'),
  ('frontend', 'frontend.js.events', 'Event Handling', 'Handle user interactions with event listeners', 'intermediate'),
  ('frontend', 'frontend.js.async', 'Async JavaScript', 'Work with Promises, async/await, and fetch API', 'intermediate'),
  ('frontend', 'frontend.react.components', 'React Components', 'Create functional components with props and composition', 'beginner'),
  ('frontend', 'frontend.react.hooks', 'React Hooks', 'Use useState, useEffect, and custom hooks', 'intermediate'),
  ('frontend', 'frontend.react.forms', 'React Forms', 'Build controlled forms with validation', 'intermediate'),
  ('frontend', 'frontend.typescript.types', 'TypeScript Types', 'Use basic types, interfaces, and type aliases', 'beginner'),
  ('frontend', 'frontend.typescript.generics', 'TypeScript Generics', 'Create generic types and functions', 'intermediate'),
  ('frontend', 'frontend.nextjs.app-router', 'Next.js App Router', 'Build pages with App Router, layouts, and server components', 'intermediate')
on conflict (code) do nothing;

-- Backend Competencies
insert into competencies (domain_slug, code, name, description, level) values
  ('backend', 'backend.python.variables', 'Python Variables & Types', 'Work with Python data types and variables', 'beginner'),
  ('backend', 'backend.python.functions', 'Python Functions', 'Define and use functions with parameters and returns', 'beginner'),
  ('backend', 'backend.python.control-flow', 'Python Control Flow', 'Use conditionals, loops, and comprehensions', 'beginner'),
  ('backend', 'backend.python.data-structures', 'Python Data Structures', 'Work with lists, dicts, sets, and tuples', 'beginner'),
  ('backend', 'backend.http.fundamentals', 'HTTP Fundamentals', 'Understand requests, responses, status codes, headers', 'beginner'),
  ('backend', 'backend.http.rest', 'REST API Design', 'Design RESTful endpoints with proper semantics', 'intermediate'),
  ('backend', 'backend.auth.jwt', 'JWT Authentication', 'Implement token-based authentication', 'intermediate'),
  ('backend', 'backend.auth.rbac', 'Role-Based Access Control', 'Implement authorization with roles and permissions', 'advanced'),
  ('backend', 'backend.database.sql', 'SQL Fundamentals', 'Write SELECT, INSERT, UPDATE, DELETE queries', 'beginner'),
  ('backend', 'backend.database.orm', 'ORM Patterns', 'Use SQLAlchemy or similar for database operations', 'intermediate'),
  ('backend', 'backend.testing.unit', 'Unit Testing', 'Write unit tests with pytest', 'intermediate'),
  ('backend', 'backend.api.documentation', 'API Documentation', 'Document APIs with OpenAPI/Swagger', 'intermediate')
on conflict (code) do nothing;

-- Database Competencies
insert into competencies (domain_slug, code, name, description, level) values
  ('database', 'database.sql.select', 'SQL SELECT Queries', 'Write basic and advanced SELECT queries', 'beginner'),
  ('database', 'database.sql.joins', 'SQL Joins', 'Use INNER, LEFT, RIGHT, FULL joins', 'beginner'),
  ('database', 'database.sql.aggregation', 'SQL Aggregation', 'Use GROUP BY, HAVING, window functions', 'intermediate'),
  ('database', 'database.design.er', 'Entity-Relationship Modeling', 'Design ER diagrams with proper relationships', 'beginner'),
  ('database', 'database.design.normalization', 'Database Normalization', 'Apply 1NF, 2NF, 3NF, BCNF', 'intermediate'),
  ('database', 'database.design.indexing', 'Indexing Strategies', 'Create and optimize database indexes', 'advanced'),
  ('database', 'database.postgresql.advanced', 'PostgreSQL Advanced Features', 'Use CTEs, JSONB, partitioning, advisory locks', 'advanced'),
  ('database', 'database.operations.migrations', 'Database Migrations', 'Manage schema changes safely', 'intermediate'),
  ('database', 'database.operations.backup', 'Backup & Recovery', 'Implement backup and point-in-time recovery', 'advanced'),
  ('database', 'database.data-engineering.etl', 'ETL Pipelines', 'Build extract-transform-load pipelines', 'advanced'),
  ('database', 'database.data-engineering.modeling', 'Dimensional Modeling', 'Design star/snowflake schemas', 'advanced')
on conflict (code) do nothing;

-- =====================================================================
-- 18. UPDATE EXISTING competency_records FOR COMPATIBILITY
-- =====================================================================

-- Add sync trigger from user_competencies to competency_records (legacy)
create or replace function sync_competency_records()
returns trigger language plpgsql as $$
begin
  if TG_OP = 'INSERT' or TG_OP = 'UPDATE' then
    insert into competency_records (user_id, domain_slug, competency, evidence, last_updated)
    select
      NEW.user_id,
      c.domain_slug,
      NEW.status,
      array_agg(uce.notes),
      NEW.updated_at
    from competencies c
    left join user_competency_evidence uce on uce.user_competency_id = NEW.id
    where c.id = NEW.competency_id
    group by NEW.user_id, c.domain_slug, NEW.status, NEW.updated_at
    on conflict (user_id, domain_slug) do update set
      competency = EXCLUDED.competency,
      evidence = EXCLUDED.evidence,
      last_updated = EXCLUDED.last_updated;
  end if;
  return NEW;
end;
$$;

drop trigger if exists trigger_sync_competency_records on user_competencies;
create trigger trigger_sync_competency_records
  after insert or update on user_competencies
  for each row
  execute function sync_competency_records();