# Atlas Stage 6.1: Organization Authorization Finding Validation

**Date:** 2026-11-13
**Auditor:** Claude Code Security Analysis
**Repository:** `/Users/teja/Projects/Atlas`
**Scope:** Read-only inspection of finding VULN-002 from Stage 6 report

---

## Executive Verdict

**AUTHORIZATION DESIGN GAP**

The ability for learners to modify their own `profiles.organization_id` is **confirmed behavior** under current policies. However, it is **not a privilege escalation vulnerability** because:

1. `organization_id` has **no authorization impact** in the current codebase
2. No application code reads `organization_id` for access control decisions
3. Organizations table has its own RLS (admin-only write)
4. No membership/invitation mechanism exists

The gap is a **design omission** — `organization_id` is a foreign key that should be controlled but currently isn't. Recommended: add a trigger to restrict `organization_id` changes to admin.

---

## Phase 1: Finding Inspection — Exact References

### Profile Table Definition
**File:** `supabase/migrations/20240101000000_initial_schema.sql:20-29`
```sql
create table profiles (
  id uuid primary key references auth.users not null,
  organization_id uuid references organizations(id),  -- line 22: nullable FK, no NOT NULL
  role text check (role in ('student', 'instructor', 'admin')) default 'student',
  display_name text,
  bio text,
  avatar_url text,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);
```

### Profile UPDATE Policy (Learner Self-Update)
**File:** `supabase/migrations/20240101000001_rls_policies.sql:37`
```sql
create policy "profiles_update_own" on profiles for update using (auth.uid() = id);
```
- Allows UPDATE on **any column** when `auth.uid() = id`
- No column-level restriction

### Profile INSERT Policy (Registration)
**File:** `supabase/migrations/20240101000006_prevent_self_promotion.sql:75-78`
```sql
create policy "profiles_insert_own" on profiles for insert with check (
  auth.uid() = id
  and role = 'student'
);
```
- Restricts `role` to `'student'` on INSERT
- **Does not restrict `organization_id`** — can be set to any valid org UUID or NULL

### Trigger: `validate_profile_role`
**File:** `supabase/migrations/20240101000006_prevent_self_promotion.sql:6-56`
```sql
create or replace function validate_profile_role()
returns trigger as $$
begin
  -- INSERT case
  if TG_OP = 'INSERT' then
    if new.role != 'student' and session_user = 'postgres' then
      return new;
    end if;
    if new.role != 'student' then
      raise exception 'New users must have role ''student'' on registration';
    end if;
    return new;
  end if;

  -- UPDATE case - ONLY checks role changes
  if new.role = old.role then
    return new;
  end if;
  if new.role in ('admin', 'instructor') and old.role not in ('admin', 'instructor') then
    if not exists (select 1 from public.profiles where id = auth.uid() and role = 'admin') then
      raise exception 'Insufficient privileges to assign role %', new.role;
    end if;
  end if;
  if old.role = 'admin' and new.role != 'admin' then
    if not exists (select 1 from public.profiles where id = auth.uid() and role = 'admin') then
      raise exception 'Only administrators can demote administrators';
    end if;
  end if;
  return new;
end;
$$ language plpgsql security definer set search_path = '';
```
- **Only validates `role` column changes**
- **Does not check `organization_id`** — no trigger logic for this column
- Trigger fires `BEFORE UPDATE OF role` (line 61), not on any UPDATE

### Admin UPDATE Policy
**File:** `supabase/migrations/20240101000009_add_admin_profile_update_policy.sql:14-25`
```sql
CREATE POLICY "profiles_admin_promote"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  );
```
- Admins can UPDATE any profile (including `organization_id`)

### SQL GRANTs
**File:** `supabase/migrations/20240101000004_protect_challenges.sql:82,85`
```sql
grant insert on profiles to authenticated, anon;
grant update on profiles to authenticated, anon;
```
- Both anon and authenticated have UPDATE privilege (RLS enforces row-level)

### Organizations Table RLS
**File:** `supabase/migrations/20240101000008_enable_organizations_rls.sql`
- Public read: SELECT for anon, authenticated
- Admin write: INSERT/UPDATE/DELETE restricted to admin via `organizations_admin_all` policy
- Learner cannot write to organizations table directly

### Application Code Search
**Result:** No references to `organization_id` or `organization` in:
- `/apps/web/src/**/*.ts`, `/apps/web/src/**/*.tsx`
- `/packages/**/*.ts`
- `/supabase/seed/seed.sql`
- `/supabase/tests/rls_policies.test.sql` (tests don't test `organization_id`)

### Test Coverage
**File:** `supabase/tests/rls_policies.test.sql`
- Tests 7, 8, 9 cover profile role INSERT/UPDATE
- **No test covers `organization_id` modification**

---

## Phase 2: Security Impact Analysis

### 1. Can a learner update their own organization_id?
**YES — Confirmed behavior.**
Policy `profiles_update_own` (`auth.uid() = id`) permits UPDATE on all columns. No trigger checks `organization_id`. SQL GRANT UPDATE exists for authenticated.

### 2. Can they assign themselves to an arbitrary existing organization?
**YES — Confirmed behavior.**
`organization_id` is a FK to `organizations(id)`. Any valid UUID in organizations table can be set. No validation prevents arbitrary selection.

### 3. Does organization_id affect authorization, visibility, access, or admin privileges?
**NO — No evidence found.**
- No RLS policy on any table references `profiles.organization_id`
- No application code reads `organization_id` for access control
- No function, trigger, or view uses `organization_id` for decisions
- Organizations table has its own independent RLS (admin-only write)

### 4. Can this change expose another user's data or grant additional permissions?
**NO — Not in current implementation.**
No query or policy joins on `profiles.organization_id` to filter data. The column exists but is unused for authorization.

### 5. Can a learner set organization_id to NULL?
**YES — Confirmed behavior.**
Column is nullable (no NOT NULL constraint). UPDATE to NULL is permitted by `profiles_update_own`.

### 6. Can an administrator change another user's organization_id?
**YES — Confirmed behavior.**
Policy `profiles_admin_promote` allows admin UPDATE on any profile. No column restriction.

### 7. Is there an existing membership or invitation mechanism?
**NO — Does not exist.**
No tables for organization membership, invitations, or requests. No application code for org workflows.

---

## Phase 3: Inventory Reconciliation

### Seven Previously Unverified Tables (Corrected)

| # | Table | Has user_id | RLS Policy | Test Coverage | Risk |
|---|-------|-------------|------------|---------------|------|
| 1 | learning_preferences | ✅ | own (all), public_read (select) | Partial (Test 5) | LOW |
| 2 | technologies | ❌ | public_read, admin_all | None | NONE (no user data) |
| 3 | learning_paths | ❌ | public_read, admin_all | None | NONE |
| 4 | courses | ❌ | public_read, admin_all | None | NONE |
| 5 | modules | ❌ | public_read, admin_all | None | NONE |
| 6 | content_blocks | ❌ | public_read, admin_all | None | NONE |
| 7 | assessments | ❌ | public_read, admin_all | None | NONE |

**Correction:** Only `learning_preferences` has user-owned data. The other 6 are curriculum/reference tables with **no user_id column** — no cross-user access possible. Stage 6 report incorrectly grouped them as "unverified user-owned tables."

### User-Owned Tables (Exact Count: 11)

Tables with `user_id` or `created_by` FK to profiles requiring authorization:

| # | Table | FK Column | RLS Policy | Positive Write Test | Cross-User UPDATE Test | Cross-User DELETE Test |
|---|-------|-----------|------------|---------------------|------------------------|------------------------|
| 1 | learning_preferences | user_id | own (all) | ❌ | ❌ | ❌ |
| 2 | lesson_progress | user_id | own (all), admin | ❌ | ❌ (Test 5: SELECT only) | ❌ |
| 3 | course_progress | user_id | own (all), admin | ❌ | ❌ (Test 5: SELECT only) | ❌ |
| 4 | bookmarks | user_id | own (all) | ❌ | ❌ (Test 23: SELECT only) | ❌ |
| 5 | notes | user_id | own (all) | ❌ | ❌ (Test 24: SELECT only) | ❌ |
| 6 | workspaces | user_id | own (all) | ✅ (Test 21a) | ✅ (Test 21e) | ✅ (Test 21f) |
| 7 | workspace_files | workspace_id → workspaces.user_id | own (via workspace) | ✅ (Test 21b-c) | ❌ | ❌ |
| 8 | project_files | project_id → projects.created_by | own (via project) | ❌ | ❌ | ❌ |
| 9 | assessment_submissions | user_id | own_select, own_insert, admin | ✅ (Test 10a) | ✅ (Test 10b: INSERT) | ❌ |
| 10 | portfolio_projects | user_id | own (all), public (conditional) | ❌ | ❌ (Test 11: SELECT only) | ❌ |
| 11 | competency_records | user_id | own_select, admin_write, trigger | ✅ (Test 4: UPDATE blocked) | ❌ | ❌ |

**Correction:** 11 user-owned tables (not 9 or 10). `competency_records` has special trigger; `achievements` and `notifications` have no INSERT GRANT (function-only).

### Tables Requiring Cross-User UPDATE/DELETE Tests

Based on actual schema, the following 9 tables need cross-user UPDATE/DELETE negative tests:
1. learning_preferences
2. lesson_progress
3. course_progress
4. bookmarks
5. notes
6. workspace_files
7. project_files
8. portfolio_projects
9. assessment_submissions (DELETE only — INSERT tested)

---

## Phase 4: Remediation Recommendation

### Recommended Control: Column-Level Trigger on profiles

**Smallest correct fix:** Add `organization_id` validation to existing `validate_profile_role` trigger or create a new trigger.

**File to modify:** `supabase/migrations/20240101000006_prevent_self_promotion.sql` (or new migration)

```sql
-- Add to validate_profile_role() function, in UPDATE case (after line 28):
-- Prevent learners from changing organization_id
if new.organization_id is distinct from old.organization_id then
  if not exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  ) then
    raise exception 'Only administrators can change organization_id';
  end if;
end if;
```

**Trigger modification:**
```sql
-- Change from BEFORE UPDATE OF role to BEFORE UPDATE (all columns)
drop trigger if exists trg_profiles_validate_role on profiles;
create trigger trg_profiles_validate_role
  before update on profiles  -- not "of role"
  for each row
  execute function validate_profile_role();
```

### Why Not Other Options?

| Option | Assessment |
|--------|------------|
| Column-level REVOKE UPDATE | PostgreSQL doesn't support column-level REVOKE on UPDATE for specific columns while allowing others |
| CHECK constraint | Can't reference `auth.uid()` or session state in CHECK constraints |
| RLS policy with column check | RLS policies are row-level, not column-level |
| New separate trigger | Cleaner — `BEFORE UPDATE ON profiles` calling a function that checks both `role` and `organization_id` |

### Considerations for Future Workflows

1. **Registration**: New users should have `organization_id = NULL` (default) — no org assignment on self-registration
2. **Admin assignment**: Admins set `organization_id` via `profiles_admin_promote` policy (already works)
3. **Future membership workflow**: When org invitations are implemented, add `organization_memberships` table with its own RLS; trigger can then validate against membership table

### Migration Strategy

Create new migration `20240101000013_restrict_profile_organization_id.sql`:
1. Modify `validate_profile_role()` to check `organization_id` changes
2. Change trigger from `BEFORE UPDATE OF role` to `BEFORE UPDATE`
3. Preserve superuser bypass for test setup (`session_user = 'postgres'`)

---

## Final Verdict

**AUTHORIZATION DESIGN GAP**

| Dimension | Assessment |
|-----------|------------|
| Confirmed behavior | ✅ Learner CAN UPDATE own `organization_id` |
| Authorization impact | ❌ NONE — column unused in all policies, code, functions |
| Privilege escalation | ❌ NOT demonstrated — no access control depends on this field |
| Data exposure risk | ❌ NONE — organizations table has independent RLS |
| Design intent | ❓ Column exists for "future multi-tenant support" (0000:10) but no implementation |

**Classification:** Not a vulnerability. A missing control on a foreign key column that currently has no authorization semantics but should be restricted in anticipation of future multi-tenant features.

---

## Deliverable

`STAGE6_1_ORGANIZATION_AUTHORIZATION_REVIEW.md` — This report.

---

*Read-only inspection completed 2026-11-13*
*No database connections, migrations, or modifications performed*
*Source of truth: Current migration files, policies, triggers, and application code*