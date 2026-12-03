"use client";

import dynamic from "next/dynamic";
import { MapPin } from "lucide-react";
import type { Lead } from "@/lib/types";

export const LeadMap = dynamic(() => import("./LeadMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[560px] items-center justify-center rounded-xl border border-white/8 bg-white/[0.02]">
      <div className="flex items-center gap-2 text-xs text-slate-500">
        <MapPin className="h-4 w-4" /> Loading map…
      </div>
    </div>
  ),
});

export type { Lead };
