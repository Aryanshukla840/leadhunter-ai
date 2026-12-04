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
