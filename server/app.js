import crypto from 'node:crypto';
import { promisify } from 'node:util';
import express from 'express';
import { BUILDINGS, DEPARTMENTS } from '../src/data/facultyData.js';
import { consumeRateLimit, ensureDbReady, getPool, mapFacultyRow } from './db.js';

const scryptAsync = promisify(crypto.scrypt);
const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '250kb' }));

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  if (req.path.startsWith('/api/admin')) {
    res.setHeader('Cache-Control', 'no-store');
  }
  next();
});

const EPHEMERAL_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');
const MAX_PASSWORD_LENGTH = 128;
const MAX_MEMORY_RATE_BUCKETS = 2000;
const rateLimitStore = new Map();

function isProductionEnv() {
  return process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
}

function getClientIp(req) {
  if (process.env.VERCEL) {
    const vercelForwarded = String(req.headers['x-vercel-forwarded-for'] || '').trim();
    if (vercelForwarded) {
      const parts = vercelForwarded.split(',').map((p) => p.trim()).filter(Boolean);
      if (parts.length > 0) return parts[parts.length - 1];
    }

    const realIp = String(req.headers['x-real-ip'] || '').trim();
    if (realIp) return realIp;
  }

  return String(req.socket?.remoteAddress || req.ip || 'unknown').trim();
}

function consumeMemoryRateLimit(key, windowMs) {
  const now = Date.now();
  if (rateLimitStore.size >= MAX_MEMORY_RATE_BUCKETS) {
    for (const [entryKey, entry] of rateLimitStore.entries()) {
      if (now > entry.resetAt) rateLimitStore.delete(entryKey);
    }
    if (rateLimitStore.size >= MAX_MEMORY_RATE_BUCKETS) {
      const oldestKey = rateLimitStore.keys().next().value;
      if (oldestKey) rateLimitStore.delete(oldestKey);
    }
  }

  const entry = rateLimitStore.get(key);
  if (!entry || now > entry.resetAt) {
    rateLimitStore.set(key, { count: 1, resetAt: now + windowMs });
    return 1;
  }

  entry.count += 1;
  return entry.count;
}

async function isRateLimited(key, maxRequests, windowMs) {
  let count;
  if (process.env.DATABASE_URL) {
    try {
      count = await consumeRateLimit(key, windowMs);
    } catch {
      count = consumeMemoryRateLimit(key, windowMs);
    }
  } else {
    count = consumeMemoryRateLimit(key, windowMs);
  }
  return count > maxRequests;
}

function createRateLimiter(bucket, maxRequests, windowMs) {
  return async (req, res, next) => {
    const ip = getClientIp(req);
    const key = `${bucket}:${ip}`;
    if (await isRateLimited(key, maxRequests, windowMs)) {
      return res.status(429).json({ error: 'Too many requests. Please try again later.' });
    }
    return next();
  };
}

const loginLimiter = createRateLimiter('login', 10, 15 * 60 * 1000);
const submitLimiter = createRateLimiter('submit', 10, 15 * 60 * 1000);
const reportLimiter = createRateLimiter('report', 15, 15 * 60 * 1000);

async function verifyPasswordHash(password, storedHash) {
  if (typeof password !== 'string' || password.length === 0 || password.length > MAX_PASSWORD_LENGTH) {
    return false;
  }
  const [salt, keyHex] = String(storedHash).split(':');
  if (!salt || !keyHex || keyHex.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(keyHex)) {
    return false;
  }
  try {
    const derived = await scryptAsync(password, salt, 64);
    const expected = Buffer.from(keyHex, 'hex');
    return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function verifyPlainSecretTimingSafe(input, expected) {
  if (typeof input !== 'string' || input.length === 0 || input.length > MAX_PASSWORD_LENGTH) {
    return false;
  }
  const a = crypto.createHash('sha256').update(input).digest();
  const b = crypto.createHash('sha256').update(String(expected)).digest();
  return crypto.timingSafeEqual(a, b);
}

function getAdminMap() {
  const map = new Map();

  if (process.env.ADMIN_ACCOUNTS_JSON) {
    try {
      const parsed = JSON.parse(process.env.ADMIN_ACCOUNTS_JSON);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        for (const [rawEmail, hash] of Object.entries(parsed)) {
          const normalized = String(rawEmail || '').trim().toLowerCase();
          if (normalized && typeof hash === 'string' && hash.includes(':')) {
            map.set(normalized, { kind: 'hash', value: hash });
          }
        }
      }
    } catch {
      // Ignore malformed ADMIN_ACCOUNTS_JSON rather than crashing public routes
    }
  }

  if (process.env.ADMIN_EMAIL) {
    const normalizedEmail = process.env.ADMIN_EMAIL.trim().toLowerCase();
    if (normalizedEmail) {
      if (process.env.ADMIN_PASSWORD_HASH) {
        map.set(normalizedEmail, {
          kind: 'hash',
          value: process.env.ADMIN_PASSWORD_HASH.trim(),
        });
      } else if (process.env.ADMIN_PASSWORD) {
        map.set(normalizedEmail, {
          kind: 'plain',
          value: process.env.ADMIN_PASSWORD,
        });
      }
    }
  }

  return map;
}

function getTokenSecret() {
  const configured = String(process.env.ADMIN_TOKEN_SECRET || '').trim();
  if (configured) return configured;
  if (isProductionEnv()) return null;
  return EPHEMERAL_FALLBACK_SECRET;
}

function signAdminToken(email) {
  const secret = getTokenSecret();
  if (!secret) return null;
  const payload = Buffer.from(
    JSON.stringify({
      email,
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyAdminToken(token) {
  const secret = getTokenSecret();
  if (!secret || !token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(payload)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data.email || !data.exp || Date.now() > data.exp) return null;
    return data;
  } catch {
    return null;
  }
}

function requireAdmin(req, res, next) {
  const admins = getAdminMap();
  if (admins.size === 0 || !getTokenSecret()) {
    return res.status(503).json({ error: 'Admin authentication is not configured on the server' });
  }
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  const session = verifyAdminToken(token);
  if (!session || !admins.has(session.email.toLowerCase())) {
    return res.status(401).json({ error: 'Admin authentication required' });
  }
  req.admin = session;
  return next();
}

const AVATAR_GRADIENTS = [
  'from-sky-400 to-blue-600',
  'from-blue-500 to-indigo-700',
  'from-cyan-500 to-blue-600',
  'from-sky-500 to-blue-700',
  'from-indigo-500 to-sky-500',
];

function slugifyName(name) {
  return (
    name
      .toLowerCase()
      .replace(/^dr\.?\s+/i, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || `faculty-${Date.now()}`
  );
}

function buildInitials(name) {
  const cleaned = name.replace(/^dr\.?\s+/i, '').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'FA';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function buildShortName(name) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 2) return name.trim();
  return `${parts[0]} ${parts[1]} ${parts[parts.length - 1][0]}.`;
}

function filterFacultyList(list, { q = '', dept = '', building = '', available = '' }) {
  const query = String(q).trim().toLowerCase();
  const normalizedDept = String(dept).trim().toUpperCase();
  const normalizedBuilding = String(building).trim();
  const onlyAvailable = String(available).toLowerCase() === 'true';

  return list.filter((faculty) => {
    const matchesDept =
      !normalizedDept || normalizedDept === 'ALL' || faculty.department === normalizedDept;
    const matchesBuilding =
      !normalizedBuilding ||
      faculty.building.toLowerCase() === normalizedBuilding.toLowerCase();
    const matchesAvailable = !onlyAvailable || Boolean(faculty.isAvailable);
    const matchesQuery =
      !query ||
      faculty.name.toLowerCase().includes(query) ||
      faculty.department.toLowerCase().includes(query) ||
      faculty.designation.toLowerCase().includes(query) ||
      faculty.building.toLowerCase().includes(query) ||
      faculty.floor.toLowerCase().includes(query) ||
      faculty.cabin.toLowerCase().includes(query) ||
      faculty.tags.some((tag) => tag.toLowerCase().includes(query));

    return matchesDept && matchesBuilding && matchesAvailable && matchesQuery;
  });
}

app.get('/api/health', async (_req, res) => {
  try {
    await ensureDbReady();
    const pool = getPool();
    const { rows } = await pool.query(
      "SELECT COUNT(*)::int AS count FROM faculty WHERE status = 'approved'"
    );
    res.json({
      status: 'ok',
      service: 'srm-faculty-finder-api',
      database: 'neon-postgres',
      facultyCount: rows[0].count,
      branch: process.env.NEON_BRANCH || 'production',
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    res.status(500).json({ status: 'error', error: err.message });
  }
});

app.get('/api/neon/status', async (_req, res) => {
  const status = {
    branch: process.env.NEON_BRANCH || null,
    branchId: process.env.NEON_BRANCH_ID || null,
    postgres: { configured: Boolean(process.env.DATABASE_URL), ok: false },
    auth: {
      configured: Boolean(process.env.NEON_AUTH_BASE_URL && process.env.NEON_AUTH_JWKS_URL),
      ok: false,
    },
    functions: {
      configured: Boolean(process.env.NEON_BRANCH_ID && process.env.NEON_FUNCTION_HOST_SUFFIX),
      ok: false,
      url: null,
    },
    realtime: {
      configured: Boolean(process.env.NEON_REALTIME_URL && process.env.NEON_REALTIME_SECRET),
      ok: Boolean(process.env.NEON_REALTIME_URL && process.env.NEON_REALTIME_SECRET),
    },
  };

  try {
    await ensureDbReady();
    const { rows } = await getPool().query(
      "SELECT now() AS now, COUNT(*)::int AS faculty_count FROM faculty WHERE status = 'approved'"
    );
    status.postgres.ok = true;
    status.postgres.facultyCount = rows[0].faculty_count;
  } catch (err) {
    status.postgres.error = err.message;
  }

  if (status.auth.configured) {
    try {
      const authRes = await fetch(process.env.NEON_AUTH_JWKS_URL);
      status.auth.ok = authRes.ok;
      status.auth.httpStatus = authRes.status;
    } catch (err) {
      status.auth.error = err.message;
    }
  }

  if (status.functions.configured) {
    const hostSuffix = process.env.NEON_FUNCTION_HOST_SUFFIX.replace(/^\.+/, '');
    const fnUrl = `https://${process.env.NEON_BRANCH_ID}-hello.${hostSuffix}/`;
    status.functions.url = fnUrl;
    try {
      const fnRes = await fetch(fnUrl);
      status.functions.ok = fnRes.ok;
      status.functions.response = await fnRes.text();
    } catch (err) {
      status.functions.error = err.message;
    }
  }

  res.json(status);
});

app.get('/api/faculty', async (req, res) => {
  try {
    await ensureDbReady();
    const { rows } = await getPool().query(
      "SELECT * FROM faculty WHERE status = 'approved' ORDER BY created_at ASC, name ASC"
    );
    const allFaculty = rows.map(mapFacultyRow);
    const { q, dept, building, available } = req.query;
    const faculty = filterFacultyList(allFaculty, { q, dept, building, available });

    res.json({
      faculty,
      total: faculty.length,
      departments: DEPARTMENTS,
      buildings: BUILDINGS,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/faculty', submitLimiter, async (req, res) => {
  try {
    await ensureDbReady();
    const body = req.body || {};

    const name = String(body.name || '').trim();
    const designation = String(body.designation || 'Assistant Professor').trim();
    const department = String(body.department || '').trim().toUpperCase();
    const building = String(body.building || '').trim();
    const floor = String(body.floor || '').trim();
    const rawCabin = String(body.cabin || '').trim();

    if (!name || !department || !building || !floor || !rawCabin) {
      return res.status(400).json({
        error: 'name, department, building, floor, and cabin are required',
      });
    }

    const cabin = /^cabin\s+/i.test(rawCabin) ? rawCabin : `Cabin ${rawCabin}`;
    const cabinShort = rawCabin.replace(/^cabin\s+/i, '').trim();
    const baseId = slugifyName(name);

    const pool = getPool();
    const existing = await pool.query('SELECT id FROM faculty WHERE id = $1', [baseId]);
    const id = existing.rows.length > 0 ? `${baseId}-${Date.now().toString(36).slice(-4)}` : baseId;

    const initials = buildInitials(name);
    const shortName = buildShortName(name);
    const avatarGradient = AVATAR_GRADIENTS[name.length % AVATAR_GRADIENTS.length];
    const departmentFull = String(
      body.departmentFull || `Department of ${department} · ${department}`
    ).trim();
    const availability = String(
      body.availability || 'Available now · Mon to Fri, 10:00 AM to 4:00 PM'
    ).trim();
    const phone = String(body.phone || '').trim();
    const email = String(body.email || '').trim();
    const about = String(
      body.about || `${designation} in ${department} at ${building}, ${floor}.`
    ).trim();

    const tags = Array.isArray(body.tags)
      ? body.tags.map((t) => String(t).trim()).filter(Boolean)
      : String(body.tags || '')
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean);

    const directions = Array.isArray(body.directions)
      ? body.directions.map((d) => String(d).trim()).filter(Boolean)
      : String(body.directions || '')
          .split('\n')
          .map((d) => d.trim())
          .filter(Boolean);

    const finalDirections =
      directions.length > 0
        ? directions
        : [
            `Enter ${building} main entrance.`,
            `Take the lift or stairs to ${floor}.`,
            `Proceed along the ${department} wing to ${cabin}.`,
          ];

    const todayLabel = new Date().toLocaleDateString('en-US', {
      month: 'short',
      year: 'numeric',
    });

    const { rows } = await pool.query(
      `INSERT INTO faculty (
        id, name, short_name, initials, avatar_gradient, designation,
        department, department_full, building, floor, cabin, cabin_short,
        availability, is_available, verified, phone, email, photo, about,
        tags, directions, publications, total_publications, status
      ) VALUES (
        $1, $2, $3, $4, $5, $6,
        $7, $8, $9, $10, $11, $12,
        $13, $14, $15, $16, $17, $18, $19,
        $20::jsonb, $21::jsonb, $22::jsonb, $23, 'pending'
      ) RETURNING *`,
      [
        id,
        name,
        shortName,
        initials,
        avatarGradient,
        designation,
        department,
        departmentFull,
        building,
        floor,
        cabin,
        cabinShort,
        availability,
        body.isAvailable !== false,
        `Last verified: ${todayLabel}`,
        phone,
        email,
        '',
        about,
        JSON.stringify(tags),
        JSON.stringify(finalDirections),
        JSON.stringify([]),
        0,
      ]
    );

    return res.status(201).json({
      ok: true,
      status: 'pending',
      message: 'Submitted for admin review',
      faculty: mapFacultyRow(rows[0]),
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

app.get('/api/faculty/:id', async (req, res) => {
  try {
    await ensureDbReady();
    const pool = getPool();
    const { rows } = await pool.query(
      "SELECT * FROM faculty WHERE id = $1 AND status = 'approved'",
      [req.params.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Faculty member not found' });
    }

    const faculty = mapFacultyRow(rows[0]);
    const relatedRes = await pool.query(
      "SELECT * FROM faculty WHERE id <> $1 AND status = 'approved' ORDER BY created_at ASC LIMIT 4",
      [faculty.id]
    );
    const reportsRes = await pool.query(
      'SELECT type, note, reported_at AS "reportedAt" FROM cabin_reports WHERE faculty_id = $1 ORDER BY reported_at DESC LIMIT 10',
      [faculty.id]
    );

    return res.json({
      faculty,
      related: relatedRes.rows.map(mapFacultyRow),
      reports: reportsRes.rows,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

app.get('/api/buildings', async (_req, res) => {
  try {
    await ensureDbReady();
    const { rows } = await getPool().query(
      "SELECT building, COUNT(*)::int AS count FROM faculty WHERE status = 'approved' GROUP BY building"
    );
    const countMap = Object.fromEntries(rows.map((r) => [r.building, r.count]));
    const buildings = BUILDINGS.map((b) => ({
      ...b,
      facultyCount: countMap[b.name] || 0,
    }));
    res.json({ buildings });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/departments', async (_req, res) => {
  try {
    await ensureDbReady();
    const { rows } = await getPool().query(
      "SELECT department, COUNT(*)::int AS count FROM faculty WHERE status = 'approved' GROUP BY department"
    );
    const countMap = Object.fromEntries(rows.map((r) => [r.department, r.count]));
    const departments = DEPARTMENTS.map((name) => ({
      name,
      facultyCount: countMap[name] || 0,
    }));
    res.json({ departments });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/faculty/:id/report', reportLimiter, async (req, res) => {
  try {
    await ensureDbReady();
    const pool = getPool();
    const existing = await pool.query(
      "SELECT id FROM faculty WHERE id = $1 AND status = 'approved'",
      [req.params.id]
    );
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Faculty member not found' });
    }

    const type = req.body?.type === 'moved' ? 'moved' : 'verified';
    const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 240) : '';

    const { rows } = await pool.query(
      'INSERT INTO cabin_reports (faculty_id, type, note) VALUES ($1, $2, $3) RETURNING type, note, reported_at AS "reportedAt"',
      [req.params.id, type, note]
    );

    return res.status(201).json({
      ok: true,
      id: req.params.id,
      report: rows[0],
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// Admin authentication and review endpoints
app.post('/api/admin/login', loginLimiter, async (req, res) => {
  const admins = getAdminMap();
  if (admins.size === 0 || !getTokenSecret()) {
    return res.status(503).json({
      error: 'Admin authentication is not configured on the server',
    });
  }

  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = req.body?.password;

  if (!email || typeof password !== 'string' || password.length === 0 || password.length > MAX_PASSWORD_LENGTH) {
    return res.status(401).json({ error: 'Invalid admin email or password' });
  }

  const accountKey = `login-acct:${crypto.createHash('sha256').update(email).digest('hex').slice(0, 24)}`;
  if (await isRateLimited(accountKey, 10, 15 * 60 * 1000)) {
    return res.status(429).json({ error: 'Too many login attempts for this account. Please try again later.' });
  }

  const record = admins.get(email);
  let valid = false;
  if (record) {
    if (record.kind === 'hash') {
      valid = await verifyPasswordHash(password, record.value);
    } else {
      valid = verifyPlainSecretTimingSafe(password, record.value);
    }
  }

  if (!valid) {
    return res.status(401).json({ error: 'Invalid admin email or password' });
  }

  const token = signAdminToken(email);
  if (!token) {
    return res.status(503).json({ error: 'Admin authentication is not configured on the server' });
  }

  return res.json({
    ok: true,
    token,
    admin: { email },
  });
});

app.get('/api/admin/me', requireAdmin, (req, res) => {
  res.json({ ok: true, admin: { email: req.admin.email } });
});

app.get('/api/admin/submissions', requireAdmin, async (_req, res) => {
  try {
    await ensureDbReady();
    const { rows } = await getPool().query(
      "SELECT * FROM faculty WHERE status = 'pending' ORDER BY created_at DESC"
    );
    res.json({
      submissions: rows.map(mapFacultyRow),
      total: rows.length,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/submissions/:id/approve', requireAdmin, async (req, res) => {
  try {
    await ensureDbReady();
    const { rows } = await getPool().query(
      "UPDATE faculty SET status = 'approved' WHERE id = $1 RETURNING *",
      [req.params.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Submission not found' });
    }
    return res.json({ ok: true, faculty: mapFacultyRow(rows[0]) });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/submissions/:id/reject', requireAdmin, async (req, res) => {
  try {
    await ensureDbReady();
    const { rows } = await getPool().query(
      "DELETE FROM faculty WHERE id = $1 AND status = 'pending' RETURNING id",
      [req.params.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Pending submission not found' });
    }
    return res.json({ ok: true, id: rows[0].id });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API route not found' });
});

export default app;
