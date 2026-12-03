import { describe, it, expect } from "vitest";
import { SAMPLE_LEADS, WEBSITE_STATES, CITY_PINS, primaryCta } from "./data";

describe("sample data", () => {
  it("covers every website state and keeps six unique leads", () => {
    expect(SAMPLE_LEADS).toHaveLength(6);
    expect(new Set(SAMPLE_LEADS.map((l) => l.id)).size).toBe(6);
    expect(new Set(SAMPLE_LEADS.map((l) => l.websiteState))).toEqual(
      new Set(WEBSITE_STATES.map((s) => s.value)),
    );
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
