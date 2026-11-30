-- Phase 8: Projects & Portfolio Enhancement
-- Created: 2026-11-20
-- Adds missing columns, learner project instances, submissions, and complete RLS

-- ============================================
-- 1. ENHANCE PROJECTS TABLE
-- ============================================

-- Add slug for public URLs
alter table projects add column if not exists slug text unique;

-- Add status for draft/published/archived workflow
alter table projects add column if not exists status text check (status in ('draft', 'published', 'archived')) default 'draft';

-- Add published flag for catalogue filtering
alter table projects add column if not exists published boolean default false;

-- Add estimated effort (hours)
alter table projects add column if not exists estimated_hours integer;

-- Add prerequisites (array of project IDs)
alter table projects add column if not exists prerequisites uuid[] default '{}';

-- Add technologies array for filtering
alter table projects add column if not exists technologies text[] default '{}';

-- Add completion criteria
alter table projects add column if not exists completion_criteria text[] default '{}';

-- Add validation rules (JSON for automated validation)
alter table projects add column if not exists validation_rules jsonb default '{}';

-- Add timestamps trigger
create trigger update_projects_updated_at
  before update on projects
  for each row execute function update_updated_at_column();

-- Populate slug from title for existing projects
update projects
set slug = lower(regexp_replace(title, '[^a-z0-9]+', '-', 'g'))
where slug is null;

-- Make slug not null after population
alter table projects alter column slug set not null;

-- Create index for catalogue queries
create index if not exists idx_projects_published on projects(published) where published = true;
create index if not exists idx_projects_status on projects(status);
create index if not exists idx_projects_domain_slug on projects(domain_slug);
create index if not exists idx_projects_difficulty on projects(difficulty);

-- ============================================
-- 2. ENHANCE PROJECT_MILESTONES TABLE
-- ============================================

-- Add user_id for per-user milestone tracking
alter table project_milestones add column if not exists user_id uuid references profiles(id);

-- Add position for ordering
alter table project_milestones add column if not exists position integer default 0;

-- Add required flag (required vs optional milestones)
alter table project_milestones add column if not exists required boolean default true;

-- Add completed_at timestamp
alter table project_milestones add column if not exists completed_at timestamp with time zone;

-- Add updated_at
alter table project_milestones add column if not exists updated_at timestamp with time zone default now();

-- Add created_by for audit trail
alter table project_milestones add column if not exists created_by uuid references profiles(id);

-- Create index for user-specific milestone queries
create index if not exists idx_project_milestones_user_project on project_milestones(user_id, project_id);
create index if not exists idx_project_milestones_project_position on project_milestones(project_id, position);

-- Trigger for updated_at
create trigger update_project_milestones_updated_at
  before update on project_milestones
  for each row execute function update_updated_at_column();

-- ============================================
-- 3. ENHANCE PROJECT_FILES TABLE
-- ============================================

-- Add unique constraint on (project_id, path) - was missing
alter table project_files drop constraint if exists project_files_project_id_path_key;
alter table project_files add constraint project_files_project_id_path_key unique (project_id, path);

-- Add user_id for ownership (separate from project creator)
alter table project_files add column if not exists user_id uuid references profiles(id);

-- Add file size tracking
alter table project_files add column if not exists size_bytes integer default 0;

-- Create index for user file queries
create index if not exists idx_project_files_user_project on project_files(user_id, project_id);

-- Trigger for updated_at
create trigger update_project_files_updated_at
  before update on project_files
  for each row execute function update_updated_at_column();

-- ============================================
-- 4. ENHANCE PORTFOLIO_PROJECTS TABLE
-- ============================================

-- Add slug for public portfolio URLs
alter table portfolio_projects add column if not exists slug text unique;

-- Add visibility control
alter table portfolio_projects add column if not exists visibility text check (visibility in ('private', 'public', 'unlisted')) default 'private';

-- Add completion evidence reference
alter table portfolio_projects add column if not exists learner_project_id uuid;

-- Add display order
alter table portfolio_projects add column if not exists display_order integer default 0;

-- Add featured flag
alter table portfolio_projects add column if not exists featured boolean default false;

-- Add tags for filtering
alter table portfolio_projects add column if not exists tags text[] default '{}';

-- Trigger for updated_at
create trigger update_portfolio_projects_updated_at
  before update on portfolio_projects
  for each row execute function update_updated_at_column();

-- Create indexes
create index if not exists idx_portfolio_projects_user_visibility on portfolio_projects(user_id, visibility);
create index if not exists idx_portfolio_projects_slug on portfolio_projects(slug) where slug is not null;
create index if not exists idx_portfolio_projects_display_order on portfolio_projects(user_id, display_order);

-- ============================================
-- 5. CREATE LEARNER_PROJECTS TABLE (Project Instances)
-- ============================================

create table if not exists learner_projects (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references profiles(id) not null,
  project_id uuid references projects(id) not null,
  status text check (status in ('not_started', 'in_progress', 'submitted', 'under_review', 'changes_requested', 'approved', 'completed', 'abandoned')) default 'not_started',
  started_at timestamp with time zone default now(),
  last_activity_at timestamp with time zone default now(),
  completed_at timestamp with time zone,
  submitted_at timestamp with time zone,
  submission_count integer default 0,
  current_milestone_id uuid,
  score numeric,
  evaluator_id uuid references profiles(id),
  evaluated_at timestamp with time zone,
  evaluation_notes text,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now(),
  unique(user_id, project_id) -- One active instance per user per project
);

-- Indexes
create index if not exists idx_learner_projects_user on learner_projects(user_id);
create index if not exists idx_learner_projects_project on learner_projects(project_id);
create index if not exists idx_learner_projects_status on learner_projects(status);
create index if not exists idx_learner_projects_user_status on learner_projects(user_id, status);

-- Trigger for updated_at
create trigger update_learner_projects_updated_at
  before update on learner_projects
  for each row execute function update_updated_at_column();

-- ============================================
-- 6. CREATE PROJECT_SUBMISSIONS TABLE
-- ============================================

create table if not exists project_submissions (
  id uuid primary key default uuid_generate_v4(),
  learner_project_id uuid references learner_projects(id) not null,
  user_id uuid references profiles(id) not null,
  project_id uuid references projects(id) not null,
  status text check (status in ('draft', 'submitted', 'under_review', 'changes_requested', 'approved', 'rejected')) default 'draft',
  submission_data jsonb default '{}', -- file manifest, notes, etc.
  github_url text,
  live_url text,
  notes text,
  submitted_at timestamp with time zone,
  reviewed_at timestamp with time zone,
  reviewer_id uuid references profiles(id),
  review_notes text,
  score numeric,
  rubric_scores jsonb default '[]',
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

-- Indexes
create index if not exists idx_project_submissions_learner_project on project_submissions(learner_project_id);
create index if not exists idx_project_submissions_user on project_submissions(user_id);
create index if not exists idx_project_submissions_project on project_submissions(project_id);
create index if not exists idx_project_submissions_status on project_submissions(status);

-- Trigger for updated_at
create trigger update_project_submissions_updated_at
  before update on project_submissions
  for each row execute function update_updated_at_column();

-- ============================================
-- 7. ENABLE RLS ON NEW TABLES
-- ============================================

alter table learner_projects enable row level security;
alter table project_submissions enable row level security;

-- ============================================
-- 8. RLS POLICIES FOR LEARNER_PROJECTS
-- ============================================

-- Learner: can read/insert/update own project instances
create policy "learner_projects_own" on learner_projects
  for all using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Instructor/Admin: can read all for evaluation
create policy "learner_projects_instructor" on learner_projects
  for select using (
    exists (
      select 1 from profiles
      where profiles.id = auth.uid()
      and profiles.role in ('instructor', 'admin')
    )
  );

-- Instructor/Admin: can update for evaluation (score, status, notes)
create policy "learner_projects_instructor_update" on learner_projects
  for update using (
    exists (
      select 1 from profiles
      where profiles.id = auth.uid()
      and profiles.role in ('instructor', 'admin')
    )
  )
  with check (
    exists (
      select 1 from profiles
      where profiles.id = auth.uid()
      and profiles.role in ('instructor', 'admin')
    )
  );

-- ============================================
-- 9. RLS POLICIES FOR PROJECT_SUBMISSIONS
-- ============================================

-- Learner: can manage own submissions
create policy "project_submissions_own" on project_submissions
  for all using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Instructor/Admin: can read all submissions
create policy "project_submissions_instructor" on project_submissions
  for select using (
    exists (
      select 1 from profiles
      where profiles.id = auth.uid()
      and profiles.role in ('instructor', 'admin')
    )
  );

-- Instructor/Admin: can update for review (score, status, notes)
create policy "project_submissions_instructor_update" on project_submissions
  for update using (
    exists (
      select 1 from profiles
      where profiles.id = auth.uid()
      and profiles.role in ('instructor', 'admin')
    )
  )
  with check (
    exists (
      select 1 from profiles
      where profiles.id = auth.uid()
      and profiles.role in ('instructor', 'admin')
    )
  );

-- ============================================
-- 10. FIX PROJECT_MILESTONES RLS (ADD WRITE POLICIES)
-- ============================================

-- Drop existing read-only policy
drop policy if exists "project_milestones_public_read" on project_milestones;

-- Learner: can read milestones for projects they have instances of
create policy "project_milestones_learner_read" on project_milestones
  for select using (
    exists (
      select 1 from learner_projects lp
      where lp.project_id = project_milestones.project_id
      and lp.user_id = auth.uid()
    )
    or exists (
      select 1 from projects p
      where p.id = project_milestones.project_id
      and p.published = true
    )
  );

-- Learner: can update own milestone completion status
create policy "project_milestones_learner_update" on project_milestones
  for update using (
    exists (
      select 1 from learner_projects lp
      where lp.project_id = project_milestones.project_id
      and lp.user_id = auth.uid()
      and project_milestones.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from learner_projects lp
      where lp.project_id = project_milestones.project_id
      and lp.user_id = auth.uid()
      and project_milestones.user_id = auth.uid()
    )
  );

-- Instructor/Admin: full access
create policy "project_milestones_instructor" on project_milestones
  for all using (
    exists (
      select 1 from profiles
      where profiles.id = auth.uid()
      and profiles.role in ('instructor', 'admin')
    )
  );

-- Public read for published project milestones (for catalogue preview)
create policy "project_milestones_public_read" on project_milestones
  for select using (
    exists (
      select 1 from projects p
      where p.id = project_milestones.project_id
      and p.published = true
    )
  );

-- ============================================
-- 11. FIX PROJECT_FILES RLS (SUPPORT LEARNER OWNERSHIP)
-- ============================================

-- Drop existing policy that only allows project creator
drop policy if exists "project_files_own" on project_files;

-- Learner: can manage files for their own learner project instances
create policy "project_files_learner" on project_files
  for all using (
    exists (
      select 1 from learner_projects lp
      where lp.project_id = project_files.project_id
      and lp.user_id = auth.uid()
      and project_files.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from learner_projects lp
      where lp.project_id = project_files.project_id
      and lp.user_id = auth.uid()
      and project_files.user_id = auth.uid()
    )
  );

-- Instructor/Admin: full access
create policy "project_files_instructor" on project_files
  for all using (
    exists (
      select 1 from profiles
      where profiles.id = auth.uid()
      and profiles.role in ('instructor', 'admin')
    )
  );

-- Project creator (author): can manage files for their authored projects
create policy "project_files_author" on project_files
  for all using (
    exists (
      select 1 from projects p
      where p.id = project_files.project_id
      and p.created_by = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from projects p
      where p.id = project_files.project_id
      and p.created_by = auth.uid()
    )
  );

-- ============================================
-- 12. UPDATE PROJECTS RLS (ADD INSTRUCTOR POLICY)
-- ============================================

-- Add instructor policy for project management
drop policy if exists "projects_instructor" on projects;
create policy "projects_instructor" on projects
  for all using (
    exists (
      select 1 from profiles
      where profiles.id = auth.uid()
      and profiles.role in ('instructor', 'admin')
    )
  );

-- ============================================
-- 13. UPDATE PORTFOLIO_PROJECTS RLS (NO CHANGES NEEDED - VERIFY)
-- ============================================

-- Existing policies should work:
-- portfolio_projects_public: public read when visibility=public or own
-- portfolio_projects_own: user manages own

-- Verify by checking if policies exist, if not create them
do $$
begin
  if not exists (
    select 1 from pg_policies
    where tablename = 'portfolio_projects'
    and policyname = 'portfolio_projects_public'
  ) then
    create policy "portfolio_projects_public" on portfolio_projects
      for select using (
        exists (
          select 1 from profiles
          where profiles.id = portfolio_projects.user_id
          and (
            profiles.id = auth.uid()
            or (select portfolio_visibility from learning_preferences where learning_preferences.user_id = profiles.id) = 'public'
            or portfolio_projects.visibility = 'public'
          )
        )
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where tablename = 'portfolio_projects'
    and policyname = 'portfolio_projects_own'
  ) then
    create policy "portfolio_projects_own" on portfolio_projects
      for all using (auth.uid() = user_id)
      with check (auth.uid() = user_id);
  end if;
end $$;

-- ============================================
-- 14. SEED INITIAL PROJECT CATALOGUE
-- ============================================

-- Project 1: Personal Portfolio Website (Frontend, Beginner)
insert into projects (title, slug, description, domain_slug, difficulty, estimated_hours, learning_objectives, requirements, technologies, prerequisites, completion_criteria, validation_rules, starter_files, status, published, created_by)
select
  'Personal Portfolio Website',
  'personal-portfolio-website',
  'Build a responsive personal portfolio website using HTML, CSS, and JavaScript. Showcase your projects, skills, and experience.',
  'frontend',
  'beginner',
  8,
  ARRAY['Create semantic HTML structure', 'Style with modern CSS (Flexbox/Grid)', 'Add interactivity with vanilla JavaScript', 'Deploy to a static hosting platform'],
  ARRAY['Multi-page layout (Home, About, Projects, Contact)', 'Responsive design (mobile, tablet, desktop)', 'Accessible semantic HTML', 'Contact form with client-side validation', 'Smooth scrolling navigation', 'Project showcase section'],
  ARRAY['HTML', 'CSS', 'JavaScript'],
  '{}'::uuid[],
  ARRAY['All required pages exist', 'Responsive breakpoints work', 'Contact form validates', 'No console errors', 'Deployed and accessible via URL'],
  '{"required_files": ["index.html", "styles.css", "script.js"], "html_validation": true, "css_validation": true}'::jsonb,
  '{}'::jsonb,
  'published',
  true,
  (select id from profiles where role = 'admin' limit 1)
where not exists (select 1 from projects where slug = 'personal-portfolio-website');

-- Project 2: Task Manager API (Backend, Intermediate)
insert into projects (title, slug, description, domain_slug, difficulty, estimated_hours, learning_objectives, requirements, technologies, prerequisites, completion_criteria, validation_rules, starter_files, status, published, created_by)
select
  'Task Manager REST API',
  'task-manager-api',
  'Build a complete REST API for a task management application with authentication, CRUD operations, and data validation.',
  'backend',
  'intermediate',
  16,
  ARRAY['Design RESTful API endpoints', 'Implement authentication with JWT', 'Create database models and migrations', 'Add input validation and error handling', 'Write API documentation', 'Deploy to a cloud platform'],
  ARRAY['User registration and login (JWT)', 'Task CRUD (create, read, update, delete)', 'Task filtering and pagination', 'Task categories/tags', 'Due dates and priority levels', 'Input validation on all endpoints', 'Proper HTTP status codes', 'Error handling middleware', 'API documentation (OpenAPI/Swagger)', 'Unit tests for core endpoints'],
  ARRAY['Python', 'FastAPI', 'PostgreSQL', 'SQLAlchemy', 'Pydantic', 'JWT'],
  '{}'::uuid[],
  ARRAY['All endpoints return correct status codes', 'Authentication protects private routes', 'Validation rejects invalid input', 'Database migrations run cleanly', 'Tests pass', 'API documented', 'Deployed and accessible'],
  '{"required_files": ["main.py", "models.py", "schemas.py", "database.py", "auth.py", "requirements.txt"], "python_syntax": true, "tests_pass": true}'::jsonb,
  '{}'::jsonb,
  'published',
  true,
  (select id from profiles where role = 'admin' limit 1)
where not exists (select 1 from projects where slug = 'task-manager-api');

-- Project 3: E-commerce Database Design (Database, Intermediate)
insert into projects (title, slug, description, domain_slug, difficulty, estimated_hours, learning_objectives, requirements, technologies, prerequisites, completion_criteria, validation_rules, starter_files, status, published, created_by)
select
  'E-commerce Database Design',
  'ecommerce-database',
  'Design and implement a normalized relational database for an e-commerce platform with products, orders, customers, and inventory.',
  'database',
  'intermediate',
  12,
  ARRAY['Design normalized database schema (3NF)', 'Create tables with proper constraints', 'Implement relationships and foreign keys', 'Add indexes for query performance', 'Write complex analytical queries', 'Create views for common reports', 'Implement triggers for data integrity'],
  ARRAY['Customers table with addresses', 'Products table with categories and inventory', 'Orders table with status tracking', 'Order items with quantity and price', 'Payment records', 'Shipping information', 'Product reviews/ratings', 'Indexes on foreign keys and search columns', 'Views: customer order history, product sales, inventory levels', 'Trigger: update inventory on order', 'Trigger: prevent overselling'],
  ARRAY['SQL', 'PostgreSQL', 'Database Design', 'Normalization'],
  '{}'::uuid[],
  ARRAY['Schema in 3NF with no redundancy', 'All foreign keys enforced', 'Indexes created', 'Views return correct data', 'Triggers prevent data anomalies', 'Sample data loads successfully', 'Analytical queries execute'],
  '{"required_files": ["schema.sql", "indexes.sql", "views.sql", "triggers.sql", "sample_data.sql", "queries.sql"], "sql_syntax": true, "no_data_anomalies": true}'::jsonb,
  '{}'::jsonb,
  'published',
  true,
  (select id from profiles where role = 'admin' limit 1)
where not exists (select 1 from projects where slug = 'ecommerce-database');

-- Project 4: React Dashboard (Frontend, Intermediate)
insert into projects (title, slug, description, domain_slug, difficulty, estimated_hours, learning_objectives, requirements, technologies, prerequisites, completion_criteria, validation_rules, starter_files, status, published, created_by)
select
  'React Admin Dashboard',
  'react-admin-dashboard',
  'Build a responsive admin dashboard with React, featuring charts, tables, authentication, and real-time updates.',
  'frontend',
  'intermediate',
  20,
  ARRAY['Build component-based React architecture', 'Implement authentication flow', 'Create reusable UI components', 'Integrate charting library', 'Manage state with Context/Redux', 'Handle API integration', 'Implement responsive layout', 'Add dark/light theme'],
  ARRAY['Login/logout with JWT', 'Protected routes', 'Sidebar navigation', 'Dashboard overview with metrics', 'Data tables with sorting/filtering/pagination', 'Charts (line, bar, pie) for analytics', 'User management page', 'Settings page with theme toggle', 'Responsive design (mobile sidebar)', 'Error boundaries and loading states'],
  ARRAY['React', 'TypeScript', 'Tailwind CSS', 'Recharts', 'React Router', 'Axios'],
  '{}'::uuid[],
  ARRAY['All pages accessible after login', 'Charts render with data', 'Tables sort/filter/paginate', 'Theme persists', 'Responsive on mobile', 'No TypeScript errors', 'Build succeeds'],
  '{"required_files": ["package.json", "src/App.tsx", "src/main.tsx", "src/pages/Dashboard.tsx", "src/components/Sidebar.tsx"], "typescript": true, "build_succeeds": true}'::jsonb,
  '{}'::jsonb,
  'published',
  true,
  (select id from profiles where role = 'admin' limit 1)
where not exists (select 1 from projects where slug = 'react-admin-dashboard');

-- Project 5: SQL Analytics Project (Database, Advanced)
insert into projects (title, slug, description, domain_slug, difficulty, estimated_hours, learning_objectives, requirements, technologies, prerequisites, completion_criteria, validation_rules, starter_files, status, published, created_by)
select
  'SQL Analytics & Reporting',
  'sql-analytics-reporting',
  'Build advanced SQL queries and reports for business analytics using window functions, CTEs, and complex aggregations.',
  'database',
  'advanced',
  10,
  ARRAY['Master window functions (ROW_NUMBER, RANK, LAG, LEAD)', 'Write complex CTEs for multi-step queries', 'Create materialized views for performance', 'Build cohort analysis queries', 'Implement time-series analysis', 'Write pivot/crosstab queries', 'Optimize query performance with EXPLAIN'],
  ARRAY['Customer lifetime value calculation', 'Monthly recurring revenue (MRR) report', 'Churn rate by cohort', 'Product retention curves', 'Top customers by revenue (Pareto)', 'Sales funnel conversion rates', 'Year-over-year growth comparison', 'All queries use CTEs and window functions', 'Materialized views with refresh strategy', 'Query plans analyzed with EXPLAIN ANALYZE'],
  ARRAY['SQL', 'PostgreSQL', 'Advanced Analytics', 'Window Functions', 'CTEs'],
  '{}'::uuid[],
  ARRAY['All analytical queries return correct results', 'Window functions used appropriately', 'CTEs structured logically', 'Materialized views created', 'EXPLAIN ANALYZE shows efficient plans', 'Performance benchmarks met'],
  '{"required_files": ["analytics_queries.sql", "materialized_views.sql", "performance_analysis.md"], "sql_syntax": true, "window_functions_used": true, "ctes_used": true}'::jsonb,
  '{}'::jsonb,
  'published',
  true,
  (select id from profiles where role = 'admin' limit 1)
where not exists (select 1 from projects where slug = 'sql-analytics-reporting');

-- Seed milestones for each project
-- Personal Portfolio Website milestones
insert into project_milestones (project_id, title, description, requirements, position, required, created_by)
select p.id, m.title, m.description, m.requirements, m.position, m.required, (select id from profiles where role = 'admin' limit 1)
from projects p
cross join (values
  ('Project Setup & HTML Structure', 'Set up project files and create semantic HTML structure for all pages', ARRAY['index.html, about.html, projects.html, contact.html exist', 'Semantic HTML5 elements used', 'Navigation links all pages'], 1, true),
  ('CSS Styling & Responsive Design', 'Style the website with modern CSS including Flexbox/Grid layouts', ARRAY['styles.css linked in all pages', 'Responsive breakpoints at 480px, 768px, 1024px', 'Mobile-first approach', 'Consistent color scheme and typography'], 2, true),
  ('JavaScript Interactivity', 'Add client-side interactivity: smooth scroll, form validation, project filtering', ARRAY['script.js linked', 'Smooth scrolling navigation', 'Contact form validates on submit', 'Project cards filter by category'], 3, true),
  ('Deployment & Testing', 'Deploy to static hosting and verify all requirements', ARRAY['Live URL accessible', 'All pages load without errors', 'Contact form works', 'Responsive on mobile/tablet/desktop', 'No console errors'], 4, true)
) as m(title, description, requirements, position, required)
where p.slug = 'personal-portfolio-website'
and not exists (select 1 from project_milestones where project_id = p.id);

-- Task Manager API milestones
insert into project_milestones (project_id, title, description, requirements, position, required, created_by)
select p.id, m.title, m.description, m.requirements, m.position, m.required, (select id from profiles where role = 'admin' limit 1)
from projects p
cross join (values
  ('Project Setup & Database Models', 'Initialize FastAPI project with SQLAlchemy models', ARRAY['Project structure created', 'User and Task models defined', 'Database connection configured', 'Migrations run successfully'], 1, true),
  ('Authentication System', 'Implement JWT-based authentication', ARRAY['Register endpoint works', 'Login returns JWT token', 'Protected routes require valid token', 'Passwords hashed with bcrypt'], 2, true),
  ('Task CRUD Endpoints', 'Build full CRUD for tasks with ownership', ARRAY['Create task', 'List tasks (with pagination)', 'Get single task', 'Update task', 'Delete task', 'Users only see own tasks'], 3, true),
  ('Advanced Features', 'Add filtering, categories, due dates, priority', ARRAY['Filter by status/category', 'Due date support', 'Priority levels (low/medium/high)', 'Search tasks'], 4, false),
  ('Documentation & Testing', 'API docs and unit tests', ARRAY['OpenAPI/Swagger docs', 'Unit tests for auth', 'Unit tests for task endpoints', 'Test coverage > 80%'], 5, true),
  ('Deployment', 'Deploy to cloud platform', ARRAY['Live API URL', 'Production database', 'Environment variables configured', 'HTTPS enabled'], 6, true)
) as m(title, description, requirements, position, required)
where p.slug = 'task-manager-api'
and not exists (select 1 from project_milestones where project_id = p.id);

-- E-commerce Database milestones
insert into project_milestones (project_id, title, description, requirements, position, required, created_by)
select p.id, m.title, m.description, m.requirements, m.position, m.required, (select id from profiles where role = 'admin' limit 1)
from projects p
cross join (values
  ('Schema Design', 'Create normalized table structure', ARRAY['All tables in 3NF', 'Primary keys defined', 'Foreign keys with CASCADE/SET NULL', 'Check constraints for data integrity'], 1, true),
  ('Indexes & Performance', 'Add indexes for common query patterns', ARRAY['Indexes on all foreign keys', 'Composite indexes for multi-column queries', 'Partial indexes where appropriate', 'No redundant indexes'], 2, true),
  ('Views for Reporting', 'Create views for common business queries', ARRAY['Customer order history view', 'Product sales summary view', 'Inventory levels view', 'Monthly revenue view'], 3, true),
  ('Triggers & Data Integrity', 'Implement triggers for automatic updates', ARRAY['Update inventory on order', 'Prevent overselling', 'Update timestamps automatically', 'Audit log for critical changes'], 4, true),
  ('Sample Data & Analytics', 'Load sample data and write analytical queries', ARRAY['Realistic sample data (100+ customers, 50+ products)', 'Top customers query', 'Revenue by month query', 'Product performance query'], 5, true)
) as m(title, description, requirements, position, required)
where p.slug = 'ecommerce-database'
and not exists (select 1 from project_milestones where project_id = p.id);

-- React Admin Dashboard milestones
insert into project_milestones (project_id, title, description, requirements, position, required, created_by)
select p.id, m.title, m.description, m.requirements, m.position, m.required, (select id from profiles where role = 'admin' limit 1)
from projects p
cross join (values
  ('Project Setup & Routing', 'Initialize React/TypeScript project with routing', ARRAY['Vite + React + TypeScript', 'React Router configured', 'Protected route wrapper', 'Login page'], 1, true),
  ('Layout & Navigation', 'Build responsive sidebar layout', ARRAY['Sidebar with navigation links', 'Mobile-responsive (hamburger menu)', 'Header with user menu', 'Theme context (dark/light)'], 2, true),
  ('Dashboard Page', 'Create overview dashboard with metrics cards and charts', ARRAY['Metric cards (users, revenue, orders)', 'Line chart for trends', 'Bar chart for categories', 'Recent activity feed'], 3, true),
  ('Data Tables', 'Build reusable data table component', ARRAY['Sorting', 'Filtering', 'Pagination', 'Row selection', 'Loading/error states'], 4, true),
  ('User Management', 'CRUD for users', ARRAY['List users', 'Create user', 'Edit user', 'Delete user', 'Role assignment'], 5, true),
  ('Settings & Polish', 'Settings page, error boundaries, final polish', ARRAY['Settings page (theme, profile)', 'Error boundaries', '404 page', 'Loading skeletons', 'Accessibility audit'], 6, false)
) as m(title, description, requirements, position, required)
where p.slug = 'react-admin-dashboard'
and not exists (select 1 from project_milestones where project_id = p.id);

-- SQL Analytics milestones
insert into project_milestones (project_id, title, description, requirements, position, required, created_by)
select p.id, m.title, m.description, m.requirements, m.position, m.required, (select id from profiles where role = 'admin' limit 1)
from projects p
cross join (values
  ('Environment Setup', 'Set up PostgreSQL with sample e-commerce data', ARRAY['Database running', 'Schema from ecommerce-database project loaded', 'Sample data (1000+ orders, 500+ customers, 100+ products)'], 1, true),
  ('Window Functions Mastery', 'Write queries using ROW_NUMBER, RANK, LAG, LEAD', ARRAY['Row numbers per partition', 'Ranking with ties handled', 'LAG/LEAD for period-over-period', 'NTILE for percentile buckets'], 2, true),
  ('Advanced CTEs', 'Multi-step analytical queries with CTEs', ARRAY['Recursive CTE for hierarchies', 'Multiple CTEs in single query', 'CTEs for data cleaning steps', 'CTE performance considerations'], 3, true),
  ('Cohort & Retention Analysis', 'Build cohort analysis and retention curves', ARRAY['Customer cohorts by signup month', 'Retention matrix', 'Churn rate calculation', 'Visualization-ready output'], 4, true),
  ('Performance Optimization', 'Analyze and optimize query plans', ARRAY['EXPLAIN ANALYZE on all queries', 'Index recommendations', 'Materialized views created', 'Refresh strategy documented', 'Query time < 100ms on 1M rows'], 5, true)
) as m(title, description, requirements, position, required)
where p.slug = 'sql-analytics-reporting'
and not exists (select 1 from project_milestones where project_id = p.id);