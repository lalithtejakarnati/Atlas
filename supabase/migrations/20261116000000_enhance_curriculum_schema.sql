-- Phase 5: Enhanced Curriculum Schema
-- Add publication status, content structure improvements, and curriculum metadata
-- Created: 2026-11-16

-- Enable UUID extension if not exists
create extension if not exists "uuid-ossp";

-- Add publication status to learning content tables
alter table learning_paths add column if not exists published boolean default false;
alter table courses add column if not exists published boolean default false;
alter table modules add column if not exists published boolean default false;
alter table lessons add column if not exists published boolean default false;
alter table content_blocks add column if not exists published boolean default false;
alter table challenges add column if not exists published boolean default false;

-- Add difficulty to lessons
alter table lessons add column if not exists difficulty text check (difficulty in ('beginner', 'intermediate', 'advanced')) default 'beginner';

-- Add estimated time to lessons
alter table lessons add column if not exists estimated_minutes integer default 30;

-- Add prerequisites to lessons (self-referential many-to-many via junction table)
create table if not exists lesson_prerequisites (
  lesson_id uuid references lessons(id) on delete cascade not null,
  prerequisite_lesson_id uuid references lessons(id) on delete cascade not null,
  primary key (lesson_id, prerequisite_lesson_id)
);

-- Add content block metadata for structured content
alter table content_blocks add column if not exists block_type text check (block_type in ('heading', 'paragraph', 'list', 'code', 'callout', 'link', 'image', 'interactive-exercise', 'checkpoint')) default 'paragraph';
alter table content_blocks add column if not exists block_data jsonb default '{}';

-- Create index for lesson prerequisites
create index if not exists idx_lesson_prerequisites_lesson on lesson_prerequisites(lesson_id);
create index if not exists idx_lesson_prerequisites_prereq on lesson_prerequisites(prerequisite_lesson_id);

-- Add ordering to challenges
alter table challenges add column if not exists position integer default 0;

-- Add exercise type to challenges for better categorization
alter table challenges add column if not exists exercise_type text check (exercise_type in ('code', 'sql', 'debug', 'quiz')) default 'code';

-- Grant permissions
grant select on lesson_prerequisites to authenticated;
grant select on lesson_prerequisites to anon;
grant select, insert, update, delete on lesson_prerequisites to service_role;

-- RLS for lesson_prerequisites
alter table lesson_prerequisites enable row level security;
create policy "lesson_prerequisites_public_read" on lesson_prerequisites for select using (true);
create policy "lesson_prerequisites_admin" on lesson_prerequisites for all using (
  exists (select 1 from profiles where profiles.id = auth.uid() and profiles.role = 'admin')
);

-- Published content policies (public read only for published)
drop policy if exists "learning_paths_public_read" on learning_paths;
create policy "learning_paths_published_read" on learning_paths for select using (published = true or auth.role() = 'service_role');

drop policy if exists "courses_public_read" on courses;
create policy "courses_published_read" on courses for select using (published = true or auth.role() = 'service_role');

drop policy if exists "modules_public_read" on modules;
create policy "modules_published_read" on modules for select using (published = true or auth.role() = 'service_role');

drop policy if exists "lessons_public_read" on lessons;
create policy "lessons_published_read" on lessons for select using (published = true or auth.role() = 'service_role');

drop policy if exists "content_blocks_public_read" on content_blocks;
create policy "content_blocks_published_read" on content_blocks for select using (published = true or auth.role() = 'service_role');

drop policy if exists "challenges_public_read" on challenges;
create policy "challenges_published_read" on challenges for select using (published = true or auth.role() = 'service_role');

-- Keep admin policies for content management
