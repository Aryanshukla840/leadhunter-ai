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
