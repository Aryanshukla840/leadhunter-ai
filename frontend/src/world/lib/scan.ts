/** Brightness of a point at `pointLng` relative to a beam at `scanLng`. */
export function scanIntensity(pointLng: number, scanLng: number, halfWidth = 5): number {
  const delta = (((pointLng - scanLng + 540) % 360) + 360) % 360 - 180;
  const distance = Math.abs(delta);
  return Math.min(1, Math.max(0, 1 - distance / halfWidth));
}
