import { cn, scoreTone } from "@/lib/utils";

export function ScoreRing({
  score,
  size = 44,
  stroke = 4,
  className,
  showLabel = true,
}: {
  score: number | null | undefined;
  size?: number;
  stroke?: number;
  className?: string;
  showLabel?: boolean;
}) {
  const value = score ?? 0;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.max(0, Math.min(100, value)) / 100) * circumference;
  const tone = scoreTone(score);

  return (
    <div className={cn("relative inline-flex shrink-0 items-center justify-center", className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(148,180,220,0.10)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={tone.hex}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 600ms ease" }}
        />
      </svg>
      {showLabel ? (
        <span
          className={cn("absolute font-mono text-[10px] font-semibold tabular-nums", tone.text)}
          style={{ fontSize: Math.max(9, size / 4.2) }}
        >
          {score ?? "—"}
        </span>
      ) : null}
    </div>
  );
}
