"use client";

import { cn } from "@/lib/utils";

export function Toggle({
  checked,
  onChange,
  label,
  description,
  disabled,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  description?: string;
  disabled?: boolean;
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-3",
        disabled && "cursor-not-allowed opacity-50",
      )}
    >
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative mt-0.5 h-5 w-9 shrink-0 rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[rgba(56,225,255,0.55)] focus-visible:ring-offset-2 focus-visible:ring-offset-[#06090f]",
          checked
            ? "border-[rgba(76,141,255,0.65)] bg-[#4c8dff] shadow-[0_0_18px_-4px_rgba(76,141,255,0.75)]"
            : "border-[rgba(160,200,255,0.14)] bg-[rgba(160,200,255,0.10)]",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 h-3.5 w-3.5 rounded-full bg-white shadow-sm transition-transform",
            checked ? "translate-x-[18px]" : "translate-x-0.5",
          )}
        />
      </button>
      {label || description ? (
        <span className="min-w-0">
          {label ? <span className="block text-xs font-medium text-slate-200">{label}</span> : null}
          {description ? (
            <span className="mt-0.5 block text-[11px] leading-relaxed text-slate-500">{description}</span>
          ) : null}
        </span>
      ) : null}
    </label>
  );
}
