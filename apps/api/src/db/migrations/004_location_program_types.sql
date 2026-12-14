-- 004_location_program_types.sql
-- Classify each Academy Center by supported Program Types (School Program, After School Program)

ALTER TABLE locations
  ADD COLUMN IF NOT EXISTS program_types TEXT[] NOT NULL DEFAULT ARRAY['After School Program']::TEXT[];
