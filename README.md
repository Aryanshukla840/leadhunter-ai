# LeadHunter AI

Global business discovery and client acquisition for agencies and freelancers. Find businesses that likely need a website, qualify them, contact them manually, and run the follow-up pipeline from one workspace.

LeadHunter AI is a real full-stack application:

- **Next.js 16 + React 19 + TypeScript + Tailwind 4** frontend
- **FastAPI + SQLAlchemy + Pydantic** backend
- **SQLite** for zero-config local development
- **Supabase PostgreSQL** schema, indexes, triggers, and RLS policies for production
- **OpenStreetMap Overpass** discovery (free, no key) and optional **Google Places** (your key, your bill)
- **Optional OpenAI** modules with deterministic fallbacks so the app always works

> “No website listed” means the data provider has no website tag for that business. It is **not** proof the business has no website. Always verify before outreach, and follow local marketing, privacy, and data-protection laws.

## Features

### Discovery
- Country → state → city search, multi-city search, and country-wide search over the top populated cities.
- 30+ commercial categories plus a custom business-name keyword.
- Radius, page size, phone-required, business-status, and website-status filters.
- Optional website verification during discovery.
- Background jobs with per-location progress, retries, endpoint fallback, and persisted errors.
- Saved searches that store filters (not results) for reuse.
- Paginated results, table/map toggle, and CSV/Excel export.

### Website qualification
- Distinguishes `NO_WEBSITE_LISTED`, `WEBSITE_FOUND`, `POSSIBLE_WEBSITE`, `WEBSITE_INACCESSIBLE`, and `UNKNOWN`.
- Stores URL, HTTP status, confidence, notes, source, and timestamp for every check.
- Manual status override with `manual` confidence.
- SSRF-protected checker: manual redirects, every hop validated, private/loopback/link-local/reserved/metadata IPs blocked, response-size cap, timeout.
- Social/directory links are treated as `POSSIBLE_WEBSITE`, not confirmed sites.
- Optional second-stage website search via Brave if `BRAVE_SEARCH_API_KEY` is set.

### Lead qualification and AI
- Heuristic 0–100 lead scoring with stored evidence (always available).
- Optional OpenAI scoring, outreach generation, website opportunity analysis, concept/demo generation, and a scoped sales assistant.
- Structured outputs, per-user caching, rate limiting, token usage logs, and safe fallbacks.
- WhatsApp links use normalized E.164 numbers. WhatsApp registration is **never** assumed or claimed.
- The sales assistant only receives the signed-in user’s CRM context and cannot modify records.

### CRM
- Leads auto-created per discovered business, with `saved` independent per user. Logging outreach, a note, a follow-up, or a status change saves the lead automatically.
- Statuses: new, contacted, interested, follow up, converted, not interested.
- Notes, outreach history, follow-ups, verification history.
- Bulk status/save actions.
- CSV/XLSX import (required `name` or `business` column).
- CSV/Excel export with spreadsheet-injection protection.
- Deduplication by provider/place ID first, then normalized name + E.164 phone or exact address — never name similarity alone.

### Dashboard
- KPIs and charts generated only from real database records.
- Discovery trend, website-status mix, score distribution, top cities/categories, pipeline funnel.
- Clustered Leaflet/OpenStreetMap map with marker popups and website-status colours.

## Architecture

```
frontend/                     Next.js app (App Router)
  src/app/(app)/              Authenticated workspace
  src/components/             UI, charts, maps, lead panels
  src/lib/                    API client, auth, types, hooks
backend/
  app/main.py                 FastAPI app, middleware, routers
  app/models.py               SQLAlchemy schema
  app/schemas.py              Pydantic contracts
  app/routers/                auth, geo, meta, search, leads, dashboard, ai, exports, settings
  app/providers/              Overpass, Google Places, registry
  app/services/               discovery, dedupe, scoring, AI, website verifier, geo
  app/security.py             password hashing, JWT, phone normalization
  app/url_safety.py           SSRF protection
  app/data/                   categories + GeoNames admin1 data
  tests/                      Pytest suite
supabase/migrations/001_init.sql   PostgreSQL schema + RLS for production
docs/superpowers/specs/       Product/architecture design document
```

## Local development

### Prerequisites

- Python 3.12+
- Node.js 20+
- [uv](https://docs.astral.sh/uv/) (recommended) or pip
- No Docker required

### 1. Backend

```bash
cd backend
cp .env.example .env          # edit SECRET_KEY and optional provider keys
uv sync --extra dev
uv run uvicorn app.main:app --reload --port 8000
```

The API is at `http://127.0.0.1:8000`. Health check: `GET /api/meta/health`. Interactive docs: `http://127.0.0.1:8000/docs`.

SQLite is created automatically at `backend/data/leadhunter.db`.

### 2. Frontend

```bash
cd frontend
cp .env.local.example .env.local
npm install
npm run dev
```

Open `http://localhost:3000`, create an account, and run a discovery search.

The Next.js server proxies `/api/*` to `BACKEND_URL` (default `http://127.0.0.1:8000`), so the browser only talks to the same origin.

### 3. First run

1. Sign up.
2. Open **Discover**, choose a country and city, pick a category, and run the search.
3. Watch per-location progress on the search page.
4. Filter results to **No website listed**.
5. Save leads, open a lead, verify the listed site, score it, generate outreach, and log the touch.
6. Schedule a follow-up and review the dashboard/map.

Overpass is a shared public service and can be slow or return 502 capacity errors. The backend retries across configured endpoints and records per-location errors. Sparse regions will produce fewer results.

## Configuration

Backend settings live in `backend/.env` (see `backend/.env.example`).

| Variable | Default | Purpose |
| --- | --- | --- |
| `SECRET_KEY` | dev value | JWT signing. Generate a long random value in production. |
| `DATABASE_URL` | SQLite in `backend/data` | Use a Supabase PostgreSQL URL in production. |
| `FRONTEND_ORIGINS` | `http://localhost:3000,...` | Allowed CORS/CSRF origins, comma-separated. |
| `COOKIE_SECURE` | `false` | Set `true` behind HTTPS. |
| `AUTH_MODE` | `local` | `local`, `supabase`, or `both`. |
| `SUPABASE_JWT_SECRET` | empty | Required for Supabase token verification. |
| `OVERPASS_ENDPOINTS` | two public endpoints | Comma-separated fallback list. |
| `OVERPASS_TIMEOUT` | `45` | Query timeout in seconds. |
| `OVERPASS_MAX_ATTEMPTS` | `3` | Attempts across endpoints. |
| `MAX_RESULTS_PER_LOCATION` | `250` | Discovery cap per location. |
| `COUNTRY_CITY_LIMIT` | `8` | Cities scanned in country-wide mode. |
| `GOOGLE_PLACES_API_KEY` | empty | Enables Google Places. Billed by Google. |
| `BRAVE_SEARCH_API_KEY` | empty | Optional second-stage website lookup. |
| `OPENAI_API_KEY` | empty | Enables AI modules. |
| `OPENAI_MODEL` | `gpt-4o-mini` | Default model; users can override in Settings. |
| `AI_RATE_LIMIT_PER_HOUR` | `40` | Per-user AI quota guard. |
| `WEBSITE_VERIFY_TIMEOUT` | `8` | Website checker timeout. |

Frontend settings live in `frontend/.env.local`:

```env
BACKEND_URL=http://127.0.0.1:8000
```

## Supabase / PostgreSQL

1. Create a Supabase project.
2. Run `supabase/migrations/001_init.sql` in the SQL editor (or with the Supabase CLI).
3. Copy the session-pooler connection string into `DATABASE_URL`:

```env
DATABASE_URL=postgresql+psycopg://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres
```

4. Set `SECRET_KEY`, `COOKIE_SECURE=true`, and the exact production `FRONTEND_ORIGINS`.
5. Restart the API. SQLAlchemy creates missing tables for local/dev, but the migration is the source of truth for production indexes, triggers, and RLS.

The migration enables Row Level Security and per-user policies. If you use Supabase Auth, set `AUTH_MODE=supabase` (or `both`) and provide `SUPABASE_JWT_SECRET`; the backend maps the Supabase user to its own `users` row.

## AI behaviour

- Without `OPENAI_API_KEY`, every AI feature returns a deterministic result with `fallback: true` and a warning. The rest of the app is unaffected.
- With a key, responses are validated against Pydantic schemas, cached per user/module/input, rate-limited, and logged in `ai_usage_logs`.
- Secrets are server-side only; the browser never receives provider keys.
- A ChatGPT subscription does not include API credits. Google Places billing is separate.

## Testing

```bash
cd backend
uv run pytest -q
```

The suite covers authentication, geo, discovery helpers, dedupe, scoring, website safety, CRM, AI fallbacks, exports, and saved searches. Tests use a separate SQLite database and do not call paid providers.

Frontend type/build check:

```bash
cd frontend
npm run build
```

## Security notes

- Passwords hashed with bcrypt; sessions use an httpOnly, SameSite=Lax JWT cookie.
- CSRF middleware checks `Origin` for state-changing requests and expects `X-Requested-With`.
- Request validation via Pydantic, per-user row scoping, and rate limits on auth, AI, and verification.
- SSRF protection validates every redirect hop and blocks private/internal address ranges.
- CSV exports escape formula-leading values to prevent spreadsheet injection.
- Uploads are limited to 8 MB and parsed with pandas/OpenPyXL.
- CORS is restricted to configured frontend origins.

## Deployment

- **Backend**: any Python host (Render, Fly.io, Railway, a VM). Run `uv run uvicorn app.main:app --host 0.0.0.0 --port $PORT`. Set `COOKIE_SECURE=true`, a strong `SECRET_KEY`, and production `FRONTEND_ORIGINS`.
- **Frontend**: Vercel or any Node host. Set `BACKEND_URL` to the public API URL. `npm run build && npm run start`.
- **Database**: Supabase PostgreSQL with the included migration.
- Put both behind HTTPS. If they are on different domains, update CORS/CSRF origins and cookie settings deliberately.

## Known limitations

- OpenStreetMap coverage and tags vary by region; some cities return few results.
- Overpass endpoints are shared and occasionally overloaded; retries and per-location errors are expected.
- OpenStreetMap does not provide ratings or review counts. Rating/review filters therefore require Google Places.
- WhatsApp links open a chat if the number is registered; registration is not verified.
- Country-wide mode scans a configurable number of top-population cities, not every settlement.
- No automated message sending. Outreach is generated and logged for manual sending, by design.
- Discovery jobs run as in-process asyncio tasks. Run a single API worker, or move jobs to a queue, before scaling to multiple backend instances.
- Imported websites are provider-supplied and start unverified; run a website check before treating them as confirmed.

## Legal and attribution

- Business data © OpenStreetMap contributors, licensed under ODbL 1.0.
- Country/state reference data is derived from [GeoNames](https://www.geonames.org/), licensed under CC BY 4.0.
- Google Places data is subject to Google’s terms and billing.
- Do not scrape Google Maps HTML or bypass provider terms.
- You are responsible for consent, opt-out handling, and marketing/privacy compliance in the jurisdictions you contact.
