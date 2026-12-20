import dotenv from 'dotenv';
import pg from 'pg';
import { runMigrations } from '../server/db.js';

dotenv.config({ path: '.env.local' });
dotenv.config();

const connectionString = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!connectionString) {
  console.error('Missing DATABASE_URL_UNPOOLED or DATABASE_URL');
  process.exit(1);
}

const pool = new pg.Pool({
  connectionString,
  max: 2,
  ssl: connectionString.includes('sslmode=require')
    ? { rejectUnauthorized: false }
    : undefined,
});

try {
  await runMigrations(pool);
  const { rows } = await pool.query('SELECT COUNT(*)::int AS count FROM faculty');
  console.log(`Migration complete. Faculty rows in Neon Postgres: ${rows[0].count}`);
} finally {
  await pool.end();
}
