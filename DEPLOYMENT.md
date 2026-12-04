# LeadHunter AI deployment runbook

This repository contains a Next.js 16 frontend and a FastAPI backend. The
frontend uses same-origin `/api/*` requests so browser cookies remain
httpOnly and no backend secret is exposed to the browser.

## Service layout

- **Cloudflare Workers/Vinext**: deploy `frontend/` with `BACKEND_URL` set to
  the Render origin, then run `npm run build:vinext` and
  `npm run deploy:vinext`. This is the compatible Cloudflare path for the
  current Next.js server-rendered app; do not deploy it as a static Pages
  export. Treat a build log showing `127.0.0.1:8000` as a failed production
  configuration.
- **Render**: deploy the root `render.yaml`. It runs one free FastAPI web
  service from `backend/` and uses `/api/meta/health` as its health check.
- **Supabase**: provide the Postgres session-pooler URL to Render as
  `DATABASE_URL`, then apply the reviewed migrations in `supabase/migrations/`
  through the Supabase SQL editor or CLI. Never reset the project.
- **GitHub**: connect the repository to Render and Cloudflare using each
  provider's Git integration. Render is already configured with `autoDeploy`.
  Cloudflare should build from `frontend/` on the production branch.

## Required configuration order

1. Rotate any credential that was ever stored in a local `.env` file, then
   create the Supabase project or confirm the existing production project.
2. Review and apply the SQL migrations without dropping existing tables or
   data. Confirm RLS policies before enabling production traffic.
3. Create the Render service from `render.yaml` and set its `sync: false`
   variables in the Render dashboard. Required values are `DATABASE_URL`,
   `FRONTEND_ORIGINS`, and `SECRET_KEY`; add provider keys only when those
   integrations are intended to be enabled.
4. Deploy the Cloudflare Worker from `frontend/`. Set the build-time
   `BACKEND_URL` to the Render URL so the generated `/api/*` rewrite reaches
   FastAPI. The browser-facing app should only have public values, if any;
   never add `OPENAI_API_KEY` or a Supabase service-role key.
5. Replace the placeholder in Render's `FRONTEND_ORIGINS` with the exact
   Cloudflare production origin, including `https://`, and redeploy Render.
6. Verify `https://<render-host>/api/meta/health`, then sign up, log in, load
   `/dashboard`, run a discovery search, and exercise Agent-Reach. Confirm
   browser requests use the Cloudflare origin and that cookies are secure.

## Free-tier caveats

Render's free web service can sleep and has cold starts. Discovery and
Agent-Reach jobs are in-process asyncio tasks, so this deployment must remain
single-instance and must not be treated as a durable worker queue. Supabase
and third-party provider quotas/billing are separate from hosting costs.

## Local verification

```bash
cd backend && uv sync --frozen --extra dev && uv run pytest -q
cd ../frontend && npm ci && npm run build
```

Do not commit `.env`, `.env.local`, database files, or provider credentials.
