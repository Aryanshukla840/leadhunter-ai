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
  const width = 4;
  const height = 2;

  const makeMask = (landPixels: Array<[number, number]>) => {
    const mask = new Uint8ClampedArray(width * height * 4);
    for (const [x, y] of landPixels) mask[(y * width + x) * 4] = 255;
    return mask;
  };

  it("returns count points on the requested radius", () => {
    const all = Array.from({ length: width * height }, (_, i) => [i % width, Math.floor(i / width)] as [number, number]);
    const points = sampleLandPoints(makeMask(all), width, height, 50, 1.5, () => 0.5);
    expect(points.length).toBe(150);
    for (let i = 0; i < 50; i++) {
      const x = points[i * 3];
      const y = points[i * 3 + 1];
      const z = points[i * 3 + 2];
      expect(Math.hypot(x, y, z)).toBeCloseTo(1.5, 5);
    }
  });

  it("only keeps points over white mask pixels", () => {
    // rng 0.25 maps to lat -30, lng -90 -> mask pixel (1, 1) on a 4x2 equirectangular grid.
    const land = sampleLandPoints(makeMask([[1, 1]]), width, height, 20, 1, () => 0.25);
    expect(land.length).toBe(60);
    const ocean = sampleLandPoints(makeMask([]), width, height, 20, 1, () => 0.25);
    expect(ocean.length).toBe(0);
  });
});
