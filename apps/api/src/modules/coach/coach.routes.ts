import { Router } from 'express';
import { z } from 'zod';
import { query } from '../../db/pool.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';

export const coachRouter = Router();

coachRouter.use(requireAuth, requireRole('coach', 'super_coach', 'admin'));

coachRouter.get('/profile', async (req, res, next) => {
  try {
    const result = await query(
      `SELECT u.id, u.email, u.full_name, u.phone, u.avatar_url, u.role,
              cp.designation, cp.specialization, cp.qualification, cp.certifications,
              cp.experience_years, cp.bio, cp.working_days, cp.rating,
              cp.created_by_user_id, cp.created_by_role,
              creator.full_name AS created_by_name,
              l.name AS primary_location
       FROM users u
       LEFT JOIN coach_profiles cp ON cp.user_id = u.id
       LEFT JOIN users creator ON creator.id = cp.created_by_user_id
       LEFT JOIN locations l ON l.id = cp.primary_location_id
       WHERE u.id = $1
       LIMIT 1`,
      [req.user!.id]
    );

    if (!result.rows[0]) {
      res.status(404).json({ error: 'Coach profile not found' });
      return;
    }

    res.json({ profile: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

coachRouter.get('/dashboard', async (req, res, next) => {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const [batchesRes, athletesRes, todayAttRes, leaveRes] = await Promise.all([
      query<{ count: string }>(
        `SELECT COUNT(*)::text AS count FROM batches WHERE coach_user_id = $1 AND status = 'Active'`,
        [req.user!.id]
      ),
      query<{ count: string }>(
        `SELECT COUNT(DISTINCT s.id)::text AS count
         FROM students s
         JOIN batches b ON b.id = s.batch_id
         WHERE b.coach_user_id = $1 AND b.status = 'Active' AND s.status = 'Active'`,
        [req.user!.id]
      ),
      query<{ present_count: string; total_marked: string }>(
        `SELECT
           COUNT(*) FILTER (WHERE sa.status = 'Present')::text AS present_count,
           COUNT(*)::text AS total_marked
         FROM student_attendance sa
         JOIN batches b ON b.id = sa.batch_id
         WHERE b.coach_user_id = $1 AND sa.session_date = $2`,
        [req.user!.id, today]
      ),
      query<{ count: string }>(
        `SELECT COUNT(*)::text AS count
         FROM coach_leave_requests
         WHERE coach_user_id = $1 AND status = 'Pending'`,
        [req.user!.id]
      ),
    ]);

    res.json({
      assignedBatches: Number(batchesRes.rows[0]?.count ?? 0),
      totalAthletes: Number(athletesRes.rows[0]?.count ?? 0),
      presentToday: Number(todayAttRes.rows[0]?.present_count ?? 0),
      totalMarkedToday: Number(todayAttRes.rows[0]?.total_marked ?? 0),
      pendingLeaveRequests: Number(leaveRes.rows[0]?.count ?? 0),
    });
  } catch (err) {
    next(err);
  }
});

coachRouter.get('/batches', async (req, res, next) => {
  try {
    const result = await query(
      `SELECT b.id, b.code, b.name, b.schedule_days, b.start_time, b.end_time, b.court_name, b.status,
              p.name AS program_name, l.name AS location_name,
              COUNT(s.id)::int AS athlete_count
       FROM batches b
       JOIN programs p ON p.id = b.program_id
       JOIN locations l ON l.id = b.location_id
       LEFT JOIN students s ON s.batch_id = b.id AND s.status = 'Active'
       WHERE b.coach_user_id = $1 AND b.status = 'Active'
       GROUP BY b.id, p.name, l.name
       ORDER BY b.name ASC`,
      [req.user!.id]
    );
    res.json({ batches: result.rows });
  } catch (err) {
    next(err);
  }
});

const markKidsAttendanceSchema = z.object({
  batchId: z.string().uuid(),
  sessionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  records: z
    .array(
      z.object({
        studentId: z.string().uuid(),
        status: z.enum(['Present', 'Absent', 'Late', 'Not Marked']),
        notes: z.string().max(500).optional(),
      })
    )
    .min(1),
});

coachRouter.post('/kids-attendance', async (req, res, next) => {
  try {
    const parsed = markKidsAttendanceSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid attendance payload', details: parsed.error.flatten() });
      return;
    }

    const { batchId, sessionDate, records } = parsed.data;

    const studentIds = records.map((r) => r.studentId);
    const statuses = records.map((r) => r.status);
    const notesList = records.map((r) => r.notes ?? null);

    await query(
      `INSERT INTO student_attendance (student_id, batch_id, session_date, status, marked_by_user_id, notes)
       SELECT s_id, $2::uuid, $3::date, st, $4::uuid, n
       FROM UNNEST($1::uuid[], $5::text[], $6::text[]) AS t(s_id, st, n)
       ON CONFLICT (student_id, batch_id, session_date)
       DO UPDATE SET status = EXCLUDED.status,
                     marked_by_user_id = EXCLUDED.marked_by_user_id,
                     notes = EXCLUDED.notes,
                     updated_at = NOW()`,
      [studentIds, batchId, sessionDate, req.user!.id, statuses, notesList]
    );

    res.json({ saved: records.length, batchId, sessionDate });
  } catch (err) {
    next(err);
  }
});

const checkInSchema = z.object({
  locationId: z.string().uuid().optional(),
  photoKey: z.string().optional(),
});

coachRouter.post('/my-attendance/check-in', async (req, res, next) => {
  try {
    const parsed = checkInSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid check-in payload', details: parsed.error.flatten() });
      return;
    }

    const today = new Date().toISOString().slice(0, 10);
    const result = await query(
      `INSERT INTO coach_attendance (coach_user_id, location_id, attendance_date, check_in_at, check_in_photo_key, status)
       VALUES ($1, $2, $3, NOW(), $4, 'Present')
       ON CONFLICT (coach_user_id, attendance_date)
       DO UPDATE SET check_in_at = COALESCE(coach_attendance.check_in_at, NOW()),
                     check_in_photo_key = COALESCE(EXCLUDED.check_in_photo_key, coach_attendance.check_in_photo_key),
                     updated_at = NOW()
       RETURNING *`,
      [req.user!.id, parsed.data.locationId ?? null, today, parsed.data.photoKey ?? null]
    );

    res.status(201).json({ attendance: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

coachRouter.post('/my-attendance/check-out', async (req, res, next) => {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const result = await query(
      `UPDATE coach_attendance
       SET check_out_at = NOW(), updated_at = NOW()
       WHERE coach_user_id = $1 AND attendance_date = $2
       RETURNING *`,
      [req.user!.id, today]
    );

    if (!result.rows[0]) {
      res.status(404).json({ error: 'No check-in found for today' });
      return;
    }

    res.json({ attendance: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

const leaveRequestSchema = z.object({
  leaveType: z.string().min(2).max(60),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reason: z.string().min(3).max(1000),
});

coachRouter.post('/leave-requests', async (req, res, next) => {
  try {
    const parsed = leaveRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid leave request payload', details: parsed.error.flatten() });
      return;
    }

    const result = await query(
      `INSERT INTO coach_leave_requests (coach_user_id, leave_type, start_date, end_date, reason)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [req.user!.id, parsed.data.leaveType, parsed.data.startDate, parsed.data.endDate, parsed.data.reason]
    );

    res.status(201).json({ leaveRequest: result.rows[0] });
  } catch (err) {
    next(err);
  }
});
