# Atlas Database Schema

## Overview

The Atlas database is built on PostgreSQL with Row Level Security (RLS) policies for data isolation. The schema supports all eight engineering domains and provides comprehensive tracking of user progress, workspaces, projects, and assessments.

## Entity Relationship Diagram

```
┌─────────────┐     ┌─────────────┐
│  profiles   │─────│preferences  │
└─────────────┘     └─────────────┘
      │
      ├────────────────────┐
      │                    │
┌─────▼──────┐      ┌────▼──────┐
│   lessons  │      │ workspaces│
││ progress  │      ││ files    │
└────────────┘      └───────────┘
      │                    │
┌─────▼──────┐      ┌────▼──────┐
│  content_  │      │  projects │
│  blocks    │      ││ files    │
└────────────┘      └───────────┘
      │                    │
┌─────▼──────┐      ┌────▼──────┐
│ challenges │      │milestones │
│            │      │           │
└──────┬─────┘      └────┬──────┘
       │                 │
┌──────▼──────┐      ┌───▼───────
│assessments  │      │submissions│
│             │      │           │
└─────────────┘      └───────────┘
```

## Core Tables

### Authentication Tables

#### `profiles`
User profile information managed by Supabase Auth.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key, references auth.users |
| organization_id | uuid | Optional org reference |
| role | text | student/instructor/admin |
| display_name | text | User's display name |
| bio | text | User biography |
| avatar_url | text | URL to avatar image |
| created_at | timestamp | Record creation time |
| updated_at | timestamp | Last update time |

#### `learning_preferences`
User's learning customization settings.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| user_id | uuid | References profiles |
| preferred_format | text | video/text/interactive/mixed |
| session_length | integer | Minutes per session |
| learning_pace | text | slow/moderate/fast |
| difficulty | text | beginner/intermediate/advanced |
| reminder_frequency | integer | Hours between reminders |
| challenge_frequency | integer | Hours between challenges |
| portfolio_visibility | text | private/public |

### Content Hierarchy Tables

#### `domains`
Engineering disciplines (Frontend, Backend, Database, etc.)

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| slug | text | URL-friendly identifier |
| name | text | Display name |
| description | text | Domain description |
| icon | text | Icon identifier |
| created_at | timestamp | Record creation |

#### `technologies`
Individual technologies within domains (HTML, React, Python, etc.)

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| domain_id | uuid | References domains |
| slug | text | URL-friendly identifier |
| name | text | Display name |
| description | text | Technology description |
| icon | text | Icon identifier |
| learning_path_id | uuid | Optional path reference |

#### `learning_paths`
Collections of courses organized by domain

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| domain_id | uuid | References domains |
| slug | text | URL-friendly identifier |
| name | text | Path name |
| description | text | Path description |

#### `courses`
Individual courses within learning paths

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| path_id | uuid | References learning_paths |
| slug | text | URL-friendly identifier |
| name | text | Course name |
| description | text | Course description |

#### `modules`
Course modules containing lessons

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| course_id | uuid | References courses |
| title | text | Module title |
| description | text | Module description |
| position | integer | Module order |

#### `lessons`
Individual lessons within modules

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| module_id | uuid | References modules |
| title | text | Lesson title |
| description | text | Lesson description |
| position | integer | Lesson order |

#### `content_blocks`
Individual content pieces within lessons

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| lesson_id | uuid | References lessons |
| type | text | video/text/diagram/code-example/interactive-exercise/knowledge-check/assignment |
| title | text | Block title |
| content | text | Block content (Markdown, HTML, etc.) |
| metadata | jsonb | Additional configuration |
| position | integer | Block order |

### Progress Tracking Tables

#### `lesson_progress`
User progress on individual lessons

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| user_id | uuid | References profiles |
| lesson_id | uuid | References lessons |
| completed | boolean | Lesson completion |
| start_time | timestamp | When user started |
| end_time | timestamp | When user completed |
| time_spent | integer | Seconds spent |
| created_at | timestamp | Record creation |
| updated_at | timestamp | Last update |

#### `course_progress`
Aggregated course progress

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| user_id | uuid | References profiles |
| course_id | uuid | References courses |
| completed | boolean | Course completion |
| lesson_ids | uuid[] | Array of completed lessons |
| progress | numeric | Completion percentage |

#### `bookmarks`
User-bookmarked lessons

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| user_id | uuid | References profiles |
| lesson_id | uuid | References lessons |
| created_at | timestamp | Bookmark time |

#### `notes`
User notes on lessons

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| user_id | uuid | References profiles |
| lesson_id | uuid | References lessons |
| content | text | Note content |
| created_at | timestamp | Note creation |
| updated_at | timestamp | Last update |

### Workspace Tables

#### `workspaces`
User code workspaces for experimentation

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| user_id | uuid | References profiles |
| name | text | Workspace name |
| description | text | Workspace description |
| language | text | javascript/typescript/python/sql/html/css |

#### `workspace_files`
Files within a workspace

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| workspace_id | uuid | References workspaces |
| path | text | File path within workspace |
| content | text | File contents |
| language | text | Syntax highlighting language |
| created_at | timestamp | File creation |
| updated_at | timestamp | Last update |

### Project Tables

#### `projects`
Learner-created and guided projects

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| title | text | Project title |
| description | text | Project description |
| domain_slug | text | Reference to domain |
| difficulty | text | beginner/intermediate/advanced |
| learning_objectives | text[] | Key learning goals |
| requirements | text[] | Project requirements |
| starter_files | jsonb | Initial file structure |
| created_by | uuid | Creator reference |
| created_at | timestamp | Creation time |
| updated_at | timestamp | Last update |

#### `project_milestones`
Project completion milestones

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| project_id | uuid | References projects |
| title | text | Milestone title |
| description | text | Milestone description |
| requirements | text[] | Checklist items |
| due_date | timestamp | Optional deadline |
| completed | boolean | Completion status |

#### `project_files`
Files for user projects

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| project_id | uuid | References projects |
| path | text | File path |
| content | text | File content |
| language | text | Syntax highlighting |

### Assessment Tables

#### `challenges`
Coding/SQL/debugging challenges

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| type | text | coding/sql/debugging/quiz |
| difficulty | text | beginner/intermediate/advanced |
| domain_slug | text | Reference to domain |
| title | text | Challenge title |
| description | text | Challenge description |
| starter_code | text | Initial code template |
| solution | text | Reference solution |

#### `challenge_tests`
Test cases for challenges

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| challenge_id | uuid | References challenges |
| description | text | Test description |
| input | jsonb | Test input data |
| expected | jsonb | Expected output |

#### `assessments`
Formal assessments with rubrics

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| challenge_id | uuid | References challenges |
| title | text | Assessment title |
| description | text | Assessment description |
| rubric | jsonb | Grading criteria |

#### `assessment_submissions`
User assessment submissions

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| assessment_id | uuid | References assessments |
| user_id | uuid | References profiles |
| answers | jsonb | Submission answers |
| competency | text | not-assessed/needs-practice/developing/demonstrated |
| evidence | text | Supporting evidence |
| submitted_at | timestamp | Submission time |
| reviewed | boolean | Whether reviewed |

#### `competency_records`
Aggregate competency by domain

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| user_id | uuid | References profiles |
| domain_slug | text | Reference to domain |
| competency | text | Level achieved |
| evidence | text[] | Array of evidence references |
| last_updated | timestamp | Update time |

### Gamification Tables

#### `achievements`
Platform achievements

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| user_id | uuid | References profiles |
| category | text | Achievement type |
| earned_at | timestamp | When earned |
| evidence | text | Evidence link/description |

### Portfolio Tables

#### `portfolio_projects`
User project showcase

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| user_id | uuid | References profiles |
| project_id | uuid | Optional guided project reference |
| title | text | Project title |
| description | text | Project description |
| github_url | text | Link to GitHub |
| created_at | timestamp | Creation time |
| updated_at | timestamp | Last update |

### Content Management Tables

#### `external_resources`
Links to external learning resources

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| resource_type | text | video/article/documentation/repository/other |
| title | text | Resource title |
| url | text | Resource URL |
| description | text | Resource description |
| license | text | Usage license |
| attribution | text | Creator attribution |

#### `content_licenses`
License tracking for content

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| content_id | uuid | Reference to content |
| content_type | text | Type of content |
| resource_id | uuid | References external_resources if applicable |
| license | text | License type |
| attribution | text | Attribution requirements |
| usage_terms | jsonb | Terms of use |

## Indices

Critical indices are created on:
- `profiles(id)` - Primary key
- `lesson_progress(user_id, lesson_id)` - Unique constraint + lookups
- `course_progress(user_id, course_id)` - Unique constraint + lookups
- `workspace_files(workspace_id, path)` - Unique constraint
- `project_files(project_id, path)` - Unique constraint
- `assessment_submissions(assessment_id, user_id)` - Lookups
- `competency_records(user_id, domain_slug)` - Unique constraint
- `achievements(user_id, category)` - Unique constraint

## Migration History

All database changes are tracked in `supabase/migrations/` with timestamp-prefixed filenames.
