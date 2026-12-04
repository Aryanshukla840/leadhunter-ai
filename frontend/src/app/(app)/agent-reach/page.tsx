"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckSquare,
  Download,
  ExternalLink,
  Eye,
  Globe2,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Square,
  StopCircle,
} from "lucide-react";
import { api, buildQuery } from "@/lib/api";
import { useFetch } from "@/lib/useFetch";
import { useToast } from "@/lib/toast";
import type { WebsiteStatus } from "@/lib/types";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { ScorePill, WebsiteBadge } from "@/components/ui/Badges";
import { cn, formatNumber, STATUS_META } from "@/lib/utils";
import { PageHeader } from "@/components/instrument/PageHeader";
import { SectionLabel } from "@/components/instrument/Telemetry";

type Job = {
  id: string;
  status: string;
  country?: string | null;
  state?: string | null;
  city?: string | null;
  category?: string | null;
  keyword?: string | null;
  scope: string;
  num_queries: number;
  progress: number;
  leads_found: number;
  leads_new: number;
  queries_executed: number;
  queries_failed: number;
  error?: string | null;
  created_at?: string | null;
  completed_at?: string | null;
};

type Lead = {
  id: string;
  job_id: string;
  business_name: string;
  category?: string | null;
  country?: string | null;
  state?: string | null;
  city?: string | null;
  address?: string | null;
  phone?: string | null;
  phone_e164?: string | null;
  email?: string | null;
  official_website?: string | null;
  public_business_profile?: string | null;
  website_status: WebsiteStatus | string;
  website_confidence?: string | null;
  website_note?: string | null;
  discovery_source?: string | null;
  source_url?: string | null;
  source_evidence?: string | null;
  confidence_score?: number | null;
  lead_score?: number | null;
  discovery_date?: string | null;
  verification_date?: string | null;
  crm_transfer_status: string;
  transfer_error?: string | null;
  provider_metadata?: string | null;
  created_at?: string | null;
};

type Dashboard = {
  total_discovered: number;
  new_leads: number;
  research_completed: number;
  websites_found: number;
  no_website_listed: number;
  public_phones_found: number;
  public_emails_found: number;
  active_jobs: number;
  failed_jobs: number;
  transfers_to_crm: number;
};

type AssistantMessage = {
  role: "user" | "assistant";
  content: string;
  used_ai?: boolean;
  tools?: string[];
  leads?: Lead[];
};

const CATEGORIES = [
  "Dental clinics",
  "Medical clinics",
  "Restaurants",
  "Cafes",
  "Salons",
  "Barbershops",
  "Gyms",
  "Hotels",
  "Auto garages",
  "Law firms",
  "Real estate agencies",
  "Interior designers",
  "Photographers",
  "Veterinary clinics",
  "Construction businesses",
  "Cleaning services",
  "Educational institutions",
  "Other",
];

const QUICK_PROMPTS = [
  "Show leads with no website listed",
  "List top prospects by score",
  "Summarize active and failed jobs",
  "Give me a workspace summary",
];

const PAGE_SIZE = 25;

export default function AgentReachPage() {
  const toast = useToast();
  const { data: dashboard, reload: reloadDash } = useFetch<Dashboard>("/agent-reach/dashboard", { refreshInterval: 15000 });
  const { data: jobs, reload: reloadJobs } = useFetch<Job[]>("/agent-reach/jobs?page_size=30", { refreshInterval: 8000 });

  const [busy, setBusy] = useState(false);
  const [jobStatusFilter, setJobStatusFilter] = useState("");
  const [form, setForm] = useState({
    country: "",
    state: "",
    city: "",
    category: "Dental clinics",
    customCategory: "",
    keyword: "",
    business_name: "",
    scope: "local",
    num_queries: 3,
  });

  // Leads table filters & pagination
  const [leadQ, setLeadQ] = useState("");
  const [leadStatus, setLeadStatus] = useState("");
  const [leadTransfer, setLeadTransfer] = useState("");
  const [leadSort, setLeadSort] = useState("newest");
  const [leadPage, setLeadPage] = useState(1);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [leadsTotal, setLeadsTotal] = useState(0);
  const [leadsLoading, setLeadsLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [bulkBusy, setBulkBusy] = useState(false);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [inspectedLead, setInspectedLead] = useState<Lead | null>(null);

  // Assistant state
  const [assistantInput, setAssistantInput] = useState("");
  const [assistantMsgs, setAssistantMsgs] = useState<AssistantMessage[]>([
    {
      role: "assistant",
      content: "I can help you inspect Agent-Reach prospects, filter no-website leads, and track jobs. Pick a prompt or ask a question.",
    },
  ]);
  const [assistantBusy, setAssistantBusy] = useState(false);

  const loadLeads = useCallback(
    async (silent = false) => {
      if (!silent) setLeadsLoading(true);
      try {
        const qs = buildQuery({
          q: leadQ.trim() || undefined,
          status: leadStatus || undefined,
          transfer_status: leadTransfer || undefined,
          sort: leadSort,
          page: leadPage,
          page_size: PAGE_SIZE,
        });
        const res = await fetch(`/api/agent-reach/leads${qs}`, {
          credentials: "include",
          headers: { "X-Requested-With": "XMLHttpRequest" },
        });
        if (!res.ok) throw new Error(`Failed to load leads (${res.status})`);
        const totalHeader = res.headers.get("X-Total-Count");
        const data = (await res.json()) as Lead[];
        setLeads(data);
        setLeadsTotal(totalHeader ? Number(totalHeader) : data.length);
      } catch (e: any) {
        if (!silent) toast.error("Failed to load Agent-Reach leads", e?.message);
      } finally {
        setLeadsLoading(false);
      }
    },
    [leadQ, leadStatus, leadTransfer, leadSort, leadPage, toast],
  );

  useEffect(() => {
    void loadLeads();
    const timer = setInterval(() => void loadLeads(true), 15000);
    return () => clearInterval(timer);
  }, [loadLeads]);

  const category = form.category === "Other" ? form.customCategory : form.category;
  const filteredJobs = useMemo(
    () => (jobs || []).filter((j) => !jobStatusFilter || j.status === jobStatusFilter),
    [jobs, jobStatusFilter],
  );
  const selectedList = useMemo(
    () => Object.entries(selectedIds).filter(([, checked]) => checked).map(([id]) => id),
    [selectedIds],
  );
  const allVisibleSelected = leads.length > 0 && leads.every((l) => selectedIds[l.id]);
  const totalPages = Math.max(1, Math.ceil(leadsTotal / PAGE_SIZE));

  const metrics = [
    ["Discovered", dashboard?.total_discovered],
    ["New leads", dashboard?.new_leads],
    ["Research done", dashboard?.research_completed],
    ["Websites found", dashboard?.websites_found],
    ["No website", dashboard?.no_website_listed],
    ["Phones found", dashboard?.public_phones_found],
    ["Emails found", dashboard?.public_emails_found],
    ["Active jobs", dashboard?.active_jobs],
    ["Transferred", dashboard?.transfers_to_crm],
  ] as const;

  async function refreshAll() {
    await Promise.all([reloadDash(), reloadJobs(), loadLeads(true)]);
  }

  async function startDiscovery() {
    if (!category && !form.keyword && !form.business_name) {
      toast.error("Missing criteria", "Add a category, keyword, or business name.");
      return;
    }
    setBusy(true);
    try {
      await api.post("/agent-reach/jobs", {
        country: form.country || null,
        state: form.state || null,
        city: form.city || null,
        category: category || null,
        keyword: form.keyword || null,
        business_name: form.business_name || null,
        scope: form.scope,
        num_queries: form.num_queries,
      });
      toast.success("Discovery started", "Agent Reach is researching public sources.");
      await refreshAll();
    } catch (e: any) {
      toast.error("Could not start discovery", e?.message || "Unknown error");
    } finally {
      setBusy(false);
    }
  }

  async function cancelJob(jobId: string) {
    try {
      await api.post(`/agent-reach/jobs/${jobId}/cancel`);
      toast.info("Job cancelled", "Stopped the Agent-Reach job.");
      await refreshAll();
    } catch (e: any) {
      toast.error("Cancel failed", e?.message);
    }
  }

  async function retryJob(jobId: string) {
    try {
      await api.post(`/agent-reach/jobs/${jobId}/retry`);
      toast.success("Job restarted", "Agent-Reach is running this job again.");
      await refreshAll();
    } catch (e: any) {
      toast.error("Retry failed", e?.message);
    }
  }

  async function transfer(leadId: string) {
    try {
      const res = await api.post<any>(`/agent-reach/leads/${leadId}/transfer`);
      if (res.transferred && !res.duplicate) toast.success("Added to My Leads", "Lead transferred to the main CRM.");
      else toast.info("Transfer status", res.warning || "Duplicate or already transferred.");
      await Promise.all([loadLeads(true), reloadDash()]);
      if (inspectedLead?.id === leadId) {
        setInspectedLead((prev) =>
          prev ? { ...prev, crm_transfer_status: res.transferred ? "transferred" : "duplicate" } : prev,
        );
      }
    } catch (e: any) {
      toast.error("Transfer failed", e?.message);
    }
  }

  async function bulkTransfer() {
    if (!selectedList.length) return;
    setBulkBusy(true);
    try {
      const res = await api.post<any>("/agent-reach/leads/bulk-transfer", { lead_ids: selectedList });
      toast.success(
        "Bulk transfer complete",
        `${res.transferred_count} added, ${res.duplicate_count} duplicates/already transferred.`,
      );
      setSelectedIds({});
      await Promise.all([loadLeads(true), reloadDash()]);
    } catch (e: any) {
      toast.error("Bulk transfer failed", e?.message);
    } finally {
      setBulkBusy(false);
    }
  }

  async function verifyLead(leadId: string) {
    setVerifyingId(leadId);
    try {
      const res = await api.post<{ ok: boolean; lead: Lead }>(`/agent-reach/leads/${leadId}/verify`);
      toast.success("Website checked", `Status: ${res.lead.website_status}`);
      setLeads((prev) => prev.map((l) => (l.id === leadId ? res.lead : l)));
      if (inspectedLead?.id === leadId) setInspectedLead(res.lead);
      await reloadDash();
    } catch (e: any) {
      toast.error("Verification failed", e?.message);
    } finally {
      setVerifyingId(null);
    }
  }

  function exportCsv() {
    const qs = buildQuery({
      q: leadQ.trim() || undefined,
      status: leadStatus || undefined,
      transfer_status: leadTransfer || undefined,
      sort: leadSort,
    });
    window.open(`/api/agent-reach/leads/export${qs}`, "_blank", "noopener");
  }

  async function askAssistant(promptOverride?: string) {
    const q = (promptOverride ?? assistantInput).trim();
    if (!q || assistantBusy) return;
    const next: AssistantMessage[] = [...assistantMsgs, { role: "user", content: q }];
    setAssistantMsgs(next);
    if (!promptOverride) setAssistantInput("");
    setAssistantBusy(true);
    try {
      const res = await api.post<any>("/agent-reach/assistant", {
        messages: next.slice(-12).map((m) => ({ role: m.role, content: m.content })),
      });
      setAssistantMsgs([
        ...next,
        {
          role: "assistant",
          content: res.answer || "No answer.",
          used_ai: Boolean(res.used_ai),
          tools: res.tool_calls_executed || [],
          leads: res.data?.leads || [],
        },
      ]);
    } catch (e: any) {
      setAssistantMsgs([...next, { role: "assistant", content: `Error: ${e?.message || "Assistant failed"}` }]);
    } finally {
      setAssistantBusy(false);
    }
  }

  function toggleSelectAll() {
    if (allVisibleSelected) {
      const next = { ...selectedIds };
      leads.forEach((l) => delete next[l.id]);
      setSelectedIds(next);
    } else {
      const next = { ...selectedIds };
      leads.forEach((l) => {
        next[l.id] = true;
      });
      setSelectedIds(next);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        kicker="Research engine"
        title={
          <span className="flex items-center gap-2">
            <Globe2 className="h-6 w-6 text-cyan-signal" /> Agent Reach
          </span>
        }
        description="Public web research powered by Agent-Reach. Results stay isolated in this workspace until you explicitly add them to My Leads."
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={exportCsv}>
              <Download className="h-3.5 w-3.5" /> Export CSV
            </Button>
            <Button variant="secondary" size="sm" onClick={() => void refreshAll()}>
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 divide-[rgba(148,180,220,0.08)] overflow-hidden rounded-xl border border-[rgba(56,225,255,0.14)] bg-[rgba(56,225,255,0.02)] sm:grid-cols-3 sm:divide-x xl:grid-cols-9">
        {metrics.map(([label, value]) => (
          <div key={label} className="border-b border-[rgba(148,180,220,0.08)] p-3 last:border-b-0 sm:border-b-0">
            <p className="font-mono text-[8px] font-medium uppercase tracking-[0.08em] text-slate-500">{label}</p>
            <p className="mt-1 font-display text-xl font-semibold tabular-nums text-white">{formatNumber(value ?? 0)}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[400px_1fr]">
        <Card className="overflow-hidden">
          <div className="border-b border-[rgba(148,180,220,0.08)] px-4 py-3.5">
            <SectionLabel>RE · Discovery</SectionLabel>
            <h2 className="mt-1 font-display text-[14px] font-semibold text-white">Research configuration</h2>
          </div>
          <div className="space-y-3 p-4">
            <div className="grid grid-cols-2 gap-2">
              <input className="field" placeholder="Country" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} />
              <input className="field" placeholder="State / province" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} />
              <input className="field" placeholder="City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
              <select className="field" value={form.scope} onChange={(e) => setForm({ ...form, scope: e.target.value })}>
                <option value="local">Local</option>
                <option value="regional">Regional</option>
                <option value="country">Country</option>
              </select>
            </div>
            <select className="field" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            {form.category === "Other" && (
              <input className="field" placeholder="Custom category" value={form.customCategory} onChange={(e) => setForm({ ...form, customCategory: e.target.value })} />
            )}
            <input className="field" placeholder="Keyword (optional)" value={form.keyword} onChange={(e) => setForm({ ...form, keyword: e.target.value })} />
            <input className="field" placeholder="Business name (optional)" value={form.business_name} onChange={(e) => setForm({ ...form, business_name: e.target.value })} />
            <label className="block font-mono text-[9px] uppercase tracking-[0.05em] text-slate-500">
              Research queries · <span className="text-cyan-signal">{form.num_queries}</span>
              <input
                type="range"
                min={1}
                max={8}
                value={form.num_queries}
                onChange={(e) => setForm({ ...form, num_queries: Number(e.target.value) })}
                className="mt-1 w-full"
              />
            </label>
            <Button onClick={() => void startDiscovery()} disabled={busy} className="w-full !bg-cyan-signal !text-[#04060a] hover:!bg-[#8fe9f7]">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />} Start discovery
            </Button>
            <p className="font-mono text-[8.5px] leading-relaxed tracking-[0.02em] text-slate-600">
              Uses Agent-Reach supported public web research. Results are evidence-backed and never auto-transferred to CRM.
            </p>
          </div>
        </Card>

        <Card className="min-h-[360px] overflow-hidden">
          <div className="flex items-start justify-between gap-3 border-b border-[rgba(148,180,220,0.08)] px-4 py-3.5">
            <div>
              <SectionLabel>RE · Search history</SectionLabel>
              <h2 className="mt-1 font-display text-[14px] font-semibold text-white">Recent jobs</h2>
            </div>
            <select className="field h-8 w-auto font-mono text-[10px]" value={jobStatusFilter} onChange={(e) => setJobStatusFilter(e.target.value)}>
              <option value="">All statuses</option>
              <option value="queued">Queued</option>
              <option value="running">Running</option>
              <option value="completed">Completed</option>
              <option value="failed">Failed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
          <div className="scroll-thin max-h-[360px] overflow-auto">
            <table className="data-table min-w-[760px]">
              <thead>
                <tr>
                  <th>Query</th>
                  <th>Channel</th>
                  <th>Location</th>
                  <th>Status</th>
                  <th>Leads</th>
                  <th>Error</th>
                  <th className="text-right">Controls</th>
                </tr>
              </thead>
              <tbody>
                {filteredJobs.map((job) => {
                  const state = STATUS_META[job.status] ?? STATUS_META.pending;
                  return (
                    <tr key={job.id}>
                      <td className="align-middle">
                        <Link
                          href={`/agent-reach/jobs/${job.id}`}
                          className="font-display text-[11.5px] font-medium text-slate-200 transition hover:text-cyan-signal"
                        >
                          {job.category || job.keyword || "Research job"}
                        </Link>
                        <p className="font-mono text-[8.5px] uppercase tracking-[0.05em] text-slate-600">
                          {job.id.slice(0, 8)}
                        </p>
                      </td>
                      <td className="align-middle font-mono text-[9px] uppercase tracking-[0.04em] text-slate-500">
                        Agent-Reach · {job.scope}
                      </td>
                      <td className="align-middle text-slate-400">
                        {[job.city, job.country].filter(Boolean).join(", ") || "—"}
                      </td>
                      <td className="align-middle">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 font-mono text-[8.5px] font-medium uppercase tracking-[0.04em] ring-1 ring-inset",
                            state.tone,
                          )}
                        >
                          <span className={cn("h-1.5 w-1.5 rounded-full", state.dot)} />
                          {state.label} {job.progress}%
                        </span>
                      </td>
                      <td className="align-middle font-mono tabular-nums text-slate-300">{job.leads_found}</td>
                      <td className="max-w-[180px] truncate align-middle text-rose-300/80" title={job.error || undefined}>
                        {job.error || "—"}
                      </td>
                      <td className="align-middle text-right">
                        <div className="inline-flex items-center gap-1">
                          {(job.status === "queued" || job.status === "running") && (
                            <Button size="sm" variant="ghost" onClick={() => void cancelJob(job.id)} title="Cancel job">
                              <StopCircle className="h-3.5 w-3.5 text-rose-300" />
                            </Button>
                          )}
                          {(job.status === "failed" || job.status === "cancelled") && (
                            <Button size="sm" variant="ghost" onClick={() => void retryJob(job.id)} title="Retry job">
                              <RotateCcw className="h-3.5 w-3.5 text-amber-300" />
                            </Button>
                          )}
                          <Link
                            href={`/agent-reach/jobs/${job.id}`}
                            className="rounded-lg px-2 py-1 font-mono text-[9px] uppercase tracking-[0.04em] text-cyan-signal transition hover:bg-white/5"
                          >
                            Details
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {!filteredJobs.length && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-500">
                      No Agent-Reach jobs match this filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_370px]">
        <Card className="overflow-hidden">
          <div className="flex items-start justify-between gap-3 border-b border-[rgba(148,180,220,0.08)] px-4 py-3.5">
            <div>
              <SectionLabel>RE · Results</SectionLabel>
              <h2 className="mt-1 font-display text-[14px] font-semibold text-white">
                Agent-Reach leads <span className="font-mono text-[11px] tabular-nums text-slate-500">({formatNumber(leadsTotal)})</span>
              </h2>
            </div>
            {selectedList.length > 0 ? (
              <Button size="sm" onClick={() => void bulkTransfer()} disabled={bulkBusy}>
                {bulkBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />} Add {selectedList.length} to My Leads
              </Button>
            ) : null}
          </div>
          <div className="grid gap-2 border-b border-[rgba(148,180,220,0.08)] bg-[rgba(160,200,255,0.015)] px-4 py-3 sm:grid-cols-4">
            <input
              className="field h-8 font-mono text-[10.5px]"
              placeholder="Search name, city, website…"
              value={leadQ}
              onChange={(e) => {
                setLeadQ(e.target.value);
                setLeadPage(1);
              }}
            />
            <select
              className="field h-8 font-mono text-[10.5px]"
              value={leadStatus}
              onChange={(e) => {
                setLeadStatus(e.target.value);
                setLeadPage(1);
              }}
            >
              <option value="">All website statuses</option>
              <option value="NO_WEBSITE_LISTED">No website listed</option>
              <option value="POSSIBLE_WEBSITE">Possible website</option>
              <option value="WEBSITE_FOUND">Website found</option>
              <option value="WEBSITE_INACCESSIBLE">Inaccessible</option>
              <option value="UNKNOWN">Unknown</option>
            </select>
            <select
              className="field h-8 font-mono text-[10.5px]"
              value={leadTransfer}
              onChange={(e) => {
                setLeadTransfer(e.target.value);
                setLeadPage(1);
              }}
            >
              <option value="">All CRM states</option>
              <option value="pending">Pending transfer</option>
              <option value="transferred">Transferred</option>
              <option value="duplicate">Duplicate</option>
            </select>
            <select
              className="field h-8 font-mono text-[10.5px]"
              value={leadSort}
              onChange={(e) => {
                setLeadSort(e.target.value);
                setLeadPage(1);
              }}
            >
              <option value="newest">Newest first</option>
              <option value="score_desc">Highest score</option>
              <option value="confidence_desc">Highest confidence</option>
              <option value="name_asc">Name A–Z</option>
            </select>
          </div>
          <div className="scroll-thin overflow-auto">
            <table className="data-table min-w-[1160px]">
              <thead>
                <tr>
                  <th className="w-8">
                    <button onClick={toggleSelectAll} className="text-slate-400 transition hover:text-white" title="Select all">
                      {allVisibleSelected ? <CheckSquare className="h-3.5 w-3.5 text-cyan-signal" /> : <Square className="h-3.5 w-3.5" />}
                    </button>
                  </th>
                  <th>Business</th>
                  <th>Score</th>
                  <th>Location</th>
                  <th>Phone</th>
                  <th>Email</th>
                  <th>Website</th>
                  <th>Status</th>
                  <th>Evidence</th>
                  <th>CRM</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {leads.map((lead) => (
                  <tr key={lead.id} className="align-top">
                    <td>
                      <button
                        onClick={() => setSelectedIds((prev) => ({ ...prev, [lead.id]: !prev[lead.id] }))}
                        className="text-slate-400 transition hover:text-white"
                      >
                        {selectedIds[lead.id] ? <CheckSquare className="h-3.5 w-3.5 text-cyan-signal" /> : <Square className="h-3.5 w-3.5" />}
                      </button>
                    </td>
                    <td>
                      <div className="font-display font-medium text-slate-200">{lead.business_name}</div>
                      <div className="font-mono text-[9px] uppercase tracking-[0.04em] text-slate-500">{lead.category || "—"}</div>
                    </td>
                    <td>
                      <ScorePill score={lead.lead_score ?? null} />
                    </td>
                    <td className="text-slate-400">{[lead.city, lead.country].filter(Boolean).join(", ") || "—"}</td>
                    <td className="text-slate-300">{lead.phone_e164 || lead.phone || "—"}</td>
                    <td className="text-slate-300">{lead.email || "—"}</td>
                    <td>
                      {lead.official_website ? (
                        <a className="inline-flex items-center gap-1 text-cyan-signal transition hover:text-white" href={lead.official_website} target="_blank" rel="noreferrer">
                          Open <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td>
                      <WebsiteBadge status={(lead.website_status as WebsiteStatus) || "UNKNOWN"} short />
                    </td>
                    <td className="max-w-[200px] text-slate-500">
                      <div className="line-clamp-2">{lead.source_evidence || lead.source_url || "—"}</div>
                    </td>
                    <td>
                      <span
                        className={cn(
                          "inline-flex rounded-full px-2 py-0.5 font-mono text-[8.5px] font-medium uppercase tracking-[0.04em] ring-1 ring-inset",
                          (STATUS_META[lead.crm_transfer_status] ?? STATUS_META.pending).tone,
                        )}
                      >
                        {(STATUS_META[lead.crm_transfer_status] ?? { label: lead.crm_transfer_status }).label}
                      </span>
                    </td>
                    <td className="text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button size="sm" variant="ghost" onClick={() => setInspectedLead(lead)} title="Inspect evidence">
                          <Eye className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => void verifyLead(lead.id)}
                          disabled={verifyingId === lead.id}
                          title="Verify website"
                        >
                          {verifyingId === lead.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => void transfer(lead.id)}
                          disabled={lead.crm_transfer_status === "transferred"}
                        >
                          <Plus className="h-3 w-3" /> Add
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
                {!leadsLoading && !leads.length && (
                  <tr>
                    <td colSpan={11} className="py-8 text-center text-slate-500">
                      No Agent-Reach leads match the current filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t border-[rgba(148,180,220,0.08)] px-4 py-2.5 font-mono text-[9px] uppercase tracking-[0.04em] text-slate-400">
            <span>
              Page {leadPage} of {totalPages} · {formatNumber(leadsTotal)} total
            </span>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="secondary" disabled={leadPage <= 1} onClick={() => setLeadPage((p) => Math.max(1, p - 1))}>
                Prev
              </Button>
              <Button size="sm" variant="secondary" disabled={leadPage >= totalPages} onClick={() => setLeadPage((p) => p + 1)}>
                Next
              </Button>
            </div>
          </div>
        </Card>

        <Card className="flex flex-col overflow-hidden">
          <div className="border-b border-[rgba(148,180,220,0.08)] px-4 py-3.5">
            <SectionLabel>RE · Assistant</SectionLabel>
            <h2 className="mt-1 font-display text-[14px] font-semibold text-white">Agent-Reach assistant</h2>
          </div>
          <div className="flex flex-wrap gap-1.5 px-4 pb-2 pt-3">
            {QUICK_PROMPTS.map((qp) => (
              <button
                key={qp}
                onClick={() => void askAssistant(qp)}
                className="rounded-full border border-[rgba(56,225,255,0.16)] bg-[rgba(56,225,255,0.03)] px-2.5 py-1 font-mono text-[8.5px] uppercase tracking-[0.03em] text-slate-300 transition hover:border-[rgba(56,225,255,0.40)] hover:text-white"
              >
                {qp}
              </button>
            ))}
          </div>
          <div className="flex-1 space-y-2 overflow-auto p-4 pt-2" style={{ maxHeight: 420 }}>
            {assistantMsgs.map((m, i) => (
              <div
                key={i}
                className={cn(
                  "rounded-xl px-3 py-2 text-[11px] leading-relaxed",
                  m.role === "user"
                    ? "ml-8 border border-[rgba(56,225,255,0.22)] bg-[rgba(56,225,255,0.10)] text-slate-100"
                    : "mr-2 border border-[rgba(148,180,220,0.10)] bg-[rgba(13,20,31,0.75)] text-slate-300",
                )}
              >
                <div className="whitespace-pre-wrap">{m.content}</div>
                {m.role === "assistant" && (m.tools?.length || m.used_ai !== undefined) && (
                  <div className="mt-1.5 flex flex-wrap items-center gap-1 text-[9.5px] text-slate-500">
                    <span className="rounded bg-[rgba(148,180,220,0.08)] px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-[0.04em]">{m.used_ai ? "OpenAI" : "Deterministic"}</span>
                    {(m.tools || []).map((t) => (
                      <span key={t} className="rounded bg-[rgba(148,180,220,0.08)] px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-[0.04em]">
                        {t}
                      </span>
                    ))}
                  </div>
                )}
                {m.leads && m.leads.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {m.leads.slice(0, 5).map((l) => (
                      <button
                        key={l.id}
                        onClick={() => setInspectedLead(l)}
                        className="rounded-md border border-[rgba(56,225,255,0.18)] bg-[rgba(56,225,255,0.04)] px-2 py-0.5 font-mono text-[9px] text-cyan-signal transition hover:border-[rgba(56,225,255,0.40)]"
                      >
                        {l.business_name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {assistantBusy && (
              <div className="mr-4 rounded-xl border border-[rgba(148,180,220,0.10)] bg-[rgba(13,20,31,0.75)] px-3 py-2 font-mono text-[10px] text-slate-400">
                <Loader2 className="inline h-3 w-3 animate-spin" /> Thinking…
              </div>
            )}
          </div>
          <div className="border-t border-[rgba(148,180,220,0.08)] p-3">
            <div className="flex gap-2">
              <input
                className="field flex-1"
                value={assistantInput}
                onChange={(e) => setAssistantInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void askAssistant();
                  }
                }}
                placeholder="Ask about Agent-Reach leads…"
              />
              <button onClick={() => void askAssistant()} className="flex h-9 w-9 items-center justify-center rounded-lg bg-cyan-signal text-[#04060a] transition hover:bg-[#8fe9f7]">
                <Send className="h-4 w-4" />
              </button>
            </div>
          </div>
        </Card>
      </div>

      <Modal
        open={Boolean(inspectedLead)}
        onClose={() => setInspectedLead(null)}
        title={inspectedLead?.business_name || "Evidence"}
        description={[inspectedLead?.category, inspectedLead?.city, inspectedLead?.country].filter(Boolean).join(" · ")}
        size="lg"
        footer={
          inspectedLead ? (
            <>
              <Button variant="secondary" size="sm" onClick={() => void verifyLead(inspectedLead.id)} disabled={verifyingId === inspectedLead.id}>
                {verifyingId === inspectedLead.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />} Verify website
              </Button>
              <Button
                size="sm"
                onClick={() => void transfer(inspectedLead.id)}
                disabled={inspectedLead.crm_transfer_status === "transferred"}
              >
                <Plus className="h-3.5 w-3.5" /> {inspectedLead.crm_transfer_status === "transferred" ? "Transferred" : "Add to My Leads"}
              </Button>
            </>
          ) : null
        }
      >
        {inspectedLead && (
          <div className="space-y-4 text-xs text-slate-300">
            <div className="flex flex-wrap items-center gap-2">
              <WebsiteBadge status={(inspectedLead.website_status as WebsiteStatus) || "UNKNOWN"} />
              <ScorePill score={inspectedLead.lead_score ?? null} />
              <span className="rounded-full bg-[rgba(148,180,220,0.08)] px-2.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.04em] text-slate-400">
                Confidence: {inspectedLead.confidence_score ?? "—"}
              </span>
              <span
                className={cn(
                  "rounded-full px-2.5 py-0.5 font-mono text-[9px] font-medium uppercase tracking-[0.04em] ring-1 ring-inset",
                  (STATUS_META[inspectedLead.crm_transfer_status] ?? STATUS_META.pending).tone,
                )}
              >
                CRM: {(STATUS_META[inspectedLead.crm_transfer_status] ?? { label: inspectedLead.crm_transfer_status }).label}
              </span>
            </div>

            <div className="grid gap-3 rounded-xl border border-[rgba(148,180,220,0.10)] bg-[rgba(160,200,255,0.02)] p-3 sm:grid-cols-2">
              <div>
                <p className="font-mono text-[8.5px] uppercase tracking-[0.10em] text-slate-500">Phone</p>
                <p className="mt-0.5 font-mono text-[11px] text-slate-200">{inspectedLead.phone_e164 || inspectedLead.phone || "—"}</p>
              </div>
              <div>
                <p className="font-mono text-[8.5px] uppercase tracking-[0.10em] text-slate-500">Email</p>
                <p className="mt-0.5 text-slate-200">{inspectedLead.email || "—"}</p>
              </div>
              <div>
                <p className="font-mono text-[8.5px] uppercase tracking-[0.10em] text-slate-500">Official website</p>
                {inspectedLead.official_website ? (
                  <a href={inspectedLead.official_website} target="_blank" rel="noreferrer" className="mt-0.5 inline-flex items-center gap-1 break-all text-cyan-signal hover:underline">
                    {inspectedLead.official_website} <ExternalLink className="h-3 w-3" />
                  </a>
                ) : (
                  <p className="mt-0.5 text-slate-400">—</p>
                )}
              </div>
              <div>
                <p className="font-mono text-[8.5px] uppercase tracking-[0.10em] text-slate-500">Source URL</p>
                {inspectedLead.source_url ? (
                  <a href={inspectedLead.source_url} target="_blank" rel="noreferrer" className="mt-0.5 inline-flex items-center gap-1 break-all text-cyan-signal hover:underline">
                    {inspectedLead.source_url} <ExternalLink className="h-3 w-3" />
                  </a>
                ) : (
                  <p className="mt-0.5 text-slate-400">—</p>
                )}
              </div>
            </div>

            {inspectedLead.website_note && (
              <div>
                <p className="mb-1 font-mono text-[8.5px] uppercase tracking-[0.10em] text-slate-500">Verification note</p>
                <p className="rounded-xl border border-[rgba(148,180,220,0.10)] bg-[rgba(160,200,255,0.02)] p-3 text-slate-300">{inspectedLead.website_note}</p>
              </div>
            )}

            <div>
              <p className="mb-1 font-mono text-[8.5px] uppercase tracking-[0.10em] text-slate-500">Captured source evidence</p>
              <pre className="scroll-thin max-h-60 overflow-auto whitespace-pre-wrap rounded-xl border border-[rgba(148,180,220,0.10)] bg-[rgba(4,6,10,0.55)] p-3 font-mono text-[10.5px] leading-relaxed text-slate-300">
                {inspectedLead.source_evidence || "No source text captured."}
              </pre>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
