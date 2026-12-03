export interface Quality {
  dpr: number;
  points: number;
  ao: boolean;
  reflection: boolean;
  shadows: boolean;
}

/** Pick a render budget from viewport, cores, and device pixel ratio. */
export function detectQuality({
  width,
  cores,
  dpr,
}: {
  width: number;
  cores: number;
  dpr: number;
}): Quality {
  const mobile = width < 768;
  return {
    dpr: Math.min(dpr, mobile ? 1 : 1.5),
    points: mobile ? 3500 : 7000,
    ao: !mobile && cores >= 8,
    reflection: !mobile && cores >= 8,
    shadows: !mobile,
  };
}
