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
