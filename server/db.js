import { attachDatabasePool } from '@vercel/functions';
import pg from 'pg';
import { FACULTY_LIST } from '../src/data/facultyData.js';

const { Pool } = pg;

let pool;
let initPromise = null;

export function getPool() {
  if (!pool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error('DATABASE_URL environment variable is not set');
    }
    pool = new Pool({
      connectionString,
      max: 5,
      ssl: connectionString.includes('sslmode=require')
        ? { rejectUnauthorized: true }
        : undefined,
    });
    attachDatabasePool(pool);
  }
  return pool;
}

export function mapFacultyRow(row) {
  return {
    id: row.id,
    name: row.name,
    shortName: row.short_name,
    initials: row.initials,
    avatarGradient: row.avatar_gradient,
    designation: row.designation,
    department: row.department,
    departmentFull: row.department_full,
    building: row.building,
    floor: row.floor,
    cabin: row.cabin,
    cabinShort: row.cabin_short,
    availability: row.availability,
    isAvailable: row.is_available,
    verified: row.verified,
    phone: row.phone,
    email: row.email,
    photo: row.photo,
    about: row.about,
    tags: Array.isArray(row.tags) ? row.tags : [],
    directions: Array.isArray(row.directions) ? row.directions : [],
    publications: Array.isArray(row.publications) ? row.publications : [],
    totalPublications: row.total_publications ?? 0,
    status: row.status || 'approved',
    createdAt: row.created_at || null,
  };
}

export function mapDirectoryRow(row) {
  return {
    id: row.id,
    name: row.name,
    shortName: row.short_name,
    initials: row.initials,
    avatarGradient: row.avatar_gradient,
    designation: row.designation,
    department: row.department,
    departmentFull: row.department_full,
    building: row.building,
    floor: row.floor,
    cabin: row.cabin,
    cabinShort: row.cabin_short,
    availability: row.availability,
    isAvailable: row.is_available,
    verified: row.verified,
    photo: row.photo,
    tags: Array.isArray(row.tags) ? row.tags : [],
  };
}

export async function runMigrations(targetPool) {
  await targetPool.query(`
    CREATE TABLE IF NOT EXISTS faculty (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      short_name TEXT NOT NULL,
      initials TEXT NOT NULL,
      avatar_gradient TEXT NOT NULL DEFAULT 'from-sky-400 to-blue-600',
      designation TEXT NOT NULL,
      department TEXT NOT NULL,
      department_full TEXT NOT NULL,
      building TEXT NOT NULL,
      floor TEXT NOT NULL,
      cabin TEXT NOT NULL,
      cabin_short TEXT NOT NULL,
      availability TEXT NOT NULL DEFAULT 'Mon to Fri, 10:00 AM to 4:00 PM',
      is_available BOOLEAN NOT NULL DEFAULT true,
      verified TEXT NOT NULL DEFAULT 'Verified via upload',
      phone TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      photo TEXT NOT NULL DEFAULT '',
      about TEXT NOT NULL DEFAULT '',
      tags JSONB NOT NULL DEFAULT '[]'::jsonb,
      directions JSONB NOT NULL DEFAULT '[]'::jsonb,
      publications JSONB NOT NULL DEFAULT '[]'::jsonb,
      total_publications INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'approved',
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `);

  await targetPool.query(`
    ALTER TABLE faculty
    ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'approved';
  `);

  await targetPool.query(`
    CREATE TABLE IF NOT EXISTS cabin_reports (
      id SERIAL PRIMARY KEY,
      faculty_id TEXT NOT NULL REFERENCES faculty(id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      reported_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `);

  await targetPool.query(`
    CREATE TABLE IF NOT EXISTS rate_limits (
      key TEXT PRIMARY KEY,
      count INTEGER NOT NULL,
      reset_at TIMESTAMPTZ NOT NULL
    );
  `);

  await targetPool.query(`
    CREATE TABLE IF NOT EXISTS revoked_tokens (
      jti TEXT PRIMARY KEY,
      expires_at TIMESTAMPTZ NOT NULL
    );
  `);

  const { rows } = await targetPool.query('SELECT COUNT(*)::int AS count FROM faculty');
  if (rows[0].count === 0) {
    for (const f of FACULTY_LIST) {
      await targetPool.query(
        `INSERT INTO faculty (
          id, name, short_name, initials, avatar_gradient, designation,
          department, department_full, building, floor, cabin, cabin_short,
          availability, is_available, verified, phone, email, photo, about,
          tags, directions, publications, total_publications
        ) VALUES (
          $1, $2, $3, $4, $5, $6,
          $7, $8, $9, $10, $11, $12,
          $13, $14, $15, $16, $17, $18, $19,
          $20::jsonb, $21::jsonb, $22::jsonb, $23
        ) ON CONFLICT (id) DO NOTHING`,
        [
          f.id,
          f.name,
          f.shortName,
          f.initials,
          f.avatarGradient,
          f.designation,
          f.department,
          f.departmentFull,
          f.building,
          f.floor,
          f.cabin,
          f.cabinShort,
          f.availability,
          Boolean(f.isAvailable),
          f.verified,
          f.phone || '',
          f.email || '',
          f.photo || '',
          f.about || '',
          JSON.stringify(f.tags || []),
          JSON.stringify(f.directions || []),
          JSON.stringify(f.publications || []),
          f.totalPublications || 0,
        ]
      );
    }
  }
}

export async function ensureDbReady() {
  if (!initPromise) {
    initPromise = runMigrations(getPool()).catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

export async function consumeRateLimit(key, windowMs) {
  await ensureDbReady();
  const pool = getPool();
  const { rows } = await pool.query(
    `INSERT INTO rate_limits (key, count, reset_at)
     VALUES ($1, 1, now() + ($2 * interval '1 millisecond'))
     ON CONFLICT (key) DO UPDATE SET
       count = CASE
         WHEN rate_limits.reset_at <= now() THEN 1
         ELSE rate_limits.count + 1
       END,
       reset_at = CASE
         WHEN rate_limits.reset_at <= now() THEN now() + ($2 * interval '1 millisecond')
         ELSE rate_limits.reset_at
       END
     RETURNING count`,
    [key, windowMs]
  );

  if (Math.random() < 0.02) {
    pool.query('DELETE FROM rate_limits WHERE reset_at <= now()').catch(() => {});
  }

  return rows[0]?.count ?? 1;
}

export async function revokeTokenJti(jti, expiresAtMs) {
  await ensureDbReady();
  const pool = getPool();
  await pool.query(
    `INSERT INTO revoked_tokens (jti, expires_at)
     VALUES ($1, to_timestamp($2 / 1000.0))
     ON CONFLICT (jti) DO NOTHING`,
    [jti, expiresAtMs]
  );
  if (Math.random() < 0.05) {
    pool.query('DELETE FROM revoked_tokens WHERE expires_at <= now()').catch(() => {});
  }
}

export async function isTokenJtiRevoked(jti) {
  await ensureDbReady();
  const pool = getPool();
  const { rows } = await pool.query(
    'SELECT 1 FROM revoked_tokens WHERE jti = $1 AND expires_at > now() LIMIT 1',
    [jti]
  );
  return rows.length > 0;
}
