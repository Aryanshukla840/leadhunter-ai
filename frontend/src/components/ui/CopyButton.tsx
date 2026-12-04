"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/lib/utils";

export function CopyButton({
  text,
  label,
  className,
}: {
  text: string;
  label?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <button
      onClick={copy}
      type="button"
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg border border-[rgba(148,180,220,0.14)] bg-[rgba(160,200,255,0.03)] px-2.5 py-1.5 font-mono text-[10.5px] font-medium uppercase tracking-[0.06em] text-slate-300 transition hover:bg-[rgba(160,200,255,0.08)] hover:text-white",
        className,
      )}
    >
      {copied ? <Check className="h-3 w-3 text-lime-300" /> : <Copy className="h-3 w-3" />}
      {copied ? "Copied" : label || "Copy"}
    </button>
  );
}
