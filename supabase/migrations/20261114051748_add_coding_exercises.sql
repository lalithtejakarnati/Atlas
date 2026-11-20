-- Phase 4: Interactive Coding Environment
-- Add coding exercise support: lesson_id to challenges, exercise_state table
-- Created: 2026-11-14

-- Enable UUID extension if not exists
create extension if not exists "uuid-ossp";

-- Add lesson_id to challenges table to associate exercises with lessons
alter table challenges add column if not exists lesson_id uuid references lessons(id);

-- Create index for querying challenges by lesson
create index if not exists idx_challenges_lesson_id on challenges(lesson_id);

-- Exercise state table: per-user, per-challenge coding state
create table exercise_state (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references profiles(id) not null,
  challenge_id uuid references challenges(id) not null,
  source_code text not null default '',
  solved boolean default false,
  last_execution_status text check (last_execution_status in ('not_run', 'running', 'success', 'error', 'validation_failed')),
  last_execution_output text,
  last_execution_error text,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now(),
  unique(user_id, challenge_id)
);

-- Enable RLS on exercise_state
alter table exercise_state enable row level security;

-- RLS Policies for exercise_state
-- Users can only access their own exercise state
create policy "exercise_state_own" on exercise_state for all using (auth.uid() = user_id);

-- No public read policy - exercise state is private

-- Admin policy for exercise_state
create policy "exercise_state_admin" on exercise_state for all using (
  exists (select 1 from profiles where profiles.id = auth.uid() and profiles.role = 'admin')
);

-- Grant necessary permissions
grant select, insert, update, delete on exercise_state to authenticated;
grant select, insert, update, delete on exercise_state to service_role;