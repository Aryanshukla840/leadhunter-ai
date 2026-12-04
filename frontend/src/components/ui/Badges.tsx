import { cn, STATUS_META, WEBSITE_META } from "@/lib/utils";
import type { LeadStatus, WebsiteStatus } from "@/lib/types";

export function Badge({
  children,
  tone = "bg-white/5 text-slate-300 ring-white/10",
  className,
  dot,
}: {
  children: React.ReactNode;
  tone?: string;
  className?: string;
  dot?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-[3px] font-mono text-[10px] font-medium uppercase tracking-[0.06em] ring-1 ring-inset",
        tone,
        className,
      )}
    >
      {dot ? <span className={cn("h-1.5 w-1.5 rounded-full", dot)} /> : null}
      {children}
    </span>
  );
}

export function WebsiteBadge({
  status,
  className,
  short = false,
}: {
  status: WebsiteStatus;
  className?: string;
  short?: boolean;
}) {
  const meta = WEBSITE_META[status] ?? WEBSITE_META.UNKNOWN;
  return (
    <Badge tone={meta.tone} dot={meta.dot} className={className}>
      {short ? meta.short : meta.label}
    </Badge>
  );
}

export function StatusBadge({ status, className }: { status: LeadStatus | string; className?: string }) {
  const meta = STATUS_META[status] ?? {
    label: status,
    tone: "bg-white/5 text-slate-300 ring-white/10",
    dot: "bg-slate-400",
  };
  return (
    <Badge tone={meta.tone} dot={meta.dot} className={className}>
      {meta.label}
    </Badge>
  );
}

export function ScorePill({
  score,
  category,
  className,
}: {
  score: number | null;
  category?: string | null;
  className?: string;
}) {
  const tone =
    score === null
      ? "bg-white/5 text-slate-400 ring-white/10"
      : score >= 70
        ? "bg-lime-400/10 text-lime-300 ring-lime-400/25"
        : score >= 50
          ? "bg-amber-400/10 text-amber-300 ring-amber-400/25"
          : score >= 30
            ? "bg-cyan-400/10 text-cyan-300 ring-cyan-400/25"
            : "bg-slate-500/10 text-slate-400 ring-slate-500/20";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ring-1 ring-inset",
        tone,
        className,
      )}
      title={category || undefined}
    >
      {score ?? "—"}
      {category ? <span className="font-medium opacity-70">{category.replace(" POTENTIAL", "")}</span> : null}
    </span>
  );
}
