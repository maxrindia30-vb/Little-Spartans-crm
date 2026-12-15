-- 005_search_sort_indexes.sql
-- Indexes for searched and sorted columns

CREATE INDEX IF NOT EXISTS idx_users_role_active_name ON users(role, is_active, full_name);
CREATE INDEX IF NOT EXISTS idx_users_email_lower ON users(LOWER(email));
CREATE INDEX IF NOT EXISTS idx_locations_active_name ON locations(is_active, name);
CREATE INDEX IF NOT EXISTS idx_programs_active_name ON programs(is_active, name);
CREATE INDEX IF NOT EXISTS idx_batches_status_created ON batches(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_students_status_name ON students(status, full_name);
CREATE INDEX IF NOT EXISTS idx_coach_leave_status_created ON coach_leave_requests(status, created_at DESC);
