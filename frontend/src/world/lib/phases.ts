export const PHASE_BOUNDS = [0, 0.14, 0.34, 0.54, 0.76, 1] as const;

export type Phase = 0 | 1 | 2 | 3 | 4;

/** Which of the five scroll acts the page is in. */
export function phaseIndex(progress: number): Phase {
  const p = Math.min(1, Math.max(0, progress));
  for (let i = PHASE_BOUNDS.length - 2; i >= 0; i--) {
    if (p >= PHASE_BOUNDS[i]) return i as Phase;
  }
  return 0;
}

/** Progress through the current act, 0 at its start and 1 at its end. */
export function phaseProgress(progress: number): number {
  const p = Math.min(1, Math.max(0, progress));
  const index = phaseIndex(p);
  const start = PHASE_BOUNDS[index];
  const end = PHASE_BOUNDS[index + 1];
  return end === start ? 0 : (p - start) / (end - start);
}

export function smoothstep(a: number, b: number, v: number): number {
  if (a === b) return v < a ? 0 : 1;
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
