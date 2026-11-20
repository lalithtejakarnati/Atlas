-- Insert test users for E2E tests
-- Using Supabase auth API compatible format
-- Passwords are 'password123' for all test users
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token) values
  ('00000000-0000-0000-0000-000000000000', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'authenticated', 'authenticated', 'usera@example.com', '$2b$12$5lHlCVm3V8ycvf7uu6edluFiMbk1WNL3J8j3IL59ai2kN8aoe4dRG', now(), '{"provider": "email", "providers": ["email"]}', '{}', now(), now(), '', '', '', '')
on conflict (id) do nothing;

insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token) values
  ('00000000-0000-0000-0000-000000000000', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'authenticated', 'authenticated', 'userb@example.com', '$2b$12$5lHlCVm3V8ycvf7uu6edluFiMbk1WNL3J8j3IL59ai2kN8aoe4dRG', now(), '{"provider": "email", "providers": ["email"]}', '{}', now(), now(), '', '', '', '')
on conflict (id) do nothing;

-- Create auth identities for the test users (required for Supabase auth to recognize them)
-- These are normally created automatically by Supabase when users sign up, but direct SQL inserts bypass that
insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
values
  ('usera@example.com', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '{"sub": "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa", "email": "usera@example.com", "email_verified": true}', 'email', now(), now(), now()),
  ('userb@example.com', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '{"sub": "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb", "email": "userb@example.com", "email_verified": true}', 'email', now(), now(), now())
on conflict do nothing;

-- Create corresponding profiles (profiles table only has id, organization_id, role, display_name, bio, avatar_url)
insert into profiles (id, role, display_name) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'student', 'User A'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'student', 'User B')
on conflict (id) do nothing;

-- Create learning preferences for test users
insert into learning_preferences (user_id) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb')
on conflict (user_id) do nothing;