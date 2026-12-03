# The Signal Room Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the LeadHunter AI public landing page with a cinematic, interactive 3D "Signal Room" built on the Dioramas engine, without touching the authenticated app or backend.

**Architecture:** A single fixed WebGL canvas renders a procedural obsidian globe with amber land points, copper rings, pins, and a scan meridian. Semantic HTML scrolls over it in five acts. All scene code mounts client-side only, reads one damped scroll progress value, and is fully disposable. Pure math, phases, quality detection, sample data, and CTA selection live in typed modules with unit tests; the rendered page is verified with a Playwright smoke script and screenshots.

**Tech Stack:** Next.js 16 · React 19 · TypeScript · three.js 0.186 · postprocessing · n8ao · Framer Motion · Vitest · Playwright · sharp (build-time) · world-atlas/d3-geo (build-time)

**Spec:** `docs/superpowers/specs/2026-12-03-leadhunter-signal-room.md`

## Global Constraints

- Landing page (`/`) only. Do not modify `src/app/(app)/**`, `src/app/login/**`, `src/app/signup/**`, `src/lib/**`, the backend, or the database.
- Every style rule is scoped under `.sr-root`. Do not edit `src/app/globals.css`.
- Copy uses only these website states, verbatim: `NO WEBSITE LISTED`, `WEBSITE FOUND`, `POSSIBLE WEBSITE`, `WEBSITE INACCESSIBLE`, `UNKNOWN`.
- Never claim “no website listed” means “no website”. Sample content is labelled `SAMPLE SCAN · ILLUSTRATIVE DATA`.
- No live metrics, customer logos, testimonials, or fabricated reviews on the page.
- No automated message sending is implied or offered.
- Scene must work at 1440×900 and 390×844, with reduced-motion, WebGL-failure, and JavaScript-disabled fallbacks.
- No new backend endpoints. No analytics or tracking.
- Dioramas engine code is attributed in `src/world/NOTICE.md`; copied core stays verbatim except the documented `destroy()` addition.
- `npm run build` and `npm test` must pass at the end of every task that changes runtime code.

## Review Focus

1. **WebGL lifecycle:** landing → login → landing must create a working canvas again, with no “too many contexts” warning or stale animation loop.
2. **No-motion / no-JS visitors:** the page must still show headline, copy, and both CTAs; the loader must never cover content forever.
3. **Mobile composition:** at 390×844 there is no horizontal scroll, the dossier card does not cover the primary CTA, and the globe stays on screen.
4. **Scroll and resize churn:** jumping from 0% to 80% and resizing mid-scene must leave camera, phase class, and anchored dossier consistent (no orphaned card or pinned label).
5. **Auth-aware CTA:** signed-out visitors must get `/signup` + “Start free”; signed-in visitors must get `/dashboard` + “Open dashboard”.

---

### Task 1: Build the land mask and pin the engine dependencies

**Files:**
- Modify: `frontend/package.json`
- Create: `frontend/scripts/build-land-mask.mjs`
- Create: `frontend/public/world/land-mask.png` (generated)
- Create: `frontend/src/world/core/engine.js`, `input.js`, `reflector.js`, `textures.js` (copied from Dioramas)
- Create: `frontend/src/world/core/ui.js` (trimmed)
- Create: `frontend/src/world/NOTICE.md`
- Modify: `.gitignore`

**Interfaces:**
- Consumes: Dioramas `src/core/{engine,input,reflector,textures}.js` at `/Users/boss/Documents/Leadhunter/dioramas`.
- Produces: `Engine`, `THREE`, `normalize`, `damp`, `clamp`, `lerp`, `smooth`, `range`, `studioEnvironment` from `core/engine.js`; `Pointer` from `core/input.js`; `PlanarReflection` from `core/reflector.js`; `bakeTexture`, `fbmNormal` from `core/textures.js`; `preloader`, `cursor`, `magnetic` from `core/ui.js`; `/world/land-mask.png`.

- [ ] **Step 1: Add dependencies and scripts**

In `frontend/package.json` add:

```json
"dependencies": {
  "three": "0.186.1",
  "postprocessing": "6.39.6",
  "n8ao": "2.1.0"
},
"devDependencies": {
  "@types/three": "^0.186.0",
  "vitest": "^5.1.2",
  "playwright": "^1.63.0",
  "sharp": "^0.35.5",
  "world-atlas": "^2.0.2",
  "topojson-client": "^3.1.0",
  "d3-geo": "^3.1.1"
}
```

Scripts: `"test": "vitest run"`, `"test:e2e": "node scripts/smoke-landing.mjs"`, `"world:mask": "node scripts/build-land-mask.mjs"`.

Run: `npm install` and `npx playwright install chromium`.

- [ ] **Step 2: Write the land-mask bake script**

Create `frontend/scripts/build-land-mask.mjs`:

```js
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { feature } from "topojson-client";
import { geoEquirectangular, geoPath } from "d3-geo";
import sharp from "sharp";

const W = 2048, H = 1024;
const topo = JSON.parse(await readFile(new URL("../node_modules/world-atlas/land-110m.json", import.meta.url)));
const land = feature(topo, topo.objects.land);
const projection = geoEquirectangular().scale(W / (2 * Math.PI)).translate([W / 2, H / 2]).precision(0.1);
const d = geoPath(projection)(land);
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <rect width="${W}" height="${H}" fill="#000"/><path d="${d}" fill="#fff"/></svg>`;
const png = await sharp(Buffer.from(svg)).greyscale().png({ compressionLevel: 9 }).toBuffer();
await mkdir("public/world", { recursive: true });
await writeFile("public/world/land-mask.png", png);
const mean = (await sharp(png).stats()).channels[0].mean / 255;
console.log(`land-mask.png ${(png.length / 1024).toFixed(0)} KB · land coverage ${(mean * 100).toFixed(1)}%`);
if (mean < 0.2 || mean > 0.45) { console.error("Land coverage outside 20–45%"); process.exit(1); }
```

Run: `npm run world:mask`
Expected: file under 300 KB, coverage between 20% and 45%.

- [ ] **Step 3: Copy the engine subset and add `destroy()`**

Copy `dioramas/src/core/{engine,input,reflector,textures}.js` to `frontend/src/world/core/`. Keep imports intact. In `engine.js`, add to the class:

```js
destroy() {
  this.running = false;
  removeEventListener("resize", this.resize);
  this.post?.composer?.dispose?.();
  this.renderer.dispose();
  this.ticks = [];
  this.afters = [];
  this.resizers = [];
}
```

Create `core/ui.js` with only `preloader` and `cursor` from Dioramas `ui.js` (drop `magnetic`, `worldNav`, the `WORLDS` import, and `./ui.css`). Move the cursor CSS rules (`tw-cursor`, `tw-cursor-ring`, `tw-cursor-dot`, `tw-cursor-label`, `tw-has-cursor`) from `dioramas/src/core/ui.css` into `signal-room.css`, scoped under `.sr-root`; keep the class names.

- [ ] **Step 4: Record attribution**

Create `frontend/src/world/NOTICE.md` stating: the files in `core/` are derived from Dioramas (github.com/blendi-remade/dioramas), MIT licensed; `engine.js` adds a `destroy()` method for React lifecycle cleanup; landing scene, globe, and UI are original to LeadHunter AI. Include the upstream commit hash from `git -C ../dioramas rev-parse HEAD`.

- [ ] **Step 5: Ignore artifacts**

Append to `.gitignore`:

```
frontend/artifacts/
frontend/.next/
```

- [ ] **Step 6: Verify**

Run: `npm run world:mask && npm run build`
Expected: mask assertion passes, build succeeds.

- [ ] **Step 7: Commit**

```bash
git add frontend/package.json frontend/package-lock.json frontend/scripts/build-land-mask.mjs frontend/public/world/land-mask.png frontend/src/world .gitignore
git commit -m "Add Dioramas engine subset and baked land mask"
```

---

### Task 2: Pure world logic with unit tests

**Files:**
- Create: `frontend/src/world/lib/geo.ts`
- Create: `frontend/src/world/lib/scan.ts`
- Create: `frontend/src/world/lib/phases.ts`
- Create: `frontend/src/world/lib/quality.ts`
- Create: `frontend/src/world/data.ts`
- Test: `frontend/src/world/lib/geo.test.ts`, `scan.test.ts`, `phases.test.ts`, `quality.test.ts`, `frontend/src/world/data.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces:
  - `latLngToVector3(lat: number, lng: number, radius?: number): { x: number; y: number; z: number }`
  - `sampleLandPoints(mask: Uint8ClampedArray, width: number, height: number, count: number, radius: number, rng?: () => number): Float32Array`
  - `scanIntensity(pointLng: number, scanLng: number, halfWidth?: number): number`
  - `PHASE_BOUNDS: readonly number[]`, `type Phase = 0|1|2|3|4`, `phaseIndex(progress: number): Phase`, `phaseProgress(progress: number): number`, `smoothstep(a: number, b: number, v: number): number`
  - `type Quality`, `detectQuality(input: { width: number; cores: number; dpr: number }): Quality`
  - `WEBSITE_STATES`, `SAMPLE_LEADS`, `CITY_PINS`, `primaryCta(user: unknown | null): { href: string; label: string }`

- [ ] **Step 1: Write failing geo tests**

```ts
import { describe, it, expect } from "vitest";
import { latLngToVector3, sampleLandPoints } from "./geo";

describe("latLngToVector3", () => {
  it("maps the equator and prime meridian to +Z", () => {
    expect(latLngToVector3(0, 0, 2)).toEqual({ x: 0, y: 0, z: 2 });
  });
  it("maps east longitude to +X and north latitude to +Y", () => {
    const east = latLngToVector3(0, 90, 1);
    expect(east.x).toBeCloseTo(1, 6);
    expect(latLngToVector3(90, 0, 1).y).toBeCloseTo(1, 6);
  });
});

describe("sampleLandPoints", () => {
  const width = 4, height = 2;
  const makeMask = (landRows: number[]) => {
    const mask = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      if (landRows.includes(y)) mask[(y * width + x) * 4] = 255;
    }
    return mask;
  };
  it("returns count points on the requested radius", () => {
    const points = sampleLandPoints(makeMask([0, 1]), width, height, 50, 1.5, () => 0.5);
    expect(points.length).toBe(150);
    for (let i = 0; i < 50; i++) {
      const x = points[i * 3], y = points[i * 3 + 1], z = points[i * 3 + 2];
      expect(Math.hypot(x, y, z)).toBeCloseTo(1.5, 5);
    }
  });
  it("only keeps points over white mask pixels", () => {
    const points = sampleLandPoints(makeMask([0]), width, height, 40, 1, () => 0.5);
    for (let i = 0; i < 40; i++) expect(points[i * 3 + 1]).toBeGreaterThan(0);
  });
});
```

Run: `npm test -- geo`
Expected: FAIL (module not found).

- [ ] **Step 2: Implement `geo.ts`**

Uniform-sphere rejection sampling. `lat = asin(2*rng()-1)`, `lng = 360*rng()-180`; mask pixel `x = floor((lng+180)/360*width)`, `y = floor((90-lat)/180*height)`, land when channel 0 > 127. Cap attempts at `count * 200`; return the partial array if exhausted. Use the convention `x = cos(lat)*sin(lng)`, `y = sin(lat)`, `z = cos(lat)*cos(lng)`.

Run: `npm test -- geo`
Expected: PASS.

- [ ] **Step 3: Write failing scan, phase, quality tests**

`scan.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { scanIntensity } from "./scan";
describe("scanIntensity", () => {
  it("is 1 at the beam and 0 at the edge", () => {
    expect(scanIntensity(0, 0)).toBe(1);
    expect(scanIntensity(4, 0)).toBeCloseTo(0.2);
    expect(scanIntensity(5, 0)).toBe(0);
  });
  it("wraps across the antimeridian", () => {
    expect(scanIntensity(179, -179)).toBeCloseTo(0.6);
  });
});
```
`phases.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { phaseIndex, phaseProgress, smoothstep } from "./phases";
describe("phaseIndex", () => {
  it("uses the six spec boundaries", () => {
    const cases: [number, number][] = [[0,0],[0.139,0],[0.14,1],[0.339,1],[0.34,2],[0.539,2],[0.54,3],[0.759,3],[0.76,4],[1,4]];
    for (const [p, want] of cases) expect(phaseIndex(p)).toBe(want);
  });
});
describe("phaseProgress", () => {
  it("is 0 at a boundary and 1 at the next", () => {
    expect(phaseProgress(0.14)).toBe(0);
    expect(phaseProgress(0.24)).toBeCloseTo(0.5);
  });
});
describe("smoothstep", () => {
  it("clamps and eases", () => {
    expect(smoothstep(0, 1, -1)).toBe(0);
    expect(smoothstep(0, 1, 0.5)).toBeCloseTo(0.5);
    expect(smoothstep(0, 1, 2)).toBe(1);
  });
});
```
`quality.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { detectQuality } from "./quality";
describe("detectQuality", () => {
  it("drops effects and points on mobile", () => {
    const q = detectQuality({ width: 390, cores: 8, dpr: 3 });
    expect(q).toMatchObject({ dpr: 1, points: 3500, ao: false, reflection: false });
  });
  it("caps DPR and keeps effects on capable desktop", () => {
    const q = detectQuality({ width: 1440, cores: 8, dpr: 2 });
    expect(q).toMatchObject({ dpr: 1.5, points: 7000, ao: true, reflection: true });
  });
});
```

- [ ] **Step 4: Implement `scan.ts`, `phases.ts`, `quality.ts`**

`scanIntensity`: wrapped delta `((pointLng - scanLng + 540) % 360) - 180`, then `clamp(1 - |delta| / halfWidth, 0, 1)`, default `halfWidth = 5`.

`phases.ts`: `PHASE_BOUNDS = [0, 0.14, 0.34, 0.54, 0.76, 1]`; clamp progress to 0..1; `phaseIndex` returns the segment index 0–4; `phaseProgress` returns `(p - bounds[i]) / (bounds[i+1] - bounds[i])`; `smoothstep` is the cubic Hermite clamp.

`quality.ts`:
```ts
export interface Quality { dpr: number; points: number; ao: boolean; reflection: boolean; shadows: boolean; }
export function detectQuality({ width, cores, dpr }: { width: number; cores: number; dpr: number }): Quality {
  const mobile = width < 768;
  return { dpr: Math.min(dpr, mobile ? 1 : 1.5), points: mobile ? 3500 : 7000, ao: !mobile && cores >= 8, reflection: !mobile && cores >= 8, shadows: !mobile };
}
```

Run: `npm test`
Expected: all pass.

- [ ] **Step 5: Write failing data tests**

```ts
import { describe, it, expect } from "vitest";
import { SAMPLE_LEADS, WEBSITE_STATES, CITY_PINS, primaryCta } from "./data";

describe("sample data", () => {
  it("covers every website state and keeps six unique leads", () => {
    expect(SAMPLE_LEADS).toHaveLength(6);
    expect(new Set(SAMPLE_LEADS.map(l => l.id)).size).toBe(6);
    expect(new Set(SAMPLE_LEADS.map(l => l.websiteState))).toEqual(new Set(WEBSITE_STATES.map(s => s.value)));
    for (const l of SAMPLE_LEADS) {
      expect(l.score).toBeGreaterThanOrEqual(0);
      expect(l.score).toBeLessThanOrEqual(100);
      expect(Math.abs(l.lat)).toBeLessThanOrEqual(90);
      expect(Math.abs(l.lng)).toBeLessThanOrEqual(180);
    }
  });
  it("has valid city pins", () => {
    expect(CITY_PINS.length).toBeGreaterThanOrEqual(24);
    for (const c of CITY_PINS) expect(c.lat).toBeGreaterThanOrEqual(-90);
  });
});

describe("primaryCta", () => {
  it("sends signed-out visitors to signup", () => {
    expect(primaryCta(null)).toEqual({ href: "/signup", label: "Start free" });
  });
  it("sends signed-in visitors to the dashboard", () => {
    expect(primaryCta({ id: "u1" })).toEqual({ href: "/dashboard", label: "Open dashboard" });
  });
});
```

- [ ] **Step 6: Implement `data.ts`**

`WEBSITE_STATES` is the five values with the exact labels from the spec. `SAMPLE_LEADS` (all flagged in the UI as illustrative):

| id | name | category | city | lat/lng | state | score | stage |
|---|---|---|---|---|---|---|---|
| `eixample` | Clínica Dental Eixample | Dental clinic | Barcelona, ES | 41.39, 2.16 | NO_WEBSITE_LISTED | 82 | new |
| `forn` | Forn de Pa Sant Antoni | Bakery | Barcelona, ES | 41.38, 2.16 | NO_WEBSITE_LISTED | 74 | contacted |
| `lumen` | Lumen Studio | Photography | Lisbon, PT | 38.72, -9.14 | POSSIBLE_WEBSITE | 68 | interested |
| `atlas` | Atlas Auto Repair | Auto repair | Lagos, NG | 6.52, 3.38 | WEBSITE_INACCESSIBLE | 61 | follow_up |
| `norte` | Café Norte | Café | Mexico City, MX | 19.43, -99.13 | WEBSITE_FOUND | 44 | converted |
| `harbor` | Harbor Tailors | Tailor | Mumbai, IN | 19.07, 72.88 | UNKNOWN | 52 | new |

Each lead has `phone`, `reasons: string[]`, `checkedAt: "2 min ago"`, and `summary` (one sentence). `CITY_PINS` has 36 real city coordinates on six continents. `primaryCta` returns the two exact pairs above.

Run: `npm test`
Expected: all pass.

- [ ] **Step 7: Commit**

```bash
git add frontend/src/world/lib frontend/src/world/data.ts
git commit -m "Add tested world math, phases, quality, and sample data"
```

---

### Task 3: Static globe, engine mount, loader, and hero shell

**Files:**
- Create: `frontend/src/world/globe.js`
- Create: `frontend/src/world/scene.js`
- Create: `frontend/src/world/SignalRoom.tsx`
- Create: `frontend/src/world/signal-room.css`
- Create: `frontend/src/world/global.d.ts`
- Modify: `frontend/src/app/page.tsx` (replace entirely)
- Test: `frontend/scripts/smoke-landing.mjs` (hero checks only in this task)

**Interfaces:**
- Consumes: Task 1 core, Task 2 `detectQuality`, `SAMPLE_LEADS`, `CITY_PINS`.
- Produces:
  - `createGlobe({ renderer, scene, mask, quality, mobile }): { group, pins, setScan(lng), tick(dt, t), dispose() }`
  - `mountSignalRoom({ canvas, root, quality, onReady, onSelectLead }): { destroy(), setProgress(p), setPaused(v), get rotation(), get phase() }`
  - `window.__sr = { ready, rotation, phase, fps, setProgress }`

- [ ] **Step 1: Write the failing hero smoke check**

Create `frontend/scripts/smoke-landing.mjs`:

```js
import { chromium } from "playwright";
import assert from "node:assert/strict";
const BASE = process.env.BASE_URL || "http://127.0.0.1:3000";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
page.on("pageerror", e => errors.push(e.message));
await page.goto(BASE, { waitUntil: "networkidle" });
await page.waitForFunction(() => window.__sr?.ready === true, null, { timeout: 25000 });
assert.equal(await page.locator("h1").isVisible(), true);
assert.match(await page.locator("h1").innerText(), /left in the dark/i);
assert.equal(await page.locator("canvas").count(), 1);
await page.screenshot({ path: "artifacts/landing-hero.png" });
assert.deepEqual(errors, []);
await browser.close();
console.log("smoke: hero ok");
```

Run with a production server: `npm run build && npm run start -- --port 3000 &`, then `npm run test:e2e`.
Expected: FAIL (no `window.__sr`).

- [ ] **Step 2: Build the globe**

`globe.js` exports `createGlobe`. Constants: `RADIUS = 1.55`, points `quality.points`, copper `0xB26A3C`, amber `0xE9A94F`, obsidian material `MeshPhysicalMaterial({ color: 0x07080b, roughness: 0.24, metalness: 0.15, clearcoat: 0.8, clearcoatRoughness: 0.35 })`.

- Load `/world/land-mask.png` with `new Image()`; await `decode()`; draw into a 1024×512 canvas; pass `getImageData(...).data` to `sampleLandPoints`.
- Points: `BufferGeometry` with `Float32Array` positions from `sampleLandPoints`; `PointsMaterial({ color: 0xE9A94F, size: mobile ? 0.012 : 0.009, sizeAttenuation: true, transparent: true, opacity: 0.9, blending: AdditiveBlending, depthWrite: false })`.
- Add three copper rings (`TorusGeometry(RADIUS * 1.03, 0.004, 8, 160)`, rotations `0`, `±0.58` rad on X) and one axis (`CylinderGeometry(0.003, 0.003, RADIUS * 2.2)`).
- Add a soft fresnel rim: `ShaderMaterial` back-side sphere at `RADIUS * 1.01`, additive, amber tinted, opacity 0.18.
- Pins: for each `CITY_PINS` entry, a sphere `0.011` with `MeshBasicMaterial({ color: 0xE9A94F })`, position `latLngToVector3(lat, lng, RADIUS * 1.012)`, `userData.city`. Name six of them to sample leads where coordinates match Barcelona/Lisbon/Lagos/Mexico City/Mumbai; store `userData.leadId` for the six.
- Scan meridian: `PlaneGeometry(RADIUS * 1.05, RADIUS * 2.1)` with a custom additive shader (horizontal gaussian, amber, opacity 0.35, `side: DoubleSide`, `depthWrite: false`), rotated to face outward and parented to a `scanPivot` group. Rotating `scanPivot.rotation.y` sweeps it.
- `tick` rotates the globe `0.035 rad/s` when idle and breathes pin scale by `1 + sin(t*1.5 + i)*0.15`.
- `dispose` traverses and disposes geometries, materials, and the mask texture.

- [ ] **Step 3: Build the static scene**

`scene.js` mounts:

```js
const engine = new Engine({
  canvas, fov: 38, near: 0.1, far: 60, dpr: quality.dpr, background: 0x050608,
  shadows: quality.shadows,
  post: {
    ao: quality.ao ? { aoRadius: 0.9, intensity: 2.4, distanceFalloff: 0.8 } : false,
    bloom: { intensity: 0.75, luminanceThreshold: 0.6, luminanceSmoothing: 0.3, radius: 0.8 },
    vignette: { offset: 0.25, darkness: 0.8 }, noise: 0.06, ca: 0.0006, tone: "agx",
  },
});
```

- `scene.fog = new THREE.FogExp2(0x050608, 0.045)`; `scene.environment = studioEnvironment(renderer, { top: 0x1a1a22, bottom: 0x050506 })`; `scene.environmentIntensity = 0.22`.
- Key light `SpotLight(0xffe6c4, 45, 24, 0.5, 0.6, 1.4)` at `(4, 5, 5)`, shadow map 1024; cool fill `DirectionalLight(0x7d8cff, 0.35)`; rim `SpotLight(0xffb066, 22)` from `(-4, 2, -4)`.
- Floor: `CircleGeometry(24, 64)` at `y = -2.35`, `MeshStandardMaterial({ color: 0x020304, roughness: 0.18, metalness: 0.1 })`; planar reflection when `quality.reflection`.
- Globe group positioned `(0.55, 0.15, 0)` (`(0, 0.35, 0)` when mobile), added to scene.
- Dust: 700 additive points in a 12×6×12 box, slow drift.
- Camera `(0.2, 0.35, 6.0)` looking at `(0.2, 0.1, 0)`.
- `onReady` fires once after the first `engine.render(0)` and after the mask loads; set `window.__sr.ready = true`.
- Expose `window.__sr = { ready:false, rotation:0, phase:0, fps:0, setProgress }`; update `fps` from `window.__fps` each tick.

- [ ] **Step 4: Build the React shell**

`SignalRoom.tsx` is `"use client"`. It:

- Uses `useAuth()` for `user`; computes `primaryCta(user)`.
- Renders the loader (`Calibrating signal · <span>0</span>%`), nav, hero, dossier placeholder, all five sections with the exact copy from Task 5 (Task 5 adds sections 2–5; this task renders the hero and empty section placeholders), footer, pause button, and hint.
- In `useEffect`, detects `prefers-reduced-motion` and WebGL support; if unsupported, sets `data-mode="static"` and returns. Otherwise dynamic-imports `./scene` and mounts with `onReady` hiding the loader after 900 ms minimum and `onSelectLead` updating state.
- Cleanup calls `destroy()`, removes `window.__sr`, and restores body styles.
- Renders `<canvas id="sr-canvas" aria-hidden="true" />` plus `<div className="sr-poster" aria-hidden="true" />`.
- Adds `<noscript><style>{`.sr-loader{display:none}`}</style></noscript>`.

`global.d.ts` declares `window.__sr` with `ready`, `rotation`, `phase`, `fps`, `setProgress`.

- [ ] **Step 5: Style the hero**

`signal-room.css` root tokens from the spec, explicit reset under `.sr-root` (`box-sizing`, margins), `font-family: var(--sr-sans)`. Hero layout: nav fixed top with `Sign in` / `Start free`; `.sr-hero` `min-height: 112vh`, content grid 1.1fr / 0.9fr, headline `clamp(56px, 7.2vw, 124px)` Instrument Serif, italic amber phrase. Telemetry panel bottom-right with mono labels and hairline rules. Hint bottom-center. Primary button paper background/black text, 46px height, pill; ghost link with underline. Loader fixed full-screen, background `#050608`, wordmark + mono percentage, z-index 100; `.sr-root[data-ready="true"] .sr-loader { opacity: 0; pointer-events: none }`.

- [ ] **Step 6: Replace the page**

`src/app/page.tsx`:

```tsx
import { Instrument_Serif, Inter_Tight, JetBrains_Mono } from "next/font/google";
import { SignalRoom } from "@/world/SignalRoom";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "LeadHunter AI — Find the businesses the internet left in the dark",
  description: "Global business discovery from open data. Find businesses with no website listed, verify the evidence, score the lead, and run honest outreach.",
};

const serif = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--sr-serif", display: "swap" });
const sans = Inter_Tight({ subsets: ["latin"], variable: "--sr-sans", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--sr-mono", display: "swap" });

export default function Page() {
  return <div className={`${serif.variable} ${sans.variable} ${mono.variable}`}><SignalRoom /></div>;
}
```

- [ ] **Step 7: Verify**

Run: `npm run build`, start the server, then `npm run test:e2e`.
Expected: `smoke: hero ok`; screenshot shows the globe, headline, nav, telemetry, no console errors.

- [ ] **Step 8: Commit**

```bash
git add frontend/src/world frontend/src/app/page.tsx frontend/scripts/smoke-landing.mjs
git commit -m "Add Signal Room globe, engine mount, and hero"
```

---

### Task 4: Drag, hover, click, pause, and keyboard control

**Files:**
- Modify: `frontend/src/world/scene.js`
- Modify: `frontend/src/world/SignalRoom.tsx`
- Modify: `frontend/src/world/signal-room.css`
- Modify: `frontend/scripts/smoke-landing.mjs`

**Interfaces:**
- Consumes: Task 3 `mountSignalRoom`, `createGlobe`.
- Produces: `setPaused(boolean)`, `window.__sr.rotation`, `window.__sr.setPaused`, `onSelectLead(id: string)`.

- [ ] **Step 1: Extend the smoke test (failing)**

After the hero assertions, add:

```js
const r0 = await page.evaluate(() => window.__sr.rotation);
await page.mouse.move(760, 430);
await page.mouse.down();
await page.mouse.move(980, 430, { steps: 12 });
await page.mouse.up();
await page.waitForTimeout(700);
const r1 = await page.evaluate(() => window.__sr.rotation);
assert.ok(Math.abs(r1 - r0) > 0.05, "drag should rotate the globe");
await page.keyboard.press("ArrowRight");
await page.waitForTimeout(400);
const r2 = await page.evaluate(() => window.__sr.rotation);
assert.ok(Math.abs(r2 - r1) > 0.01, "arrow key should rotate the globe");
await page.locator(".sr-pause").click();
const f0 = await page.evaluate(() => window.__sr.fps);
await page.waitForTimeout(500);
const paused = await page.evaluate(() => window.__sr.paused);
assert.equal(paused, true);
await page.locator(".sr-pause").click();
```

Run: `npm run test:e2e`
Expected: FAIL (no rotation, no pause).

- [ ] **Step 2: Implement pointer interaction in `scene.js`**

- State: `yaw`, `yawTarget`, `pitch`, `dragging`, `lastX`, `lastY`, `velocity`, `hoverId`, `selectedId`.
- `pointerdown` on canvas: capture pointer, set dragging, record position.
- `pointermove`: if dragging, `yawTarget -= dx * 0.006`, `pitch = clamp(pitch + dy * 0.002, -0.35, 0.35)`; else raycast pins and set hover (cursor `data-cursor="open"`, label with business name via `root.querySelector("[data-pin-label]")`).
- `pointerup`: apply inertia `yawTarget += velocity * 6`, clamp velocity, release capture.
- `onTick`: `yaw = damp(yaw, yawTarget + idleDrift, 6, dt)`; apply to globe group; clamp pitch.
- Click on a pin (movement < 6 px) calls `onSelectLead(pin.userData.leadId)` and sets `root.dataset.selected`.
- Keyboard on canvas: ArrowLeft/Right change `yawTarget` by `±0.35` rad; Enter selects hovered pin; Space toggles pause.
- `setPaused(v)` sets `engine.paused = v` and `window.__sr.paused = v`; pause button label becomes `Resume motion` / `Pause motion`.
- Pause while hidden (`document.hidden`) is already handled by the engine.

- [ ] **Step 3: Add the HTML pin label, pause button, and focus styles**

A single fixed `.sr-pin-label` updated with `textContent` (business name + state) and positioned at `--x/--y`. Pause button bottom-right, 36px, mono, hairline border, `aria-pressed`. Canvas `tabIndex={0}`, `role="application"`, `aria-label="Interactive lead globe. Drag or use arrow keys to rotate."`. Focus ring amber.

- [ ] **Step 4: Verify**

Run: `npm run build`; restart; `npm run test:e2e`.
Expected: drag/arrow/pause assertions pass; no console errors.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/world frontend/scripts/smoke-landing.mjs
git commit -m "Add globe drag, pin picking, keyboard, and pause"
```

---

### Task 5: Scroll choreography and full page copy

**Files:**
- Modify: `frontend/src/world/scene.js`
- Modify: `frontend/src/world/SignalRoom.tsx`
- Modify: `frontend/src/world/signal-room.css`
- Modify: `frontend/scripts/smoke-landing.mjs`

**Interfaces:**
- Consumes: Task 4 scene state.
- Produces: `window.__sr.setProgress(p)`, `window.__sr.phase`, `root.dataset.phase`, five section anchors (`#scan`, `#evidence`, `#workflow`, `#assistant`, `#coverage`).

- [ ] **Step 1: Extend the smoke test (failing)**

```js
for (const [p, phase] of [[0.2, 1], [0.4, 2], [0.6, 3], [0.8, 4]]) {
  await page.evaluate(p => window.__sr.setProgress(p), p);
  await page.waitForTimeout(500);
  assert.equal(await page.evaluate(() => window.__sr.phase), phase, `phase at ${p}`);
  assert.equal(await page.evaluate(() => document.querySelector(".sr-root").dataset.phase), String(phase));
  await page.screenshot({ path: `artifacts/landing-${Math.round(p * 100)}.png` });
}
await page.setViewportSize({ width: 1100, height: 800 });
await page.evaluate(() => window.__sr.setProgress(0.4));
await page.waitForTimeout(500);
assert.equal(await page.evaluate(() => window.__sr.phase), 2);
```

Run: `npm run test:e2e`
Expected: FAIL (no `setProgress`).

- [ ] **Step 2: Implement the scroll driver and camera states**

- `progress = { target: 0, value: 0 }`; passive `scroll` listener sets `target = scrollY / max`; `resize` listener updates max and calls ScrollTrigger-free re-apply.
- `onTick`: `value += (target - value) * (1 - Math.exp(-5 * dt))`; call `applyProgress(value)`.
- `applyProgress(p)` sets `window.__sr.phase`, `root.dataset.phase`, and interpolates between camera keyframes:

```js
const CAM = [
  { p: 0.00, pos: [0.2, 0.35, 6.0], look: [0.2, 0.10, 0], globeX: 0.55, globeY: 0.15 },
  { p: 0.14, pos: [1.4, 0.80, 4.2], look: [0.3, 0.15, 0], globeX: 0.55, globeY: 0.15 },
  { p: 0.34, pos: [-1.8, 0.50, 4.6], look: [0.4, 0.10, 0], globeX: 0.75, globeY: 0.10 },
  { p: 0.54, pos: [0.0, 2.20, 4.9], look: [0.0, -0.30, 0], globeX: 0.15, globeY: 0.05 },
  { p: 0.76, pos: [0.0, 0.60, 6.4], look: [0.0, 0.10, 0], globeX: 0.00, globeY: 0.10 },
  { p: 1.00, pos: [0.0, 0.60, 6.4], look: [0.0, 0.10, 0], globeX: 0.00, globeY: 0.10 },
];
```

Interpolate position/look with `smoothstep` between the bracketing keys; damp the actual camera toward the computed values (lambda 5) so manual progress jumps ease.

- Scan: during phase 1, `scanAngle += dt * (0.9 + local * 2.2)`; otherwise hold at the active lead's longitude. `globe.setScan(scanAngle)`.
- Pipeline: `pipelineT = smoothstep(0, 0.4, phaseProgress(p))` when phase 3, else 0; tilt the globe group `rotation.x` toward `-0.45 * pipelineT`.
- `setProgress(p)`: clamp, set `target` and `value`, call `applyProgress(p)`, and `engine.render(0)` once.
- `window.__sr.rotation` reads `yaw`; `window.__sr.setProgress` is the function above.

- [ ] **Step 3: Add sections 2–5 with exact copy**

Render after the hero:

- **`#scan`** — kicker `01 — THE SCAN`; h2 `Every city has a shadow internet.`; lede “Directories show you who already paid to be found. LeadHunter starts from open map data and works the other way: what exists, what is missing, and what that gap is worth.”; facts: “Open data, not scraped HTML” / “OpenStreetMap first, Google Places optional. No provider terms are bypassed.”, “Every location, accounted for” / “Country, state, city, radius, or a custom list. Per-location progress is stored as the scan runs.”, “One business, one record” / “Deduplicated by provider ID, then phone or exact address. Never by name similarity alone.”
- **`#evidence`** — kicker `02 — THE EVIDENCE`; h2 `“No website listed” is not the same as “no website.”`; lede “We keep the difference. Every lead carries its website state, the evidence behind it, a confidence level, and the timestamp of the last check.”; five state rows with the exact labels and descriptions from the spec.
- **`#workflow`** — kicker `03 — THE WORK`; h2 `From a cold map to a conversation.`; lede “Score the lead, generate an honest first message, open WhatsApp or your dialer, log the touch, and set the next follow-up. One record — not a second spreadsheet.”; stage legend New / Contacted / Interested / Follow up / Converted with counts 1,932 / 418 / 126 / 64 / 18; feature list: notes & outreach history, follow-up reminders, bulk actions & injection-safe CSV/Excel exports, import that preserves leading zeros, clustered territory map, scoped AI assistant.
- **`#assistant`** — kicker `04 — THE ASSISTANT`; h2 `AI that reads your pipeline, not the internet.`; lede “Lead scoring, outreach drafts, website opportunity analysis, and a sales assistant scoped to your own CRM. If the model is unavailable, deterministic fallbacks keep the workspace usable.”; note “You review and send every message. No auto-spam.”
- **`#coverage`** — h2 `Pick a city. See what's missing.`; sub “Start with one neighbourhood or scan a country's largest cities. Filter to businesses without a listed site, verify the link, and export the shortlist when you're ready.”; CTAs.
- Footer: “Business data © OpenStreetMap contributors (ODbL). Sample data on this page is illustrative. 3D engine based on Dioramas (MIT). © 2026 LeadHunter AI.”

Sections use `.sr-section` with `min-height: 110vh`, max-width 1180px, 1px top hairlines, and a left-aligned editorial grid. Phase-specific UI is controlled by `.sr-root[data-phase="1"] ...` etc. Keep body copy max 62ch.

- [ ] **Step 4: Add scene-specific overlays**

Scan counters (`12,480` places, `1,932` no site listed) animate with a CSS counter? Use a simple `useEffect` interval in React driven by `phase === 1`, or leave static mono numbers. Keep static to avoid per-frame React updates.
Add a thin scroll progress rail on the right: 5 ticks, active tick follows `data-phase` via CSS.

- [ ] **Step 5: Verify**

Run: `npm run build`; restart; `npm run test:e2e`.
Expected: phases 1–4 asserted, four screenshots captured, resize assertion passes, no console errors.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/world frontend/scripts/smoke-landing.mjs
git commit -m "Add scroll choreography and full landing copy"
```

---

### Task 6: Dossier card, pipeline legend, and auth-aware CTAs

**Files:**
- Modify: `frontend/src/world/SignalRoom.tsx`
- Modify: `frontend/src/world/scene.js`
- Modify: `frontend/src/world/signal-room.css`
- Modify: `frontend/scripts/smoke-landing.mjs`

**Interfaces:**
- Consumes: `SAMPLE_LEADS`, `WEBSITE_STATES`, `primaryCta`, `onSelectLead`.
- Produces: `.sr-dossier[data-lead]`, `.sr-leader` SVG line, `[data-primary-cta]` href/label.

- [ ] **Step 1: Extend the smoke test (failing)**

```js
await page.evaluate(() => window.__sr.setProgress(0.4));
await page.waitForTimeout(600);
assert.equal(await page.locator(".sr-dossier").isVisible(), true);
assert.match(await page.locator(".sr-dossier").innerText(), /Clínica Dental Eixample/);
assert.match(await page.locator(".sr-dossier").innerText(), /NO WEBSITE LISTED/);
assert.match(await page.locator(".sr-dossier").innerText(), /SAMPLE SCAN · ILLUSTRATIVE DATA/);
assert.equal(await page.locator("[data-primary-cta]").first().getAttribute("href"), "/signup");
await page.locator(".sr-dossier [data-cursor]").first().click();
```

Run: `npm run test:e2e`
Expected: FAIL (no dossier).

- [ ] **Step 2: Render the dossier**

`SignalRoom` state `selectedId` (default `"eixample"`), `selected = SAMPLE_LEADS.find(...)`. Markup:

```tsx
<article className="sr-dossier" data-lead={selected.id} aria-live="polite">
  <header>
    <span className="sr-mono sr-badge">SAMPLE SCAN · ILLUSTRATIVE DATA</span>
    <span className="sr-mono sr-checked">CHECKED {selected.checkedAt.toUpperCase()}</span>
  </header>
  <h3>{selected.name}</h3>
  <p className="sr-dossier-meta">{selected.category} · {selected.city}</p>
  <dl>
    <div><dt>PHONE</dt><dd>{selected.phone}</dd></div>
    <div><dt>WEBSITE</dt><dd data-state={selected.websiteState}>{labelFor(selected.websiteState)}</dd></div>
    <div><dt>SCORE</dt><dd>{selected.score}<span>/100</span></dd></div>
  </dl>
  <ul>{selected.reasons.map(r => <li key={r}>{r}</li>)}</ul>
  <Link href="/signup">Run a website check <ArrowUpRight /></Link>
</article>
```

- [ ] **Step 3: Anchor it to the pin**

In `scene.js`, each tick project the selected lead's pin world position with `vector.project(camera)`; convert to screen pixels; set `root.style.setProperty("--dossier-x", `${x + 36}px`)` and `--dossier-y`. Clamp x to `viewport - 370`, y to `80..viewport - 320`; hide (`root.dataset.dossier = "hidden"`) when the pin is behind the camera or outside the viewport. Update the leader SVG `x1/y1/x2/y2` refs via `root.querySelector(".sr-leader line")`. On mobile (<768px), skip anchoring and let CSS pin the card to the bottom.

Default the selected lead to the Barcelona pin at `phase 2`; over time the scan parks on `eixample`.

- [ ] **Step 4: Style and pipeline legend**

Dossier: 340px wide, black glass panel `rgba(8,9,12,.82)`, hairline, backdrop blur 18px, 8px radius (not generic rounded cards), 22px padding, mono micro-labels, serif h3 28px, score 40px. State color map: `NO_WEBSITE_LISTED` amber, `WEBSITE_FOUND` cyan, `POSSIBLE_WEBSITE` violet, `WEBSITE_INACCESSIBLE` red-orange `#D06B4E`, `UNKNOWN` muted. Show only when `data-phase="2"` (desktop) or `data-phase="2"` bottom-sheet (mobile).

Pipeline legend: fixed left-bottom during phase 3, five rows with a 1px rail and counts; fade/slide in via CSS transition on `data-phase`.

Auth CTA: both nav and final CTA read `primaryCta(user)`; add `data-primary-cta`. Signed-in label “Open dashboard”.

- [ ] **Step 5: Verify**

Run: `npm run build`; restart; `npm run test:e2e`.
Expected: dossier assertions pass; clicking the dossier CTA does not throw; CTA href is `/signup` signed out.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/world frontend/scripts/smoke-landing.mjs
git commit -m "Add anchored dossier, pipeline legend, and auth-aware CTAs"
```

---

### Task 7: Poster, reduced motion, mobile, no-JS, and performance

**Files:**
- Create: `frontend/scripts/make-poster.mjs`
- Create: `frontend/public/world/poster.webp` (generated)
- Modify: `frontend/src/world/SignalRoom.tsx`
- Modify: `frontend/src/world/scene.js`
- Modify: `frontend/src/world/signal-room.css`
- Modify: `frontend/scripts/smoke-landing.mjs`

**Interfaces:**
- Consumes: Task 6 rendered page.
- Produces: `.sr-poster`, `data-mode="static"`, `data-motion="paused"`, mobile bottom-sheet dossier, `<noscript>` fallback.

- [ ] **Step 1: Make the poster**

`scripts/make-poster.mjs` reads `artifacts/landing-hero.png`, resizes to 1600×1000 with `sharp(...).webp({ quality: 82 })`, writes `public/world/poster.webp`, and asserts the file is under 220 KB. Run `npm run build && npm run start -- --port 3000 &`, `npm run test:e2e` to regenerate the hero screenshot, then `node scripts/make-poster.mjs`.

- [ ] **Step 2: Extend the smoke test (failing)**

```js
// Reduced motion
const rm = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
const rmPage = await rm.newPage();
await rmPage.goto(BASE, { waitUntil: "networkidle" });
assert.equal(await rmPage.locator(".sr-poster").isVisible(), true);
assert.equal(await rmPage.locator("canvas").isVisible().catch(() => false), false);
assert.match(await rmPage.locator("h1").innerText(), /left in the dark/i);
assert.equal(await rmPage.locator("[data-primary-cta]").first().getAttribute("href"), "/signup");
await rm.close();

// Mobile
const m = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const mp = await m.newPage();
await mp.goto(BASE, { waitUntil: "networkidle" });
await mp.waitForFunction(() => window.__sr?.ready === true, null, { timeout: 25000 });
const overflow = await mp.evaluate(() => document.documentElement.scrollWidth - innerWidth);
assert.ok(overflow <= 1, `horizontal overflow ${overflow}px`);
await mp.evaluate(() => window.__sr.setProgress(0.4));
await mp.waitForTimeout(600);
assert.equal(await mp.locator(".sr-dossier").isVisible(), true);
await mp.screenshot({ path: "artifacts/landing-mobile.png", fullPage: false });
await m.close();

// No JS
const nojs = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1440, height: 900 } });
const np = await nojs.newPage();
await np.goto(BASE, { waitUntil: "domcontentloaded" });
assert.match(await np.locator("h1").innerText(), /left in the dark/i);
assert.equal(await np.locator("[data-primary-cta]").first().getAttribute("href"), "/signup");
assert.equal(await np.locator("text=Start free").first().isVisible(), true);
await nojs.close();
```

Run: `npm run test:e2e`
Expected: FAIL (no poster/static mode, mobile overflow, no-JS loader).

- [ ] **Step 3: Implement fallbacks**

In `SignalRoom`:
- Compute `reduced = matchMedia("(prefers-reduced-motion: reduce)").matches` and `webgl = (() => { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); })()` inside the effect.
- If reduced or no WebGL: set `data-mode="static"`, do not import scene, set `data-ready="true"`, hide loader after 300 ms; show poster.
- Add the pause button only in 3D mode. Pause sets `data-motion="paused"` (CSS stops the poster's slow zoom) and calls `scene.setPaused(true)`.
- `<noscript>` hides `.sr-loader`, shows `.sr-poster`, and displays a static line: “This experience is interactive with JavaScript enabled. All product information below.”
- Poster: `.sr-poster { position: fixed; inset: 0; background: url("/world/poster.webp") center/cover no-repeat #050608; }`, visible under the canvas; in static mode the canvas is `display:none`.

- [ ] **Step 4: Mobile pass**

At `max-width: 767px`: hero grid one column, headline `clamp(44px, 12vw, 64px)`, telemetry collapsed to two rows, nav links hidden except “Start free”, hint replaced by `DRAG TO ROTATE · SCROLL` (tap equivalent), dossier fixed bottom with `left:12px; right:12px; bottom:12px; max-height:44vh; overflow:auto`, pipeline legend above the card or hidden during phase 3 if it overlaps, sections `padding: 20vh 20px`, no horizontal overflow. Globe positioned `(0, 0.35, 0)` and camera z `6.8`.

- [ ] **Step 5: Accessibility pass**

Skip link `.sr-skip`; visible focus ring `outline: 2px solid var(--sr-amber); outline-offset: 3px`; dossier `aria-live="polite"`; canvas `role="application"` and label; pause `aria-pressed`; all section headings in order; `prefers-reduced-motion` disables CSS transitions; confirm text contrast with the amber/ink values.

- [ ] **Step 6: Verify**

Run: `npm run build`; restart; `npm run test:e2e`.
Expected: reduced-motion, mobile, no-JS assertions pass; mobile screenshot clean; hero poster exists.

- [ ] **Step 7: Commit**

```bash
git add frontend/scripts frontend/public/world/poster.webp frontend/src/world
git commit -m "Add poster, reduced-motion, mobile, and no-JS fallbacks"
```

---

### Task 8: Final QA, lifecycle test, docs, and full verification

**Files:**
- Modify: `frontend/scripts/smoke-landing.mjs`
- Modify: `README.md`
- Modify: `docs/superpowers/specs/2026-12-03-leadhunter-signal-room.md` (status → implemented)

**Interfaces:**
- Consumes: all previous tasks.
- Produces: passing full suite, final screenshots, documented landing behavior.

- [ ] **Step 1: Add lifecycle and auth checks to the smoke test**

```js
// Landing → login → landing recreates the canvas
await page.goto(BASE, { waitUntil: "networkidle" });
await page.waitForFunction(() => window.__sr?.ready === true, null, { timeout: 25000 });
await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
await page.goto(BASE, { waitUntil: "networkidle" });
await page.waitForFunction(() => window.__sr?.ready === true, null, { timeout: 25000 });
assert.equal(await page.locator("canvas").count(), 1);
assert.deepEqual(errors, []);
```

Also assert `window.__sr.fps` is a number > 0 after 1.5 s (report it; do not fail on slow CI).

- [ ] **Step 2: Run the full verification**

```bash
cd frontend && npm test && npm run build
npm run start -- --port 3000 &
BASE_URL=http://127.0.0.1:3000 npm run test:e2e
cd ../backend && uv run pytest -q
```

Expected: unit tests pass, build passes, Playwright prints “smoke: all checks ok” and writes six desktop screenshots plus mobile, backend 18 tests pass.

- [ ] **Step 3: Review screenshots as an art director**

Inspect `frontend/artifacts/landing-hero.png`, `landing-20/40/60/80.png`, and `landing-mobile.png` with the spec’s quality bar: poster-worthy hero, legible type over the scene, no overlapping card, no clipped headline, no flat grey globe, amber signal points visible, copper rings reading as metal. Fix anything that fails before committing; re-run the smoke script.

- [ ] **Step 4: Update README**

Add a “Landing experience” subsection: what it is, the `/world/land-mask.png` bake command, the fallbacks (reduced motion, no WebGL, no JS), and the Dioramas attribution pointer. Do not change app setup instructions.

- [ ] **Step 5: Mark the spec implemented**

Change the spec header to `**Status:** implemented` and add a line: `**Implementation plan:** docs/superpowers/plans/2026-12-03-leadhunter-signal-room.md`.

- [ ] **Step 6: Commit**

```bash
git add frontend/scripts/smoke-landing.mjs README.md docs/superpowers/specs/2026-12-03-leadhunter-signal-room.md
git commit -m "Finish Signal Room landing QA and docs"
```

---

## Self-Review

- **Spec coverage:** concept/globe (Task 3), signature drag (Task 4), five scroll acts + copy (Task 5), dossier/evidence/pipeline (Task 6), fallbacks/accessibility/performance (Task 7), QA/lifecycle/attribution (Task 8), land mask/deps (Task 1), tested logic/data (Task 2). Auth-aware CTA (Tasks 2 + 6). No backend work, as scoped.
- **Deviation noted:** the spec named GSAP/Lenis for scrolling; the plan uses a custom damped scroll driver (one value, one timeline) to eliminate ScrollTrigger/Lenis lifecycle leaks on client-side route changes. The behavior and percentages are unchanged. Framer Motion is already a project dependency and is not used for per-frame scene updates.
- **Volumetric detail:** the spec’s volumetric spotlight is implemented as an additive meridian plane plus bloom to protect the frame budget; this is a rendering technique change, not a visible one.
- **Type consistency:** `prog` names, `mountSignalRoom`/`createGlobe` signatures, `window.__sr` fields, and `primaryCta` return shape are used identically across tasks.
- **Review Focus tests:** lifecycle (Task 8), reduced/no-JS (Task 7), mobile overflow (Task 7), rapid progress + resize (Task 5), auth CTA (Tasks 2 + 6).
