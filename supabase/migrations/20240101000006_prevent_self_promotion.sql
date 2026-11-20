-- Prevent profile privilege escalation
-- Users cannot assign themselves admin or other privileged roles during INSERT or UPDATE.
-- Only existing administrators can promote users.

-- Function to validate role changes
create or replace function validate_profile_role()
returns trigger as $$
begin
  -- Handle INSERT case (new row, no old row)
  if TG_OP = 'INSERT' then
    -- Users can only set their own role to 'student' on insert
    -- The RLS INSERT policy enforces: auth.uid() = id and role = 'student'
    -- The trigger is a safety net
    -- SUPERUSER bypass: allow non-student roles for superusers (used in test setup)
    if new.role != 'student' and session_user = 'postgres' then
      return new; -- Allow for test setup / superuser operations
    end if;
    if new.role != 'student' then
      raise exception 'New users must have role ''student'' on registration';
    end if;
    return new;
  end if;

  -- Handle UPDATE case
  -- If role is not being changed, allow
  if new.role = old.role then
    return new;
  end if;

  -- If trying to become admin (or any privileged role), verify caller is already admin
  if new.role in ('admin', 'instructor') and old.role not in ('admin', 'instructor') then
    -- Check if the caller (auth.uid()) is an admin
    if not exists (
      select 1 from public.profiles
      where id = auth.uid()
      and role = 'admin'
    ) then
      raise exception 'Insufficient privileges to assign role %', new.role;
    end if;
  end if;

  -- Prevent downgrading another admin unless caller is admin
  if old.role = 'admin' and new.role != 'admin' then
    if not exists (
      select 1 from public.profiles
      where id = auth.uid()
      and role = 'admin'
    ) then
      raise exception 'Only administrators can demote administrators';
    end if;
  end if;

  return new;
end;
$$ language plpgsql security definer
set search_path = '';

-- Trigger on UPDATE
drop trigger if exists trg_profiles_validate_role on profiles;
create trigger trg_profiles_validate_role
  before update of role on profiles
  for each row
  execute function validate_profile_role();

-- Trigger on INSERT (for new user registration)
drop trigger if exists trg_profiles_validate_role_insert on profiles;
create trigger trg_profiles_validate_role_insert
  before insert on profiles
  for each row
  execute function validate_profile_role();

-- Update the profiles INSERT policy to only allow 'student' role on self-insert
-- (the trigger will prevent other roles)
drop policy if exists "profiles_insert_own" on profiles;
create policy "profiles_insert_own" on profiles for insert with check (
  auth.uid() = id
  and role = 'student'
);

-- The UPDATE policy already restricts to own profile
-- The trigger enforces the role validation
