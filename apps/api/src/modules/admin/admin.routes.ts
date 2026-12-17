import { Router } from 'express';
import { z } from 'zod';
import { query } from '../../db/pool.js';
import { getCachedJson, setCachedJson } from '../../lib/redis.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { createCoachAccount, createCoachSchema, listCoaches } from '../coach/coachCreation.service.js';

export const adminRouter = Router();

adminRouter.use(requireAuth, requireRole('admin'));

adminRouter.get('/overview', async (_req, res, next) => {
  try {
    const [students, coaches, batches, pendingLeaves] = await Promise.all([
      query<{ count: string }>(`SELECT COUNT(*)::text AS count FROM students WHERE status = 'Active'`),
      query<{ count: string }>(`SELECT COUNT(*)::text AS count FROM users WHERE role IN ('coach', 'super_coach') AND is_active = TRUE`),
      query<{ count: string }>(`SELECT COUNT(*)::text AS count FROM batches WHERE status = 'Active'`),
      query<{ count: string }>(`SELECT COUNT(*)::text AS count FROM coach_leave_requests WHERE status = 'Pending'`),
    ]);

    res.json({
      activeStudents: Number(students.rows[0]?.count ?? 0),
      activeCoaches: Number(coaches.rows[0]?.count ?? 0),
      activeBatches: Number(batches.rows[0]?.count ?? 0),
      pendingLeaves: Number(pendingLeaves.rows[0]?.count ?? 0),
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/locations', async (_req, res, next) => {
  try {
    const cached = await getCachedJson('lscrm:locations');
    if (cached) {
      res.json({ locations: cached });
      return;
    }
    const result = await query(
      `SELECT id, code, name, address, program_types, is_active FROM locations ORDER BY name ASC`
    );
    await setCachedJson('lscrm:locations', result.rows, 300);
    res.json({ locations: result.rows });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/programs', async (_req, res, next) => {
  try {
    const cached = await getCachedJson('lscrm:programs');
    if (cached) {
      res.json({ programs: cached });
      return;
    }
    const result = await query(
      `SELECT id, code, name, description, total_sessions, makeup_enabled, max_makeup_sessions, is_active
       FROM programs
       ORDER BY name ASC`
    );
    await setCachedJson('lscrm:programs', result.rows, 300);
    res.json({ programs: result.rows });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/batches', async (_req, res, next) => {
  try {
    const result = await query(
      `SELECT b.id, b.code, b.name, b.schedule_days, b.start_time, b.end_time, b.court_name, b.status,
              p.name AS program_name, l.name AS location_name, u.full_name AS coach_name
       FROM batches b
       JOIN programs p ON p.id = b.program_id
       JOIN locations l ON l.id = b.location_id
       LEFT JOIN users u ON u.id = b.coach_user_id
       ORDER BY b.created_at DESC`
    );
    res.json({ batches: result.rows });
  } catch (err) {
    next(err);
  }
});

const reviewDecisionSchema = z.object({
  status: z.enum(['Approved', 'Rejected']),
});

adminRouter.patch('/leave-requests/:id', async (req, res, next) => {
  try {
    const parsed = reviewDecisionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid decision payload', details: parsed.error.flatten() });
      return;
    }

    const result = await query(
      `UPDATE coach_leave_requests
       SET status = $1, reviewed_by_user_id = $2, reviewed_at = NOW()
       WHERE id = $3 AND status NOT IN ('Approved', 'Rejected')
       RETURNING *`,
      [parsed.data.status, req.user!.id, req.params.id]
    );

    if (!result.rows[0]) {
      const existing = await query('SELECT id, status FROM coach_leave_requests WHERE id = $1', [req.params.id]);
      if (existing.rows[0]) {
        res.status(409).json({ error: `Leave request has already been ${existing.rows[0].status}` });
        return;
      }
      res.status(404).json({ error: 'Leave request not found' });
      return;
    }

    res.json({ leaveRequest: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/coach-attendance/:id/approval', async (req, res, next) => {
  try {
    const parsed = reviewDecisionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid approval payload', details: parsed.error.flatten() });
      return;
    }

    const result = await query(
      `UPDATE coach_attendance
       SET approval_status = $1, approved_by_user_id = $2, updated_at = NOW()
       WHERE id = $3
       RETURNING *`,
      [parsed.data.status, req.user!.id, req.params.id]
    );

    if (!result.rows[0]) {
      res.status(404).json({ error: 'Coach attendance record not found' });
      return;
    }

    res.json({ attendance: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/coaches', async (_req, res, next) => {
  try {
    const coaches = await listCoaches();
    res.json({ coaches });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/coaches', async (req, res, next) => {
  try {
    const parsed = createCoachSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid coach payload', details: parsed.error.flatten() });
      return;
    }

    const coach = await createCoachAccount(parsed.data, req.user!);
    res.status(201).json({ coach });
  } catch (err) {
    next(err);
  }
});

adminRouter.delete('/coaches/:id', async (req, res, next) => {
  try {
    const coachUserId = req.params.id;
    const userRes = await query(
      `UPDATE users
       SET is_active = FALSE, updated_at = NOW()
       WHERE id = $1 AND role = 'coach'
       RETURNING id, full_name, email`,
      [coachUserId]
    );

    if (!userRes.rows[0]) {
      res.status(404).json({ error: 'Coach not found' });
      return;
    }

    await query(
      `UPDATE coach_profiles
       SET archived_at = NOW(), archived_by_user_id = $1, updated_at = NOW()
       WHERE user_id = $2`,
      [req.user!.id, coachUserId]
    );

    res.json({
      archived: true,
      coachId: coachUserId,
      archivedBy: req.user!.id,
    });
  } catch (err) {
    next(err);
  }
});
