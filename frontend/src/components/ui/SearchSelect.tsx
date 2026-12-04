"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SelectOption {
  value: string;
  label: string;
  hint?: string;
}

export function SearchSelect({
  options,
  value,
  onChange,
  placeholder = "Select…",
  searchPlaceholder = "Search…",
  disabled,
  allowClear,
  className,
  emptyText = "No matches",
}: {
  options: SelectOption[];
  value: string | null | undefined;
  onChange: (value: string | null) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  disabled?: boolean;
  allowClear?: boolean;
  className?: string;
  emptyText?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const ref = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const selected = options.find((o) => o.value === value) || null;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) => o.label.toLowerCase().includes(q) || (o.hint || "").toLowerCase().includes(q),
    );
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  useEffect(() => {
    if (open) {
      setQuery("");
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  return (
    <div ref={ref} className={cn("relative", className)}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "field flex items-center justify-between gap-2 text-left",
          disabled && "cursor-not-allowed opacity-50",
          !selected && "text-slate-500",
        )}
      >
        <span className="truncate">{selected ? selected.label : placeholder}</span>
        <span className="flex shrink-0 items-center gap-1">
          {allowClear && selected ? (
            <span
              role="button"
              tabIndex={0}
              onClick={(e) => {
                e.stopPropagation();
                onChange(null);
              }}
              className="rounded p-0.5 text-slate-500 hover:text-white"
              aria-label="Clear selection"
            >
              <X className="h-3 w-3" />
            </span>
          ) : null}
          <ChevronDown className={cn("h-3.5 w-3.5 text-slate-500 transition", open && "rotate-180")} />
        </span>
      </button>

      {open ? (
        <div className="absolute z-50 mt-1.5 w-full overflow-hidden rounded-xl border border-[rgba(160,200,255,0.18)] bg-[#0d141f] shadow-[0_30px_80px_-30px_rgba(0,0,0,0.95)]">
          <div className="flex items-center gap-2 border-b border-[rgba(148,180,220,0.10)] px-2.5 py-2">
            <Search className="h-3.5 w-3.5 text-slate-500" />
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full bg-transparent font-mono text-[11px] text-white outline-none placeholder:text-slate-600"
            />
          </div>
          <div className="scroll-thin max-h-64 overflow-y-auto py-1">
            {filtered.length === 0 ? (
              <p className="px-3 py-6 text-center text-xs text-slate-500">{emptyText}</p>
            ) : (
              filtered.slice(0, 400).map((option) => {
                const active = option.value === value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => {
                      onChange(option.value);
                      setOpen(false);
                    }}
                    className={cn(
                      "relative flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition",
                      active
                        ? "bg-[rgba(76,141,255,0.10)] text-white before:absolute before:inset-y-1 before:left-0 before:w-[2px] before:rounded-r before:bg-[#38e1ff]"
                        : "text-slate-300 hover:bg-[rgba(76,141,255,0.10)]",
                    )}
                  >
                    <span className="min-w-0">
                      <span className="block truncate">{option.label}</span>
                      {option.hint ? (
                        <span className="block truncate font-mono text-[10px] text-slate-500">
                          {option.hint}
                        </span>
                      ) : null}
                    </span>
                    {active ? <Check className="h-3.5 w-3.5 shrink-0 text-[#38e1ff]" /> : null}
                  </button>
                );
              })
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
