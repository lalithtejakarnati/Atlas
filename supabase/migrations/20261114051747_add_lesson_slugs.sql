-- Add slug column to lessons table and populate with URL-friendly slugs

-- Add slug column to lessons table
alter table public.lessons add column if not exists slug text;

-- Create unique index on slug within a module
create unique index if not exists lessons_module_id_slug_key on public.lessons (module_id, slug);

-- Populate slugs for existing lessons
-- We'll use the title to generate a URL-friendly slug
update public.lessons l
set slug = lower(regexp_replace(l.title, '[^a-z0-9]+', '-', 'g'))
from public.modules m
where l.module_id = m.id
and l.slug is null;

-- Fix any duplicate slugs within the same module by appending position
with ranked as (
  select
    id,
    slug,
    module_id,
    row_number() over (partition by module_id, slug order by position) as rn
  from public.lessons
)
update public.lessons l
set slug = l.slug || '-' || r.rn
from ranked r
where l.id = r.id
and r.rn > 1;

-- Make slug not null for future inserts
alter table public.lessons alter column slug set not null;