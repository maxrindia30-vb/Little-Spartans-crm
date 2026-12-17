import { Router } from 'express';
import { z } from 'zod';
import { query } from '../../db/pool.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { createCoachAccount, createCoachSchema, listCoaches } from '../coach/coachCreation.service.js';

export const superCoachRouter = Router();

superCoachRouter.use(requireAuth, requireRole('super_coach', 'admin'));

superCoachRouter.get('/hub', async (_req, res, next) => {
  try {
    const result = await query(
      `SELECT l.id, l.code, l.name,
              COUNT(DISTINCT b.id)::int AS active_batches,
              COUNT(DISTINCT s.id)::int AS active_students
       FROM locations l
       LEFT JOIN batches b ON b.location_id = l.id AND b.status = 'Active'
       LEFT JOIN students s ON s.location_id = l.id AND s.status = 'Active'
       WHERE l.is_active = TRUE
       GROUP BY l.id, l.code, l.name
       ORDER BY l.name ASC`
    );
    res.json({ locations: result.rows });
  } catch (err) {
    next(err);
  }
});

superCoachRouter.get('/coaches', async (_req, res, next) => {
  try {
    const coaches = await listCoaches();
    res.json({ coaches });
  } catch (err) {
    next(err);
  }
});

superCoachRouter.post('/coaches', async (req, res, next) => {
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

superCoachRouter.get('/attendance-overview', async (req, res, next) => {
  try {
    const date = typeof req.query.date === 'string' ? req.query.date : new Date().toISOString().slice(0, 10);
    const result = await query(
      `SELECT ca.id, ca.coach_user_id, u.full_name AS coach_name,
              l.name AS location_name, ca.attendance_date,
              ca.check_in_at, ca.check_out_at, ca.status, ca.approval_status
       FROM coach_attendance ca
       JOIN users u ON u.id = ca.coach_user_id
       LEFT JOIN locations l ON l.id = ca.location_id
       WHERE ca.attendance_date = $1
       ORDER BY ca.check_in_at DESC NULLS LAST`,
      [date]
    );
    res.json({ date, records: result.rows });
  } catch (err) {
    next(err);
  }
});

superCoachRouter.get('/equipment', async (_req, res, next) => {
  try {
    const result = await query(
      `SELECT e.id, e.name, e.category, e.quantity, e.condition, e.last_checked_at,
              l.name AS location_name
       FROM equipment_items e
       LEFT JOIN locations l ON l.id = e.location_id
       ORDER BY e.name ASC`
    );
    res.json({ equipment: result.rows });
  } catch (err) {
    next(err);
  }
});

const leaveDecisionSchema = z.object({
  status: z.enum(['Approved', 'Rejected']),
});

superCoachRouter.patch('/leave-requests/:id', async (req, res, next) => {
  try {
    const parsed = leaveDecisionSchema.safeParse(req.body);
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
