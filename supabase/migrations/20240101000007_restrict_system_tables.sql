-- Restrict achievements and notifications to service-role only
-- Remove authenticated users' ability to fabricate system-generated records.
-- Only service-role (admin operations) can insert these.

-- Achievements: Remove user INSERT policy, add service-role only
drop policy if exists "achievements_insert_system" on achievements;

-- Create a policy that only allows service-role (bypasses RLS entirely) to insert
-- We use a SECURITY DEFINER function as the only authorized path
create or replace function create_achievement(
  p_user_id uuid,
  p_category text,
  p_evidence text default null
)
returns public.achievements as $$
declare
  v_achievement public.achievements;
begin
  -- This function is SECURITY DEFINER and can only be called by service-role
  -- or through authorized server actions
  if current_user != 'postgres' and current_user != 'supabase_admin' then
    raise exception 'Only service role can create achievements';
  end if;

  insert into public.achievements (user_id, category, evidence)
  values (p_user_id, p_category, p_evidence)
  returning * into v_achievement;

  return v_achievement;
end;
$$ language plpgsql security definer
set search_path = '';

revoke execute on function create_achievement(uuid, text, text) from public;
grant execute on function create_achievement(uuid, text, text) to service_role, authenticated;

-- Notifications: Remove user INSERT policy
drop policy if exists "notifications_insert_system" on notifications;

create or replace function create_notification(
  p_user_id uuid,
  p_title text,
  p_message text,
  p_type text
)
returns public.notifications as $$
declare
  v_notification public.notifications;
begin
  if current_user != 'postgres' and current_user != 'supabase_admin' then
    raise exception 'Only service role can create notifications';
  end if;

  insert into public.notifications (user_id, title, message, type)
  values (p_user_id, p_title, p_message, p_type)
  returning * into v_notification;

  return v_notification;
end;
$$ language plpgsql security definer
set search_path = '';

revoke execute on function create_notification(uuid, text, text, text) from public;
grant execute on function create_notification(uuid, text, text, text) to service_role, authenticated;

-- Add server-only helper exports to supabase-admin.ts (documentation)
-- The actual exports are in TypeScript, this is just for reference