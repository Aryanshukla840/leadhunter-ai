"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, ExternalLink, Loader2, Plus, RefreshCw, RotateCcw, ShieldCheck, StopCircle } from "lucide-react";
import { api } from "@/lib/api";
import { useFetch } from "@/lib/useFetch";
import { useToast } from "@/lib/toast";
import type { WebsiteStatus } from "@/lib/types";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { ScorePill, WebsiteBadge } from "@/components/ui/Badges";
import { Tabs } from "@/components/ui/Tabs";
import { cn, STATUS_META } from "@/lib/utils";
import { SectionLabel } from "@/components/instrument/Telemetry";

type JobDetail = {
  id: string;
  status: string;
  country?: string | null;
  state?: string | null;
  city?: string | null;
  category?: string | null;
  keyword?: string | null;
  scope: string;
  num_queries: number;
  queries_executed: number;
  queries_failed: number;
  leads_found: number;
  leads_new: number;
  progress: number;
  error?: string | null;
  created_at?: string | null;
  started_at?: string | null;
  completed_at?: string | null;
  leads: Array<{
    id: string;
    business_name: string;
    category?: string | null;
    city?: string | null;
    country?: string | null;
    phone?: string | null;
    phone_e164?: string | null;
    email?: string | null;
    official_website?: string | null;
    website_status: string;
    lead_score?: number | null;
    source_url?: string | null;
    source_evidence?: string | null;
    crm_transfer_status: string;
  }>;
  sources: Array<{
    id: string;
    source_url: string;
    source_type: string;
    title?: string | null;
    snippet?: string | null;
    fetched_at?: string | null;
  }>;
  research_history: Array<{
    id: string;
    action: string;
    query?: string | null;
    channel?: string | null;
    backend?: string | null;
    status: string;
    result_summary?: string | null;
    error?: string | null;
    created_at?: string | null;
  }>;
  job_logs: Array<{
    id: string;
    level: string;
    message: string;
    created_at?: string | null;
  }>;
};

export default function AgentReachJobDetailPage() {
  const params = useParams<{ id: string }>();
  const jobId = params?.id;
  const toast = useToast();
  const [tab, setTab] = useState("leads");
  const [verifyingId, setVerifyingId] = useState<string | null>(null);

  const { data: job, loading, reload } = useFetch<JobDetail>(jobId ? `/agent-reach/jobs/${jobId}` : null, {
    refreshInterval: 5000,
  });

  async function cancel() {
    if (!job) return;
    try {
      await api.post(`/agent-reach/jobs/${job.id}/cancel`);
      toast.info("Job cancelled", "Stopped the Agent-Reach job.");
      await reload();
    } catch (e: any) {
      toast.error("Cancel failed", e?.message);
    }
  }

  async function retry() {
    if (!job) return;
    try {
      await api.post(`/agent-reach/jobs/${job.id}/retry`);
      toast.success("Job restarted", "Agent-Reach is running this job again.");
      await reload();
    } catch (e: any) {
      toast.error("Retry failed", e?.message);
    }
  }

  async function transfer(leadId: string) {
    try {
      const res = await api.post<any>(`/agent-reach/leads/${leadId}/transfer`);
      if (res.transferred && !res.duplicate) toast.success("Added to My Leads", "Lead transferred to the main CRM.");
      else toast.info("Transfer status", res.warning || "Duplicate or already transferred.");
      await reload(true);
    } catch (e: any) {
      toast.error("Transfer failed", e?.message);
    }
  }

  async function verify(leadId: string) {
    setVerifyingId(leadId);
    try {
      const res = await api.post<any>(`/agent-reach/leads/${leadId}/verify`);
      toast.success("Website checked", `Status: ${res.lead.website_status}`);
      await reload(true);
    } catch (e: any) {
      toast.error("Verification failed", e?.message);
    } finally {
      setVerifyingId(null);
    }
  }

  if (loading && !job) {
    return (
      <div className="flex items-center gap-2 py-12 font-mono text-[10px] uppercase tracking-[0.06em] text-slate-400">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading Agent-Reach job…
      </div>
    );
  }

  if (!job) {
    return (
      <Card className="p-6 text-xs text-slate-400">
        Job not found.{" "}
        <Link href="/agent-reach" className="text-cyan-signal hover:underline">
          Return to Agent Reach
        </Link>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      <div className="reveal flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="min-w-0">
          <Link
            href="/agent-reach"
            className="mb-2 inline-flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.06em] text-slate-400 transition hover:text-white"
          >
            <ArrowLeft className="h-3 w-3" /> Back to Agent Reach
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-[24px] font-semibold tracking-[-0.03em] text-white">
              {job.category || job.keyword || "Agent-Reach Job"}
            </h1>
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 font-mono text-[8.5px] font-medium uppercase tracking-[0.04em] ring-1 ring-inset",
                (STATUS_META[job.status] ?? STATUS_META.pending).tone,
              )}
            >
              <span className={cn("h-1.5 w-1.5 rounded-full", (STATUS_META[job.status] ?? STATUS_META.pending).dot)} />
              {(STATUS_META[job.status] ?? { label: job.status }).label}
            </span>
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono text-[9.5px] uppercase tracking-[0.05em] text-slate-500">
            <span>{[job.city, job.state, job.country].filter(Boolean).join(", ") || "Global"}</span>
            <span>Scope: {job.scope}</span>
            <span>Queries: {job.queries_executed}/{job.num_queries}</span>
            <span className="text-slate-600">{job.id.slice(0, 8)}</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          {(job.status === "queued" || job.status === "running") && (
            <Button variant="secondary" size="sm" onClick={() => void cancel()}>
              <StopCircle className="h-3.5 w-3.5 text-rose-300" /> Cancel
            </Button>
          )}
          {(job.status === "failed" || job.status === "cancelled") && (
            <Button variant="secondary" size="sm" onClick={() => void retry()}>
              <RotateCcw className="h-3.5 w-3.5 text-amber-300" /> Retry
            </Button>
          )}
          <Button variant="secondary" size="sm" onClick={() => void reload()}>
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 divide-[rgba(148,180,220,0.08)] overflow-hidden rounded-xl border border-[rgba(56,225,255,0.14)] bg-[rgba(56,225,255,0.02)] sm:grid-cols-4 sm:divide-x">
        <div className="p-3">
          <SectionLabel>Progress</SectionLabel>
          <p className="mt-1 font-display text-lg font-semibold tabular-nums text-cyan-signal">{job.progress}%</p>
          <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-[rgba(148,180,220,0.10)]">
            <span
              className="block h-full rounded-full bg-gradient-to-r from-[#38e1ff] to-[#9fe870]"
              style={{ width: `${Math.max(job.progress, 4)}%` }}
            />
          </div>
        </div>
        <div className="p-3">
          <SectionLabel>Leads found</SectionLabel>
          <p className="mt-1 font-display text-lg font-semibold tabular-nums text-white">{job.leads_found}</p>
        </div>
        <div className="p-3">
          <SectionLabel>Sources captured</SectionLabel>
          <p className="mt-1 font-display text-lg font-semibold tabular-nums text-white">{job.sources.length}</p>
        </div>
        <div className="p-3">
          <SectionLabel>Failed queries</SectionLabel>
          <p className="mt-1 font-display text-lg font-semibold tabular-nums text-white">{job.queries_failed}</p>
        </div>
      </div>

      {job.error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/[0.08] p-3 font-mono text-[10.5px] leading-relaxed text-rose-200">{job.error}</div>
      )}

      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { key: "leads", label: "Leads", count: job.leads.length },
          { key: "sources", label: "Sources", count: job.sources.length },
          { key: "history", label: "Research audit", count: job.research_history.length },
          { key: "logs", label: "Execution logs", count: job.job_logs.length },
        ]}
      />

      {tab === "leads" && (
        <Card className="overflow-hidden">
          <div className="border-b border-[rgba(148,180,220,0.08)] px-4 py-3.5">
            <SectionLabel>RE · Job output</SectionLabel>
            <h2 className="mt-1 font-display text-[14px] font-semibold text-white">Discovered leads</h2>
          </div>
          <div className="scroll-thin overflow-auto">
            <table className="data-table min-w-[920px]">
              <thead>
                <tr>
                  <th>Business</th>
                  <th>Score</th>
                  <th>Phone</th>
                  <th>Email</th>
                  <th>Website</th>
                  <th>Status</th>
                  <th>CRM</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {job.leads.map((l) => (
                  <tr key={l.id} className="align-top">
                    <td>
                      <div className="font-display font-medium text-slate-200">{l.business_name}</div>
                      <div className="line-clamp-1 max-w-md font-mono text-[9px] text-slate-500">
                        {l.source_evidence || l.source_url || "—"}
                      </div>
                    </td>
                    <td>
                      <ScorePill score={l.lead_score ?? null} />
                    </td>
                    <td className="text-slate-300">{l.phone_e164 || l.phone || "—"}</td>
                    <td className="text-slate-300">{l.email || "—"}</td>
                    <td>
                      {l.official_website ? (
                        <a href={l.official_website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-cyan-signal transition hover:text-white">
                          Open <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td>
                      <WebsiteBadge status={(l.website_status as WebsiteStatus) || "UNKNOWN"} short />
                    </td>
                    <td>
                      <span
                        className={cn(
                          "inline-flex rounded-full px-2 py-0.5 font-mono text-[8.5px] font-medium uppercase tracking-[0.04em] ring-1 ring-inset",
                          (STATUS_META[l.crm_transfer_status] ?? STATUS_META.pending).tone,
                        )}
                      >
                        {(STATUS_META[l.crm_transfer_status] ?? { label: l.crm_transfer_status }).label}
                      </span>
                    </td>
                    <td className="text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button size="sm" variant="ghost" onClick={() => void verify(l.id)} disabled={verifyingId === l.id}>
                          {verifyingId === l.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}
                        </Button>
                        <Button size="sm" variant="secondary" onClick={() => void transfer(l.id)} disabled={l.crm_transfer_status === "transferred"}>
                          <Plus className="h-3 w-3" /> Add
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
                {!job.leads.length && (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-500">
                      No leads recorded for this job yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === "sources" && (
        <Card className="overflow-hidden">
          <div className="border-b border-[rgba(148,180,220,0.08)] px-4 py-3.5">
            <SectionLabel>RE · Provenance</SectionLabel>
            <h2 className="mt-1 font-display text-[14px] font-semibold text-white">Researched sources</h2>
          </div>
          <div className="divide-y divide-[rgba(148,180,220,0.07)] px-4 text-xs">
            {job.sources.map((s) => (
              <div key={s.id} className="py-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-display font-medium text-slate-200">{s.title || s.source_url}</span>
                  <span className="shrink-0 rounded-full bg-[rgba(148,180,220,0.08)] px-2 py-0.5 font-mono text-[8.5px] uppercase tracking-[0.05em] text-slate-400">
                    {s.source_type}
                  </span>
                </div>
                <a
                  href={s.source_url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 inline-flex items-center gap-1 break-all font-mono text-[10px] text-cyan-signal hover:underline"
                >
                  {s.source_url} <ExternalLink className="h-3 w-3" />
                </a>
                {s.snippet && <p className="mt-1 text-[11px] leading-relaxed text-slate-400">{s.snippet}</p>}
              </div>
            ))}
            {!job.sources.length && (
              <p className="py-8 text-center font-mono text-[9.5px] uppercase tracking-[0.06em] text-slate-500">
                No sources captured.
              </p>
            )}
          </div>
        </Card>
      )}

      {tab === "history" && (
        <Card className="overflow-hidden">
          <div className="border-b border-[rgba(148,180,220,0.08)] px-4 py-3.5">
            <SectionLabel>RE · Audit trail</SectionLabel>
            <h2 className="mt-1 font-display text-[14px] font-semibold text-white">Research actions</h2>
          </div>
          <div className="scroll-thin overflow-auto">
            <table className="data-table min-w-[720px]">
              <thead>
                <tr>
                  <th>Action</th>
                  <th>Channel / Backend</th>
                  <th>Query / Target</th>
                  <th>Status</th>
                  <th>Summary / Error</th>
                </tr>
              </thead>
              <tbody>
                {job.research_history.map((h) => (
                  <tr key={h.id}>
                    <td className="font-display font-medium text-slate-200">{h.action}</td>
                    <td className="font-mono text-[9.5px] uppercase tracking-[0.04em] text-slate-400">
                      {[h.channel, h.backend].filter(Boolean).join(" / ") || "—"}
                    </td>
                    <td className="max-w-xs truncate text-slate-300" title={h.query || undefined}>
                      {h.query || "—"}
                    </td>
                    <td>
                      <span
                        className={cn(
                          "inline-flex rounded-full px-2 py-0.5 font-mono text-[8.5px] font-medium uppercase tracking-[0.04em] ring-1 ring-inset",
                          h.status === "ok"
                            ? "bg-lime-400/10 text-lime-300 ring-lime-400/25"
                            : "bg-rose-400/10 text-rose-300 ring-rose-400/25",
                        )}
                      >
                        {h.status}
                      </span>
                    </td>
                    <td className="text-slate-400">{h.error || h.result_summary || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === "logs" && (
        <Card className="overflow-hidden">
          <div className="border-b border-[rgba(148,180,220,0.08)] px-4 py-3.5">
            <SectionLabel>RE · Diagnostics</SectionLabel>
            <h2 className="mt-1 font-display text-[14px] font-semibold text-white">Job execution logs</h2>
          </div>
          <div className="divide-y divide-[rgba(148,180,220,0.07)] px-4 font-mono text-[10px]">
            {job.job_logs.map((lg) => (
              <div key={lg.id} className="flex items-start justify-between gap-3 py-2">
                <div className="min-w-0">
                  <span
                    className={cn(
                      "mr-2 rounded px-1.5 py-0.5 text-[8px] font-medium uppercase tracking-[0.05em] ring-1 ring-inset",
                      lg.level === "error"
                        ? "bg-rose-500/10 text-rose-300 ring-rose-400/25"
                        : lg.level === "warning"
                          ? "bg-amber-500/10 text-amber-300 ring-amber-400/25"
                          : "bg-[rgba(148,180,220,0.08)] text-slate-400 ring-[rgba(148,180,220,0.12)]",
                    )}
                  >
                    {lg.level}
                  </span>
                  <span className="text-slate-200">{lg.message}</span>
                </div>
                <span className="shrink-0 tabular-nums text-[9px] text-slate-500">
                  {lg.created_at ? new Date(lg.created_at).toLocaleTimeString() : ""}
                </span>
              </div>
            ))}
            {!job.job_logs.length && (
              <p className="py-8 text-center text-[9.5px] uppercase tracking-[0.06em] text-slate-500">
                No logs recorded.
              </p>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}
