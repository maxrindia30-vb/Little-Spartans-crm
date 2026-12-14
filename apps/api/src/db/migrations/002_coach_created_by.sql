-- 002_coach_created_by.sql
-- Track the authenticated Admin or Super Coach who created each Coach account

ALTER TABLE coach_profiles
  ADD COLUMN IF NOT EXISTS created_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS created_by_role TEXT CHECK (created_by_role IN ('admin', 'super_coach'));

CREATE INDEX IF NOT EXISTS idx_coach_profiles_created_by ON coach_profiles(created_by_user_id);
