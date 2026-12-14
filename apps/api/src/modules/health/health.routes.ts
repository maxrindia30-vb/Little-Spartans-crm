import { Router } from 'express';
import { query } from '../../db/pool.js';
import { redis } from '../../lib/redis.js';

export const healthRouter = Router();

healthRouter.get('/', async (_req, res) => {
  let dbOk = false;
  let redisOk = false;

  try {
    await query('SELECT 1');
    dbOk = true;
  } catch {
    dbOk = false;
  }

  try {
    if (redis.status === 'ready') {
      await redis.ping();
      redisOk = true;
    }
  } catch {
    redisOk = false;
  }

  res.status(dbOk ? 200 : 503).json({
    status: dbOk ? 'ok' : 'degraded',
    service: 'little-spartans-api',
    postgres: dbOk ? 'up' : 'down',
    redis: redisOk ? 'up' : 'down',
    timestamp: new Date().toISOString(),
  });
});
