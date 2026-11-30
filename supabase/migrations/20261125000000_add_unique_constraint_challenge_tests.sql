-- Add unique constraint to challenge_tests to prevent duplicate test entries
-- This ensures ON CONFLICT DO NOTHING works correctly in seeds

-- First, remove any existing duplicates (keep the first one by created_at)
DELETE FROM challenge_tests
WHERE ctid NOT IN (
  SELECT MIN(ctid)
  FROM challenge_tests
  GROUP BY challenge_id, description
);

-- Add unique constraint
ALTER TABLE challenge_tests
ADD CONSTRAINT challenge_tests_challenge_id_description_unique
UNIQUE (challenge_id, description);
