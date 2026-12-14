import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { pool } from '../../db/pool.js';
import { AuthUser } from '../../middleware/auth.js';

export const createCoachSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  fullName: z.string().min(2).max(120),
  phone: z.string().max(30).optional(),
  designation: z.string().max(80).default('Coach'),
  specialization: z.string().max(120).optional(),
  qualification: z.string().max(120).optional(),
  certifications: z.string().max(250).optional(),
  experienceYears: z.coerce.number().min(0).max(60).default(0),
  primaryLocationId: z.string().uuid().optional(),
  workingDays: z.array(z.string()).default([]),
});

export type CreateCoachInput = z.infer<typeof createCoachSchema>;

export async function createCoachAccount(input: CreateCoachInput, creator: AuthUser) {
  const passwordHash = await bcrypt.hash(input.password, 10);
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const userRes = await client.query<{
      id: string;
      email: string;
      full_name: string;
      role: string;
      phone: string | null;
      created_at: string;
    }>(
      `INSERT INTO users (email, password_hash, full_name, role, phone)
       VALUES ($1, $2, $3, 'coach', $4)
       RETURNING id, email, full_name, role, phone, created_at`,
      [input.email, passwordHash, input.fullName, input.phone ?? null]
    );

    const user = userRes.rows[0];

    await client.query(
      `INSERT INTO coach_profiles (
         user_id, designation, specialization, qualification, certifications,
         experience_years, primary_location_id, working_days,
         created_by_user_id, created_by_role
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        user.id,
        input.designation,
        input.specialization ?? null,
        input.qualification ?? null,
        input.certifications ?? null,
        input.experienceYears,
        input.primaryLocationId ?? null,
        input.workingDays,
        creator.id,
        creator.role === 'admin' || creator.role === 'super_coach' ? creator.role : null,
      ]
    );

    await client.query('COMMIT');

    return {
      ...user,
      designation: input.designation,
      specialization: input.specialization ?? null,
      created_by_user_id: creator.id,
      created_by_name: creator.fullName,
      created_by_role: creator.role,
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function listCoaches() {
  const result = await pool.query(
    `SELECT u.id, u.full_name, u.email, u.phone, u.avatar_url, u.is_active, u.role,
            cp.designation, cp.specialization, cp.qualification, cp.certifications,
            cp.experience_years, cp.working_days, cp.rating,
            cp.created_by_user_id, cp.created_by_role,
            creator.full_name AS created_by_name,
            l.name AS primary_location
     FROM users u
     LEFT JOIN coach_profiles cp ON cp.user_id = u.id
     LEFT JOIN users creator ON creator.id = cp.created_by_user_id
     LEFT JOIN locations l ON l.id = cp.primary_location_id
     WHERE u.role IN ('coach', 'super_coach') AND cp.archived_at IS NULL
     ORDER BY u.full_name ASC`
  );
  return result.rows;
}
