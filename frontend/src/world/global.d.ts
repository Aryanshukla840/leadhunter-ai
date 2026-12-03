export {};

declare global {
  interface Window {
    __sr?: {
      ready: boolean;
      rotation: number;
      phase: number;
      fps: number;
      paused?: boolean;
      setProgress: (p: number) => void;
      setPaused?: (v: boolean) => void;
    };
    __fps?: number;
  }
}
