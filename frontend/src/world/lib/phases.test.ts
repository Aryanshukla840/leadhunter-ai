import { describe, it, expect } from "vitest";
import { phaseIndex, phaseProgress, smoothstep } from "./phases";

describe("phaseIndex", () => {
  it("uses the six spec boundaries", () => {
    const cases: Array<[number, number]> = [
      [0, 0],
      [0.139, 0],
      [0.14, 1],
      [0.339, 1],
      [0.34, 2],
      [0.539, 2],
      [0.54, 3],
      [0.759, 3],
      [0.76, 4],
      [1, 4],
    ];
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
