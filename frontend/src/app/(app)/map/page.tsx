"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ChevronRight,
  Globe2,
  Layers,
  Loader2,
  MapPin,
  RefreshCw,
  Star,
  Target,
  Users,
} from "lucide-react";
import { buildQuery } from "@/lib/api";
import { useFetch } from "@/lib/useFetch";
import type { LeadList } from "@/lib/types";
import { cn, formatNumber, scoreTone } from "@/lib/utils";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { LeadMap } from "@/components/map/LeadMapClient";
import { ScoreRing } from "@/components/ui/ScoreRing";
import { PageHeader } from "@/components/instrument/PageHeader";

const WEBSITE_FILTERS = [
  { value: "", label: "All businesses" },
  { value: "NO_WEBSITE_LISTED", label: "No website listed" },
  { value: "WEBSITE_FOUND", label: "Website found" },
  { value: "POSSIBLE_WEBSITE", label: "Possible website" },
  { value: "WEBSITE_INACCESSIBLE", label: "Site inaccessible" },
  { value: "UNKNOWN", label: "Unverified" },
];

export default function MapPage() {
  const [websiteStatus, setWebsiteStatus] = useState("");
  const [saved, setSaved] = useState<"" | "true" | "false">("");
  const [minScore, setMinScore] = useState("");
  const [phoneOnly, setPhoneOnly] = useState(false);
  const [showList, setShowList] = useState(true);

  const query = buildQuery({
    page: 1,
    page_size: 200,
    website_status: websiteStatus || undefined,
    saved: saved === "" ? undefined : saved,
    min_score: minScore || undefined,
    has_phone: phoneOnly ? true : undefined,
    has_coords: true,
    sort: "score_desc",
  });

  const { data, loading, reload } = useFetch<LeadList>(`/leads${query}`);
  const leads = data?.items ?? [];

  const stats = useMemo(() => {
    const rows = leads;
    const noSite = rows.filter((l) => l.website_status === "NO_WEBSITE_LISTED").length;
    const savedCount = rows.filter((l) => l.saved).length;
    const avg =
      rows.length > 0
        ? Math.round(
            rows.reduce((sum, row) => sum + (row.lead_score ?? 0), 0) /
              rows.filter((r) => r.lead_score !== null).length || 0,
          )
        : 0;
    return { noSite, savedCount, avg: Number.isFinite(avg) ? avg : 0 };
  }, [leads]);

  const clear = () => {
    setWebsiteStatus("");
    setSaved("");
    setMinScore("");
    setPhoneOnly(false);
  };

  const active = [websiteStatus, saved, minScore, phoneOnly ? "phone" : ""].filter(Boolean).length;

  return (
    <div className="space-y-4">
      <PageHeader
        kicker="Territory"
        title="Global map"
        description="Visualise your pipeline. Clusters show density; zoom in to see individual businesses."
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => void reload()}>
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setShowList((v) => !v)}>
              <Layers className="h-3.5 w-3.5" /> {showList ? "Hide list" : "Show list"}
            </Button>
            <Link href="/discover" className="btn btn-primary btn-sm">
              <Target className="h-3.5 w-3.5" /> Discover
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-2 divide-[rgba(148,180,220,0.08)] overflow-hidden rounded-xl border border-[rgba(148,180,220,0.12)] bg-[rgba(160,200,255,0.02)] sm:grid-cols-4 sm:divide-x">
        <MapStat icon={MapPin} label="Mapped leads" value={formatNumber(leads.length)} hint={data ? `of ${formatNumber(data.total)} matching` : ""} />
        <MapStat icon={Globe2} label="No site listed" value={formatNumber(stats.noSite)} hint="Opportunity, not proof" tone="text-amber-300" />
        <MapStat icon={Star} label="Saved" value={formatNumber(stats.savedCount)} hint="In this view" tone="text-[#9cc4ff]" />
        <MapStat icon={Users} label="Average score" value={String(stats.avg || "—")} hint="0–100" tone={scoreTone(stats.avg).text} />
      </div>

      <Card className="sticky top-3 z-10 flex flex-wrap items-end gap-2 border-[rgba(148,180,220,0.12)] bg-[rgba(10,15,24,0.82)] p-3 backdrop-blur-xl">
        <select
          value={websiteStatus}
          onChange={(e) => setWebsiteStatus(e.target.value)}
          className="field h-9 w-auto font-mono text-[10.5px]"
        >
          {WEBSITE_FILTERS.map((f) => (
            <option key={f.value} value={f.value}>{f.label}</option>
          ))}
        </select>
        <select
          value={saved}
          onChange={(e) => setSaved(e.target.value as "" | "true" | "false")}
          className="field h-9 w-auto font-mono text-[10.5px]"
        >
          <option value="">All leads</option>
          <option value="true">Saved only</option>
          <option value="false">Not saved</option>
        </select>
        <select
          value={minScore}
          onChange={(e) => setMinScore(e.target.value)}
          className="field h-9 w-auto font-mono text-[10.5px]"
        >
          <option value="">Any score</option>
          {[30, 50, 70, 80].map((n) => (
            <option key={n} value={n}>{n}+ score</option>
          ))}
        </select>
        <label className="flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-[rgba(148,180,220,0.12)] bg-[rgba(160,200,255,0.02)] px-2.5 font-mono text-[9.5px] uppercase tracking-[0.05em] text-slate-400">
          <input
            type="checkbox"
            checked={phoneOnly}
            onChange={(e) => setPhoneOnly(e.target.checked)}
            className="h-3 w-3 accent-[#4c8dff]"
          />
          With phone
        </label>
        {active > 0 ? (
          <button onClick={clear} className="h-9 rounded-lg px-2.5 font-mono text-[9.5px] uppercase tracking-[0.05em] text-slate-400 transition hover:bg-white/5 hover:text-white">
            Clear filters
          </button>
        ) : null}
        <div className="flex-1" />
        <span className="inline-flex h-9 items-center gap-1 font-mono text-[9px] uppercase tracking-[0.05em] text-slate-600">
          <MapPin className="h-3 w-3" /> Up to 200 business locations
        </span>
      </Card>

      <div className={cn("grid gap-4", showList && "xl:grid-cols-[1fr_360px]")}>
        <div className="relative overflow-hidden rounded-xl border border-[rgba(148,180,220,0.12)]">
          {loading && leads.length === 0 ? (
            <div className="flex h-[620px] items-center justify-center bg-[rgba(160,200,255,0.02)]">
              <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.06em] text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading your leads…
              </div>
            </div>
          ) : (
            <LeadMap leads={leads} className="h-[620px]" />
          )}
        </div>

        {showList ? (
          <Card className="flex max-h-[620px] flex-col overflow-hidden">
            <div className="flex items-center justify-between border-b border-[rgba(148,180,220,0.08)] px-4 py-3">
              <div>
                <p className="label-kicker">This view</p>
                <h2 className="font-display text-[13px] font-semibold text-white">
                  <span className="tabular-nums">{formatNumber(leads.length)}</span> locations
                </h2>
              </div>
              <Link href="/leads" className="btn btn-ghost btn-sm">
                All leads <ChevronRight className="h-3 w-3" />
              </Link>
            </div>
            <div className="scroll-thin flex-1 divide-y divide-[rgba(148,180,220,0.07)] overflow-y-auto">
              {leads.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
                  <Globe2 className="h-6 w-6 text-slate-600" />
                  <p className="text-[11.5px] font-medium text-slate-300">No mapped leads</p>
                  <p className="max-w-[220px] text-[10px] leading-relaxed text-slate-500">
                    Adjust the filters or run a discovery search to populate the map.
                  </p>
                  <Link href="/discover" className="btn btn-primary btn-sm mt-1">
                    Discover leads
                  </Link>
                </div>
              ) : (
                leads.map((lead) => (
                  <Link
                    key={lead.id}
                    href={`/leads/${lead.id}`}
                    className={cn(
                      "group flex items-center gap-2.5 border-l-2 px-4 py-2.5 transition hover:bg-white/[0.03]",
                      lead.website_status === "NO_WEBSITE_LISTED"
                        ? "border-l-amber-400/60"
                        : lead.website_status === "WEBSITE_FOUND"
                          ? "border-l-slate-400/50"
                          : lead.website_status === "POSSIBLE_WEBSITE"
                            ? "border-l-cyan-400/60"
                            : lead.website_status === "WEBSITE_INACCESSIBLE"
                              ? "border-l-rose-400/60"
                              : "border-l-slate-600/50",
                    )}
                  >
                    <ScoreRing score={lead.lead_score} size={32} stroke={3} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[11.5px] font-medium text-slate-200 transition group-hover:text-white">
                        {lead.business.name}
                      </p>
                      <p className="truncate font-mono text-[9px] uppercase tracking-[0.04em] text-slate-500">
                        {[lead.business.city, lead.business.country_code].filter(Boolean).join(", ") || "Location unknown"}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "h-2 w-2 shrink-0 rounded-full",
                        lead.website_status === "NO_WEBSITE_LISTED"
                          ? "bg-amber-400"
                          : lead.website_status === "WEBSITE_FOUND"
                            ? "bg-slate-400"
                            : lead.website_status === "POSSIBLE_WEBSITE"
                              ? "bg-cyan-400"
                              : lead.website_status === "WEBSITE_INACCESSIBLE"
                                ? "bg-rose-400"
                                : "bg-slate-600",
                      )}
                    />
                  </Link>
                ))
              )}
            </div>
            <div className="border-t border-[rgba(148,180,220,0.08)] px-4 py-2">
              <p className="font-mono text-[8.5px] leading-relaxed tracking-[0.02em] text-slate-600">
                Base map © OpenStreetMap contributors. Marker colours reflect website status; scores appear in the popup.
              </p>
            </div>
          </Card>
        ) : null}
      </div>
    </div>
  );
}

function MapStat({
  icon: Icon,
  label,
  value,
  hint,
  tone = "text-slate-100",
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  hint?: string;
  tone?: string;
}) {
  return (
    <div className="p-4">
      <div className="mb-2 flex items-center justify-between">
        <p className="font-mono text-[8.5px] font-medium uppercase tracking-[0.10em] text-slate-500">{label}</p>
        <Icon className="h-3.5 w-3.5 text-slate-600" />
      </div>
      <p className={cn("font-display text-2xl font-semibold tabular-nums tracking-tight", tone)}>{value}</p>
      {hint ? <p className="mt-0.5 font-mono text-[8.5px] uppercase tracking-[0.04em] text-slate-600">{hint}</p> : null}
    </div>
  );
}
