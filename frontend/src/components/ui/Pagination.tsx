import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export function Pagination({
  page,
  pages,
  total,
  pageSize,
  onPage,
  className,
}: {
  page: number;
  pages: number;
  total: number;
  pageSize: number;
  onPage: (page: number) => void;
  className?: string;
}) {
  if (total <= 0) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  const windowStart = Math.max(1, Math.min(page - 2, Math.max(1, pages - 4)));
  const windowEnd = Math.min(pages, windowStart + 4);
  const numbers: number[] = [];
  for (let i = windowStart; i <= windowEnd; i++) numbers.push(i);

  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-3 px-1", className)}>
      <p className="text-[11px] text-slate-500">
        Showing <span className="text-slate-300">{from.toLocaleString()}</span>–
        <span className="text-slate-300">{to.toLocaleString()}</span> of{" "}
        <span className="text-slate-300">{total.toLocaleString()}</span>
      </p>
      <div className="flex items-center gap-1">
        <button
          onClick={() => onPage(page - 1)}
          disabled={page <= 1}
          className="btn btn-secondary btn-icon disabled:opacity-30"
          aria-label="Previous page"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
        {windowStart > 1 ? (
          <>
            <PageButton n={1} active={page === 1} onClick={onPage} />
            {windowStart > 2 ? <span className="px-1 text-slate-600">…</span> : null}
          </>
        ) : null}
        {numbers.map((n) => (
          <PageButton key={n} n={n} active={page === n} onClick={onPage} />
        ))}
        {windowEnd < pages ? (
          <>
            {windowEnd < pages - 1 ? <span className="px-1 text-slate-600">…</span> : null}
            <PageButton n={pages} active={page === pages} onClick={onPage} />
          </>
        ) : null}
        <button
          onClick={() => onPage(page + 1)}
          disabled={page >= pages}
          className="btn btn-secondary btn-icon disabled:opacity-30"
          aria-label="Next page"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

function PageButton({ n, active, onClick }: { n: number; active: boolean; onClick: (n: number) => void }) {
  return (
    <button
      onClick={() => onClick(n)}
      className={cn(
        "h-8 min-w-8 rounded-lg border px-2 text-[11px] font-semibold tabular-nums transition",
        active
          ? "border-[#7c66ff]/50 bg-[#7c66ff]/20 text-white"
          : "border-white/10 bg-white/[0.02] text-slate-400 hover:bg-white/5 hover:text-white",
      )}
    >
      {n}
    </button>
  );
}
