# SRM Faculty Finder

Campus wayfinding directory for SRM Institute of Science and Technology, built with React, Vite, Express, and Neon Postgres.

## Local Development

```bash
npm install
cp .env.example .env.local
npm run db:migrate
npm run dev
```

## Production (Vercel)

Set `DATABASE_URL`, `ADMIN_TOKEN_SECRET`, and `ADMIN_ACCOUNTS_JSON` in Vercel Project Settings → Environment Variables.
