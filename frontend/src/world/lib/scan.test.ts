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
