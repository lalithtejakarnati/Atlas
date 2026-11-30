-- Initial Schema for Atlas Engineering Learning Platform
-- Created: 2024-01-01

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- Enable Row Level Security
set row_security = on;

-- Helper function to update updated_at column
create or replace function update_updated_at_column()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Organizations table (for future multi-tenant support)
create table organizations (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  slug text unique not null,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

-- Users table (managed by Supabase Auth)
create table profiles (
  id uuid primary key references auth.users not null,
  organization_id uuid references organizations(id),
  role text check (role in ('student', 'instructor', 'admin')) default 'student',
  display_name text,
  bio text,
  avatar_url text,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

-- Learning preferences
create table learning_preferences (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references profiles(id) not null unique,
  preferred_format text check (preferred_format in ('video', 'text', 'interactive', 'mixed')) default 'mixed',
  session_length integer default 30, -- minutes
  learning_pace text check (learning_pace in ('slow', 'moderate', 'fast')) default 'moderate',
  difficulty text check (difficulty in ('beginner', 'intermediate', 'advanced')) default 'beginner',
  reminder_frequency integer default 24, -- hours
  challenge_frequency integer default 168, -- hours
  portfolio_visibility text check (portfolio_visibility in ('private', 'public')) default 'private',
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

-- Engineering domains
create table domains (
  id uuid primary key default uuid_generate_v4(),
  slug text unique not null,
  name text not null,
  description text not null,
  icon text,
  created_at timestamp with time zone default now()
);

-- Technologies
create table technologies (
  id uuid primary key default uuid_generate_v4(),
  domain_id uuid references domains(id) not null,
  slug text unique not null,
  name text not null,
  description text not null,
  icon text,
  created_at timestamp with time zone default now()
);

-- Learning paths
create table learning_paths (
  id uuid primary key default uuid_generate_v4(),
  domain_id uuid references domains(id) not null,
  slug text unique not null,
  name text not null,
  description text not null,
  created_at timestamp with time zone default now()
);

-- Link technologies to learning paths (added after learning_paths exists)
alter table technologies add column learning_path_id uuid references learning_paths(id);

-- Courses
create table courses (
  id uuid primary key default uuid_generate_v4(),
  path_id uuid references learning_paths(id) not null,
  slug text unique not null,
  name text not null,
  description text,
  created_at timestamp with time zone default now()
);

-- Modules
create table modules (
  id uuid primary key default uuid_generate_v4(),
  course_id uuid references courses(id) not null,
  title text not null,
  description text,
  position integer not null,
  created_at timestamp with time zone default now()
);

-- Lessons
create table lessons (
  id uuid primary key default uuid_generate_v4(),
  module_id uuid references modules(id) not null,
  title text not null,
  description text,
  position integer not null,
  created_at timestamp with time zone default now()
);

-- Content blocks
create table content_blocks (
  id uuid primary key default uuid_generate_v4(),
  lesson_id uuid references lessons(id) not null,
  type text check (type in ('video', 'text', 'diagram', 'code-example', 'interactive-exercise', 'knowledge-check', 'assignment')) not null,
  title text,
  content text not null,
  metadata jsonb,
  position integer not null,
  created_at timestamp with time zone default now()
);

-- Lesson progress
create table lesson_progress (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references profiles(id) not null,
  lesson_id uuid references lessons(id) not null,
  completed boolean default false,
  start_time timestamp with time zone,
  end_time timestamp with time zone,
  time_spent integer default 0, -- seconds
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now(),
  unique(user_id, lesson_id)
);

-- Course progress
create table course_progress (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references profiles(id) not null,
  course_id uuid references courses(id) not null,
  completed boolean default false,
  lesson_ids uuid[] default '{}',
  progress numeric default 0, -- percentage
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now(),
  unique(user_id, course_id)
);

-- Bookmarks
create table bookmarks (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references profiles(id) not null,
  lesson_id uuid references lessons(id) not null,
  created_at timestamp with time zone default now(),
  unique(user_id, lesson_id)
);

-- Notes
create table notes (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references profiles(id) not null,
  lesson_id uuid references lessons(id) not null,
  content text not null,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

-- Workspaces
create table workspaces (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references profiles(id) not null,
  name text not null,
  description text,
  language text check (language in ('javascript', 'typescript', 'python', 'sql', 'html', 'css')) not null,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

-- Workspace files
create table workspace_files (
  id uuid primary key default uuid_generate_v4(),
  workspace_id uuid references workspaces(id) not null,
  path text not null,
  content text not null,
  language text check (language in ('javascript', 'typescript', 'python', 'sql', 'html', 'css')) not null,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now(),
  unique(workspace_id, path)
);

-- Projects
create table projects (
  id uuid primary key default uuid_generate_v4(),
  title text not null,
  description text,
  domain_slug text references domains(slug),
  difficulty text check (difficulty in ('beginner', 'intermediate', 'advanced')) not null,
  learning_objectives text[],
  requirements text[],
  starter_files jsonb,
  created_by uuid references profiles(id),
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

-- Project milestones
create table project_milestones (
  id uuid primary key default uuid_generate_v4(),
  project_id uuid references projects(id) not null,
  title text not null,
  description text,
  requirements text[],
  due_date timestamp with time zone,
  completed boolean default false,
  created_at timestamp with time zone default now()
);

-- Project files (for user projects)
create table project_files (
  id uuid primary key default uuid_generate_v4(),
  project_id uuid references projects(id) not null,
  path text not null,
  content text not null,
  language text check (language in ('javascript', 'typescript', 'python', 'sql', 'html', 'css')) not null,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

-- Challenges
create table challenges (
  id uuid primary key default uuid_generate_v4(),
  type text check (type in ('coding', 'sql', 'debugging', 'quiz')) not null,
  difficulty text check (difficulty in ('beginner', 'intermediate', 'advanced')) not null,
  domain_slug text references domains(slug),
  title text not null,
  description text,
  starter_code text,
  solution text,
  created_at timestamp with time zone default now()
);

-- Challenge tests
create table challenge_tests (
  id uuid primary key default uuid_generate_v4(),
  challenge_id uuid references challenges(id) not null,
  description text,
  input jsonb,
  expected jsonb,
  created_at timestamp with time zone default now()
);

-- Assessments
create table assessments (
  id uuid primary key default uuid_generate_v4(),
  challenge_id uuid references challenges(id) not null,
  title text not null,
  description text,
  rubric jsonb,
  created_at timestamp with time zone default now()
);

-- Assessment submissions
create table assessment_submissions (
  id uuid primary key default uuid_generate_v4(),
  assessment_id uuid references assessments(id) not null,
  user_id uuid references profiles(id) not null,
  answers jsonb,
  competency text check (competency in ('not-assessed', 'needs-practice', 'developing', 'demonstrated')),
  evidence text,
  submitted_at timestamp with time zone default now(),
  reviewed boolean default false,
  created_at timestamp with time zone default now()
);

-- Competency records
create table competency_records (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references profiles(id) not null,
  domain_slug text references domains(slug) not null,
  competency text check (competency in ('not-assessed', 'needs-practice', 'developing', 'demonstrated')) not null,
  evidence text[],
  last_updated timestamp with time zone default now(),
  unique(user_id, domain_slug)
);

-- Achievements
create table achievements (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references profiles(id) not null,
  category text check (category in ('first-program', 'first-bug-fixed', 'first-api-created', 'first-database-designed', 'first-project', 'independent-project', 'code-review', 'technical-explanation', 'advanced-challenge')) not null,
  earned_at timestamp with time zone default now(),
  evidence text,
  unique(user_id, category)
);

-- Portfolio
create table portfolio_projects (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references profiles(id) not null,
  project_id uuid references projects(id),
  title text not null,
  description text,
  github_url text,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

-- External resources
create table external_resources (
  id uuid primary key default uuid_generate_v4(),
  resource_type text check (resource_type in ('video', 'article', 'documentation', 'repository', 'other')) not null,
  title text not null,
  url text not null,
  description text,
  license text,
  attribution text,
  created_at timestamp with time zone default now()
);

-- Content licensing
create table content_licenses (
  id uuid primary key default uuid_generate_v4(),
  content_id uuid not null,
  content_type text not null,
  resource_id uuid references external_resources(id),
  license text not null,
  attribution text,
  usage_terms jsonb,
  created_at timestamp with time zone default now()
);

-- Notifications
create table notifications (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references profiles(id) not null,
  title text not null,
  message text not null,
  type text not null,
  read boolean default false,
  created_at timestamp with time zone default now()
);

-- Audit logs
create table audit_logs (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references profiles(id),
  action text not null,
  table_name text,
  record_id uuid,
  old_values jsonb,
  new_values jsonb,
  ip_address text,
  user_agent text,
  created_at timestamp with time zone default now()
);
