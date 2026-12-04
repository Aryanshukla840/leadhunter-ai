# Instrument Deck Redesign — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restyle every existing LeadHunter AI surface into the "Instrument Deck" visual language without changing one handler, query, prop signature, route, or enum value.

**Architecture:** Three layers of change, in dependency order. (1) Tokens and CSS primitives in `globals.css` — the Tailwind v4 `@theme` colour scale is *remapped*, so hundreds of existing `text-slate-*` / `text-amber-*` utilities land on-palette without touching call sites. (2) A rebuild of the shared UI primitives and the app shell, which every page composes. (3) A page-by-page visual pass for layout, hierarchy, and region composition. A vitest suite pins the palette and the frozen functional contracts so the sweep cannot silently break behaviour.

**Tech Stack:** Next.js 16.5, React 19, Tailwind CSS 4 (`@theme` tokens), `next/font/google`, lucide-react, framer-motion (entry/reveal only), recharts, Leaflet. Tests: vitest (node env, `node:fs` source assertions) + Playwright smoke on public routes.

**Spec:** `docs/superpowers/specs/2026-12-04-instrument-deck-redesign-design.md`

## Global Constraints

- **No new runtime dependencies.** `framer-motion`, `three`, `recharts`, `lucide-react`, `leaflet` are already installed. Do not add packages.
- **Functional lock.** Never change a handler body, API path, query key, payload key, enum `value`, state shape, effect, dependency array, prop name, callback signature, route string, `aria-label`, `maxLength`, or conditional-render predicate. Only `className`, CSS, tokens, and presentational wrapper elements.
- **Prop APIs are frozen** for: `Card`, `CardHeader`, `Button`, `Badge`, `WebsiteBadge`, `StatusBadge`, `ScorePill`, `EmptyState`, `Skeleton`, `TableSkeleton`, `Spinner`, `Modal`, `Tabs`, `Toggle`, `SearchSelect`, `Pagination`, `ScoreRing`, `LeadTable`, `LeadAvatar`, `LeadNotes`, `LeadFollowups`, `OutreachPanel`, `ConceptPanel`, `LeadMap`.
- **Tokens live in `globals.css`.** `src/lib/theme.ts` and `src/lib/design-system.ts` are untouched uncommitted owner work; do not import, edit, or delete them.
- Palette: void `#04060a`, bg `#06090f`, surface-1 `#0a0f18`, surface-2 `#0d141f`, surface-3 `#121b28`, text `#eef4fb`, muted `#8fa1b8`, faint `#5b6b80`, azure `#4c8dff`, cyan `#38e1ff`, violet `#8b7bff`, amber `#e9a94f`, lime `#9fe870`, rose `#ff6b81`.
- **Amber means opportunity or attention only.** Never decorative.
- Fonts: Space Grotesk (display), Inter (body), JetBrains Mono (telemetry). Landing keeps Instrument Serif.
- Motion: 240–320 ms entry, 140–180 ms hover, no looping motion in data surfaces, `prefers-reduced-motion` disables all non-essential motion.
- **Motion implementation: CSS, not framer-motion.** `framer-motion` is installed but not currently imported by any app component. Entry/hover motion is expressed as CSS classes (`.reveal`, `.float-in`, transitions) so it works before hydration and needs no client boundary. Do not add `"use client"` to a page just for animation, and do not introduce an animation library.
- Radius: panels 18px, inputs/buttons 11px, chips 999px. Hairlines are 1px at `rgba(148,180,220,0.10)`.
- Preserve breakpoints; verify at 390, 768, 1280, 1440.

## Review Focus

Five conditions the spec implies but no unit test exercises. Each has a pinning step in the task that owns the code.

1. **390 px viewport.** The redesign must not add horizontal *page* scroll anywhere; only tables keep intentional in-container scroll. Pinned in Task 20 (Playwright overflow assertion) and Task 8 (table wrapper stays `overflow-x-auto` around a `min-w` table, never the page).
2. **Keyboard-only traversal of the shell.** New motion/overlay layers must not trap focus or sit above clickable elements. Pinned in Task 5 (no element with `pointer-events-auto` above a control; overlay scrims keep `onClick` close and stay `aria-hidden`).
3. **`prefers-reduced-motion: reduce`.** No reveal may leave an element offset, transparent, or invisible. Pinned in Task 2 (the reduced-motion block must set `animation: none` and reset `opacity`/`transform` on every entry class) and asserted in Task 1's `motion.test.ts`.
4. **Sparse leads.** A lead with `null` phone, `null` website, `null` score, or empty category must render an empty cell or em-dash — never `undefined`, and never collapse the row. Pinned in Task 8 (LeadTable cell contract) and Task 9 (detail header).
5. **Long real data.** A 60-character business name, a 200-row list, and a 5000-character note must not push row height or let the sticky header overlap content. Pinned in Task 4 (truncation classes) and Task 8 (row height floor).

---

### Task 1: Design-system invariant tests

Write the guardrails first. These tests fail against today's code (legacy palette) and must keep passing for the rest of the plan. `contracts.test.ts` passes on day one and is the tripwire that proves nothing functional moved.

**Files:**
- Create: `frontend/src/design/tokens.test.ts`
- Create: `frontend/src/design/palette.test.ts`
- Create: `frontend/src/design/contracts.test.ts`
- Create: `frontend/src/design/motion.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces: the invariant suite run as `npx vitest run src/design`. Every later task ends by running it.

- [ ] **Step 1: Write `tokens.test.ts`**

```ts
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// vitest runs this in a Node ESM context. Use import.meta.dirname, not __dirname.
const css = readFileSync(resolve(import.meta.dirname, "../app/globals.css"), "utf8");

const REQUIRED_TOKENS: Record<string, string> = {
  "--color-void": "#04060a",
  "--color-abyss": "#06090f",
  "--color-panel": "#0a0f18",
  "--color-raised": "#0d141f",
  "--color-overlay": "#121b28",
  "--color-chalk": "#eef4fb",
  "--color-mist": "#8fa1b8",
  "--color-whisper": "#5b6b80",
  "--color-azure": "#4c8dff",
  "--color-cyan-signal": "#38e1ff",
  "--color-violet-signal": "#8b7bff",
  "--color-amber-signal": "#e9a94f",
  "--color-lime-signal": "#9fe870",
  "--color-rose-signal": "#ff6b81",
};

describe("instrument deck tokens", () => {
  it("declares every palette token with the spec value", () => {
    for (const [name, value] of Object.entries(REQUIRED_TOKENS)) {
      expect(css, `${name} missing`).toContain(`${name}: ${value}`);
    }
  });

  it("remaps the slate scale onto the instrument palette", () => {
    expect(css).toMatch(/--color-slate-400:\s*#8fa1b8/);
    expect(css).toMatch(/--color-slate-500:\s*#6e8098/);
    expect(css).toMatch(/--color-slate-600:\s*#55677d/);
  });

  it("defines the three type families and tabular numerals", () => {
    expect(css).toContain("--font-display:");
    expect(css).toContain("--font-mono:");
    expect(css).toContain("font-variant-numeric: tabular-nums");
  });

  it("keeps exactly one ambient radial on the body", () => {
    const body = css.slice(css.indexOf("body {"), css.indexOf("::selection"));
    expect((body.match(/radial-gradient/g) ?? []).length).toBe(1);
  });
});
```

- [ ] **Step 2: Write `palette.test.ts`**

```ts
import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.(tsx?|css)$/.test(entry)) out.push(full);
  }
  return out;
}

const LEGACY = ["#7c66ff", "#7058ff", "#5a41f0", "#8a76ff", "#6b52f5", "#b6f24a"];
const SCANNED = [
  join(ROOT, "app"),
  join(ROOT, "components"),
  join(ROOT, "lib/utils.ts"),
];

describe("palette hygiene", () => {
  it("removes every legacy violet/lime literal from product surfaces", () => {
    const offenders: string[] = [];
    for (const target of SCANNED) {
      const files = statSync(target).isDirectory() ? walk(target) : [target];
      for (const file of files) {
        const source = readFileSync(file, "utf8");
        for (const hex of LEGACY) {
          if (source.toLowerCase().includes(hex)) offenders.push(`${file} → ${hex}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it("does not use off-palette indigo or fuchsia utilities", () => {
    const offenders: string[] = [];
    for (const target of SCANNED) {
      const files = statSync(target).isDirectory() ? walk(target) : [target];
      for (const file of files) {
        const source = readFileSync(file, "utf8");
        if (/\b(?:text|bg|border|ring|from|to|via)-(?:indigo|fuchsia|pink|purple)-/.test(source)) {
          offenders.push(file);
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it("scopes the amber signal to attention and opportunity", () => {
    const utils = readFileSync(join(ROOT, "lib/utils.ts"), "utf8");
    // amber is the mid-score band and the no-website opportunity signal
    expect(utils).toMatch(/score >= 50[\s\S]{0,160}amber/);
    expect(utils).toMatch(/NO_WEBSITE_LISTED[\s\S]{0,160}amber/);
  });
});
```

The "saved is no longer amber" rule is verified by grep in Task 9, Step 2 — it is too positional to assert reliably from source text.

- [ ] **Step 3: Write `contracts.test.ts`**

This is the tripwire. Each entry names a file and substrings that must survive the entire redesign.

```ts
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const read = (p: string) => readFileSync(resolve(ROOT, p), "utf8");

const CONTRACTS: Array<{ file: string; must: string[] }> = [
  {
    file: "app/(app)/discover/page.tsx",
    must: [
      'mode:', 'provider:', 'country_code:', 'state:', 'city:',
      'cities:', 'category:', 'keyword:', 'radius_km:',
      'results_per_page:', 'verify_websites:', 'limit_cities:',
      'website_filter:', 'phone_required:', 'business_status:',
      'min_rating:', 'min_reviews:', 'google_places_acknowledged:',
      '/geo/resolve', '/saved-searches', 'maxLength={160}',
      '"overpass"', '"google_places"', '"multi_city"',
    ],
  },
  {
    file: "app/(app)/leads/page.tsx",
    must: [
      'website_status', 'min_score', 'country_code', 'category_key',
      'page_size: 25', 'page_size: 200', 'lead_ids',
      '/leads/bulk', '/export/leads', 'FormData', 'append("file"',
      'accept=".csv,.xlsx,.xls"',
    ],
  },
  {
    file: "app/(app)/leads/[id]/page.tsx",
    must: [
      'key: "overview"', 'key: "ai"', 'key: "outreach"',
      'key: "activity"', 'key: "website"', 'second_stage=true',
    ],
  },
  {
    file: "app/(app)/searches/[id]/page.tsx",
    must: [
      'refreshInterval', '2500', 'page_size: 25', 'lead_ids',
      'setPage(1)', '350',
    ],
  },
  {
    file: "app/(app)/map/page.tsx",
    must: ['has_coords', 'has_phone', 'page_size: 200', 'sort: "score_desc"'],
  },
  {
    file: "components/leads/LeadTable.tsx",
    must: ['export function LeadAvatar', 'new Set(selected)', 'overflow-x-auto'],
  },
  {
    file: "components/map/LeadMap.tsx",
    must: ['markerClusterGroup', 'maxClusterRadius: 48', 'escapeHtml', 'fitBounds'],
  },
  {
    file: "components/charts/Charts.tsx",
    must: ['export const CHART_COLORS', 'ResponsiveContainer'],
  },
  {
    file: "lib/utils.ts",
    must: [
      'NO_WEBSITE_LISTED', 'WEBSITE_FOUND', 'POSSIBLE_WEBSITE',
      'WEBSITE_INACCESSIBLE', 'UNKNOWN', 'not_interested', 'converted',
      'follow_up',
    ],
  },
];

describe("frozen functional contracts", () => {
  for (const { file, must } of CONTRACTS) {
    it(`preserves ${file}`, () => {
      const source = read(file);
      for (const token of must) {
        expect(source, `${file} lost ${token}`).toContain(token);
      }
    });
  }

  it("keeps the landing globe client boundary intact", () => {
    expect(read("components/map/LeadMapClient.tsx")).toContain("ssr: false");
  });
});
```

- [ ] **Step 4: Write `motion.test.ts`**

```ts
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// vitest runs this in a Node ESM context. Use import.meta.dirname, not __dirname.
const css = readFileSync(resolve(import.meta.dirname, "../app/globals.css"), "utf8");

describe("reduced motion", () => {
  it("declares a reduced-motion block", () => {
    expect(css).toContain("prefers-reduced-motion: reduce");
  });

  it("neutralises every entry class in that block", () => {
    const start = css.indexOf("prefers-reduced-motion: reduce");
    const block = css.slice(start, start + 800);
    for (const cls of [".float-in", ".reveal", ".skeleton::after"]) {
      expect(block, `${cls} not neutralised`).toContain(cls);
    }
    expect(block).toContain("animation: none");
    expect(block).toContain("opacity: 1");
    expect(block).toContain("transform: none");
  });
});
```

- [ ] **Step 5: Run the suite and record the RED baseline**

Run: `cd frontend && npx vitest run src/design`
Expected: `tokens.test.ts` and `palette.test.ts` FAIL (legacy tokens/hex), `contracts.test.ts` PASSES 9/9 + 1, `motion.test.ts` FAILS (no reduced-motion block). Record the exact failure counts — Task 20 compares against them.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/design
git commit -m "test: add instrument deck palette and contract invariants"
```

---

### Task 2: Tokens, fonts, base layer, primitive CSS

The remapping in this task is what makes the sweep tractable: overriding `--color-slate-*` and the status hues in `@theme` re-colours every existing utility call site at once.

**Files:**
- Modify: `frontend/src/app/globals.css` (whole `@theme` block, `:root`, `body`, `::selection`, scrollbars, `.panel*`, `.btn*`, `.field*`, `.chip`, `.label-kicker`, `.data-table`, `.nav-item*`, `.grid-bg`, `.gradient-text`, Leaflet rules, keyframes, add reduced-motion block)
- Modify: `frontend/src/app/layout.tsx`

**Interfaces:**
- Consumes: nothing.
- Produces: CSS variables `--bg --panel --panel-solid --line --line-strong --text --muted --faint --azure --cyan --violet --amber --lime --rose`; Tailwind utilities `bg-void bg-abyss bg-panel bg-raised bg-overlay text-chalk text-mist text-whisper text-azure text-cyan-signal text-amber-signal text-lime-signal text-rose-signal`; classes `.panel .panel-flat .btn* .field .field-label .chip .label-kicker .data-table .nav-item .nav-item-active .grid-bg .gradient-text .reveal .float-in`; font utilities `font-display font-sans font-mono`. Later tasks reference only these names.

- [ ] **Step 1: Replace the `@theme` block**

Delete the unused `--color-ink-*`, `--color-accent-*`, `--color-cyan-glow` and `--color-lime-glow` declarations (verified: no `bg-ink-*` / `text-ink-*` / `accent-*` utility is used anywhere in `src`) and replace the block with:

```css
@theme {
  /* surfaces */
  --color-void: #04060a;
  --color-abyss: #06090f;
  --color-panel: #0a0f18;
  --color-raised: #0d141f;
  --color-overlay: #121b28;
  /* type */
  --color-chalk: #eef4fb;
  --color-mist: #8fa1b8;
  --color-whisper: #5b6b80;
  /* signals */
  --color-azure: #4c8dff;
  --color-cyan-signal: #38e1ff;
  --color-violet-signal: #8b7bff;
  --color-amber-signal: #e9a94f;
  --color-lime-signal: #9fe870;
  --color-rose-signal: #ff6b81;

  /* Remap the neutral scale so existing text-slate-* lands on the deck. */
  --color-slate-50: #f4f8fd;
  --color-slate-100: #e8eef7;
  --color-slate-200: #cfdae8;
  --color-slate-300: #adbbd0;
  --color-slate-400: #8fa1b8;
  --color-slate-500: #6e8098;
  --color-slate-600: #55677d;
  --color-slate-700: #3c4c60;
  --color-slate-800: #263445;
  --color-slate-900: #17202d;
  --color-slate-950: #0b1119;

  /* Remap status hues to the semantic map. Keys are unchanged. */
  --color-amber-300: #f0bf7c;
  --color-amber-400: #e9a94f;
  --color-cyan-300: #7deaff;
  --color-cyan-400: #38e1ff;
  --color-lime-300: #bdf39a;
  --color-lime-400: #9fe870;
  --color-rose-300: #ff9aa9;
  --color-rose-400: #ff6b81;
  --color-emerald-300: #7de0a8;
  --color-emerald-400: #4cd488;
  --color-sky-300: #8fc0ff;
  --color-sky-400: #4c8dff;
  --color-violet-300: #b3a8ff;
  --color-violet-400: #8b7bff;

  --font-display: var(--font-space-grotesk), ui-sans-serif, system-ui, sans-serif;
  --font-sans: var(--font-inter), ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
  --font-mono: var(--font-jetbrains), ui-monospace, SFMono-Regular, "SF Mono", Menlo, monospace;
}
```

- [ ] **Step 2: Replace `:root`, `body`, selection, scrollbar**

```css
:root {
  color-scheme: dark;
  --bg: #06090f;
  --panel: rgba(10, 15, 24, 0.78);
  --panel-solid: #0a0f18;
  --line: rgba(148, 180, 220, 0.10);
  --line-strong: rgba(160, 200, 255, 0.20);
  --text: #eef4fb;
  --muted: #8fa1b8;
  --faint: #5b6b80;
  --azure: #4c8dff;
  --cyan: #38e1ff;
  --violet: #8b7bff;
  --amber: #e9a94f;
  --lime: #9fe870;
  --rose: #ff6b81;
}

body {
  min-height: 100dvh;
  background:
    radial-gradient(1200px 620px at 74% -12%, rgba(76, 141, 255, 0.11), transparent 64%),
    var(--bg);
  color: var(--text);
  font-family: var(--font-sans);
  font-variant-numeric: tabular-nums;
  -webkit-font-smoothing: antialiased;
  text-rendering: optimizeLegibility;
}

::selection { background: rgba(76, 141, 255, 0.35); }
::-webkit-scrollbar { width: 10px; height: 10px; }
::-webkit-scrollbar-thumb { background: #1c2738; border-radius: 999px; border: 2px solid var(--bg); }
::-webkit-scrollbar-track { background: transparent; }

h1, h2, h3, .font-display { font-family: var(--font-display); letter-spacing: -0.02em; }
```

- [ ] **Step 3: Rewrite `.panel`, `.panel-flat`, `.btn*`, `.field*`, `.chip`, `.label-kicker`, `.data-table`, `.nav-item`, `.grid-bg`, `.gradient-text`**

Values to use, maintaining every existing selector so no call site breaks:

```css
.panel {
  background: linear-gradient(180deg, rgba(18, 27, 40, 0.82), rgba(10, 15, 24, 0.76));
  border: 1px solid var(--line);
  border-radius: 18px;
  box-shadow: 0 1px 0 rgba(190, 215, 255, 0.06) inset, 0 24px 60px -38px rgba(0, 0, 0, 0.95);
}
.panel-flat { background: rgba(13, 20, 31, 0.72); border: 1px solid var(--line); border-radius: 16px; }

.btn-primary {
  background: linear-gradient(180deg, #5d99ff, #2f74f0);
  color: #f7fbff;
  border-color: rgba(160, 200, 255, 0.28);
  box-shadow: 0 1px 0 rgba(255, 255, 255, 0.24) inset, 0 12px 32px -14px rgba(47, 116, 240, 0.85);
}
.btn-primary:hover { filter: brightness(1.07); transform: translateY(-1px); }
.btn-primary:active { transform: scale(0.985); }
.btn-secondary { background: rgba(160, 200, 255, 0.06); color: #dbe6f5; border-color: var(--line-strong); }
.btn-secondary:hover { background: rgba(160, 200, 255, 0.12); border-color: rgba(160, 200, 255, 0.30); }
.btn-danger { background: rgba(255, 107, 129, 0.12); color: #ffb3bf; border-color: rgba(255, 107, 129, 0.30); }
.btn:focus-visible, .field:focus-visible, .nav-item:focus-visible {
  outline: 2px solid rgba(56, 225, 255, 0.55);
  outline-offset: 2px;
}

.field {
  width: 100%;
  border-radius: 11px;
  border: 1px solid var(--line-strong);
  background: rgba(13, 20, 31, 0.9);
  padding: 0.55rem 0.75rem;
  font-size: 0.8125rem;
  line-height: 1.4;
  color: var(--text);
  outline: none;
  transition: border-color 150ms ease, box-shadow 150ms ease;
}
.field::placeholder { color: var(--faint); }
.field:focus { border-color: rgba(56, 225, 255, 0.55); box-shadow: 0 0 0 3px rgba(56, 225, 255, 0.12); }

.label-kicker {
  font-family: var(--font-mono);
  font-size: 0.625rem;
  font-weight: 600;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--faint);
}

.data-table th {
  position: sticky; top: 0; z-index: 5;
  background: #0a0f18;
  color: var(--faint);
  font-family: var(--font-mono);
  font-size: 0.625rem;
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  text-align: left;
  padding: 0.7rem 0.9rem;
  border-bottom: 1px solid var(--line-strong);
  white-space: nowrap;
}
.data-table td { padding: 0.72rem 0.9rem; border-bottom: 1px solid rgba(148, 180, 220, 0.06); vertical-align: middle; }
.data-table tbody tr { transition: background 140ms ease; }
.data-table tbody tr:hover { background: rgba(76, 141, 255, 0.06); }
.data-table tbody tr[data-selected="true"] { background: rgba(76, 141, 255, 0.09); }

.nav-item { display: flex; align-items: center; gap: 0.65rem; border-radius: 10px; padding: 0.52rem 0.7rem; font-size: 0.8125rem; font-weight: 500; color: #93a4bb; transition: color 150ms ease, background 150ms ease; border: 1px solid transparent; }
.nav-item:hover { color: #eef4fb; background: rgba(160, 200, 255, 0.06); }
.nav-item-active {
  color: #f2f8ff;
  background: linear-gradient(90deg, rgba(76, 141, 255, 0.18), rgba(56, 225, 255, 0.05));
  border-color: rgba(76, 141, 255, 0.28);
  box-shadow: 0 1px 0 rgba(190, 215, 255, 0.08) inset;
}

.grid-bg {
  background-image:
    linear-gradient(rgba(148, 180, 220, 0.05) 1px, transparent 1px),
    linear-gradient(90deg, rgba(148, 180, 220, 0.05) 1px, transparent 1px);
  background-size: 44px 44px;
}
.gradient-text {
  background: linear-gradient(92deg, #ffffff 0%, #cfe2ff 42%, #38e1ff 100%);
  -webkit-background-clip: text; background-clip: text; color: transparent;
}
```

Keep `.btn`, `.btn-sm`, `.btn-lg`, `.btn-icon`, `.btn-ghost`, `select.field`, `.chip`, `.stat-value`, `.hairline`, `.skeleton`, `.aurora`, `.pulse-dot`, `.float-in`, `.scroll-thin`, `.no-scrollbar`, `.text-balance` — only swap their colour literals to the tokens above. `.aurora` stays defined for the one place that still needs it, but page-level `.aurora` divs are removed during Tasks 7–19: the body radial is the only ambient light.

- [ ] **Step 4: Re-tint Leaflet and cluster rules**

Keep every selector. Change only values: `.leaflet-container { background: #06090f }`, tile filter to `brightness(0.72) contrast(1.1) saturate(0.6) hue-rotate(190deg)`, zoom controls to `background: #0d141f`, popup to `#0d141f` with `border-color: rgba(160,200,255,0.18)` and links to `#7fb0ff`, cluster bubbles to `rgba(76,141,255,0.24)` with inner `#2f74f0`, attribution to `rgba(4,6,10,0.75)`.

- [ ] **Step 5: Add the `.reveal` class and the reduced-motion block**

```css
@keyframes reveal-up {
  from { opacity: 0; transform: translateY(6px); }
  to { opacity: 1; transform: translateY(0); }
}
.reveal { animation: reveal-up 280ms cubic-bezier(0.22, 1, 0.36, 1) both; }

@media (prefers-reduced-motion: reduce) {
  .float-in,
  .reveal,
  .skeleton::after,
  .pulse-dot {
    animation: none !important;
    opacity: 1 !important;
    transform: none !important;
  }
  *, *::before, *::after {
    transition-duration: 0.01ms !important;
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
  }
}
```

- [ ] **Step 6: Wire the fonts in `layout.tsx`**

```tsx
import { Inter, JetBrains_Mono, Space_Grotesk } from "next/font/google";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const display = Space_Grotesk({ subsets: ["latin"], variable: "--font-space-grotesk", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains", display: "swap" });

// <html lang="en" suppressHydrationWarning className={`${inter.variable} ${display.variable} ${mono.variable}`}>
```

Keep `metadata`, `viewport`, `ToastProvider`, `AuthProvider` exactly as they are. Update `viewport.themeColor` to `#06090f`.

- [ ] **Step 7: Run the invariants**

Run: `cd frontend && npx vitest run src/design`
Expected: `tokens.test.ts` PASS (4), `motion.test.ts` PASS (2), `palette.test.ts` still FAILS (legacy literals remain in pages/components) — that is Task 3 onwards.

- [ ] **Step 8: Verify the build compiles with the new fonts**

Run: `cd frontend && npm run build`
Expected: exit 0, all 14 routes generated. If the Google Fonts registry is unreachable, the build fails at font resolution — in that case remove the `next/font` imports and leave `--font-display/--font-sans/--font-mono` pointing at the system stacks already declared in Step 1, then re-run.

- [ ] **Step 9: Commit**

```bash
git add frontend/src/app/globals.css frontend/src/app/layout.tsx
git commit -m "feat: instrument deck tokens, fonts, and css primitives"
```

---

### Task 3: Semantic colour maps

**Files:**
- Modify: `frontend/src/lib/utils.ts:68-134` (`scoreTone`, `WEBSITE_META`, `STATUS_META`)
- Modify: `frontend/src/components/charts/Charts.tsx:20-39` (`TOOLTIP_STYLE`, `CHART_COLORS`)

**Interfaces:**
- Consumes: Task 2 utilities.
- Produces: unchanged signatures. `scoreTone(score) → { text, bg, ring, hex }`; `WEBSITE_META` / `STATUS_META` keep every existing key and gain only new colour strings; `CHART_COLORS: string[]` stays an ordered array.

- [ ] **Step 1: Update `scoreTone` hex values only**

Keep the thresholds and band order exactly (`>=70`, `>=50`, `>=30`, else). Replace `hex` values: `#b6f24a → #9fe870`, `#fbbf24 → #e9a94f`, `#35e0f0 → #38e1ff`, `#7c8aa5 → #7a8ba1`. Leave the Tailwind class strings in place — Task 2 already remapped those hues.

- [ ] **Step 2: Verify the semantic map holds in `STATUS_META` and `WEBSITE_META`**

Keys and `description` text are frozen. Confirm the tone families after remap: `new → sky`, `contacted → violet`, `interested → lime`, `not_interested → slate`, `converted → emerald`, `follow_up → amber`, `pending → amber`, `done → emerald`, `cancelled → slate`, `queued → slate`, `running → violet`, `completed → emerald`, `failed → rose`; `NO_WEBSITE_LISTED → amber`, `WEBSITE_FOUND → slate`, `POSSIBLE_WEBSITE → cyan`, `WEBSITE_INACCESSIBLE → rose`, `UNKNOWN → slate`. If any key is missing, stop and report rather than inventing one.

- [ ] **Step 3: Replace `CHART_COLORS` and `TOOLTIP_STYLE`**

```ts
export const CHART_COLORS = [
  "#4c8dff", "#38e1ff", "#8b7bff", "#9fe870",
  "#ff6b81", "#e9a94f", "#8fa1b8", "#3fb6a8",
];

const TOOLTIP_STYLE = {
  background: "#0d141f",
  border: "1px solid rgba(160, 200, 255, 0.18)",
  borderRadius: 10,
  fontSize: 11,
  color: "#eef4fb",
  padding: "6px 10px",
  boxShadow: "0 24px 60px -24px rgba(0, 0, 0, 0.95)",
};
```

- [ ] **Step 4: Update chart grid and axis colour constants in the same file**

Every `CartesianGrid stroke`, `XAxis`/`YAxis` `stroke`/`tick.fill` value becomes `rgba(148,180,220,0.10)` for grid and `#5b6b80` for ticks. Do not change `dataKey`, `margin`, `height`, chart type, or `ResponsiveContainer` props.

- [ ] **Step 5: Run the invariants**

Run: `cd frontend && npx vitest run src/design`
Expected: `tokens`, `motion`, `contracts` PASS. `palette` may still list page files; it must no longer list `lib/utils.ts` or `components/charts/Charts.tsx`.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/lib/utils.ts frontend/src/components/charts/Charts.tsx
git commit -m "feat: remap score, status, website, and chart colour semantics"
```

---

### Task 4: UI primitives

**Files:**
- Modify: `frontend/src/components/ui/Card.tsx`, `Button.tsx`, `Badges.tsx`, `Modal.tsx`, `Tabs.tsx`, `Toggle.tsx`, `SearchSelect.tsx`, `Pagination.tsx`, `ScoreRing.tsx`, `Skeleton.tsx`, `EmptyState.tsx`, `CopyButton.tsx`

**Interfaces:**
- Consumes: Task 2 tokens and classes.
- Produces: identical exports and prop types. Only markup classes change. `Card` still renders `div.panel`, `CardHeader` still accepts `{ title, subtitle?, action?, className?, kicker? }`.

- [ ] **Step 1: `Card` / `CardHeader`**

Keep `className={cn("panel", className)}`. In `CardHeader`: kicker stays `.label-kicker` (now mono); title becomes `text-[14.5px] font-display font-semibold tracking-[-0.015em] text-white`; subtitle becomes `mt-1 text-[11.5px] leading-relaxed text-slate-400`; container `px-5 pt-5`. Do not add props — the spotlight treatment lives in `SpotlightCard` (Task 6).

- [ ] **Step 2: `Button`**

`VARIANTS`/`SIZES` maps and the `loading` behaviour are frozen (spinner + `disabled`). Only `.btn-*` CSS from Task 2 changes. Add `active:scale-[0.985]` to the base `btn` class string in `globals.css` if not already present.

- [ ] **Step 3: `Badges`**

`Badge` keeps `{ children, tone, className, dot }`. Change only its intrinsic classes: `rounded-md` (not full) with `px-2 py-[3px] text-[10px] font-mono font-medium uppercase tracking-[0.06em]`. `WebsiteBadge`, `StatusBadge`, `ScorePill` keep their signatures and read `WEBSITE_META`/`STATUS_META`/`scoreTone` unchanged.

- [ ] **Step 4: `Modal`**

Keep `useEffect` escape/scroll-lock verbatim and `if (!open) return null`. Restyle: scrim `bg-black/75 backdrop-blur-md`; sheet `relative z-10 flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-[rgba(160,200,255,0.18)] bg-[#0d141f] shadow-[0_40px_120px_-40px_rgba(0,0,0,0.98)] sm:rounded-2xl`; header `border-b border-[rgba(148,180,220,0.10)] px-5 py-4`; footer unchanged structurally. Replace `float-in` with `reveal`.

- [ ] **Step 5: `Tabs`**

Keep `items/value/onChange` and the `item.key` click. Restyle the rail to `rounded-[10px] border border-[rgba(148,180,220,0.12)] bg-[rgba(4,6,10,0.5)] p-[3px]`; active tab `bg-[rgba(76,141,255,0.16)] text-white ring-1 ring-inset ring-[rgba(76,141,255,0.30)]`; inactive `text-slate-400 hover:bg-white/[0.05] hover:text-slate-200`; label `font-mono text-[10.5px] font-medium uppercase tracking-[0.08em]`; count pill `rounded-full bg-white/10 px-1.5 py-0.5 text-[9px] tabular-nums`.

- [ ] **Step 6: `Toggle`, `SearchSelect`, `Pagination`, `ScoreRing`, `Skeleton`, `EmptyState`, `CopyButton`**

Signature-preserving restyles only:
- `Toggle`: track `bg-[rgba(160,200,255,0.10)]` off / `bg-azure` on, knob white, `focus-visible` cyan ring. Keep `role="switch"`, `aria-checked`, `label`, `description`, `disabled`.
- `SearchSelect`: popover panel `rounded-xl border border-[rgba(160,200,255,0.18)] bg-[#0d141f] shadow-[0_30px_80px_-30px_rgba(0,0,0,0.95)]`; option hover `bg-[rgba(76,141,255,0.10)]`; selected option `text-white` with a cyan left rail. Keep `options/value/onChange/allowClear/emptyText` and all keyboard handling.
- `Pagination`: replace `border-[#7c66ff]/50 bg-[#7c66ff]/20` with `border-azure/45 bg-azure/18`, and the counter text with `font-mono text-[10.5px] text-slate-500` where numerals use `tabular-nums`. Keep `aria-label="Previous page"` / `"Next page"` and the `total <= 0 → null` guard.
- `ScoreRing`: keep the SVG maths; `stroke` comes from `scoreTone().hex`. Change the unset ring to `rgba(148,180,220,0.10)` and the label to `font-mono`.
- `Skeleton`: keep `.skeleton`; change the base fill to `rgba(160,200,255,0.06)`.
- `EmptyState`: icon plate `rounded-xl border border-[rgba(148,180,220,0.14)] bg-[rgba(76,141,255,0.06)] text-slate-400`, title `font-display text-[13px]`, description `text-[11.5px] text-slate-400`.
- `CopyButton`: swap `text-[#7c66ff]`-family colours for `text-azure` and keep the copied-state timer.

- [ ] **Step 7: Verify truncation for long data (Review Focus 5)**

In `Badge`, confirm `whitespace-nowrap` is retained. In `Modal` and `CardHeader` title containers, confirm `min-w-0` is present on the flex child that holds a title so long strings truncate instead of overflowing. Long *business names* are handled by `LeadTable` in Task 8; this step only guarantees the primitives behave under long children.

- [ ] **Step 8: Run the invariants and build**

Run: `cd frontend && npx vitest run src/design && npm run build`
Expected: tokens/motion/contracts PASS; palette offenders reduced to `app/**` only; build exit 0.

- [ ] **Step 9: Commit**

```bash
git add frontend/src/components/ui
git commit -m "feat: rebuild ui primitives on the instrument deck system"
```

---

### Task 5: App shell

**Files:**
- Modify: `frontend/src/components/shell/Sidebar.tsx`
- Modify: `frontend/src/components/shell/AppShell.tsx`

**Interfaces:**
- Consumes: Task 2 tokens, Task 4 primitives.
- Produces: identical props. `Sidebar({ user, dueCount, mobileOpen, onClose })`, `AppShell({ children })`. `NAV`, `RESEARCH_NAV`, `TITLES`, the auth redirect effect, `submitSearch`, `useFetch` calls, and the account menu handlers are frozen.

- [ ] **Step 1: Sidebar rail geometry and brand lockup**

Keep `w-[248px]`, `fixed inset-y-0 left-0 z-50`, and the `mobileOpen ? translate-x-0 : -translate-x-full` transform. Change surfaces to `border-r border-[rgba(148,180,220,0.10)] bg-[#070b12]/92 backdrop-blur-xl`. Brand mark: `h-8 w-8 rounded-[10px] border border-[rgba(160,200,255,0.22)] bg-gradient-to-br from-[#5d99ff] to-[#2f74f0]` with the existing `Radar` icon; wordmark `font-display text-[13px] font-semibold tracking-[-0.02em] text-white` and `AI` in `text-cyan-signal`.

- [ ] **Step 2: Group labels and active indicator**

Group labels become `px-2 pb-2 pt-3 font-mono text-[9px] font-semibold uppercase tracking-[0.16em] text-whisper`. Keep the two groups and their order. The active item keeps `.nav-item-active` (Task 2 gradient) and the icon colour `text-cyan-signal` when active, `text-slate-500` otherwise. The follow-ups badge keeps `dueCount` logic and gains `font-mono tabular-nums`.

- [ ] **Step 3: New-discovery module and user dock**

Restyle the discovery card to `rounded-xl border border-[rgba(76,141,255,0.22)] bg-[linear-gradient(145deg,rgba(76,141,255,0.14),rgba(56,225,255,0.04))] px-3 py-2.5` with the existing labels and `Radar` icon in `text-cyan-signal`. User dock keeps `initials(user?.full_name, user?.email)`; avatar becomes `rounded-full border border-[rgba(160,200,255,0.18)] bg-[#121b28] font-mono`.

- [ ] **Step 4: Header**

Keep every control and handler. Restyle: header `h-[60px] border-b border-[rgba(148,180,220,0.10)] bg-[#06090f]/82 backdrop-blur-xl`; breadcrumb `font-mono text-[10px] uppercase tracking-[0.12em] text-whisper` with the current page in `text-mist`; search field keeps `submitSearch` and the `↵` kbd; AI status pill keeps the `openai_configured` ternary; follow-up bell keeps the `followups_due` badge (amber = attention, correct); `New search` link keeps `/discover`; account menu keeps `menuOpen` and all three links.

- [ ] **Step 5: Verify the overlay cannot swallow interaction (Review Focus 2)**

Confirm by reading the diff: the account-menu backdrop is still `<div className="fixed inset-0 z-40" onClick={...} />` placed *before* the panel, the panel keeps `z-50`, the mobile sidebar keeps `z-50` above its scrim `z-40`, and no new absolutely-positioned element was added without `pointer-events-none`. Run: `grep -n "pointer-events-none\|z-40\|z-50" frontend/src/components/shell/*.tsx` and check every match.

- [ ] **Step 6: Run the invariants**

Run: `cd frontend && npx vitest run src/design && npx tsc --noEmit`
Expected: PASS; no type errors.

- [ ] **Step 7: Commit**

```bash
git add frontend/src/components/shell
git commit -m "feat: rebuild app shell as an instrument rail and header"
```

---

### Task 6: Instrument presentational kit

**Files:**
- Create: `frontend/src/components/instrument/PageHeader.tsx`
- Create: `frontend/src/components/instrument/SpotlightCard.tsx`
- Create: `frontend/src/components/instrument/Telemetry.tsx`

**Interfaces:**
- Consumes: Task 2 tokens.
- Produces:
  - `PageHeader({ kicker, title, description?, actions? })` — pure presentational.
  - `SpotlightCard({ children, className? })` — wraps children in a hairline panel with a pointer-following radial highlight; no business state.
  - `Telemetry({ label, value, hint? })` and `SectionLabel({ children })` — mono label/value pairs.

None of these accept callbacks or state. They exist so later page tasks have a consistent header and card instead of repeating class strings.

- [ ] **Step 1: `PageHeader`**

```tsx
export function PageHeader({
  kicker, title, description, actions,
}: { kicker: string; title: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="reveal mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <p className="label-kicker mb-2">{kicker}</p>
        <h1 className="font-display text-[27px] font-semibold leading-[1.05] tracking-[-0.035em] text-white">{title}</h1>
        {description ? <p className="mt-2 max-w-2xl text-[12.5px] leading-relaxed text-slate-400">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
```

- [ ] **Step 2: `SpotlightCard`**

Client component. Track pointer position in `useState` updated on `onPointerMove` over the card; render a single absolutely-positioned `pointer-events-none` div with `background: radial-gradient(320px circle at var(--x) var(--y), rgba(76,141,255,0.10), transparent 70%)`. It must set `pointer-events-none` on the glow and never wrap children in a scroll container.

- [ ] **Step 3: `Telemetry` / `SectionLabel`**

```tsx
export function SectionLabel({ children }: { children: React.ReactNode }) {
  return <p className="font-mono text-[9px] font-semibold uppercase tracking-[0.16em] text-whisper">{children}</p>;
}
export function Telemetry({ label, value, hint }: { label: string; value: React.ReactNode; hint?: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <SectionLabel>{label}</SectionLabel>
      <p className="mt-1 font-display text-[19px] font-semibold tabular-nums leading-none text-white">{value}</p>
      {hint ? <p className="mt-1 text-[10.5px] text-slate-500">{hint}</p> : null}
    </div>
  );
}
```

- [ ] **Step 4: Run the invariants and build**

Run: `cd frontend && npx vitest run src/design && npm run build`
Expected: PASS, build exit 0.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/instrument
git commit -m "feat: add presentational instrument page header and telemetry kit"
```

---

### Task 7: Overview (dashboard)

**Files:**
- Modify: `frontend/src/app/(app)/dashboard/page.tsx`

**Interfaces:**
- Consumes: Task 4 primitives, Task 6 kit, Task 3 chart palette.
- Produces: no API or state change. `useFetch` calls, the `StatCard`/`TopBars`/`QuickAction`/`Onboarding` component names, and every derived value stay.

- [ ] **Step 1: Header and KPI rail**

Replace the inline header block with `<PageHeader kicker="Workspace" title="Overview" description={...} actions={...} />` carrying the existing summary text and any existing action links. Restyle the six stat cards into a 2/3/6-column rail (`grid grid-cols-2 gap-2.5 md:grid-cols-3 xl:grid-cols-6`) where each card is `rounded-xl border border-[rgba(148,180,220,0.10)] bg-[rgba(10,15,24,0.7)] px-3.5 py-3`, label in `SectionLabel`, value in `font-display text-[22px] tabular-nums`, delta hint in `text-[10.5px]`.

- [ ] **Step 2: Chart region**

Wrap the discovery area chart and website donut in `Card` with `CardHeader` kickers `Telemetry` / `Composition`. Keep `DiscoveryAreaChart`, `WebsiteDonutChart`, `ScoreHistogram`, and every `data=` expression unchanged. Set chart container heights to the existing values (do not change `h-[230px]`).

- [ ] **Step 3: Pipeline, cities, activity, quick actions**

Keep `TopBars` and `QuickAction` components and their props; restyle only. Ranked bars use a cyan fill on `rgba(148,180,220,0.08)` track. Quick actions become a 2-column grid of hairline tiles with icon in `text-cyan-signal`. Recent activity becomes a divided list with `font-mono` timestamps.

- [ ] **Step 4: Preserve the empty/onboarding branch**

Keep the exact predicate that renders `Onboarding`. Restyle it as a three-step telemetry sequence with numbered markers; do not remove a step or change its link target.

- [ ] **Step 5: Run the invariants and build**

Run: `cd frontend && npx vitest run src/design && npm run build`
Expected: PASS; build exit 0.

- [ ] **Step 6: Commit**

```bash
git add "frontend/src/app/(app)/dashboard/page.tsx"
git commit -m "feat: redesign overview with kpi rail and telemetry charts"
```

---

### Task 8: Leads list and table

**Files:**
- Modify: `frontend/src/app/(app)/leads/page.tsx`
- Modify: `frontend/src/components/leads/LeadTable.tsx`

**Interfaces:**
- Consumes: Task 4 primitives, Task 6 kit, Task 3 semantic maps.
- Produces: `LeadTable` props unchanged (`leads, selectable?, selected, onSelectedChange, onSave, onStatus?, onVerify?, busyId?, emptyAction?`); `LeadAvatar({ name, className })` still exported. `filterQuery` keys, the `page_size` values, `selected: Set<string>` immutability, and the URL-hydration effect are frozen.

- [ ] **Step 1: Header and filter rail**

Replace the header with `PageHeader` (kicker `Pipeline`, title `Leads`, the filtered count as a mono chip, description, and the same `Import` / `Export` / `Discover` actions). Collapse the filter card into a single hairline rail: search input first with a leading `Search` icon, then the five selects in a `flex flex-wrap gap-2`, then the second row with country/city/category, clear button, view tabs, and refresh. **Do not move an input out of the JSX subtree that owns its `onChange`** — keep each control's handler inline on that control.

- [ ] **Step 2: Bulk bar**

Keep the `selected.size > 0` predicate and all four controls. Restyle to a sticky strip `sticky top-[60px] z-20 mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-[rgba(76,141,255,0.22)] bg-[rgba(76,141,255,0.08)] px-3 py-2 backdrop-blur`. Keep `aria-label="Clear selection"`.

- [ ] **Step 3: Table container**

Keep the wrapper `overflow-x-auto` and the `min-w-[720px] table-fixed` table so the page itself never scrolls horizontally (Review Focus 1). Add `rounded-xl border border-[rgba(148,180,220,0.10)]` to the wrapper. Set a row-height floor so sparse cells cannot collapse a row (Review Focus 4/5): `body rows h-[46px]`.

- [ ] **Step 4: `LeadTable` cells**

Keep every prop, the `new Set` toggles, `allSelected`, `busyId` gating, and all `aria-label`s (`Select all`, `Select ${name}`). Restyle:
- Business cell: `min-w-0` with `truncate` on the name link and `line-clamp-1` on the category line, so a 60-character name truncates instead of wrapping.
- Location/contact cells stay `hidden 2xl:table-cell` / `hidden xl:table-cell` — do not change the breakpoints.
- Score cell: `ScoreRing` plus a `font-mono tabular-nums` number.
- Status cell: `StatusBadge` when `onStatus` is absent, `<select className="field h-8 text-[11px]">` when present; keep every `<option value>`.
- Row actions: icon buttons `h-7 w-7 rounded-lg` with hover `bg-white/[0.06]`; keep WhatsApp/Call `target="_blank" rel="noopener noreferrer"` and the `Verify` busy label.

- [ ] **Step 5: Sparse-data contract (Review Focus 4)**

Confirm in the diff that a lead with `phone_e164 = null` renders no WhatsApp/Call anchor, that a null score renders `—` via `ScoreRing`'s existing fallback, and that an empty category renders an empty string rather than the literal text `undefined`. If any template currently interpolates a possibly-undefined field directly, wrap it in `?? ""` *without* changing the surrounding condition.

- [ ] **Step 6: Import/export modals**

Keep `ImportModal` state, the hidden `input type="file" accept=".csv,.xlsx,.xls"`, `FormData.append("file", …)`, the template download, and both export rows. Restyle with `Modal` from Task 4 and a dashed dropzone `border-dashed border-[rgba(160,200,255,0.22)] bg-[rgba(76,141,255,0.04)]`.

- [ ] **Step 7: Run the invariants and build**

Run: `cd frontend && npx vitest run src/design && npm run build`
Expected: `contracts.test.ts` still 10/10; palette no longer lists the two files; build exit 0.

- [ ] **Step 8: Commit**

```bash
git add "frontend/src/app/(app)/leads/page.tsx" frontend/src/components/leads/LeadTable.tsx
git commit -m "feat: redesign lead pipeline table and filter rail"
```

---

### Task 9: Lead detail, notes, follow-ups

**Files:**
- Modify: `frontend/src/app/(app)/leads/[id]/page.tsx`
- Modify: `frontend/src/components/leads/LeadNotes.tsx`
- Modify: `frontend/src/components/leads/LeadFollowups.tsx`

**Interfaces:**
- Consumes: Task 4 primitives, Task 6 kit.
- Produces: unchanged props. `LeadNotes({ leadId, items, onChanged })`, `LeadFollowups({ leadId, items, onChanged })`. Tab keys `overview/ai/outreach/activity/website` are frozen. `verify()`'s `busy` key is frozen — do not wire the second stage.

- [ ] **Step 1: Detail header**

Rebuild as a single hero panel: left column has the avatar (`LeadAvatar`), name in `font-display text-[24px] tracking-[-0.03em]`, `StatusBadge`, saved pill, and the meta/website/rating/contacted chips. Right column keeps the same four actions (`Save`, WhatsApp, Call, delete icon button) in the same order. Move the four `HeadStat` values into a hairline strip beneath the header with `font-mono` labels. Keep the `lead.saved` conditional label and the truthiness-gated WhatsApp/Call anchors.

- [ ] **Step 2: Move Saved off amber (Review Focus 4 consistency)**

The saved indicator and the Save button's saved state must use azure, not amber. Update only the colour classes; keep the `lead.saved` predicate and the `patchLead({ saved: !lead.saved }, "save")` call byte-identical.

Verify: `grep -n "saved" "frontend/src/app/(app)/leads/[id]/page.tsx"` — every class string near the saved pill/button must be `text-azure` / `bg-azure/15` / `border-azure/30`, and none may contain `amber`.

- [ ] **Step 3: Tab bar and panel surfaces**

Keep `TABS` order and keys. Restyle with the Task 4 `Tabs` rail. Each tab panel becomes `mt-4 grid gap-3 lg:grid-cols-2` where it already was, or a single `Card` where it was single-column. Do not reorder fields inside the overview grid.

- [ ] **Step 4: `LeadNotes`**

Keep `POST /leads/{leadId}/notes`, `DELETE …/notes/{id}`, `maxLength={5000}`, the `{body.length}/5000` counter, `disabled={!body.trim()}`, `loading={saving}`, and `aria-label="Delete note"`. Restyle: composer textarea `min-h-[76px]`, note rows as `rounded-lg border border-[rgba(148,180,220,0.08)] bg-[rgba(13,20,31,0.6)] p-3` with a mono timestamp and a hover-revealed delete.

- [ ] **Step 5: `LeadFollowups`**

Keep `futureDate(2)`, `new Date(dueAt).toISOString()`, the `pending` filter, the overdue comparison, all three `aria-label`s, and the status pill. Restyle each row with a left rail whose colour encodes pending/overdue/done via `STATUS_META`; keep the pill text from `STATUS_META`.

- [ ] **Step 6: Verification tab and delete modal**

Keep the empty state with `Verify now`, the second-stage call `verify(true)`, and the delete modal's `deleting` state. Restyle evidence rows as a mono `dl` with the `meta.dot` swatch preserved.

- [ ] **Step 7: Verify the duplicate mounts still exist (frozen quirk)**

Run: `grep -c "<LeadNotes" "frontend/src/app/(app)/leads/[id]/page.tsx"` → `2`; same for `<LeadFollowups`. If a restyle accidentally de-duplicated them, restore the second mount.

- [ ] **Step 8: Run the invariants and build**

Run: `cd frontend && npx vitest run src/design && npm run build`
Expected: PASS; build exit 0.

- [ ] **Step 9: Commit**

```bash
git add "frontend/src/app/(app)/leads/[id]/page.tsx" frontend/src/components/leads/LeadNotes.tsx frontend/src/components/leads/LeadFollowups.tsx
git commit -m "feat: redesign lead detail, notes, and follow-up timeline"
```

---

### Task 10: Outreach and AI concept panels

**Files:**
- Modify: `frontend/src/components/leads/OutreachPanel.tsx`
- Modify: `frontend/src/components/leads/ConceptPanel.tsx`

**Interfaces:**
- Consumes: Task 4 primitives.
- Produces: unchanged props `OutreachPanel({ lead, items, onChanged })`, `ConceptPanel({ lead, onScored })`. `CHANNELS`, `TONES`, `KINDS`, `LANGUAGES`, every `maxLength`, the 1600 ms copy timer, and the WhatsApp `window.open` call are frozen.

- [ ] **Step 1: Remove the two dead imports**

`OutreachPanel.tsx` imports `CopyButton` but never uses it; `ConceptPanel.tsx` imports `truncate` but never uses it. Remove both import lines. This is the only deletion permitted in these two files.

- [ ] **Step 2: `OutreachPanel` layout**

Generator card at the top: tone/kind/language selects in a 3-column grid, `Generate` button full-width on mobile. Keep the `result?.warning` banner and `result?.fallback` chip. The message preview becomes a mono `<pre>` in a hairline well with the existing `whatsapp|email|sms` tab strip; keep `maxLength={8000}` and the channel/outcome selects with every `<option value>`.

- [ ] **Step 3: `OutreachPanel` history**

Restyle rows as a timeline: a channel glyph, mono timestamp, outcome pill from `STATUS_META`, and the delete button `aria-label="Delete outreach record"` revealed on hover but always focusable.

- [ ] **Step 4: `ConceptPanel`**

Three stacked cards, each with a `SectionLabel` header and a run button (`Score`, `Opportunity`, `Demo`) that keeps `busy === kind` labels. Keep every `warning` banner, the demo gradient preview built from `demo.data.colors[0..]`, both `CopyButton` usages, and the `score.fallback` / `cached` wording. The opportunity and demo dashed empty states stay.

- [ ] **Step 5: Run the invariants and build**

Run: `cd frontend && npx vitest run src/design && npm run build`
Expected: PASS; build exit 0.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/components/leads/OutreachPanel.tsx frontend/src/components/leads/ConceptPanel.tsx
git commit -m "feat: redesign outreach console and ai concept panels"
```

---

### Task 11: Discover and category picker

**Files:**
- Modify: `frontend/src/app/(app)/discover/page.tsx`
- Modify: `frontend/src/components/discover/CategoryPicker.tsx`

**Interfaces:**
- Consumes: Task 4 primitives, Task 6 kit.
- Produces: unchanged `buildPayload()` output, `validate()` order, `INITIAL` defaults, `addCity`, `resolveCustom`, `loadSaved`, `saveSearch`, `deleteSaved`, and the country-reset effect. `CategoryPicker({ categories, category, keyword, onChange })` and the `{ category, keyword }` payload shape are frozen.

- [ ] **Step 1: Header and step rail**

`PageHeader` with kicker `Discovery`, title `Discover leads`, and the same two actions. Replace the four numbered `Card`s with stepped sections that each carry `SectionLabel` (`01 · Source`, `02 · Location`, `03 · Category`, `04 · Qualification`). Keep the `xl:grid-cols-[1fr_330px]` outer grid and the right rail's three cards in the same order.

- [ ] **Step 2: Provider and mode tiles**

Keep `ProviderTile`'s props and the `googleReady` disabled gate. Restyle selected state as `border-[rgba(76,141,255,0.45)] bg-[rgba(76,141,255,0.10)]` with a cyan check; unselected as hairline. The three mode buttons keep `set("mode", …)`.

- [ ] **Step 3: Location block**

Do not restructure the conditional tree: `mode === "city"` block, `mode === "multi_city"` block, the resolve box hidden in `country` mode, and the `limit_cities` vs `results_per_page` swap all stay exactly where they are. Restyle only classes. Keep `onChange` on every `SearchSelect` and the Enter handler on the resolve input.

- [ ] **Step 4: Qualification block**

Keep the `website_filter`, `business_status`, `phone_required`, `min_rating`, `min_reviews`, `verify_websites` controls and the Google acknowledgement checkbox with its exact condition. Restyle the toggles and the Google-only vs OSM notice.

- [ ] **Step 5: Sticky summary bar**

Keep the bottom summary panel's `Run discovery` handler. Make it `sticky bottom-4 z-20` with a backdrop blur so it reads as a launch console. Keep the error banner above it.

- [ ] **Step 6: `CategoryPicker`**

Keep the local `query` filter, the keyword-only button, `id="keyword"`, `maxLength={120}`, and the `onChange` payload shape. Restyle as a searchable grid of hairline chips with an icon plate; the selected chip gets the cyan rail.

- [ ] **Step 7: Run the invariants and build**

Run: `cd frontend && npx vitest run src/design && npm run build`
Expected: `contracts.test.ts` discover entry still passes (all 18 payload keys present); build exit 0.

- [ ] **Step 8: Commit**

```bash
git add "frontend/src/app/(app)/discover/page.tsx" frontend/src/components/discover/CategoryPicker.tsx
git commit -m "feat: redesign discovery console and category picker"
```

---

### Task 12: Searches list and detail

**Files:**
- Modify: `frontend/src/app/(app)/searches/page.tsx`
- Modify: `frontend/src/app/(app)/searches/[id]/page.tsx`

**Interfaces:**
- Consumes: Task 4 primitives, Task 6 kit.
- Produces: unchanged. `refreshInterval: live ? 2500 : 0`, the terminal-status stop, the 350 ms debounce, `page=1` reset, and export precedence (`ids` when selected, else filters) are frozen.

- [ ] **Step 1: Searches list**

`PageHeader` with kicker `Archive`, title `Searches`, Refresh and New-search actions. Keep the four `Tabs` keys and the `counts` maths. Restyle each search card as a two-column row: left is name, provider chip, status, and the location count; right is a `w-[300px]` progress meter with the same `Math.max(progress, 4)` width and the same `%` label. Keep the failure one-liner and the delete button's `deleting` disabled state.

- [ ] **Step 2: Search detail header and progress panel**

Keep both early returns (`loading` skeleton, error card). Header: back link, title, `StatusBadge`, and the CSV / Excel / New-search actions. Progress panel: a horizontal meter plus the four `MiniStat`s in the same order; keep the `search.error` box and the `running` derivation from `queued|running|verifying`.

- [ ] **Step 3: Results region**

Keep the filter bar controls and their handlers, the `Table`/`Map` tab keys, selection chips with the `selected.size > 0` predicate, the `Save selected` bulk call, and the pagination guard `results.total > 0`. Restyle the table container exactly as in Task 8 (in-container scroll, hairline border, row-height floor).

- [ ] **Step 4: Locations table**

If `search.locations.length > 0`, render the locations table with a mono header and a per-location status rail. Do not change the empty-render guard.

- [ ] **Step 5: Run the invariants and build**

Run: `cd frontend && npx vitest run src/design && npm run build`
Expected: PASS; build exit 0.

- [ ] **Step 6: Commit**

```bash
git add "frontend/src/app/(app)/searches/page.tsx" "frontend/src/app/(app)/searches/[id]/page.tsx"
git commit -m "feat: redesign search archive and live result console"
```

---

### Task 13: Territory map

**Files:**
- Modify: `frontend/src/app/(app)/map/page.tsx`
- Modify: `frontend/src/components/map/LeadMap.tsx`

**Interfaces:**
- Consumes: Task 4 primitives, Task 2 Leaflet rules.
- Produces: unchanged `LeadMap({ leads, className?, fit?, initialCenter? })` and the client-only dynamic import in `LeadMapClient.tsx` (`ssr: false`). The single-init guard, refs, cluster options, `escapeHtml`, fit-once logic, and cleanup are untouchable.

- [ ] **Step 1: Map page chrome**

`PageHeader` with kicker `Territory`, title `Global map`, and the same Refresh / Hide-show-list / Discover actions. Restyle the four stat cards into a single hairline strip. The filter card becomes a floating control panel: keep the website/saved/min-score selects and the `phoneOnly` checkbox with their handlers, and keep the conditional Clear button on `active > 0`.

- [ ] **Step 2: Map frame**

Keep `LeadMap`'s `className="h-[620px]"` and the `showList` grid switch. Wrap the map in `overflow-hidden rounded-xl border border-[rgba(148,180,220,0.12)]`. Keep the loader branch `loading && leads.length === 0`.

- [ ] **Step 3: Side list**

Keep the `showList` conditional and the row links to `/leads/{id}`. Restyle rows with a website-status rail (keep the existing `WEBSITE_META` dot mapping) and mono coordinates.

- [ ] **Step 4: Marker and popup styling (only the hex/HTML strings)**

Inside `LeadMap.tsx`, change the `color` ternary hex values to the new palette (`#e9a94f` for no-website, `#8fa1b8` for found, `#38e1ff` for possible, `#ff6b81` for inaccessible, `#6e8098` for unknown), the `divIcon` size/anchor to `[12,12]` / `[6,6]` / `[0,-7]`, and the popup inline styles to the surface-2 palette. Do not touch `escapeHtml`, the cluster options, `fitBounds`, or the cleanup block.

- [ ] **Step 5: Run the invariants and build**

Run: `cd frontend && npx vitest run src/design && npm run build`
Expected: PASS; `contracts.test.ts` map entry passes; build exit 0.

- [ ] **Step 6: Commit**

```bash
git add "frontend/src/app/(app)/map/page.tsx" frontend/src/components/map/LeadMap.tsx
git commit -m "feat: redesign territory map frame and marker styling"
```

---

### Task 14: Follow-ups

**Files:**
- Modify: `frontend/src/app/(app)/follow-ups/page.tsx`

**Interfaces:**
- Consumes: Task 4 primitives, Task 3 `STATUS_META`.
- Produces: unchanged. `Scope` union, the `scope`/`status` state, the fetch path string, and every `PATCH`/`DELETE` call are frozen.

- [ ] **Step 1: Header and scope controls**

`PageHeader` with kicker `Cadence`, title `Follow-ups`, and a description carrying the due count. Keep the `Scope` tabs (`overdue/today/week/all`) and the `pending|all` status toggle; restyle as a segmented rail.

- [ ] **Step 2: Grouped timeline**

Group the existing list by date bucket **only if the current code already groups**; if it renders a flat list, keep it flat and restyle rows. Do not introduce grouping as part of a visual pass. Each row: left date spine with a dot coloured by overdue/pending/done, centre is the lead name link and note, right is the action cluster (`Mark done`, `Cancel follow-up`, `Delete follow-up`) with all three `aria-label`s and the `busy` gating.

- [ ] **Step 3: Empty and loading states**

Keep the existing `EmptyState` and skeleton predicates. Restyle with the radar linework treatment: a faint concentric SVG behind the icon, mono status line.

- [ ] **Step 4: Run the invariants and build**

Run: `cd frontend && npx vitest run src/design && npm run build`
Expected: PASS; build exit 0.

- [ ] **Step 5: Commit**

```bash
git add "frontend/src/app/(app)/follow-ups/page.tsx"
git commit -m "feat: redesign follow-up timeline"
```

---

### Task 15: Assistant

**Files:**
- Modify: `frontend/src/app/(app)/assistant/page.tsx`

**Interfaces:**
- Consumes: Task 4 primitives.
- Produces: unchanged. `SUGGESTIONS`, `WELCOME`, the assistant message shape, the submit handler, and the context `useFetch` call are frozen.

- [ ] **Step 1: Header and console frame**

`PageHeader` with kicker `Copilot`, title `Sales assistant`. The conversation `Card` keeps its height contract (`h-[calc(100dvh-210px)] min-h-[520px]`) so the composer stays anchored, and the scroll container keeps its existing ref/scroll behaviour.

- [ ] **Step 2: Messages**

User turns: right-aligned `bg-[rgba(76,141,255,0.14)] border-[rgba(76,141,255,0.28)]`. Assistant turns: left-aligned `bg-[rgba(13,20,31,0.75)] border-[rgba(148,180,220,0.10)]` with a cyan mono `ASSISTANT` label. Keep the icon set and the rendered content (including any evidence chips) structurally identical.

- [ ] **Step 3: Composer and suggestions**

Keep the `textarea` autosize behaviour, the `ArrowUp` submit button's disable condition, and the suggestion buttons' `setInput` handlers. Restyle the composer as a raised well with a cyan focus ring and the suggestions as mono chips.

- [ ] **Step 4: Run the invariants and build**

Run: `cd frontend && npx vitest run src/design && npm run build`
Expected: PASS; build exit 0.

- [ ] **Step 5: Commit**

```bash
git add "frontend/src/app/(app)/assistant/page.tsx"
git commit -m "feat: redesign assistant console"
```

---

### Task 16: Settings

**Files:**
- Modify: `frontend/src/app/(app)/settings/page.tsx`

**Interfaces:**
- Consumes: Task 4 primitives.
- Produces: unchanged. Profile form submit, search-defaults form, the `#usage` anchor, and every settings field name are frozen.

- [ ] **Step 1: Header and section nav**

`PageHeader` with kicker `Workspace`, title `Settings`. Add a sticky in-page section rail (anchors to the existing section ids, including `#usage`) — anchors only, no new state.

- [ ] **Step 2: Cards**

Convert each existing `Card` into a section with a `SectionLabel` heading and a two-column definition layout (`label` left in mono, control right). Keep every input `name`, `value`, `onChange`, and the `openai_configured` status logic. Keep the amber warning icons on the two advisory blocks — they are attention, which is allowed.

- [ ] **Step 3: Usage block**

Keep the `#usage` id and every usage number. Restyle as three telemetry figures with a thin meter, not a chart.

- [ ] **Step 4: Run the invariants and build**

Run: `cd frontend && npx vitest run src/design && npm run build`
Expected: PASS; build exit 0.

- [ ] **Step 5: Commit**

```bash
git add "frontend/src/app/(app)/settings/page.tsx"
git commit -m "feat: redesign settings sections"
```

---

### Task 17: Agent-Reach workspace

**Files:**
- Modify: `frontend/src/app/(app)/agent-reach/page.tsx`
- Modify: `frontend/src/app/(app)/agent-reach/jobs/[id]/page.tsx`

**Interfaces:**
- Consumes: Task 4 primitives, Task 6 kit.
- Produces: unchanged API calls, job state, and transfer handlers. Agent-Reach stays visually distinguishable as a research terminal.

- [ ] **Step 1: Sub-identity**

Agent-Reach derives from the same tokens but shifts its accent one step: cyan becomes the primary instrument colour here (azure stays the app's action colour). Section labels gain a `RE` prefix. Do not introduce a new hue.

- [ ] **Step 2: Job console**

`PageHeader` with kicker `Research engine`, title `Agent Reach`. Keep the job creation form fields and their handlers. Restyle the job list as a table with mono ids, status from `STATUS_META`, and a source/channel column.

- [ ] **Step 3: Job detail**

Keep every polling interval, the evidence table columns, and the transfer-to-leads action. Restyle evidence rows as a mono ledger with a hairline divider and a result badge.

- [ ] **Step 4: Run the invariants and build**

Run: `cd frontend && npx vitest run src/design && npm run build`
Expected: PASS; build exit 0.

- [ ] **Step 5: Commit**

```bash
git add "frontend/src/app/(app)/agent-reach"
git commit -m "feat: redesign agent reach research terminal"
```

---

### Task 18: Auth pages

**Files:**
- Modify: `frontend/src/app/login/page.tsx`
- Modify: `frontend/src/app/signup/page.tsx`

**Interfaces:**
- Consumes: Task 2 tokens, Task 4 primitives.
- Produces: unchanged. Form field names, submit handlers, validation messages, and redirect targets are frozen.

- [ ] **Step 1: Split layout**

Left panel: brand lockup, a one-line positioning statement drawn from existing copy, and a subtle `grid-bg` with a single ambient radial. Right panel: the form card. On `< lg` the brand panel collapses to a compact header; the form stays full width.

- [ ] **Step 2: Form**

Keep every input `name`/`type`/`required`/`autoComplete`, the error rendering, and the submit button's loading state. Restyle inputs with `.field`, labels with mono uppercase, and the submit as `btn-primary` full width.

- [ ] **Step 3: Run the invariants and build**

Run: `cd frontend && npx vitest run src/design && npm run build`
Expected: PASS; build exit 0.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/app/login/page.tsx frontend/src/app/signup/page.tsx
git commit -m "feat: redesign auth surfaces"
```

---

### Task 19: Landing convergence

**Files:**
- Modify: `frontend/src/world/signal-room.css` (`--sr-*` token values and the two hardcoded copper spots only)
- Modify: `frontend/src/app/page.tsx` (only if a font variable name needs aligning — otherwise untouched)

**Interfaces:**
- Consumes: Task 2 tokens (conceptually — the landing keeps its own `--sr-*` scope).
- Produces: unchanged `SignalRoom` behaviour, `window.__sr` readiness flag, canvas count, and headline text — `scripts/smoke-landing.mjs` depends on all four.

- [ ] **Step 1: Swap the accent tokens**

In `signal-room.css`, change only these declarations: `--sr-amber: #38e1ff`, `--sr-copper: #4c8dff`, `--sr-violet: #8b7bff`, `--sr-cyan: #38e1ff`, `--sr-bg: #04060a`. Leave `--sr-ink`, `--sr-muted`, `--sr-sans`, `--sr-serif`, `--sr-mono`, and `--sr-code` alone. Amber remains available for opportunity callouts by pointing any opportunity-specific rule at `#e9a94f` explicitly rather than through `--sr-amber`.

- [ ] **Step 2: Replace the hardcoded copper literals**

The two rules that hardcode the accent (`border-color` and the filled marker) take `var(--sr-copper)` / `var(--sr-amber)` per their role. Grep for any remaining literal hex in that file and route it through a token.

- [ ] **Step 3: Verify the landing still satisfies its smoke test**

Run: `cd frontend && npm run build && npm run start &` then `node scripts/smoke-landing.mjs`, then stop the server.
Expected: `smoke: hero ok` and the subsequent checks pass; `h1` still matches `/left in the dark/i`; exactly one `<canvas>`; no console errors.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/world/signal-room.css frontend/src/app/page.tsx
git commit -m "feat: converge landing accents with the instrument deck palette"
```

---

### Task 20: Responsive, motion, and full regression

**Files:**
- Create: `frontend/scripts/smoke-responsive.mjs`
- Create: `docs/superpowers/reports/2026-12-04-instrument-deck-verification.md`

**Interfaces:**
- Consumes: every prior task.
- Produces: the verification report the final handoff quotes.

- [ ] **Step 1: Write the responsive smoke**

```js
import { chromium } from "playwright";
import assert from "node:assert/strict";

const BASE = process.env.BASE_URL || "http://127.0.0.1:3000";
const ROUTES = ["/", "/login", "/signup"];
const VIEWPORTS = [[390, 844], [768, 1024], [1280, 800], [1440, 900]];

const browser = await chromium.launch();
for (const [width, height] of VIEWPORTS) {
  const ctx = await browser.newContext({ viewport: { width, height } });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const route of ROUTES) {
    await page.goto(BASE + route, { waitUntil: "networkidle" });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    assert.ok(overflow <= 1, `${route} @${width}px overflows by ${overflow}px`);
    assert.equal(await page.locator("h1").count() > 0, true, `${route} @${width} has no h1`);
  }
  assert.deepEqual(errors, [], `console errors @${width}`);
  await ctx.close();
}

// reduced motion must leave content visible
const rm = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
const rmPage = await rm.newPage();
await rmPage.goto(BASE + "/login", { waitUntil: "networkidle" });
const opacity = await rmPage.evaluate(() => getComputedStyle(document.querySelector("h1")).opacity);
assert.equal(opacity, "1", "reduced-motion h1 is not fully opaque");
await rm.close();
await browser.close();
console.log("smoke: responsive ok");
```

- [ ] **Step 2: Run the full automated gate**

Run, in order, from `frontend/`:
1. `npx vitest run src/design` → all four suites PASS.
2. `npx vitest run` → the 5 pre-existing `src/world` suites still PASS (same count as baseline).
3. `npm run build` → exit 0, 14 routes.
4. `npm run start &` then `node scripts/smoke-responsive.mjs` → `smoke: responsive ok`.
5. `node scripts/smoke-landing.mjs` → `smoke: hero ok`.
6. Stop the server.

Record every command and its exit status.

- [ ] **Step 3: Manual regression checklist**

Walk each item and record PASS/FAIL with the route used:

Auth (login/signup submit and error), sidebar navigation for all 8 workspace entries + Agent Reach, discovery form → run → redirect, saved-search save/load/delete, search detail polling and export, lead filters + debounce + pagination, row save/status/verify, bulk select + bulk status, import CSV and export CSV/XLSX, map filters + cluster popup + lead link, lead detail save/WhatsApp/Call/delete, AI score/opportunity/demo, outreach generate/copy/log/delete, notes add/delete, follow-ups add/mark-done/cancel/delete, assistant send + suggestions, settings save + usage, Agent Reach job create → detail → transfer, and "Add to My Leads".

- [ ] **Step 4: Diff hygiene**

Run: `cd frontend && grep -rn "console.log" src --include=*.ts --include=*.tsx | grep -v "\.test\." ; git diff --stat`
Expected: no new `console.log`; the diff touches only the files listed in Tasks 2–19.

- [ ] **Step 5: Write the verification report**

`docs/superpowers/reports/2026-12-04-instrument-deck-verification.md` with: pages redesigned (list all 15 routes), components adapted from 21st.dev patterns (spotlight card, glowing search, limelight nav, wireframe motif, gradient button), new dependencies (`none`), files modified (count), functionality preservation evidence (the `contracts.test.ts` pass, the manual checklist, the two smokes), build/test results with exact numbers, and the known constraint that 3ui.com/tasteskills.dev were unreachable.

- [ ] **Step 6: Commit**

```bash
git add frontend/scripts/smoke-responsive.mjs docs/superpowers/reports/2026-12-04-instrument-deck-verification.md
git commit -m "test: add responsive smoke and instrument deck verification report"
```
