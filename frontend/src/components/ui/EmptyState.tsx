import { cn } from "@/lib/utils";

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-6 py-14 text-center", className)}>
      {icon ? (
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-[rgba(148,180,220,0.14)] bg-[rgba(76,141,255,0.06)] text-slate-400">
          {icon}
        </div>
      ) : null}
      <h3 className="font-display text-[13px] font-semibold tracking-[-0.01em] text-white">{title}</h3>
      {description ? (
        <p className="mt-1.5 max-w-sm text-[11.5px] leading-relaxed text-slate-400">{description}</p>
      ) : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
