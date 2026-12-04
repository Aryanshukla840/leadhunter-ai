"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  Clock,
  Globe2,
  Loader2,
  MapPin,
  Radar,
  RefreshCw,
  Search as SearchIcon,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { api } from "@/lib/api";
import { useFetch } from "@/lib/useFetch";
import { useToast } from "@/lib/toast";
import type { Category, Search } from "@/lib/types";
import { cn, formatDateTime, formatNumber } from "@/lib/utils";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/Badges";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { Tabs } from "@/components/ui/Tabs";
import { PageHeader } from "@/components/instrument/PageHeader";

export default function SearchesPage() {
  const toast = useToast();
  const [filter, setFilter] = useState("all");
  const [deleting, setDeleting] = useState<string | null>(null);
  const { data: searches, loading, reload } = useFetch<Search[]>("/searches");
  const { data: categories } = useFetch<Category[]>("/meta/categories");
  const categoryLabel = (key: string | null) =>
    categories?.find((c) => c.key === key)?.label || key || "Discovery search";

  const counts = useMemo(() => {
    const rows = searches ?? [];
    return {
      all: rows.length,
      running: rows.filter((s) => ["queued", "running", "verifying"].includes(s.status)).length,
      completed: rows.filter((s) => s.status === "completed").length,
      failed: rows.filter((s) => s.status === "failed").length,
    };
  }, [searches]);

  const filtered = useMemo(() => {
    const rows = searches ?? [];
    if (filter === "running") return rows.filter((s) => ["queued", "running", "verifying"].includes(s.status));
    if (filter !== "all") return rows.filter((s) => s.status === filter);
    return rows;
  }, [searches, filter]);

  const remove = async (search: Search) => {
    setDeleting(search.id);
    try {
      await api.del(`/searches/${search.id}`);
      toast.success("Search deleted");
      await reload(true);
    } catch (err) {
      toast.error("Could not delete", err instanceof Error ? err.message : undefined);
    } finally {
      setDeleting(null);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        kicker="Archive"
        title="Searches"
        description="Every search runs in the background and stores its own location progress."
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => void reload()}>
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </Button>
            <Link href="/discover" className="btn btn-primary btn-sm">
              <Radar className="h-3.5 w-3.5" /> New search
            </Link>
          </>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          value={filter}
          onChange={setFilter}
          items={[
            { key: "all", label: "All", count: counts.all },
            { key: "running", label: "Running", count: counts.running },
            { key: "completed", label: "Completed", count: counts.completed },
            { key: "failed", label: "Failed", count: counts.failed },
          ]}
        />
        <p className="font-mono text-[9.5px] uppercase tracking-[0.05em] text-slate-500">
          Tip: results stay linked to their search for filtering and export
        </p>
      </div>

      {loading && !searches ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-[92px] w-full" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon={<SearchIcon className="h-5 w-5" />}
            title={filter === "all" ? "No searches yet" : "Nothing in this filter"}
            description={
              filter === "all"
                ? "Choose a city and category to run your first free OpenStreetMap discovery."
                : "Try another filter or start a new discovery search."
            }
            action={
              <Link href="/discover" className="btn btn-primary btn-sm">
                Start a search
              </Link>
            }
          />
        </Card>
      ) : (
        <div className="space-y-2">
          {filtered.map((search) => {
            const running = ["queued", "running", "verifying"].includes(search.status);
            const locationLabel =
              search.mode === "country"
                ? `${search.country || search.country_code || "Country"} · top ${search.total_locations} cities`
                : search.mode === "multi_city"
                  ? `${search.total_locations} locations`
                  : search.city || search.country || "—";
            return (
              <Card key={search.id} className="group overflow-hidden transition hover:border-[rgba(148,180,220,0.20)]">
                <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
                  <Link href={`/searches/${search.id}`} className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-[13.5px] font-semibold text-white">
                        {search.category ? categoryLabel(search.category) : search.keyword || "Discovery search"}
                      </h3>
                      <StatusBadge status={search.status} />
                      <span className="chip !text-[9px]">
                        {search.provider === "overpass" ? "OSM" : "Google"}
                      </span>
                    </div>
                    <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[9.5px] uppercase tracking-[0.04em] text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3" /> {locationLabel}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" /> {formatDateTime(search.created_at)}
                      </span>
                      {search.total_locations > 0 ? (
                        <span className="tabular-nums">
                          {search.completed_locations}/{search.total_locations} locations
                        </span>
                      ) : null}
                    </p>
                    {search.status === "failed" && search.error ? (
                      <p className="mt-1.5 line-clamp-1 text-[10px] text-rose-300/80">{search.error}</p>
                    ) : null}
                  </Link>

                  <div className="flex shrink-0 flex-col gap-2 sm:w-[300px]">
                    <div className="grid grid-cols-4 gap-2 text-center">
                      <Metric label="Found" value={search.total_found} />
                      <Metric label="New" value={search.new_found} tone="text-lime-300" />
                      <Metric label="No site" value={search.no_website_found} tone="text-amber-300" />
                      <Metric label="Dupes" value={search.duplicate_found} />
                    </div>
                    {running ? (
                      <div className="flex items-center gap-2">
                        <div className="h-1 flex-1 overflow-hidden rounded-full bg-[rgba(148,180,220,0.10)]">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#4c8dff] to-[#38e1ff] transition-all duration-700"
                            style={{ width: `${Math.max(search.progress, 4)}%` }}
                          />
                        </div>
                        <span className="flex w-11 items-center justify-end gap-1 font-mono text-[9px] tabular-nums text-slate-400">
                          <Loader2 className="h-2.5 w-2.5 animate-spin" /> {search.progress}%
                        </span>
                      </div>
                    ) : null}
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <Link
                      href={`/searches/${search.id}`}
                      className="btn btn-secondary btn-sm"
                      aria-label="Open search"
                    >
                      Open <ArrowRight className="h-3 w-3" />
                    </Link>
                    <button
                      onClick={() => void remove(search)}
                      disabled={deleting === search.id}
                      className="rounded-lg p-1.5 text-slate-600 transition hover:bg-rose-400/10 hover:text-rose-300 disabled:opacity-40"
                      aria-label="Delete search"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <InfoCard
          icon={Globe2}
          title="Free discovery"
          text="OpenStreetMap searches are keyless and unlimited within fair-use limits. Coverage depends on local mapping activity."
        />
        <InfoCard
          icon={TrendingUp}
          title="Background jobs"
          text="Searches keep running after you navigate away. Progress and per-location errors are stored in the database."
        />
        <InfoCard
          icon={Clock}
          title="Interrupted jobs"
          text="If the server restarts mid-search, the job is marked failed so you always know its real state."
        />
      </div>
    </div>
  );
}

function Metric({ label, value, tone = "text-slate-200" }: { label: string; value: number; tone?: string }) {
  return (
    <div className="rounded-lg border border-[rgba(148,180,220,0.08)] bg-[rgba(160,200,255,0.02)] px-1.5 py-1.5">
      <p className="font-mono text-[8px] font-medium uppercase tracking-[0.08em] text-slate-600">{label}</p>
      <p className={cn("font-display text-[14px] font-semibold tabular-nums", tone)}>{formatNumber(value)}</p>
    </div>
  );
}

function InfoCard({
  icon: Icon,
  title,
  text,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  text: string;
}) {
  return (
    <Card className="p-4">
      <div className="mb-2 flex items-center gap-2">
        <Icon className="h-3.5 w-3.5 text-cyan-signal" />
        <h3 className="font-display text-[11.5px] font-semibold text-white">{title}</h3>
      </div>
      <p className="text-[10.5px] leading-relaxed text-slate-500">{text}</p>
    </Card>
  );
}
