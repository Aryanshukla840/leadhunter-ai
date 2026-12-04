"use client";

import { cn } from "@/lib/utils";

export interface TabItem {
  key: string;
  label: React.ReactNode;
  count?: number;
}

export function Tabs({
  items,
  value,
  onChange,
  className,
}: {
  items: TabItem[];
  value: string;
  onChange: (key: string) => void;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "no-scrollbar flex gap-1 overflow-x-auto rounded-[10px] border border-[rgba(148,180,220,0.12)] bg-[rgba(4,6,10,0.5)] p-[3px]",
        className,
      )}
    >
      {items.map((item) => {
        const active = item.key === value;
        return (
          <button
            key={item.key}
            onClick={() => onChange(item.key)}
            className={cn(
              "flex shrink-0 items-center gap-1.5 rounded-[7px] px-3 py-1.5 font-mono text-[10.5px] font-medium uppercase tracking-[0.08em] transition",
              active
                ? "bg-[rgba(76,141,255,0.16)] text-white ring-1 ring-inset ring-[rgba(76,141,255,0.30)]"
                : "text-slate-400 hover:bg-white/[0.05] hover:text-slate-200",
            )}
          >
            {item.label}
            {item.count !== undefined ? (
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-[9px] tabular-nums",
                  active ? "bg-white/10 text-white" : "bg-white/5 text-slate-500",
                )}
              >
                {item.count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
