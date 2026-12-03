# LeadHunter AI — Design

Date: 2026-12-03
Status: Approved by direct build instruction (`"Then immediately begin implementation"`)

## Intent

Help freelance developers, web agencies, and marketing agencies find real
businesses worldwide that are likely to need a website, qualify them, contact
them manually through WhatsApp/phone/email, and manage the resulting pipeline.

The product must be honest about data provenance. It never fabricates a
business, rating, phone number, review count, or website. It distinguishes
"no website listed by the provider" from "the business has no website".

## Goals

- Worldwide discovery using free, permitted providers that work without a paid
  key (OpenStreetMap Overpass) and an optional, user-keyed Google Places
  provider.
- Country, state/region, city, multi-city, radius, category, rating, review,
  website, and phone filters.
- Provider-agnostic adapter layer returning one normalized business object.
- Transparent website-status engine with evidence, timestamps, confidence, and
  an optional second-stage verification.
- Local-first CRM, outreach tracking, follow-ups, notes, imports/exports.
- Optional OpenAI intelligence: scoring, outreach, opportunity analysis, demo
  concepts, and a scoped sales assistant. The app works without OpenAI.
- Premium dark-first SaaS interface.

## Non-goals

- Scraping Google Maps HTML or bypassing provider terms.
- Sending messages automatically or bulk-messaging businesses.
- Claiming a phone number is on WhatsApp without verification.
- Unlimited free Google Maps coverage. Google Places is optional and billed by
  Google.
- Running local LLMs (no Ollama) or requiring a non-OpenAI AI provider.

## Anti-goals

- Fake demo businesses or mocked "working" integrations.
- Hard-coded dashboard/chart data.
- Cross-user data leaks.
- Treating a social page or directory listing as an official website.
- Merging distinct businesses on name similarity alone.

## Constraints

- Zero-cost-first: OpenStreetMap Overpass + geonamescache/Photon for geography,
  SQLite for local development, Supabase PostgreSQL for production.
- Python 3.12+ FastAPI backend; Next.js + TypeScript frontend.
- No Docker requirement for local development.
- OpenAI key is optional and backend-only.

## Data-source strategy

| Concern | Primary (free) | Optional paid |
|---|---|---|
| Business discovery | OpenStreetMap Overpass API | Google Places API (New), user key |
| Geography / selectors | geonamescache (offline) | — |
| Custom place resolution | Photon (OSM) with geonamescache fallback | — |
| Website reachability | HTTPX + SSRF guard | — |
| Secondary website search | Brave Search API (optional) | Brave |
| Ratings/reviews | Google Places only | Google |
| AI | deterministic heuristics | OpenAI |

OpenStreetMap has no Google-style ratings or reviews. The UI states this
wherever rating filters are shown. Each record stores `provider`,
`provider_place_id`, and `source_attribution`.

Provider quotas are displayed in Settings and in the Discover page. Overpass is
a shared public service: requests are sequenced, retried with backoff, and
capped by `MAX_RESULTS_PER_LOCATION`. Google Places usage is the user's own
billing relationship and requires an explicit acknowledgement checkbox.

## Architecture

```
Next.js App Router (frontend)
   │  httpOnly cookie JWT / Bearer
   ▼
FastAPI (backend, /api)
   ├── auth, geo, search, leads, outreach, followups, dashboard, ai, exports
   ├── services: discovery, website verification, scoring, AI, export, dedupe
   ├── providers: overpass, google_places (adapter registry)
   └── SQLAlchemy → SQLite (local) | PostgreSQL/Supabase (prod)
```

- Search runs as an asyncio background job. Progress is persisted per search
  and per location; the UI polls `GET /api/search/{id}`.
- Country search is chunked by the country's most populous cities
  (geonamescache), each queried with a radius. No single request is assumed to
  return a country.
- Leads are per-user wrappers around a shared business record. Dedupe is by
  `(provider, provider_place_id)` first, then a conservative key of normalized
  name + phone, or normalized name + full address. Similar names alone never
  merge.
- AI calls are backend-only, cached by input hash, logged to `ai_usage_logs`,
  rate-limited, and wrapped by deterministic fallbacks.

## Database design

Core tables: `users`, `businesses`, `leads`, `searches`, `search_locations`,
`search_results`, `saved_searches`, `outreach_history`, `followups`,
`lead_notes`, `website_verifications`, `ai_generations`, `ai_usage_logs`,
`user_settings`.

- `businesses` is shared and immutable-ish; unique on
  `(provider, provider_place_id)`; typed nullable fields for genuinely missing
  data; JSON text for `raw_tags`.
- `leads` is the per-user record: unique `(user_id, business_id)`, status,
  saved flag, website status/confidence/note, score/category/reasons.
- Every child table carries `user_id` and is queried with it. Supabase RLS
  policies use `auth.uid()`.
- Indexes on user+status, user+website_status, user+score, city/country,
  follow-up due dates, and provider identifiers.
- Full DDL and RLS: `supabase/migrations/001_init.sql`.

## Website status model

`NO_WEBSITE_LISTED` (provider had no URL), `WEBSITE_FOUND` (URL exists and is
reachable, or listed but not yet verified), `POSSIBLE_WEBSITE` (social/directory
page or a second-stage candidate), `WEBSITE_INACCESSIBLE` (listed URL failed),
`UNKNOWN`. Verification records HTTP status, redirect chain, timestamp,
confidence, and notes. An inaccessible URL is never downgraded to "no website".

## Security

- bcrypt password hashes; JWT in httpOnly SameSite=Lax cookie; optional Supabase
  JWT verification.
- Origin/CSRF check on unsafe methods; per-IP/user rate limits.
- Pydantic validation everywhere; SSRF-safe URL fetcher blocks loopback,
  private, link-local, reserved, multicast, and metadata addresses on every hop.
- CSV formula-injection neutralisation; no secrets in frontend; no provider
  payload retention beyond permitted fields.

## Free-tier limitations (surfaced in UI)

- Overpass: shared capacity, community rate limits, OSM tag coverage varies,
  no ratings/reviews.
- Google Places: requires a key, has its own quotas/billing, 20 results/page.
- Supabase free tier: project pauses on inactivity, storage/row limits.
- OpenAI: separate API billing; ChatGPT subscriptions do not include API
  credits.
- Vercel free tier: serverless limits; long discovery jobs belong on a
  persistent backend host.

## Decisions made for the user

- Local zero-config uses SQLite and bundled geography data; Supabase is the
  production target with provided migrations/RLS.
- Country-wide search uses top-population city chunks with per-city progress.
- Rating/review filters are only meaningful with Google Places and are labelled
  accordingly.
- AI model defaults to a cost-efficient structured-output model and is
  configurable via `OPENAI_MODEL`.
