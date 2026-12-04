"use client";

import { useMemo, useState } from "react";
import { Search, Sparkles } from "lucide-react";
import type { Category } from "@/lib/types";
import { categoryIcon } from "@/lib/categoryIcons";
import { cn } from "@/lib/utils";

export function CategoryPicker({
  categories,
  category,
  keyword,
  onChange,
}: {
  categories: Category[];
  category: string | null | undefined;
  keyword: string;
  onChange: (next: { category: string | null; keyword: string }) => void;
}) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter((c) => c.label.toLowerCase().includes(q) || c.key.includes(q));
  }, [categories, query]);

  return (
    <div>
      <div className="mb-2 flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-500" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter categories…"
            className="field h-9 pl-7 font-mono text-[10.5px]"
          />
        </div>
        <button
          type="button"
          onClick={() => onChange({ category: null, keyword })}
          className={cn(
            "flex h-8 items-center gap-1.5 rounded-lg border px-2.5 font-mono text-[9.5px] font-medium uppercase tracking-[0.05em] transition",
            !category
              ? "border-[rgba(56,225,255,0.40)] bg-[rgba(56,225,255,0.07)] text-cyan-signal"
              : "border-[rgba(148,180,220,0.12)] bg-[rgba(160,200,255,0.02)] text-slate-400 hover:border-[rgba(148,180,220,0.24)] hover:text-white",
          )}
          title="Search by business-name keyword instead of a category"
        >
          <Sparkles className="h-3 w-3" /> Keyword only
        </button>
      </div>

      <div className="scroll-thin grid max-h-[224px] grid-cols-2 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-3">
        {filtered.map((item) => {
          const Icon = categoryIcon(item.icon);
          const active = category === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onChange({ category: item.key, keyword })}
              className={cn(
                "group flex items-center gap-2 rounded-lg border px-2 py-2 text-left transition duration-200",
                active
                  ? "border-[rgba(56,225,255,0.38)] bg-[rgba(56,225,255,0.07)] text-white shadow-[inset_2px_0_0_#38e1ff]"
                  : "border-[rgba(148,180,220,0.10)] bg-[rgba(160,200,255,0.02)] text-slate-400 hover:border-[rgba(148,180,220,0.22)] hover:bg-white/[0.045] hover:text-slate-200",
              )}
            >
              <span
                className={cn(
                  "flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition",
                  active
                    ? "border-[rgba(56,225,255,0.30)] bg-[rgba(56,225,255,0.10)] text-cyan-signal"
                    : "border-[rgba(148,180,220,0.10)] bg-[rgba(160,200,255,0.03)] text-slate-500 group-hover:text-slate-300",
                )}
              >
                <Icon className="h-3 w-3" />
              </span>
              <span className="truncate text-[10.5px] font-medium">{item.label}</span>
            </button>
          );
        })}
        {filtered.length === 0 ? (
          <p className="col-span-full py-8 text-center text-[11px] text-slate-500">
            No category matches. Use the keyword field below.
          </p>
        ) : null}
      </div>

      <div className="mt-3">
        <label className="field-label" htmlFor="keyword">
          {category ? "Narrow by business name (optional)" : "Business-name keyword"}
        </label>
        <input
          id="keyword"
          value={keyword}
          onChange={(e) => onChange({ category: category || null, keyword: e.target.value })}
          className="field"
          placeholder={
            category ? "e.g. downtown, dental, express…" : "e.g. vegan bakery, yoga studio, plumber"
          }
          maxLength={120}
        />
        <p className="mt-1 font-mono text-[9px] leading-relaxed tracking-[0.01em] text-slate-600">
          {category
            ? "Matches business names that contain this word within the selected category."
            : "Without a category, this searches business names containing your keyword."}
        </p>
      </div>
    </div>
  );
}
