"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Download,
  FileSpreadsheet,
  Filter,
  Loader2,
  Map as MapIcon,
  Plus,
  RefreshCw,
  Search as SearchIcon,
  Star,
  Table2,
  Upload,
  Users,
  X,
} from "lucide-react";
import { api, buildQuery } from "@/lib/api";
import { useFetch } from "@/lib/useFetch";
import { useToast } from "@/lib/toast";
import type {
  Category,
  Country,
  ImportResult,
  Lead,
  LeadList,
  LeadStatus,
} from "@/lib/types";
import { cn, downloadText, formatNumber } from "@/lib/utils";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Tabs } from "@/components/ui/Tabs";
import { Pagination } from "@/components/ui/Pagination";
import { TableSkeleton } from "@/components/ui/Skeleton";
import { LeadTable } from "@/components/leads/LeadTable";
import { LeadMap } from "@/components/map/LeadMapClient";
import { Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/instrument/PageHeader";

export default function LeadsPage() {
  const toast = useToast();
  const [hydrated, setHydrated] = useState(false);
  const [qInput, setQInput] = useState("");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [websiteStatus, setWebsiteStatus] = useState("");
  const [saved, setSaved] = useState<"" | "true" | "false">("");
  const [minScore, setMinScore] = useState("");
  const [country, setCountry] = useState("");
  const [city, setCity] = useState("");
  const [category, setCategory] = useState("");
  const [sort, setSort] = useState("score_desc");
  const [page, setPage] = useState(1);
  const [view, setView] = useState<"table" | "map">("table");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busyId, setBusyId] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  const { data: countries } = useFetch<Country[]>("/geo/countries");
  const { data: categories } = useFetch<Category[]>("/meta/categories");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setQInput(params.get("q") || "");
    setQ(params.get("q") || "");
    setStatus(params.get("status") || "");
    setWebsiteStatus(params.get("website_status") || "");
    setSaved((params.get("saved") as "" | "true" | "false") || "");
    setSort(params.get("sort") || "score_desc");
    setHydrated(true);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setQ(qInput), 350);
    return () => clearTimeout(timer);
  }, [qInput]);

  useEffect(() => {
    setPage(1);
  }, [q, status, websiteStatus, saved, minScore, country, city, category, sort]);

  const filterQuery = {
    q: q.trim() || undefined,
    status: status || undefined,
    website_status: websiteStatus || undefined,
    saved: saved === "" ? undefined : saved,
    min_score: minScore || undefined,
    country_code: country || undefined,
    city: city.trim() || undefined,
    category_key: category || undefined,
    sort,
  };

  const listPath = `/leads${buildQuery({ ...filterQuery, page, page_size: 25 })}`;
  const {
    data: leads,
    loading,
    reload,
  } = useFetch<LeadList>(hydrated ? listPath : null);

  const mapPath = `/leads${buildQuery({ ...filterQuery, page: 1, page_size: 200 })}`;
  const { data: mapLeads, loading: loadingMap } = useFetch<LeadList>(
    hydrated && view === "map" ? mapPath : null,
  );

  const activeFilters = [q, status, websiteStatus, saved, minScore, country, city, category].filter(
    Boolean,
  ).length;

  const resetFilters = () => {
    setQInput("");
    setQ("");
    setStatus("");
    setWebsiteStatus("");
    setSaved("");
    setMinScore("");
    setCountry("");
    setCity("");
    setCategory("");
    setSort("score_desc");
  };

  const saveLead = async (lead: Lead, nextSaved: boolean) => {
    try {
      await api.patch(`/leads/${lead.id}`, { saved: nextSaved });
      await reload(true);
    } catch (err) {
      toast.error("Could not update lead", err instanceof Error ? err.message : undefined);
    }
  };

  const updateStatus = async (lead: Lead, nextStatus: LeadStatus) => {
    try {
      await api.patch(`/leads/${lead.id}`, { status: nextStatus });
      await reload(true);
    } catch (err) {
      toast.error("Could not update status", err instanceof Error ? err.message : undefined);
    }
  };

  const verifyLead = async (lead: Lead) => {
    setBusyId(lead.id);
    try {
      const res = await api.post<{ verification: { result: string; notes: string | null } }>(
        `/leads/${lead.id}/verify`,
      );
      toast.success("Website checked", `${lead.business.name}: ${res.verification.result.replace(/_/g, " ")}`);
      await reload(true);
    } catch (err) {
      toast.error("Verification failed", err instanceof Error ? err.message : undefined);
    } finally {
      setBusyId(null);
    }
  };

  const bulkStatus = async (nextStatus: LeadStatus) => {
    if (selected.size === 0) return;
    try {
      await api.post("/leads/bulk", { lead_ids: Array.from(selected), status: nextStatus });
      toast.success(`Updated ${selected.size} lead${selected.size === 1 ? "" : "s"}`);
      setSelected(new Set());
      await reload(true);
    } catch (err) {
      toast.error("Bulk update failed", err instanceof Error ? err.message : undefined);
    }
  };

  const bulkSave = async (nextSaved: boolean) => {
    if (selected.size === 0) return;
    try {
      await api.post("/leads/bulk", { lead_ids: Array.from(selected), saved: nextSaved });
      toast.success(`${nextSaved ? "Saved" : "Unsaved"} ${selected.size} lead${selected.size === 1 ? "" : "s"}`);
      setSelected(new Set());
      await reload(true);
    } catch (err) {
      toast.error("Bulk update failed", err instanceof Error ? err.message : undefined);
    }
  };

  const doExport = async (format: "csv" | "xlsx", selectedOnly: boolean) => {
    try {
      await api.download(
        "/export/leads",
        {
          format,
          ...(selectedOnly
            ? { ids: Array.from(selected).join(",") }
            : {
                ...filterQuery,
                saved: saved === "" ? undefined : saved,
                min_score: minScore || undefined,
              }),
        },
        `leadhunter-leads.${format}`,
      );
      toast.success(`Exported ${format.toUpperCase()}`);
      setExportOpen(false);
    } catch (err) {
      toast.error("Export failed", err instanceof Error ? err.message : undefined);
    }
  };

  const total = leads?.total ?? 0;

  return (
    <div className="space-y-4">
      <PageHeader
        kicker="Pipeline"
        title={
          <span className="flex items-center gap-2.5">
            Leads
            <span className="chip font-mono tabular-nums">{formatNumber(total)}</span>
          </span>
        }
        description="Every business you discover becomes a lead record with its own CRM state."
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => setImportOpen(true)}>
              <Upload className="h-3.5 w-3.5" /> Import
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setExportOpen(true)}>
              <Download className="h-3.5 w-3.5" /> Export
            </Button>
            <Link href="/discover" className="btn btn-primary btn-sm">
              <Plus className="h-3.5 w-3.5" /> Discover
            </Link>
          </>
        }
      />

      {/* Filters */}
      <div className="rounded-xl border border-[rgba(148,180,220,0.10)] bg-[rgba(10,15,24,0.55)] p-3">
        <div className="flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1">
              <SearchIcon className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <input
                value={qInput}
                onChange={(e) => setQInput(e.target.value)}
                placeholder="Search name, city, address…"
                className="field h-9 pl-8 text-[11.5px]"
              />
            </div>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="field h-9 w-auto text-[11px]"
            >
              <option value="">Any status</option>
              <option value="new">New</option>
              <option value="contacted">Contacted</option>
              <option value="interested">Interested</option>
              <option value="follow_up">Follow up</option>
              <option value="converted">Converted</option>
              <option value="not_interested">Not interested</option>
            </select>
            <select
              value={websiteStatus}
              onChange={(e) => setWebsiteStatus(e.target.value)}
              className="field h-9 w-auto text-[11px]"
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
              className="field h-9 w-auto text-[11px]"
            >
              <option value="">All leads</option>
              <option value="true">Saved only</option>
              <option value="false">Not saved</option>
            </select>
            <select
              value={minScore}
              onChange={(e) => setMinScore(e.target.value)}
              className="field h-9 w-auto text-[11px]"
            >
              <option value="">Any score</option>
              {[30, 50, 70, 80].map((n) => (
                <option key={n} value={n}>{n}+ score</option>
              ))}
            </select>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="field h-9 w-auto text-[11px]"
            >
              <option value="score_desc">Highest score</option>
              <option value="score_asc">Lowest score</option>
              <option value="created_desc">Newest</option>
              <option value="created_asc">Oldest</option>
              <option value="name_asc">Name A–Z</option>
              <option value="rating_desc">Highest rating</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <select
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="field h-9 w-auto max-w-[180px] text-[11px]"
              >
                <option value="">Any country</option>
                {(countries ?? []).map((c) => (
                  <option key={c.code} value={c.code}>{c.name}</option>
                ))}
              </select>
            </div>
            <input
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="City contains…"
              className="field h-9 w-[150px] text-[11px]"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="field h-9 w-auto max-w-[180px] text-[11px]"
            >
              <option value="">Any category</option>
              {(categories ?? []).map((c) => (
                <option key={c.key} value={c.key}>{c.label}</option>
              ))}
            </select>
            {activeFilters > 0 ? (
              <button
                onClick={resetFilters}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-[rgba(160,200,255,0.18)] px-2.5 font-mono text-[10px] uppercase tracking-[0.06em] text-slate-400 transition hover:bg-[rgba(160,200,255,0.06)] hover:text-white"
              >
                <X className="h-3 w-3" /> Clear {activeFilters}
              </button>
            ) : (
              <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.06em] text-slate-600">
                <Filter className="h-3 w-3" /> Filters apply instantly
              </span>
            )}
            <div className="flex-1" />
            <Tabs
              items={[
                { key: "table", label: <span className="flex items-center gap-1"><Table2 className="h-3 w-3" /> Table</span> },
                { key: "map", label: <span className="flex items-center gap-1"><MapIcon className="h-3 w-3" /> Map</span> },
              ]}
              value={view}
              onChange={(v) => setView(v as "table" | "map")}
            />
            <Button variant="ghost" size="sm" onClick={() => void reload()}>
              <RefreshCw className="h-3 w-3" />
            </Button>
          </div>
        </div>
      </div>

      {/* Bulk bar */}
      {selected.size > 0 ? (
        <div className="sticky top-[60px] z-20 flex flex-wrap items-center gap-2 rounded-xl border border-[rgba(76,141,255,0.22)] bg-[rgba(76,141,255,0.08)] px-3 py-2 backdrop-blur">
          <span className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#9cc4ff]">
            {selected.size} selected
          </span>
          <span className="h-4 w-px bg-[rgba(148,180,220,0.14)]" />
          <select
            defaultValue=""
            onChange={(e) => {
              if (e.target.value) void bulkStatus(e.target.value as LeadStatus);
              e.target.value = "";
            }}
            className="field h-9 w-auto text-[10.5px]"
          >
            <option value="" disabled>Set status…</option>
            <option value="new">New</option>
            <option value="contacted">Contacted</option>
            <option value="interested">Interested</option>
            <option value="follow_up">Follow up</option>
            <option value="converted">Converted</option>
            <option value="not_interested">Not interested</option>
          </select>
          <Button variant="secondary" size="sm" onClick={() => void bulkSave(true)}>
            <Star className="h-3 w-3" /> Save
          </Button>
          <Button variant="ghost" size="sm" onClick={() => void bulkSave(false)}>
            Unsave
          </Button>
          <Button variant="secondary" size="sm" onClick={() => void doExport("csv", true)}>
            <Download className="h-3 w-3" /> Export selected
          </Button>
          <div className="flex-1" />
          <button
            onClick={() => setSelected(new Set())}
            className="rounded p-1 text-slate-400 hover:bg-white/[0.06] hover:text-white"
            aria-label="Clear selection"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      <Card className="overflow-hidden">
        {view === "table" ? (
          loading && !leads ? (
            <TableSkeleton rows={8} cols={6} />
          ) : (
            <LeadTable
              leads={leads?.items ?? []}
              selected={selected}
              onSelectedChange={setSelected}
              onSave={saveLead}
              onStatus={updateStatus}
              onVerify={verifyLead}
              busyId={busyId}
              emptyAction={
                activeFilters > 0 ? (
                  <Button variant="secondary" size="sm" onClick={resetFilters}>
                    Clear filters
                  </Button>
                ) : (
                  <Link href="/discover" className="btn btn-primary btn-sm">
                    Discover leads
                  </Link>
                )
              }
            />
          )
        ) : (
          <div className="p-3">
            {loadingMap && !mapLeads ? (
              <div className="flex h-[540px] items-center justify-center text-xs text-slate-500">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading map…
              </div>
            ) : (
              <LeadMap leads={mapLeads?.items ?? []} className="h-[540px]" />
            )}
            <p className="mt-2 px-1 text-[10px] text-slate-500">
              Map shows up to 200 matching leads. Use filters to narrow the territory.
            </p>
          </div>
        )}

        {view === "table" && leads && leads.total > 0 ? (
          <div className="border-t border-[rgba(148,180,220,0.10)] px-4 py-3">
            <Pagination
              page={leads.page}
              pages={leads.pages}
              total={leads.total}
              pageSize={leads.page_size}
              onPage={setPage}
            />
          </div>
        ) : null}
      </Card>

      {total === 0 && activeFilters === 0 && !loading ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <StepCard n="01" title="Discover" text="Run a free city search for a category you can serve." />
          <StepCard n="02" title="Qualify" text="Filter to no website listed and verify each link." />
          <StepCard n="03" title="Contact" text="Open WhatsApp, record the touch, schedule follow-up." />
        </div>
      ) : null}

      <ImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={async (result) => {
          toast.success(
            `${result.imported} imported`,
            result.skipped ? `${result.skipped} skipped · ${result.errors.length} errors` : undefined,
          );
          await reload(true);
        }}
      />

      <Modal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        title="Export leads"
        description={`${formatNumber(total)} lead${total === 1 ? "" : "s"} match the current filters.`}
        footer={<Button variant="ghost" onClick={() => setExportOpen(false)}>Close</Button>}
      >
        <div className="space-y-2">
          <ExportRow
            icon={Download}
            title="CSV · filtered results"
            description="All leads matching the current filters, with spreadsheet-injection protection."
            onClick={() => void doExport("csv", false)}
          />
          <ExportRow
            icon={FileSpreadsheet}
            title="Excel · filtered results"
            description="XLSX workbook with the same filtered dataset."
            onClick={() => void doExport("xlsx", false)}
          />
          {selected.size > 0 ? (
            <ExportRow
              icon={Star}
              title={`CSV · ${selected.size} selected`}
              description="Only the leads you selected in the table."
              onClick={() => void doExport("csv", true)}
            />
          ) : null}
        </div>
        <p className="mt-3 text-[10px] leading-relaxed text-slate-500">
          Exports contain business data from public sources. Use it responsibly and comply with
          applicable marketing and privacy laws.
        </p>
      </Modal>
    </div>
  );
}

function StepCard({ n, title, text }: { n: string; title: string; text: string }) {
  return (
    <Card className="p-4">
      <p className="mb-1.5 font-mono text-[10px] tabular-nums text-cyan-signal">{n}</p>
      <h3 className="font-display text-[12px] font-semibold text-white">{title}</h3>
      <p className="mt-1 text-[10.5px] leading-relaxed text-slate-500">{text}</p>
    </Card>
  );
}

function ExportRow({
  icon: Icon,
  title,
  description,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-xl border border-[rgba(148,180,220,0.10)] bg-[rgba(160,200,255,0.02)] p-3 text-left transition hover:border-[rgba(76,141,255,0.35)] hover:bg-[rgba(76,141,255,0.06)]"
    >
      <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[rgba(148,180,220,0.12)] bg-[rgba(76,141,255,0.06)] text-cyan-signal">
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[12px] font-semibold text-white">{title}</p>
        <p className="text-[10px] leading-relaxed text-slate-500">{description}</p>
      </div>
      <ArrowRight className="h-3.5 w-3.5 text-slate-600" />
    </button>
  );
}

function ImportModal({
  open,
  onClose,
  onImported,
}: {
  open: boolean;
  onClose: () => void;
  onImported: (result: ImportResult) => Promise<void> | void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setFile(null);
      setResult(null);
      setError(null);
    }
  }, [open]);

  const upload = async () => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await api.upload<ImportResult>("/leads/import", form);
      setResult(res);
      await onImported(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Import leads"
      description="CSV or Excel. Required column: name (or business)."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Close</Button>
          <Button variant="primary" onClick={() => void upload()} loading={busy} disabled={!file}>
            <Upload className="h-3.5 w-3.5" /> Import file
          </Button>
        </>
      }
    >
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          const dropped = e.dataTransfer.files?.[0];
          if (dropped) setFile(dropped);
        }}
        className={cn(
          "flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-10 text-center transition",
          drag
            ? "border-[rgba(76,141,255,0.60)] bg-[rgba(76,141,255,0.10)]"
            : "border-[rgba(160,200,255,0.22)] bg-[rgba(76,141,255,0.04)]",
        )}
      >
        <Upload className="mb-3 h-6 w-6 text-slate-500" />
        {file ? (
          <>
            <p className="text-[12.5px] font-semibold text-white">{file.name}</p>
            <p className="text-[10px] text-slate-500">{(file.size / 1024).toFixed(0)} KB</p>
            <button
              onClick={() => setFile(null)}
              className="mt-2 text-[10px] text-rose-300 hover:text-rose-200"
            >
              Remove
            </button>
          </>
        ) : (
          <>
            <label className="cursor-pointer text-[12.5px] font-medium text-slate-200">
              <span className="text-cyan-signal">Choose a file</span> or drag and drop
              <input
                type="file"
                accept=".csv,.xlsx,.xls"
                className="hidden"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
            </label>
            <p className="mt-1 text-[10px] text-slate-500">CSV, XLSX, or XLS · max 8 MB</p>
          </>
        )}
      </div>

      <div className="mt-4 rounded-xl border border-[rgba(148,180,220,0.10)] bg-[rgba(160,200,255,0.02)] p-3.5">
        <p className="text-[11px] font-semibold text-slate-200">Supported columns</p>
        <p className="mt-1 text-[10px] leading-relaxed text-slate-500">
          name, category, category_key, country_code, country, state, city, address, phone, website,
          rating, reviews, lat, lng
        </p>
        <button
          onClick={() =>
            downloadText(
              "leadhunter-import-template.csv",
              "name,category,category_key,country_code,country,state,city,address,phone,website,rating,reviews,lat,lng\n",
              "text/csv",
            )
          }
          className="mt-2 font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-cyan-signal hover:text-white"
        >
          Download blank template
        </button>
      </div>

      {error ? (
        <p className="mt-3 rounded-lg border border-rose-400/25 bg-rose-400/[0.07] px-3 py-2 text-[11px] text-rose-300">
          {error}
        </p>
      ) : null}

      {result ? (
        <div className="mt-3 rounded-lg border border-lime-400/20 bg-lime-400/[0.05] p-3">
          <p className="text-[11px] font-semibold text-lime-200">
            Imported {result.imported} · skipped {result.skipped} · errors {result.errors.length}
          </p>
          {result.errors.length > 0 ? (
            <ul className="mt-1.5 space-y-0.5 text-[9.5px] text-rose-300/80">
              {result.errors.slice(0, 6).map((err, i) => (
                <li key={i}>• {err}</li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </Modal>
  );
}
