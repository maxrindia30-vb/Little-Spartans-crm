-- 003_coach_archive.sql
-- Soft-archive tracking for removed Coach accounts

ALTER TABLE coach_profiles
  ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS archived_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_coach_profiles_archived_at ON coach_profiles(archived_at);
