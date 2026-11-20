-- Fix migration order defect: learning_path_id references non-existent table
-- This migration removes the broken foreign key constraint and adds it correctly

-- Remove the column that has the broken reference (pointing to non-existent table)
alter table technologies drop column if exists learning_path_id;

-- Now add it correctly (learning_paths table exists at this point)
alter table technologies add column learning_path_id uuid references learning_paths(id);
