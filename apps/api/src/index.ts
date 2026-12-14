import { createApp } from './app.js';
import { env } from './config/env.js';
import { runMigrations } from './db/migrate.js';
import { redis } from './lib/redis.js';

async function bootstrap() {
  try {
    await runMigrations();
  } catch (err) {
    console.warn('[startup] Database migration skipped or failed:', (err as Error).message);
  }

  try {
    await redis.connect();
  } catch {
    console.warn('[startup] Redis not connected; continuing without cache.');
  }

  const app = createApp();
  app.listen(env.PORT, () => {
    console.log(`[api] Little Spartans CRM API listening on http://localhost:${env.PORT}/api/v1`);
  });
}

bootstrap();
