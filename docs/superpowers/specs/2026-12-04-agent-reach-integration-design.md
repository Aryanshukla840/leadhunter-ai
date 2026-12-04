# Design: Agent-Reach Integration into LeadHunter AI

Date: 2026-12-04
Topic: Agent-Reach-powered separate lead discovery workspace

## Intent and why

LeadHunter AI already runs two discovery sources (Overture Maps via Overpass,
Foursquare via Google Places) and a CRM on top. The owner now wants a **second,
fully separate discovery engine**: Agent-Reach
(https://github.com/Panniantong/Agent-Reach, MIT, v1.6.1).

Why: Agent-Reach reaches public internet surfaces normal map APIs cannot —
public web (Exa/Jina), Reddit, GitHub, LinkedIn public jobs, X, etc. — using
real supported research capabilities, and returns an evidence-backed,
structured result envelope.

The goal is a **separate Agent-Reach workspace** (sidebar section) with its own
jobs, leads, sources, research history, AI assistant and storage, plus an
explicit, manually gated path into the main CRM.

## Goals / non-goals / anti-goals

Goals:
- Separate sidebar section "Agent Reach" with its own workspace pages.
- Backend service wrapping Agent-Reach's real runtime (`agent_reach.runtime.dispatch.run_action`)
  for supported channels/actions; no invented commands.
- Background discovery jobs with real progress, partial persistence, retry.
- Separate Supabase tables with per-user RLS; never auto-mixed with main CRM.
- Explicit "Add to My Leads" transfer with duplicate warnings.
- Agent-Reach AI assistant with controlled backend tools over real data.

Non-goals:
- Replacing Overture/Foursquare discovery.
- Automatic mixing of Agent-Reach leads into main discovery results.

Anti-goals:
- No automatic CRM transfer.
- No Overpass usage for Agent-Reach.
- No Google Maps HTML scraping.
- No fabricated data; no private profile scraping; no auth bypass.

## Approaches considered

1. **In-process library integration** (chosen): call Agent-Reach's
   `runtime.dispatch.run_action` directly from the FastAPI process using
   installed channel objects (WebChannel, RedditChannel, GitHubChannel, ...).
   Pros: same code path as the CLI, typed envelopes, built-in validation,
   ordered backend fallback, error-code semantics; no shell execution; safe.
   Cons: requires the `agent-reach` Python package importable by the backend.
2. Subprocess `agent-reach <channel> <action>` wrapper: more "documented CLI"
   literal, but heavier, slower, and needs argv validation; rejected for the
   backend engine loop (library keeps timeout/validation control).
3. Build our own research stack from scratch: rejected — the point is to reuse
   Agent-Reach's supported capabilities.

## Decisions made (calls, flagged for owner review)

- Backend engine invokes Agent-Reach in-process via its runtime dispatch.
- Default research channel: `web` (Exa semantic search; Jina Reader fallback for
  reads). Optional: `reddit`, `github` (public data), `linkedin` (public jobs).
- Discovery queries generated from criteria (country/city/category/keyword/
  business name) and run through the web channel; query count is user-configurable.
- Evidence extraction uses the existing OpenAI integration on *actual page text*
  obtained from Agent-Reach reads; fallbacks when OpenAI is unconfigured.
- Website verification reuses LeadHunter's SSRF-safe `website_verifier`.
- Main CRM transfer creates a main `Business` (provider `agent_reach`) plus a
  main `Lead` row, keeps source/evidence, and sets AgentReachLead transfer status.

## Implementation map

Backend:
- `backend/app/services/agent_reach/`: exceptions, client, runner, discovery,
  research, parser, normalizer, deduplication, verification, storage, schemas.
- `backend/app/routers/agent_reach.py`: `/api/agent-reach/*` endpoints.
- `backend/app/models.py`: AgentReachJob, AgentReachLead, AgentReachSource,
  AgentReachResearchHistory, AgentReachJobLog.
- `backend/app/config.py`: agent-reach settings.
- `backend/app/main.py`: register router.
- `supabase/migrations/002_agent_reach.sql`: new tables + RLS.

Frontend:
- `frontend/src/app/(app)/agent-reach/*`: dashboard, discover, searches,
  jobs/[id], leads, assistant pages.
- `frontend/src/components/shell/Sidebar.tsx`, `AppShell.tsx`: nav + titles.

## Out of scope for this pass

- Real provider credentials (Exa key not required for hosted MCP; Jina keyless;
  Reddit/GitHub public; optional).
- Live end-to-end provider runs from this environment.
