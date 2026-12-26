# SRM Faculty Finder

A campus directory for finding faculty cabins at SRM Institute of Science and Technology. You can search by name, department, or block, view faculty details, submit new entries for review, and manage pending submissions from an admin page.

## Features

- Search and filter faculty by query, department, building/block, and availability
- Faculty detail pages with cabin verification and "moved" reports
- Public submission form for adding new faculty entries (held for review)
- Admin dashboard (`/admin`) to approve or reject submissions, with logout token revocation
- Rate limiting on submission, report, and admin login endpoints
- Security headers configured in `vercel.json` for frontend routes

## Stack

- Frontend: React 19, Vite, React Router, Tailwind CSS v4
- Backend: Express 5 (`server/app.js`, served through `api/index.js` on Vercel)
- Database: Neon Postgres (`pg`)

## Project Structure

- `src/` - React pages (`/`, `/directory`, `/faculty/:id`, `/admin`), components, and utilities
- `server/` - Express API (`app.js`), Postgres schema/migrations (`db.js`), and local dev server (`dev.js`)
- `api/index.js` - Vercel serverless entrypoint
- `scripts/migrate.js` - Runs database migrations (`faculty`, `cabin_reports`, `rate_limits`, `revoked_tokens`)
- `scripts/hash-admin.js` - Generates salted `scrypt` password hashes for admin accounts

## Local Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy the example environment file and fill in your values:

   ```bash
   cp .env.example .env.local
   ```

   On Windows PowerShell:

   ```powershell
   Copy-Item .env.example .env.local
   ```

3. Generate an admin token secret and a password hash:

   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   npm run admin:hash -- "your-strong-password"
   ```

   Put the secret in `ADMIN_TOKEN_SECRET`, and configure either `ADMIN_ACCOUNTS_JSON` (for multiple admins) or `ADMIN_EMAIL` and `ADMIN_PASSWORD_HASH` (for a single admin).

4. Run the database migration:

   ```bash
   npm run db:migrate
   ```

5. Start both the API server and Vite frontend:

   ```bash
   npm run dev
   ```

   The API listens on `http://localhost:3005` (configurable with `API_PORT`), and Vite proxies `/api` requests to it.

## Scripts

- `npm run dev` - Run the Express API and Vite dev server together
- `npm run dev:api` - Run only the Express API (`server/dev.js`)
- `npm run dev:web` - Run only the Vite dev server
- `npm run db:migrate` - Create or update database tables in Neon Postgres
- `npm run admin:hash -- "<password>"` - Generate a `<salt>:<scrypt_hex>` hash for an admin password (8 to 128 characters)
- `npm run build` - Build the frontend into `dist/`
- `npm run preview` - Preview the production build locally

## Environment Variables

Base variables (from `.env.example`):

- `DATABASE_URL` - Neon Postgres connection string (required for the app)
- `DATABASE_URL_UNPOOLED` - Optional unpooled connection string; `npm run db:migrate` prefers this when set
- `ADMIN_TOKEN_SECRET` - Random 32+ byte hex secret used to sign admin session tokens
- `ADMIN_ACCOUNTS_JSON` - JSON object mapping admin emails to password hashes, for example `{"admin@example.com":"<salt>:<scrypt_hex>"}`
- `ADMIN_EMAIL` and `ADMIN_PASSWORD_HASH` - Alternative setup for a single admin account

Optional variables:

- `TURNSTILE_SECRET_KEY` - Enables Cloudflare Turnstile verification on `POST /api/faculty` when set
- `API_PORT` - Local port for `server/dev.js` (defaults to `3005`)

## API Overview

Public routes:

- `GET /api/health` - Basic health check
- `GET /api/faculty` - List faculty (supports `q`, `dept`, `building`, and `available` query params)
- `GET /api/faculty/:id` - Fetch a single faculty record
- `GET /api/buildings` - List available buildings/blocks
- `GET /api/departments` - List available departments
- `POST /api/faculty` - Submit a new faculty entry for review (rate-limited; verifies Turnstile token if `TURNSTILE_SECRET_KEY` is set)
- `POST /api/faculty/:id/report` - Report a cabin as `verified` or `moved` with an optional note (rate-limited)

Admin routes (require authentication from `/api/admin/login`):

- `POST /api/admin/login` - Sign in and receive a session token (rate-limited)
- `POST /api/admin/logout` - Sign out and revoke the current session token
- `GET /api/admin/me` - Check the current admin session
- `GET /api/admin/submissions` - List pending faculty submissions
- `POST /api/admin/submissions/:id/approve` - Approve a submission
- `POST /api/admin/submissions/:id/reject` - Reject a submission
- `GET /api/neon/status` - Check configured Neon services

## Deploying to Vercel

`vercel.json` builds the Vite app into `dist/`, rewrites `/api/*` requests to `api/index.js`, and sets security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, and `Permissions-Policy`) on frontend routes.

1. Import the repository into Vercel.
2. Under Project Settings > Environment Variables, add `DATABASE_URL`, `ADMIN_TOKEN_SECRET`, and either `ADMIN_ACCOUNTS_JSON` or `ADMIN_EMAIL` + `ADMIN_PASSWORD_HASH`. Add `TURNSTILE_SECRET_KEY` if you want Turnstile verification on submissions.
3. Run `npm run db:migrate` against your production database before using the deployed app.
