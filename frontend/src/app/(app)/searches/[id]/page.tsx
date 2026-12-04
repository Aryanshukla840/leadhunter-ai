"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Globe2,
  Loader2,
  Map as MapIcon,
  MapPin,
  Radar,
  RefreshCw,
  Search as SearchIcon,
  Star,
  Table2,
  Users,
} from "lucide-react";
import { api, buildQuery } from "@/lib/api";
import { useFetch } from "@/lib/useFetch";
import { useToast } from "@/lib/toast";
import type { Category, Lead, LeadList, LeadStatus, Search } from "@/lib/types";
import { cn, formatDateTime, formatNumber, WEBSITE_META } from "@/lib/utils";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/Badges";
import { Tabs } from "@/components/ui/Tabs";
import { Pagination } from "@/components/ui/Pagination";
import { TableSkeleton, Skeleton } from "@/components/ui/Skeleton";
import { LeadTable } from "@/components/leads/LeadTable";
import { LeadMap } from "@/components/map/LeadMapClient";

export default function SearchDetailPage() {
  const params = useParams<{ id: string }>();
  const searchId = params?.id;
  const toast = useToast();

  const [live, setLive] = useState(true);
  const { data: search, loading: loadingSearch, error } = useFetch<Search>(
    searchId ? `/searches/${searchId}` : null,
    { refreshInterval: live ? 2500 : 0 },
  );
  const { data: categories } = useFetch<Category[]>("/meta/categories");
  const categoryLabel = (key: string | null) =>
    categories?.find((c) => c.key === key)?.label || key || "Discovery search";

  useEffect(() => {
    if (search && ["completed", "failed", "cancelled"].includes(search.status)) {
      setLive(false);
    }
  }, [search]);

  const [tab, setTab] = useState<"table" | "map">("table");
  const [page, setPage] = useState(1);
  const [websiteStatus, setWebsiteStatus] = useState("");
  const [saved, setSaved] = useState<"" | "true" | "false">("");
  const [minScore, setMinScore] = useState("");
  const [qInput, setQInput] = useState("");
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setQ(qInput), 350);
    return () => clearTimeout(timer);
  }, [qInput]);

  useEffect(() => {
    setPage(1);
  }, [websiteStatus, saved, minScore, q]);

  const resultsPath = searchId
    ? `/searches/${searchId}/results${buildQuery({
        page,
        page_size: 25,
        website_status: websiteStatus || undefined,
        saved: saved === "" ? undefined : saved,
        min_score: minScore || undefined,
        q: q.trim() || undefined,
      })}`
    : null;
  const {
    data: results,
    loading: loadingResults,
    reload: reloadResults,
  } = useFetch<LeadList>(resultsPath);

  const summaryText = useMemo(() => {
    if (!search) return "";
    const loc =
      search.mode === "country"
        ? `${search.country || search.country_code} · top cities`
        : search.mode === "multi_city"
          ? `${search.total_locations} locations`
          : search.city || search.country || "—";
    return `${search.category ? categoryLabel(search.category) : search.keyword || "Search"} · ${loc}`;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, categories]);

  const saveLead = async (lead: Lead, nextSaved: boolean) => {
    try {
      await api.patch(`/leads/${lead.id}`, { saved: nextSaved });
      await reloadResults(true);
    } catch (err) {
      toast.error("Could not update lead", err instanceof Error ? err.message : undefined);
    }
  };

  const updateStatus = async (lead: Lead, status: LeadStatus) => {
    try {
      await api.patch(`/leads/${lead.id}`, { status });
      await reloadResults(true);
    } catch (err) {
      toast.error("Could not update status", err instanceof Error ? err.message : undefined);
    }
  };

  const verifyLead = async (lead: Lead) => {
    setBusyId(lead.id);
    try {
      await api.post(`/leads/${lead.id}/verify`);
      toast.success("Website checked", lead.business.name);
      await reloadResults(true);
    } catch (err) {
      toast.error("Verification failed", err instanceof Error ? err.message : undefined);
    } finally {
      setBusyId(null);
    }
  };

  const bulkSave = async () => {
    if (selected.size === 0) return;
    try {
      await api.post("/leads/bulk", { lead_ids: Array.from(selected), saved: true });
      toast.success(`${selected.size} lead${selected.size === 1 ? "" : "s"} saved`);
      setSelected(new Set());
      await reloadResults(true);
    } catch (err) {
      toast.error("Bulk update failed", err instanceof Error ? err.message : undefined);
    }
  };

  const exportResults = async (format: "csv" | "xlsx") => {
    try {
      await api.download(
        "/export/leads",
        {
          format,
          ids: selected.size > 0 ? Array.from(selected).join(",") : undefined,
          website_status: selected.size === 0 ? websiteStatus || undefined : undefined,
          saved: selected.size === 0 && saved !== "" ? saved : undefined,
          min_score: selected.size === 0 ? minScore || undefined : undefined,
        },
        `leadhunter-results.${format}`,
      );
      toast.success(`Exported ${format.toUpperCase()}`);
    } catch (err) {
      toast.error("Export failed", err instanceof Error ? err.message : undefined);
    }
  };

  if (loadingSearch && !search) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-[420px] w-full" />
      </div>
    );
  }

  if (error || !search) {
    return (
      <Card className="p-8 text-center">
        <AlertTriangle className="mx-auto mb-3 h-6 w-6 text-rose-300" />
        <h2 className="font-display text-sm font-semibold text-white">Search not found</h2>
        <p className="mt-1 text-xs text-slate-400">{error || "This search may have been deleted."}</p>
        <Link href="/searches" className="btn btn-secondary btn-sm mt-4">
          Back to searches
        </Link>
      </Card>
    );
  }

  const running = ["queued", "running", "verifying"].includes(search.status);

  return (
    <div className="space-y-4">
      <div className="reveal flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link
            href="/searches"
            className="mb-2 inline-flex items-center gap-1 font-mono text-[9.5px] uppercase tracking-[0.06em] text-slate-500 transition hover:text-white"
          >
            <ArrowLeft className="h-3 w-3" /> All searches
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-[24px] font-semibold tracking-[-0.03em] text-white">
              {search.category ? categoryLabel(search.category) : search.keyword || "Discovery search"}
            </h1>
            <StatusBadge status={search.status} />
          </div>
          <p className="mt-1 text-[12px] text-slate-400">{summaryText}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={() => void exportResults("csv")}>
            <Download className="h-3.5 w-3.5" /> CSV
          </Button>
          <Button variant="secondary" size="sm" onClick={() => void exportResults("xlsx")}>
            <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
          </Button>
          <Link href="/discover" className="btn btn-primary btn-sm">
            <Radar className="h-3.5 w-3.5" /> New search
          </Link>
        </div>
      </div>

      {/* Progress panel */}
      <Card className="overflow-hidden">
        <div className="grid gap-0 md:grid-cols-[1.4fr_1fr]">
          <div className="border-b border-[rgba(148,180,220,0.08)] p-5 md:border-b-0 md:border-r">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {running ? (
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inset-0 animate-ping rounded-full bg-cyan-signal/60" />
                    <span className="relative h-2 w-2 rounded-full bg-cyan-signal" />
                  </span>
                ) : search.status === "completed" ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-lime-300" />
                ) : (
                  <AlertTriangle className="h-3.5 w-3.5 text-rose-300" />
                )}
                <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.10em] text-slate-300">
                  {running
                    ? search.status === "verifying"
                      ? "Verifying websites"
                      : "Discovering businesses"
                    : search.status === "completed"
                      ? "Search completed"
                      : "Search failed"}
                </span>
              </div>
              <span className="font-display text-[13px] font-semibold tabular-nums text-white">
                {search.progress}%
              </span>
            </div>
            <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-[rgba(148,180,220,0.10)]">
              <div
                className={cn(
                  "h-full rounded-full transition-all duration-700",
                  search.status === "failed"
                    ? "bg-rose-400"
                    : "bg-gradient-to-r from-[#4c8dff] via-[#38e1ff] to-[#9fe870]",
                )}
                style={{ width: `${Math.max(search.progress, running ? 4 : 0)}%` }}
              />
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[9px] uppercase tracking-[0.04em] text-slate-500">
              <span>
                {search.completed_locations}/{search.total_locations} locations
              </span>
              <span>Started {formatDateTime(search.started_at || search.created_at)}</span>
              {search.completed_at ? <span>Finished {formatDateTime(search.completed_at)}</span> : null}
              {search.provider === "overpass" ? <span>OpenStreetMap</span> : <span>Google Places</span>}
            </div>
            {search.error ? (
              <p className="mt-3 rounded-lg border border-amber-400/20 bg-amber-400/[0.05] px-3 py-2 text-[10.5px] leading-relaxed text-amber-200/80">
                {search.error}
              </p>
            ) : null}
          </div>
          <div className="grid grid-cols-2 gap-3 p-5">
            <MiniStat label="Found" value={search.total_found} tone="text-white" />
            <MiniStat label="New" value={search.new_found} tone="text-lime-300" />
            <MiniStat label="No site listed" value={search.no_website_found} tone="text-amber-300" />
            <MiniStat label="Duplicates" value={search.duplicate_found} tone="text-slate-400" />
          </div>
        </div>
      </Card>

      {/* Locations */}
      {search.locations.length > 0 ? (
        <Card className="overflow-hidden">
          <CardHeader
            kicker="Progress detail"
            title="Locations"
            subtitle={`${search.completed_locations} of ${search.total_locations} completed`}
          />
          <div className="scroll-thin mt-3 max-h-[240px] overflow-y-auto border-t border-[rgba(148,180,220,0.08)]">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Location</th>
                  <th>Status</th>
                  <th>Found</th>
                  <th>New</th>
                  <th>Radius</th>
                  <th>Error</th>
                </tr>
              </thead>
              <tbody>
                {search.locations.map((loc) => (
                  <tr key={loc.id}>
                    <td
                      className={cn(
                        "border-l-2",
                        loc.status === "completed"
                          ? "border-l-lime-400/60"
                          : loc.status === "failed"
                            ? "border-l-rose-400/60"
                            : "border-l-[rgba(56,225,255,0.45)]",
                      )}
                    >
                      <span className="flex items-center gap-1.5 font-medium text-slate-200">
                        <MapPin className="h-3 w-3 text-slate-500" /> {loc.name}
                      </span>
                      <span className="font-mono text-[9px] uppercase tracking-[0.05em] text-slate-500">
                        {[loc.state, loc.country_code].filter(Boolean).join(", ")}
                      </span>
                    </td>
                    <td>
                      <StatusBadge status={loc.status} />
                    </td>
                    <td className="tabular-nums">{loc.found_count}</td>
                    <td className="tabular-nums text-lime-300/90">{loc.new_count}</td>
                    <td className="text-slate-500">{loc.radius_km ?? "—"} km</td>
                    <td className="max-w-[240px] truncate text-[10px] text-rose-300/80">
                      {loc.error || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : null}

      {/* Results */}
      <Card>
        <div className="flex flex-col gap-3 border-b border-[rgba(148,180,220,0.08)] px-4 py-3.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-[14px] font-semibold text-white">Results</h2>
            <span className="chip">{formatNumber(results?.total ?? 0)}</span>
            {selected.size > 0 ? (
              <span className="chip !border-[rgba(76,141,255,0.30)] !text-[#9cc4ff]">{selected.size} selected</span>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {selected.size > 0 ? (
              <Button variant="secondary" size="sm" onClick={() => void bulkSave()}>
                <Star className="h-3.5 w-3.5" /> Save selected
              </Button>
            ) : null}
            <Tabs
              items={[
                { key: "table", label: <span className="flex items-center gap-1"><Table2 className="h-3 w-3" /> Table</span> },
                { key: "map", label: <span className="flex items-center gap-1"><MapIcon className="h-3 w-3" /> Map</span> },
              ]}
              value={tab}
              onChange={(v) => setTab(v as "table" | "map")}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-2 border-b border-[rgba(148,180,220,0.08)] bg-[rgba(160,200,255,0.015)] px-4 py-3">
          <div className="relative min-w-[180px] flex-1">
            <SearchIcon className="pointer-events-none absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-500" />
            <input
              value={qInput}
              onChange={(e) => setQInput(e.target.value)}
              placeholder="Search results…"
              className="field h-9 pl-7 font-mono text-[10.5px]"
            />
          </div>
          <select
            value={websiteStatus}
            onChange={(e) => setWebsiteStatus(e.target.value)}
            className="field h-9 w-auto font-mono text-[10.5px]"
          >
            <option value="">Any website status</option>
            <option value="NO_WEBSITE_LISTED">No website listed</option>
            <option value="WEBSITE_FOUND">Website found</option>
            <option value="POSSIBLE_WEBSITE">Possible website</option>
            <option value="WEBSITE_INACCESSIBLE">Site inaccessible</option>
            <option value="UNKNOWN">Unverified</option>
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
          {(websiteStatus || saved || minScore || q) ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setWebsiteStatus("");
                setSaved("");
                setMinScore("");
                setQ("");
                setQInput("");
              }}
            >
              Clear
            </Button>
          ) : null}
          <Button variant="ghost" size="sm" onClick={() => void reloadResults()}>
            <RefreshCw className="h-3 w-3" /> Refresh
          </Button>
        </div>

        {tab === "table" ? (
          loadingResults && !results ? (
            <TableSkeleton />
          ) : (
            <LeadTable
              leads={results?.items ?? []}
              selected={selected}
              onSelectedChange={setSelected}
              onSave={saveLead}
              onStatus={updateStatus}
              onVerify={verifyLead}
              busyId={busyId}
              emptyAction={
                running ? (
                  <span className="inline-flex items-center gap-2 text-xs text-slate-400">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> Results appear as locations finish…
                  </span>
                ) : (
                  <Link href="/discover" className="btn btn-primary btn-sm">Run another search</Link>
                )
              }
            />
          )
        ) : (
          <div className="p-3">
            <LeadMap leads={results?.items ?? []} className="h-[520px]" />
            <p className="mt-2 px-1 text-[10px] text-slate-500">
              Showing mapped businesses from this page ({results?.items.length ?? 0} results). Clusters
              expand as you zoom in.
            </p>
          </div>
        )}

        {results && results.total > 0 ? (
          <div className="border-t border-[rgba(148,180,220,0.08)] px-4 py-3">
            <Pagination
              page={results.page}
              pages={results.pages}
              total={results.total}
              pageSize={results.page_size}
              onPage={setPage}
            />
          </div>
        ) : null}
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-2 px-1 font-mono text-[9px] uppercase tracking-[0.04em] text-slate-600">
        <span>
          {search.provider === "overpass"
            ? "Business data © OpenStreetMap contributors (ODbL 1.0)."
            : "Place data from Google Places, subject to Google terms."}
        </span>
        <span className="flex items-center gap-1">
          <Clock className="h-3 w-3" /> Search ID {search.id.slice(0, 8)}
        </span>
      </div>
    </div>
  );
}

function MiniStat({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className="rounded-lg border border-[rgba(148,180,220,0.08)] bg-[rgba(160,200,255,0.02)] px-3 py-2.5">
      <p className="font-mono text-[8.5px] font-medium uppercase tracking-[0.08em] text-slate-500">{label}</p>
      <p className={cn("mt-0.5 font-display text-xl font-semibold tabular-nums tracking-tight", tone)}>
        {formatNumber(value)}
      </p>
    </div>
  );
}
