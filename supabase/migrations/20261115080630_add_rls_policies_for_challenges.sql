-- Add RLS policies for challenges and challenge_tests tables
-- These are needed for authenticated users to read challenge configurations for coding exercises

-- Enable RLS on challenges table (if not already enabled)
alter table if exists challenges enable row level security;

-- Policy: authenticated users can read all challenges
create policy "challenges_authenticated_select" on challenges
  for select to authenticated
  using (true);

-- Enable RLS on challenge_tests table (if not already enabled)
alter table if exists challenge_tests enable row level security;

-- Policy: authenticated users can read all challenge tests
create policy "challenge_tests_authenticated_select" on challenge_tests
  for select to authenticated
  using (true);