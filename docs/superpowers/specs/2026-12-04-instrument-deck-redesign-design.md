# Design: LeadHunter AI — Instrument Deck redesign

Date: 2026-12-04
Topic: UI/UX-only transformation of the existing LeadHunter AI application

## Intent and why

The product works, but its interior reads as a generic AI-generated dashboard:
one violet accent, uniform rounded panels, flat hierarchy, and no relationship
to the distinctive Signal Room landing page that already exists. The owner
wants the workspace to feel like a premium global-intelligence instrument —
expensive, precise, cinematic — without changing a single behaviour.

Why now: the app is being shown to clients and needs to carry the same
authority as the data it produces. Visual credibility is the gap, not features.

## Goals

- One coherent "Instrument Deck" language across every existing authenticated
  surface, the auth pages, and the landing chrome.
- Dense data surfaces (tables, filters, maps, charts) that stay fast and
  readable at thousands of rows.
- A visible relationship between the Signal Room landing and the product.
- Motion and depth that clarify hierarchy and never intercept input.
- Zero change to business logic, API contracts, routes, queries, auth, state,
  handlers, or data.

## Non-goals

- New features, routes, endpoints, tables, or permissions.
- Replacing the Leaflet map, the 3D landing globe, Recharts, or the AI flows.
- Rebranding copy, metrics, or product naming.

## Anti-goals (failure even if it looks good)

- Any handler, prop contract, query parameter, or conditional branch altered.
- A visual layer that swallows clicks, focus, keyboard access, or scroll.
- Heavy 3D/blur that degrades the map or large tables.
- A second design system layered on top of the existing one.

## Constraints

- Next.js 16.5 / React 19 / Tailwind 4; FastAPI backend is out of scope.
- Baseline `npm run build` passes. Uncommitted work exists (Agent-Reach
  backend + sidebar entry, Signal Room landing) and must be preserved.
- No new runtime dependencies are required. `framer-motion`, `three`,
  `recharts`, `lucide-react` are already installed and may be used sparingly.
- `3ui.com` timed out and `tasteskills.dev` does not resolve from this network.
  `21st.dev` is reachable. Patterns will be adapted, not installed blindly.

## Approaches considered

1. **Instrument Deck (chosen).** Obsidian/graphite surfaces, electric azure +
   cyan as the primary instrument signal, violet as a secondary state, amber
   reserved exclusively for opportunity/attention. Space Grotesk display,
   Inter body, JetBrains Mono telemetry. Precision grid, hairline optics,
   layered surfaces, scan/radar motifs. Scales cleanly to dense tables and
   matches the owner's stated palette.
2. **Signal Room Continuity.** Extend the landing's amber/copper + Instrument
   Serif editorial identity into the app. Most cohesive with the globe, but
   contradicts the requested blue/cyan palette and makes data tables feel
   editorial rather than operational. Rejected by the owner.
3. **Hybrid Editorial Command.** Cyan instrument surfaces with amber signal
   accents and a serif display face for page titles. Distinctive, but mixes two
   display voices and adds inconsistency risk across 15 routes. Rejected as the
   higher-risk variant of option 1.

Owner decision: **Instrument Deck**, applied to existing surfaces only.

## Decisions made (calls, flagged for owner review)

- **Landing convergence (owner decision).** The landing page keeps its
  Instrument Serif editorial voice, its structure, copy, 3D globe, and all
  behaviour. Its amber/copper accent becomes the Instrument Deck azure/cyan.
  Amber survives there only where it means opportunity. One editorial serif is
  scoped to marketing; the application uses Space Grotesk. `signal-room.css`
  changes are limited to `--sr-*` token values plus the two or three places
  that hardcode copper, so `scripts/smoke-landing.mjs` stays valid.
- No `/analytics` route is added. "Analytics" is the real-data chart region of
  Overview. "Contact Center", "AI Website Analyzer", and "Website Demo
  Generator" are the existing contact, analysis, and demo regions of lead
  detail. This preserves the functionality lock.
- Agent-Reach remains a separate research workspace with its own nav group and
  its own visual sub-identity derived from the same tokens.
- Shared visual primitives are restyled in place (`Card`, `Button`, `Badge`,
  `Modal`, `Tabs`, `Toggle`, `SearchSelect`, `Pagination`, `ScoreRing`,
  `Skeleton`, `EmptyState`, table classes) so every page inherits the system
  without rewrites.
- **Propagation scope (explicit).** Primitives alone are not enough: 34 files
  hardcode violet/slate classes and hex values. Every route and every component
  listed in the audit is swept in the same pass — including the colour helpers
  in `lib/utils.ts` (`scoreTone`, `STATUS_META`, `WEBSITE_META`),
  `components/charts/Charts.tsx` (`CHART_COLORS`, `TOOLTIP_STYLE`), and the
  `LeadAvatar` palette. A half-migrated surface is treated as a failure.
- `src/lib/theme.ts` and `src/lib/design-system.ts` are the owner's uncommitted
  work, are not imported anywhere, and are **left untouched**. They are not the
  token source; `globals.css` is. Consolidating or deleting them is a separate,
  later decision.
- New presentational-only components may be added under
  `frontend/src/components/instrument/` (spotlight surface, section kicker,
  telemetry rail, page header, animated active indicator). They accept
  `children`/`className` only and hold no business state.
- **Fonts.** Inter and JetBrains Mono move to the root layout so they are
  available everywhere. Space Grotesk is scoped to the app shell. The landing
  keeps its page-level `Instrument_Serif` / `Inter_Tight` / `JetBrains_Mono`
  imports, so no page-level font wiring is removed. If the registry is
  unreachable at build time, fall back to the current system stack rather than
  changing the layout.

## Design system

### Palette (tokens in `globals.css`)

| Token | Value | Use |
|---|---|---|
| `--void` | `#04060a` | page base, map surround |
| `--bg` | `#06090f` | app background |
| `--surface-1` | `#0a0f18` | panels |
| `--surface-2` | `#0d141f` | raised rows, inputs |
| `--surface-3` | `#121b28` | popovers, hover |
| `--line` | `rgba(148,180,220,.10)` | hairlines |
| `--line-strong` | `rgba(160,200,255,.20)` | active borders |
| `--text` | `#eef4fb` | primary text |
| `--muted` | `#8fa1b8` | secondary text |
| `--faint` | `#5b6b80` | labels, meta |
| `--azure` | `#4c8dff` | primary action |
| `--cyan` | `#38e1ff` | instrument signal, charts |
| `--violet` | `#8b7bff` | secondary state |
| `--amber` | `#e9a94f` | opportunity / attention only |
| `--lime` | `#9fe870` | positive / verified |
| `--rose` | `#ff6b81` | risk / failure |

Amber is never decorative. It means "website opportunity" or "needs
attention" and nothing else. The working semantic map:

| Signal | Colour |
|---|---|
| Score ≥ 70, converted, completed, verified, interested | lime `--lime` |
| Score 50–69, follow-up due, pending, "no website listed" (the opportunity itself) | amber `--amber` |
| Score 30–49, possible website, in-progress/running | cyan `--cyan` |
| Score < 30, unverified, not interested, cancelled, queued | silver `--faint` |
| Failed, inaccessible website, risk | rose `--rose` |
| Saved / bookmarked | azure `--azure` (moved off amber) |
| Categorical chart series | azure, cyan, violet, lime, rose, amber, silver, teal |

Score bands, `Saved`, `STATUS_META`, `WEBSITE_META`, and `CHART_COLORS` are
rewritten to this map. Keys and enum values never change.

### Typography

- Display: Space Grotesk, 500–600, tight tracking for page titles and metrics.
- Body: Inter, 400–600, 13–14 px base in data contexts.
- Telemetry: JetBrains Mono, uppercase 9.5–11 px, 0.12em tracking, for labels,
  coordinates, counts, and timestamps.
- All numbers use `font-variant-numeric: tabular-nums`.

### Surfaces and depth

Three levels: page void → panel (1 px hairline, 18 px radius, inner top
highlight, long soft shadow) → interactive chip/row (surface-2/3). Ambient
light is a single low-opacity radial per viewport, never repeated per card.
Blur is limited to the sidebar, header, and modal scrim.

### Motion

- Entry: 240–320 ms fade + 6 px rise, staggered by section where cheap.
- Hover: 140–180 ms border/background/translate only.
- Active nav: shared-layout pill (transform), not background repaint.
- Charts animate on mount only; no looping motion in data surfaces.
- `prefers-reduced-motion` disables all non-essential motion.
- No animation may sit above an interactive element or change hit areas.

### Components

- **Sidebar:** instrument rail. 252 px, brand lockup with signal mark, grouped
  "Workspace" / "Research Engines", monospace section labels, animated active
  indicator, due-count badge, new-discovery module, compact user dock.
- **Header:** 60 px, breadcrumb as telemetry, search with cyan focus ring,
  AI-status pill, follow-up bell, primary action, account menu.
- **Cards:** `Card`/`CardHeader` restyled with kicker telemetry, tighter title,
  optional spotlight hover. Existing props unchanged.
- **Tables:** sticky monospace header, row hover with cyan rail, selected-row
  tint, status cells, right-aligned numeric columns, comfortable density
  (44–48 px rows), horizontal scroll inside a bordered container.
- **Inputs:** 11 px radius, surface-2 fill, cyan focus ring, consistent 36/40 px
  heights; select chevron and search affordances aligned.
- **Buttons:** primary azure gradient with inner highlight; secondary glass;
  ghost; danger. Press state scales to 0.985. Focus-visible ring always.
- **Badges:** dot + label, semantic tones from the palette; no rainbow.
- **Modal:** scrim + surface-3 sheet, 220 ms scale/fade, focus and escape
  behaviour unchanged.
- **Charts:** cyan/azure/violet series on a hairline grid, low-contrast axes,
  instrument tooltips, no gradients under area fills beyond 18% opacity.
- **Map:** darker tile treatment, cyan cluster markers, instrument popups,
  floating filter panels; Leaflet lifecycle untouched.
- **Empty/loading states:** radar/scan linework, monospace status, never a
  generic spinner-only page.

## Page composition

Every page shares: telemetry breadcrumb kicker → title + supporting line →
primary/secondary actions → content zones. Existing regions map as follows:

- **Overview** `/dashboard`: KPI rail (6), discovery area chart + website donut,
  score histogram + top cities + pipeline, recent activity + categories, quick
  actions, onboarding when empty.
- **Discover** `/discover`: search console (place, category, filters), job
  progress rail, results table/map toggle, export. No markup contract changes.
- **Searches** `/searches` and `/searches/[id]`: saved-search cards and result
  views.
- **My Leads / Contact Center / Analyzer / Demo** `/leads`, `/leads/[id]`:
  filter rail, bulk bar, dense table; detail header with score instrument,
  website evidence, contact actions, notes, outreach, follow-ups, AI
  analysis, and demo generation panels.
- **Global Map** `/map`: map-first layout with floating control panel, legend,
  business detail panel.
- **Follow-ups** `/follow-ups`: timeline grouped by date, priority/completion
  states.
- **Assistant** `/assistant`: conversation console with evidence chips and
  suggested prompts; transcript behaviour untouched.
- **Settings** `/settings`: sectioned navigation, provider status, usage.
- **Agent-Reach** `/agent-reach`, `/agent-reach/jobs/[id]`: separate research
  terminal — job console, channel/source rail, evidence and result tables,
  transfer controls.
- **Auth** `/login`, `/signup`; **Landing** `/`: chrome and type harmonised,
  globe and copy preserved.

## Functional preservation protocol

1. Change only presentational code: `className`, CSS, tokens, and wrappers
   that do not alter layout semantics or event flow.
2. Never rename or reorder props, state, effects, refs, handlers, query
   parameters, keys, or conditional branches.
3. Never remove a control; move it only within the same functional region.
4. Never swap real data for placeholders or change fetch/mutation calls.
5. Preserve every `aria-*`, label association, and keyboard handler; add
   focus-visible styling and reduced-motion support.
6. Keep all existing responsive breakpoints; verify 390, 768, 1280, 1440.
7. New visual components are presentational only and contain no business state.
8. If a restyle risks behaviour, keep the original behaviour and simplify the
   visual change.

## Known contract hazards (from the functional audit)

These are the places a visual pass is most likely to break behaviour. They are
frozen even if a restyle would look cleaner otherwise.

- **Discover payload builder.** `buildPayload()` field names and derivations
  (`mode, provider, country_code, country, state, city, cities, category,
  keyword, radius_km, results_per_page, verify_websites, limit_cities,
  website_filter, phone_required, business_status, min_rating, min_reviews,
  google_places_acknowledged`), `INITIAL` defaults, validation order, and the
  country-change reset effect. Do not move markup in a way that detaches inputs
  from their handlers.
- **Search detail export precedence.** Selected rows send only `ids`; otherwise
  filtered `website_status`/`saved`/`min_score` are sent. Filenames and the
  2500 ms polling/terminal-status stop are frozen.
- **Lead list URL hydration.** Only `q, status, website_status, saved, sort` are
  read once on mount. Do not add or move URL synchronisation.
- **Lead detail quirks.** The second-stage verify busy key is not wired; do not
  "fix" it. `LeadNotes` and `LeadFollowups` are mounted twice with independent
  state; do not lift or share it. Tab keys
  `overview/ai/outreach/activity/website` are load-bearing.
- **Selection.** `Set<string>` is replaced immutably on every toggle. Bulk
  payload key is `lead_ids`; export selection overrides filters.
- **Select enums and query keys.** All option values, status groups
  (`queued|running|verifying`), query parameter names, and `maxLength` limits
  stay exactly as they are.
- **Map lifecycle.** Single-init guard, refs, cluster options, `escapeHtml`,
  fit-once logic, tile attribution, tel/WhatsApp link generation, and the
  client-only dynamic import are untouchable. Only marker/popup/overlay styling
  changes.
- **Shared component APIs.** `Card`, `CardHeader`, `Button`, `Badge`,
  `WebsiteBadge`, `StatusBadge`, `ScorePill`, `EmptyState`, `Skeleton`,
  `Modal`, `Tabs`, `Toggle`, `SearchSelect`, `Pagination`, `ScoreRing`,
  `LeadTable`, `LeadAvatar`, `LeadNotes`, `LeadFollowups`, `OutreachPanel`,
  `ConceptPanel` keep their prop names, callback signatures, and exported names.

## Verification

- `npm run build` must pass (baseline already does).
- `npm test` (Vitest) must pass at the same or better count.
- `node scripts/smoke-landing.mjs` against a running frontend.
- Route-by-route manual regression of the checklist in the request: auth,
  navigation, discovery, filters, verification, save/edit/delete, import/export,
  map, contact actions, analyzer, demo generator, follow-ups, analytics data,
  Agent-Reach independence, "Add to My Leads", modals/forms.
- Grep for `console.log`, new secrets, and accidental handler deletions.
- Record the before/after build and test results in the final report.

## Risks

- **Visual wrapper breaking flex/grid.** Mitigation: prefer class-only edits;
  wrappers carry `display: contents` only where safe, otherwise explicit layout.
- **Font fetch at build.** Mitigation: verify build immediately after wiring
  fonts; fall back to system stack if the registry is unreachable.
- **Map popup/marker CSS leaking.** Mitigation: scope all Leaflet rules under
  `.leaflet-*` and verify cluster/popup interactions.
- **Dense table readability regression.** Mitigation: keep current font sizes
  and row heights as floors; validate at 1280 px with real rows.
- **Uncommitted Agent-Reach work.** Mitigation: never revert or reformat those
  files beyond the visual classes needed.

## Delivery order

1. Tokens, fonts, global primitives (buttons, fields, tables, panels, motion).
2. Shell: sidebar, header, page transitions.
3. Dashboard and charts.
4. Leads list + lead detail (contact / analyzer / demo).
5. Discover, searches, map.
6. Follow-ups, assistant, settings.
7. Agent-Reach.
8. Auth + landing chrome.
9. Responsive + accessibility + motion polish.
10. Full regression verification and report.
