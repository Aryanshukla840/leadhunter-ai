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
