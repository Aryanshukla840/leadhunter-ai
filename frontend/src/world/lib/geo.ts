export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** Convert geographic coordinates to a point on a sphere. +Z is 0°N 0°E. */
export function latLngToVector3(lat: number, lng: number, radius = 1): Vec3 {
  const phi = (lat * Math.PI) / 180;
  const theta = (lng * Math.PI) / 180;
  const cosPhi = Math.cos(phi);
  return {
    x: radius * cosPhi * Math.sin(theta),
    y: radius * Math.sin(phi),
    z: radius * cosPhi * Math.cos(theta),
  };
}

function isLand(mask: Uint8ClampedArray, width: number, height: number, lat: number, lng: number): boolean {
  const x = Math.min(width - 1, Math.max(0, Math.floor(((lng + 180) / 360) * width)));
  const y = Math.min(height - 1, Math.max(0, Math.floor(((90 - lat) / 180) * height)));
  return mask[(y * width + x) * 4] > 127;
}

/**
 * Rejection-sample uniformly distributed points that fall on white mask pixels.
 * The mask is an equirectangular RGBA image; channel 0 is used as the land test.
 */
export function sampleLandPoints(
  mask: Uint8ClampedArray,
  width: number,
  height: number,
  count: number,
  radius: number,
  rng: () => number = Math.random,
): Float32Array {
  const points = new Float32Array(count * 3);
  const maxAttempts = count * 200;
  let found = 0;
  let attempts = 0;
  while (found < count && attempts < maxAttempts) {
    attempts++;
    const lat = (Math.asin(2 * rng() - 1) * 180) / Math.PI;
    const lng = 360 * rng() - 180;
    if (!isLand(mask, width, height, lat, lng)) continue;
    const point = latLngToVector3(lat, lng, radius);
    points[found * 3] = point.x;
    points[found * 3 + 1] = point.y;
    points[found * 3 + 2] = point.z;
    found++;
  }
  return points.slice(0, found * 3);
}
