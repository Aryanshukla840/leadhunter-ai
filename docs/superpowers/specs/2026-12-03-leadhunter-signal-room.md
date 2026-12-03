# LeadHunter AI — The Signal Room

**Status:** draft for approval
**Date:** 2026-12-03
**Scope:** public landing page (`/`) only. The authenticated app, API, data model, and auth flows are unchanged.

## 1. Goal

Replace the current conventional marketing page with a cinematic, interactive 3D entry experience built with the Dioramas engine and quality bar. The page must make one idea physical: LeadHunter finds the businesses that exist in the world but not on the web.

Success looks like: a visitor understands the product in ten seconds, feels that it is a serious instrument rather than a template, drags the scan without being told, and reaches “Start free” with the product's honesty intact.

## 2. Concept — The Signal Room

A dark operations room. At its centre floats an obsidian **lead globe**: a near-black world wrapped in thin copper rings, with continents drawn as thousands of amber signal points. A scan meridian sweeps the surface; pins flare as businesses are found. The globe is not decoration — it is the product's core object, and the page is built around operating it.

The emotional register is precision, not hype. Bloomberg terminal, cartography instrument, mission control. Warm amber signals against cold graphite; violet reserved for AI moments.

### Signature interaction

**Drag to steer the scan.** Horizontal drag rotates the globe and drags the scan meridian with inertia; vertical drag tilts it slightly. Pins brighten as the beam crosses them. Hovering a pin lifts its label; clicking locks the dossier card to that lead. On touch, the globe auto-scans and pins are tappable. Keyboard: left/right arrows rotate, Enter opens the focused lead.

A persistent hint appears in the first viewport: `DRAG TO STEER THE SCAN` with a small mouse/touch glyph. It disappears after the first drag.

## 3. Visual system

| Token | Value | Use |
|---|---|---|
| `--sr-bg` | `#050608` | void, page background |
| `--sr-ink` | `#F3F0E8` | headlines, primary text |
| `--sr-muted` | `#918C82` | body copy |
| `--sr-faint` | `rgba(243,240,232,.12)` | hairlines |
| `--sr-amber` | `#E9A94F` | signals, pins, primary accent |
| `--sr-copper` | `#B26A3C` | rings, metal highlights |
| `--sr-violet` | `#8B7BFF` | AI score, assistant, secondary accent |
| `--sr-cyan` | `#6FD8D2` | verified website state only |

- **Type:** `Instrument Serif` for display (fluid `clamp()`, tight tracking, italic for emphasis); `Inter Tight` for UI/body; `JetBrains Mono` for telemetry, labels, numbers.
- **Surfaces:** black glass floor with a low-resolution planar reflection; brushed copper rings; matte obsidian sphere; HTML cards with 1px hairlines and a faint inner top highlight.
- **Motion:** long eases (`power3.out`), inertial drag, no bounce. Every scene transition is camera-led, never a jump cut.
- **Post:** N8AO, bloom, vignette, film grain, very subtle chromatic aberration. AgX tone mapping.
- **Cursor:** custom dot with `drag` / `open` labels on pointer devices; native cursor on touch and reduced-motion.

## 4. Scene spec

### 4.1 The globe
- Radius `1.55`, obsidian `MeshPhysicalMaterial` (roughness ~0.28, clearcoat, low env intensity).
- Continents: ~7,000 additive points sampled from a baked 2048×1024 land mask, distributed on a Fibonacci sphere and rejected over ocean. Point size attenuated; amber with slight per-point temperature variation.
- ~90 hero city pins (predefined lat/lng) as small emissive spheres with soft halo sprites; 6 of them are named sample leads.
- Three copper rings (equator, ±32°) with tick marks, plus a thin axis. Rings are separate objects so the pipeline scene can tilt them.
- A scan meridian: a narrow emissive band + volumetric spotlight that sweeps longitude. Shader uniform `uScan` drives point brightness within ±4°.
- Atmosphere: a faint fresnel rim shader and a back-side haze shell.

### 4.2 The room
- Black glass floor at `y = -2.4` with planar reflection (`resolution 0.5`, disabled on mobile).
- Drifting dust motes, 600–900 points.
- One key softbox, one warm rim, one cool fill via `studioEnvironment`; shadows from the key only.
- Fog `FogExp2(0x050608, 0.055)` to sink the horizon.

### 4.3 HTML overlays
- Fixed nav, hero type, telemetry HUD, section copy, lead dossier card, pipeline legend, footer.
- The dossier card is anchored to a projected 3D pin each tick, with a 1px SVG leader line. It contains real product fields, not an image: business name, category, city, phone, website state, score, score reasons, and a “Run website check” link (links to `/signup`).
- Cards are marked `SAMPLE SCAN · ILLUSTRATIVE DATA` so nothing on the page claims a live customer dataset.

## 5. Scroll choreography

Total page height ~560vh. The canvas is fixed; HTML sections scroll over it. GSAP ScrollTrigger drives a single normalized timeline.

| Progress | Scene | Camera | Globe | Overlay |
|---|---|---|---|---|
| 0–14% | **Hero** | `(0.2, 0.35, 6.0)` looking at origin | slow idle rotation, pointer parallax | H1 left, telemetry right, hint bottom |
| 14–34% | **The scan** | push to `(1.4, 0.8, 4.2)`, orbit right | scan meridian sweeps 2.5 turns; pins flare in sequence; sample counters animate | “Every city has a shadow internet.” + three facts |
| 34–54% | **The evidence** | move left/back to `(-1.8, 0.5, 4.6)` | globe shifts right, scan parks on Barcelona | dossier card lifts in, leader line, five website states |
| 54–76% | **The work** | descend to `(0, 2.2, 4.9)` | globe tilts to a horizontal radar; rings separate into four concentric stage orbits; pins settle by status | “From a cold map to a conversation.” + pipeline legend |
| 76–100% | **The close** | pull back to `(0, 0.6, 6.4)` | rings realign, one final sweep, settles | AI + coverage copy, primary CTA, footer |

On resize, ScrollTrigger refreshes; the scene reads one `progress` value and derives all state, so there are no per-breakpoint timelines.

## 6. Copy outline (real, specific, no lorem)

1. **Hero** — `GLOBAL DISCOVERY · OPEN DATA · NO SCRAPING` / *Find the businesses the internet left in the dark.* / “LeadHunter scans real public business records city by city, isolates the ones with no website listed, and hands you the evidence, the score, and the first message.” / `Start free` `See the scan` / “Free to start · No credit card · Worldwide”
2. **The scan** — *Every city has a shadow internet.* Open map data, not scraped HTML. Country, state, multi-city and radius searches. Per-location progress, deduplication by provider ID / phone / address.
3. **The evidence** — *“No website listed” is not the same as “no website.”* The five states and what each means; evidence, confidence, timestamp, manual override.
4. **The work** — *From a cold map to a conversation.* Score, generate, open WhatsApp or dialer, log the touch, schedule the follow-up. One record, not a second spreadsheet.
5. **The assistant** — *AI that reads your pipeline, not the internet.* Scoring, outreach, opportunity analysis, scoped assistant. Deterministic fallbacks when the model is unavailable. You review and send every message.
6. **Close** — *Pick a city. See what's missing.* Start with one neighbourhood or scan a country's largest cities. Footer with OSM/Dioramas attribution and “illustrative sample data”.

## 7. Technical architecture

```
frontend/
  src/world/
    core/                 copied MIT subset of Dioramas src/core (engine, input,
                          scroll, ui, textures, reflector, volumetric)
    SignalRoom.tsx        React client wrapper: canvas, overlays, lifecycle
    scene.js              scene construction, tick, scroll timeline
    globe.js              point sampling, pins, rings, scan shader
    data.js               six sample leads, city coordinates
    signal-room.css       page-scoped styles under .sr-root
    NOTICE.md             Dioramas MIT attribution
  src/app/page.tsx        server component: fonts + <SignalRoom />
  public/world/
    land-mask.png         2048×1024 baked land mask (~120KB)
    poster.webp           static fallback frame
  scripts/build-land-mask.mjs   one-off Natural Earth → mask bake
```

- **Framework:** Next.js 16 App Router, React 19. `SignalRoom` is a client component; `scene.js` is imported dynamically inside `useEffect` so three.js never runs on the server.
- **Dependencies added:** `three`, `gsap`, `lenis`, `postprocessing`, `n8ao`, `@types/three`. Dev-only: `world-atlas`, `topojson-client`, `sharp` for the land-mask bake.
- **Fonts:** `next/font/google` in `page.tsx`, exposed as CSS variables on `.sr-root` (Instrument Serif, Inter Tight, JetBrains Mono). The app's existing font stack is untouched.
- **Isolation:** every style rule is scoped under `.sr-root`; the world does not alter `globals.css` or the app shell.
- **Lifecycle:** on unmount, dispose renderer, geometries, materials, textures, GSAP/ScrollTrigger instances, Lenis, and all listeners. Landing → app navigation must not leak a WebGL context.
- **Data:** no API calls from the landing page except an optional `GET /api/auth/me` to swap “Start free” for “Open dashboard” when already signed in. Sample leads are local constants.
- **No backend changes.** No new endpoints, no analytics, no tracking.

## 8. Performance, fallbacks, accessibility

- DPR cap `1.5` desktop, `1` mobile; planar reflection and N8AO disabled under 8 logical cores or viewport < 768px; point count halved on mobile.
- Target 60fps at 1440×900 on integrated graphics; `window.__fps` exposed for QA.
- Static poster + conventional copy layout when: `prefers-reduced-motion: reduce`, WebGL unavailable, or the user taps “Pause motion” (a small persistent control, bottom-right).
- Canvas `aria-hidden`; all copy lives in semantic HTML; headings are real `h1/h2`; links are focusable; skip link at top; focus-visible rings in amber.
- Buttons and links meet WCAG AA contrast; body text ≥16px; no text over the busiest part of the globe without a scrim.
- The page must remain fully usable with JavaScript disabled: poster, copy, nav, and CTAs are server-rendered.

## 9. Acceptance criteria

1. `/` renders the Signal Room with zero console errors and zero hydration warnings.
2. Drag steers the globe and scan with inertia; hover/click pins; arrow keys work; touch works at 390×844.
3. All five scroll scenes land cleanly at 0 / 20 / 40 / 60 / 80 / 100% with no clipping or overlap.
4. Sample dossier card shows the five website states accurately and is labelled illustrative.
5. “Start free” → `/signup`; “Sign in” → `/login`; signed-in visitors see “Open dashboard”.
6. Reduced-motion and WebGL-failure paths render the static poster version with all copy and CTAs.
7. `npm run build` passes; no new TypeScript or ESLint errors.
8. Landing → dashboard navigation frees the WebGL context (verified by repeated round-trips).
9. Existing app screens and backend tests are unchanged and still pass.
10. Attribution: Dioramas (MIT engine, CC BY 4.0 assets if used) and OpenStreetMap contributors are credited in the footer.

## 10. Non-goals

- Reskinning the authenticated app, auth pages, or emails.
- New backend features, live landing-page metrics, or real customer logos/testimonials.
- Automatic message sending, scraping, or claims that “no website listed” means “no website”.
- A pricing page or billing flow.
- Heavy GLB downloads; the scene is procedural by design.

## 11. Risks and mitigations

| Risk | Mitigation |
|---|---|
| three.js + Next SSR/hydration issues | dynamic import in `useEffect`, server-rendered poster/copy |
| ScrollTrigger leaking across route changes | explicit cleanup + single timeline, tested with repeated navigation |
| Weak GPUs dropping frames | DPR cap, feature detection, reduced-motion/pause fallback |
| The page reading as sci-fi rather than B2B | restrained palette, editorial serif, real product copy, no neon HUD clichés |
| Overstating data | “Sample scan · illustrative data” badge, honest product language, no invented ratings |
| Engine copy drifting from upstream | keep copied core unmodified, record attribution and source commit in NOTICE |

## 12. Build sequence (after approval)

1. Bake land mask + poster; add dependencies.
2. Copy engine subset; stand up canvas + globe + loader.
3. Add scan interaction and hero overlay; verify at 1440×900.
4. Add scroll timeline and dossier/pipeline overlays.
5. Add fallbacks, accessibility, pause control, and responsive passes.
6. QA screenshots at six scroll stops, mobile, and reduced motion; build; final review.
