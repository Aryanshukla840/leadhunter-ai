"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Clock,
  ExternalLink,
  Globe2,
  Loader2,
  MapPin,
  MessageCircle,
  Phone,
  Radar,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  Users,
} from "lucide-react";
import { api } from "@/lib/api";
import { useFetch } from "@/lib/useFetch";
import { useToast } from "@/lib/toast";
import type {
  Business,
  Lead,
  LeadDetail,
  LeadStatus,
  Verification,
  WebsiteStatus,
} from "@/lib/types";
import {
  cn,
  formatDateTime,
  formatNumber,
  relativeTime,
  scoreTone,
  telLink,
  whatsappLink,
  WEBSITE_META,
} from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { StatusBadge, WebsiteBadge } from "@/components/ui/Badges";
import { ScoreRing } from "@/components/ui/ScoreRing";
import { Tabs } from "@/components/ui/Tabs";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { Modal } from "@/components/ui/Modal";
import { LeadAvatar } from "@/components/leads/LeadTable";
import { ConceptPanel } from "@/components/leads/ConceptPanel";
import { OutreachPanel } from "@/components/leads/OutreachPanel";
import { LeadNotes } from "@/components/leads/LeadNotes";
import { LeadFollowups } from "@/components/leads/LeadFollowups";

const TABS = [
  { key: "overview", label: "Overview" },
  { key: "ai", label: "AI studio" },
  { key: "outreach", label: "Outreach" },
  { key: "activity", label: "Notes & follow-ups" },
  { key: "website", label: "Website checks" },
];

export default function LeadDetailPage() {
  const params = useParams<{ id: string }>();
  const leadId = params?.id;
  const router = useRouter();
  const toast = useToast();

  const { data, loading, error, reload } = useFetch<LeadDetail>(leadId ? `/leads/${leadId}` : null);
  const [tab, setTab] = useState("overview");
  const [busy, setBusy] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [statusDraft, setStatusDraft] = useState<LeadStatus | "">("");

  const lead = data?.lead;
  const business = lead?.business;

  const refresh = useCallback(async () => {
    await reload(true);
  }, [reload]);

  const patchLead = async (payload: Record<string, unknown>, label: string) => {
    if (!lead) return;
    setBusy(label);
    try {
      await api.patch<Lead>(`/leads/${lead.id}`, payload);
      await refresh();
      toast.success("Lead updated");
    } catch (err) {
      toast.error("Could not update lead", err instanceof Error ? err.message : undefined);
    } finally {
      setBusy(null);
    }
  };

  const verify = async (secondStage = false) => {
    if (!lead) return;
    setBusy("verify");
    try {
      const res = await api.post<{
        verification: { result: WebsiteStatus; notes: string | null; confidence: string };
      }>(`/leads/${lead.id}/verify${secondStage ? "?second_stage=true" : ""}`);
      await refresh();
      toast.success(
        "Website checked",
        `${res.verification.result.replace(/_/g, " ").toLowerCase()} · ${res.verification.confidence} confidence`,
      );
    } catch (err) {
      toast.error("Verification failed", err instanceof Error ? err.message : undefined);
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    if (!lead) return;
    setDeleting(true);
    try {
      await api.del(`/leads/${lead.id}`);
      toast.success("Lead deleted");
      router.push("/leads");
    } catch (err) {
      toast.error("Could not delete lead", err instanceof Error ? err.message : undefined);
      setDeleting(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-[420px] w-full" />
      </div>
    );
  }

  if (error || !data || !lead || !business) {
    return (
      <Card className="p-8 text-center">
        <AlertTriangle className="mx-auto mb-3 h-6 w-6 text-rose-300" />
        <h2 className="font-display text-sm font-semibold text-white">Lead not found</h2>
        <p className="mt-1 text-xs text-slate-400">{error || "This lead may have been deleted."}</p>
        <Link href="/leads" className="btn btn-secondary btn-sm mt-4">
          Back to leads
        </Link>
      </Card>
    );
  }

  const wa = whatsappLink(business.phone_e164);
  const tel = telLink(business.phone_e164);
  const siteMeta = WEBSITE_META[lead.website_status] ?? WEBSITE_META.UNKNOWN;
  const tone = scoreTone(lead.lead_score);
  const pendingFollowups = data.followups.filter((f) => f.status === "pending");

  return (
    <div className="space-y-4">
      <Link
        href="/leads"
        className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-white"
      >
        <ArrowLeft className="h-3 w-3" /> All leads
      </Link>

      {/* Header */}
      <section className="panel relative overflow-hidden">
        <div className="aurora -right-24 -top-28 h-56 w-80 bg-[rgba(76,141,255,0.22)]" />
        <div className="relative flex flex-col gap-5 p-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 flex-1 items-start gap-4">
            <LeadAvatar name={business.name} className="h-14 w-14 shrink-0 rounded-2xl text-lg" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-[24px] font-semibold tracking-[-0.03em] text-white">
                  {business.name}
                </h1>
                <StatusBadge status={lead.status} />
                {lead.saved ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-azure/30 bg-azure/15 px-2 py-0.5 font-mono text-[9.5px] font-medium uppercase tracking-[0.06em] text-azure">
                    <Star className="h-2.5 w-2.5 fill-current" /> Saved
                  </span>
                ) : null}
              </div>
              <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3 w-3" /> {business.category || "Uncategorized"}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3 w-3" />
                  {[business.city, business.state, business.country].filter(Boolean).join(", ") || "Location unknown"}
                </span>
                <span className="inline-flex items-center gap-1 font-mono text-[10.5px]">
                  <Clock className="h-3 w-3" /> Added {formatDateTime(lead.created_at)}
                </span>
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                <WebsiteBadge status={lead.website_status} />
                <span className="chip">
                  <Globe2 className="h-2.5 w-2.5" /> {business.provider === "overpass" ? "OpenStreetMap" : business.provider === "google_places" ? "Google Places" : business.provider}
                </span>
                {business.rating !== null ? (
                  <span className="chip">
                    <Star className="h-2.5 w-2.5 fill-amber-300 text-amber-300" /> {business.rating.toFixed(1)} ·{" "}
                    {formatNumber(business.review_count)} reviews
                  </span>
                ) : null}
                {lead.last_contacted_at ? (
                  <span className="chip">
                    <MessageCircle className="h-2.5 w-2.5" /> Contacted {relativeTime(lead.last_contacted_at)}
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void patchLead({ saved: !lead.saved }, "save")}
              loading={busy === "save"}
            >
              <Star className={cn("h-3.5 w-3.5", lead.saved && "fill-current text-azure")} />
              {lead.saved ? "Saved" : "Save"}
            </Button>
            {wa ? (
              <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm">
                <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
              </a>
            ) : null}
            {tel ? (
              <a href={tel} className="btn btn-secondary btn-sm">
                <Phone className="h-3.5 w-3.5" /> Call
              </a>
            ) : null}
            <button
              onClick={() => setDeleteOpen(true)}
              className="rounded-lg border border-[rgba(148,180,220,0.10)] p-2 text-slate-600 transition hover:border-[rgba(255,107,129,0.30)] hover:bg-rose-400/10 hover:text-rose-300"
              title="Delete lead"
              aria-label="Delete lead"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="relative grid gap-2 border-t border-[rgba(148,180,220,0.10)] bg-[rgba(4,6,10,0.35)] p-4 sm:grid-cols-4">
          <HeadStat label="Lead score" value={lead.lead_score === null ? "—" : `${lead.lead_score}/100`} tone={tone.text} hint={lead.lead_category || "Unscored"} />
          <HeadStat label="Website" value={siteMeta.short} tone={siteMeta.tone.includes("amber") ? "text-amber-300" : siteMeta.tone.includes("rose") ? "text-rose-300" : "text-slate-200"} hint={lead.website_confidence ? `${lead.website_confidence} confidence` : "Not verified"} />
          <HeadStat label="Outreach" value={String(data.outreach.length)} tone="text-slate-200" hint={`${pendingFollowups.length} pending follow-up${pendingFollowups.length === 1 ? "" : "s"}`} />
          <div className="rounded-lg border border-[rgba(148,180,220,0.10)] bg-[rgba(10,15,24,0.55)] px-3 py-2">
            <p className="font-mono text-[9px] font-medium uppercase tracking-[0.10em] text-slate-500">
              Pipeline status
            </p>
            <select
              value={statusDraft || lead.status}
              onChange={(e) => {
                setStatusDraft(e.target.value as LeadStatus);
                void patchLead({ status: e.target.value }, "status").then(() => setStatusDraft(""));
              }}
              className="field mt-1 h-8 text-[11px]"
            >
              <option value="new">New</option>
              <option value="contacted">Contacted</option>
              <option value="interested">Interested</option>
              <option value="follow_up">Follow up</option>
              <option value="converted">Converted</option>
              <option value="not_interested">Not interested</option>
            </select>
          </div>
        </div>
      </section>

      <Tabs items={TABS} value={tab} onChange={setTab} />

      {tab === "overview" ? (
        <div className="mt-4 grid gap-3 xl:grid-cols-[1fr_380px]">
          <div className="space-y-3">
            <BusinessCard business={business} lead={lead} />
            <Card>
              <CardHeader
                kicker="Qualification"
                title="Score evidence"
                subtitle={lead.lead_category || "Run the scoring engine to qualify this lead."}
              />
              <div className="p-5 pt-4">
                <div className="flex items-center gap-4">
                  <ScoreRing score={lead.lead_score} size={64} stroke={6} />
                  <div className="min-w-0 flex-1">
                    <p className="text-[12px] font-semibold text-white">
                      {lead.lead_category || "Not scored yet"}
                    </p>
                    <p className="mt-0.5 text-[10.5px] text-slate-500">
                      {lead.score_reasons?.length
                        ? `${lead.score_reasons.length} evidence points stored`
                        : "Use the AI studio tab to score this lead with the heuristic engine or OpenAI."}
                    </p>
                  </div>
                  <Link href={`/assistant?lead=${lead.id}`} className="btn btn-secondary btn-sm">
                    <Sparkles className="h-3 w-3" /> Ask assistant
                  </Link>
                </div>
                {lead.score_reasons?.length ? (
                  <ul className="mt-4 space-y-1.5">
                    {lead.score_reasons.map((reason, i) => (
                      <li key={i} className="flex items-start gap-2 rounded-lg border border-[rgba(148,180,220,0.08)] bg-[rgba(160,200,255,0.02)] px-3 py-2 text-[11px] leading-relaxed text-slate-300">
                        <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-lime-300/80" /> {reason}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </Card>
            <LeadFollowups leadId={lead.id} items={data.followups} onChanged={refresh} />
          </div>

          <div className="space-y-3">
            <ContactCard lead={lead} business={business} onVerify={() => void verify()} busy={busy === "verify"} />
            <Card>
              <CardHeader kicker="Website evidence" title="Listing vs. reality" />
              <div className="space-y-3 p-5 pt-4">
                <p className="text-[11px] leading-relaxed text-slate-400">{siteMeta.description}</p>
                {lead.website_note ? (
                  <p className="rounded-lg border border-[rgba(148,180,220,0.10)] bg-[rgba(4,6,10,0.45)] px-3 py-2 text-[10.5px] leading-relaxed text-slate-400">
                    {lead.website_note}
                  </p>
                ) : null}
                <div>
                  <label className="field-label">Manual status override</label>
                  <select
                    value={lead.website_status}
                    onChange={(e) => void patchLead({ website_status: e.target.value }, "website")}
                    disabled={busy === "website"}
                    className="field text-[11px]"
                  >
                    <option value="NO_WEBSITE_LISTED">No website listed</option>
                    <option value="WEBSITE_FOUND">Website found</option>
                    <option value="POSSIBLE_WEBSITE">Possible website</option>
                    <option value="WEBSITE_INACCESSIBLE">Site inaccessible</option>
                    <option value="UNKNOWN">Unverified</option>
                  </select>
                  <p className="mt-1 text-[9.5px] leading-relaxed text-slate-600">
                    A manual override marks confidence as “manual”. Verification records are kept in the
                    Website checks tab.
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button variant="secondary" size="sm" onClick={() => void verify()} loading={busy === "verify"}>
                    <ShieldCheck className="h-3.5 w-3.5" /> Verify listed site
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => void verify(true)} loading={busy === "verify2"}>
                    <Radar className="h-3.5 w-3.5" /> Search again
                  </Button>
                </div>
              </div>
            </Card>
            <LeadNotes leadId={lead.id} items={data.notes} onChanged={refresh} />
          </div>
        </div>
      ) : null}

      {tab === "ai" ? (
        <ConceptPanel
          lead={lead}
          onScored={async () => {
            await refresh();
          }}
        />
      ) : null}

      {tab === "outreach" ? (
        <OutreachPanel
          lead={lead}
          items={data.outreach}
          onChanged={async () => {
            await refresh();
          }}
        />
      ) : null}

      {tab === "activity" ? (
        <div className="mt-4 grid gap-3 lg:grid-cols-2">
          <LeadNotes leadId={lead.id} items={data.notes} onChanged={refresh} />
          <LeadFollowups leadId={lead.id} items={data.followups} onChanged={refresh} />
        </div>
      ) : null}

      {tab === "website" ? (
        <VerificationTab
          lead={lead}
          business={business}
          verifications={data.verifications}
          onVerify={verify}
          busy={busy}
        />
      ) : null}

      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete this lead?"
        description="This removes the lead and its CRM records from your workspace. The shared business record may remain for other users."
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleteOpen(false)}>Cancel</Button>
            <Button variant="danger" onClick={() => void remove()} loading={deleting}>
              <Trash2 className="h-3.5 w-3.5" /> Delete lead
            </Button>
          </>
        }
      >
        <p className="text-[11.5px] leading-relaxed text-slate-400">
          <strong className="text-white">{business.name}</strong> will be removed from your pipeline. Notes,
          outreach history, and follow-ups tied to this lead are deleted with it.
        </p>
      </Modal>
    </div>
  );
}

function HeadStat({
  label,
  value,
  tone,
  hint,
}: {
  label: string;
  value: string;
  tone: string;
  hint: string;
}) {
  return (
    <div className="rounded-lg border border-[rgba(148,180,220,0.10)] bg-[rgba(10,15,24,0.55)] px-3 py-2">
      <p className="font-mono text-[9px] font-medium uppercase tracking-[0.10em] text-slate-500">{label}</p>
      <p className={cn("mt-1 truncate font-display text-[15px] font-semibold tabular-nums tracking-[-0.02em]", tone)}>
        {value}
      </p>
      <p className="truncate font-mono text-[9px] text-slate-600">{hint}</p>
    </div>
  );
}

function BusinessCard({ business, lead }: { business: Business; lead: Lead }) {
  const rows: { label: string; value: React.ReactNode }[] = [
    { label: "Category", value: business.category || "—" },
    { label: "Phone (raw)", value: business.phone || "—" },
    { label: "Phone (E.164)", value: business.phone_e164 ? <span className="font-mono">{business.phone_e164}</span> : "—" },
    { label: "Address", value: business.address || "—" },
    {
      label: "Coordinates",
      value:
        business.lat !== null && business.lng !== null ? (
          <span className="font-mono text-[10.5px]">
            {business.lat.toFixed(5)}, {business.lng.toFixed(5)}
          </span>
        ) : (
          "—"
        ),
    },
    { label: "Provider ID", value: <span className="font-mono text-[10px]">{business.provider_place_id}</span> },
    { label: "Opening hours", value: business.opening_hours || "—" },
    { label: "Business status", value: business.business_status || "—" },
  ];

  return (
    <Card>
      <CardHeader
        kicker="Source record"
        title="Business details"
        subtitle={business.source_attribution || "Public place data"}
        action={
          business.google_maps_url ? (
            <a
              href={business.google_maps_url}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-ghost btn-sm"
            >
              Maps <ExternalLink className="h-3 w-3" />
            </a>
          ) : null
        }
      />
      <dl className="grid gap-x-6 gap-y-0 p-5 pt-4 sm:grid-cols-2">
        {rows.map((row) => (
          <div key={row.label} className="flex items-start justify-between gap-3 border-b border-[rgba(148,180,220,0.07)] py-2 last:border-0">
            <dt className="shrink-0 text-[10.5px] text-slate-500">{row.label}</dt>
            <dd className="min-w-0 break-words text-right text-[11px] text-slate-300">{row.value}</dd>
          </div>
        ))}
      </dl>
      <div className="rounded-b-xl border-t border-[rgba(148,180,220,0.10)] bg-[rgba(4,6,10,0.45)] px-5 py-2.5 text-[9.5px] text-slate-600">
        Lead ID <span className="font-mono">{lead.id}</span>
      </div>
    </Card>
  );
}

function ContactCard({
  lead,
  business,
  onVerify,
  busy,
}: {
  lead: Lead;
  business: Business;
  onVerify: () => void;
  busy: boolean;
}) {
  const wa = whatsappLink(business.phone_e164);
  const tel = telLink(business.phone_e164);
  return (
    <Card>
      <CardHeader kicker="Reach out" title="Contact channels" subtitle="Manual outreach only — nothing is auto-sent." />
      <div className="space-y-2 p-4 pt-3">
        {business.website ? (
          <a
            href={business.website}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 rounded-lg border border-[rgba(148,180,220,0.10)] bg-[rgba(160,200,255,0.02)] px-3 py-2.5 transition hover:border-[rgba(160,200,255,0.22)]"
          >
            <Globe2 className="h-4 w-4 text-cyan-300" />
            <div className="min-w-0 flex-1">
              <p className="text-[11.5px] font-medium text-slate-200">Listed website</p>
              <p className="truncate text-[9.5px] text-slate-500">{business.website}</p>
            </div>
            <ExternalLink className="h-3 w-3 text-slate-600" />
          </a>
        ) : null}
        {business.phone_e164 ? (
          <div className="rounded-lg border border-[rgba(148,180,220,0.10)] bg-[rgba(160,200,255,0.02)] px-3 py-2.5">
            <p className="text-[9px] font-semibold uppercase tracking-wider text-slate-500">Phone</p>
            <p className="mt-0.5 font-mono text-[13px] font-semibold text-slate-100">{business.phone_e164}</p>
            <div className="mt-2 flex gap-1.5">
              {wa ? (
                <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm">
                  <MessageCircle className="h-3 w-3" /> WhatsApp
                </a>
              ) : null}
              {tel ? (
                <a href={tel} className="btn btn-secondary btn-sm">
                  <Phone className="h-3 w-3" /> Call
                </a>
              ) : null}
            </div>
            <p className="mt-2 text-[9px] leading-relaxed text-slate-600">
              WhatsApp links open a chat if the number is registered. Registration is not verified here.
            </p>
          </div>
        ) : (
          <div className="rounded-lg border border-[rgba(148,180,220,0.10)] bg-[rgba(160,200,255,0.02)] px-3 py-2.5">
            <p className="text-[11px] text-slate-400">No phone number was listed by the provider.</p>
            <p className="mt-1 text-[9.5px] text-slate-600">Try verifying the website or searching the business name.</p>
          </div>
        )}
        {!business.website ? (
          <button
            onClick={onVerify}
            disabled={busy}
            className="flex w-full items-center gap-3 rounded-lg border border-[rgba(76,141,255,0.28)] bg-[rgba(76,141,255,0.08)] px-3 py-2.5 text-left transition hover:border-[rgba(76,141,255,0.45)] disabled:opacity-50"
          >
            <Radar className="h-4 w-4 text-cyan-signal" />
            <div className="min-w-0 flex-1">
              <p className="text-[11.5px] font-semibold text-white">Search for a possible website</p>
              <p className="text-[9.5px] text-slate-500">Optional second-stage lookup, if configured.</p>
            </div>
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-400" /> : <RefreshCw className="h-3.5 w-3.5 text-slate-500" />}
          </button>
        ) : null}
        <p className="text-[9px] leading-relaxed text-slate-600">
          Respect local marketing and privacy rules. {lead.website_status === "NO_WEBSITE_LISTED" ? "“No website listed” is not proof the business lacks a site." : ""}
        </p>
      </div>
    </Card>
  );
}

function VerificationTab({
  lead,
  business,
  verifications,
  onVerify,
  busy,
}: {
  lead: Lead;
  business: Business;
  verifications: Verification[];
  onVerify: (secondStage?: boolean) => Promise<void>;
  busy: string | null;
}) {
  return (
    <div className="mt-4 grid gap-3 xl:grid-cols-[1fr_360px]">
      <Card>
        <CardHeader
          kicker="Evidence log"
          title="Website verification history"
          subtitle="Every check is stored with its status code, result, and confidence."
          action={<span className="chip">{verifications.length}</span>}
        />
        {verifications.length === 0 ? (
          <EmptyState
            icon={<ShieldCheck className="h-5 w-5" />}
            title="No checks yet"
            description="Verify the listed website to store evidence. The checker follows redirects safely and blocks private networks."
            action={
              <Button variant="primary" size="sm" onClick={() => void onVerify()} loading={busy === "verify"}>
                Verify now
              </Button>
            }
          />
        ) : (
          <div className="border-t border-[rgba(148,180,220,0.10)]">
            {verifications.map((v) => {
              const meta = WEBSITE_META[v.result] ?? WEBSITE_META.UNKNOWN;
              return (
                <div
                  key={v.id}
                  className="flex flex-col gap-2.5 border-b border-[rgba(148,180,220,0.07)] px-4 py-3 last:border-b-0 sm:flex-row sm:items-start"
                >
                  <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", meta.dot)} />
                  <dl className="grid min-w-0 flex-1 grid-cols-[86px_1fr] gap-x-3 gap-y-1 font-mono text-[10px]">
                    <dt className="uppercase tracking-[0.08em] text-slate-600">Result</dt>
                    <dd>
                      <WebsiteBadge status={v.result} />
                    </dd>
                    <dt className="uppercase tracking-[0.08em] text-slate-600">Confidence</dt>
                    <dd className="text-slate-300">{v.confidence}</dd>
                    <dt className="uppercase tracking-[0.08em] text-slate-600">HTTP</dt>
                    <dd className="tabular-nums text-slate-300">{v.status_code ?? "—"}</dd>
                    <dt className="uppercase tracking-[0.08em] text-slate-600">URL</dt>
                    <dd className="break-all text-slate-400">{v.url || "No URL recorded"}</dd>
                    {v.notes ? (
                      <>
                        <dt className="uppercase tracking-[0.08em] text-slate-600">Notes</dt>
                        <dd className="leading-relaxed text-slate-500">{v.notes}</dd>
                      </>
                    ) : null}
                    <dt className="uppercase tracking-[0.08em] text-slate-600">Checked</dt>
                    <dd className="tabular-nums text-slate-500">{formatDateTime(v.checked_at)}</dd>
                    <dt className="uppercase tracking-[0.08em] text-slate-600">Source</dt>
                    <dd className="text-slate-500">{v.source}</dd>
                  </dl>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <div className="space-y-3">
        <Card>
          <CardHeader kicker="Current state" title="Website status" />
          <div className="space-y-3 p-5 pt-4">
            <WebsiteBadge status={lead.website_status} />
            <p className="text-[11px] leading-relaxed text-slate-400">
              {(WEBSITE_META[lead.website_status] ?? WEBSITE_META.UNKNOWN).description}
            </p>
            <div className="rounded-lg border border-[rgba(148,180,220,0.10)] bg-[rgba(4,6,10,0.45)] px-3 py-2 text-[10px] text-slate-500">
              <p>Listed URL: <span className="break-all text-slate-300">{business.website || "none"}</span></p>
              <p className="mt-1">Source: <span className="text-slate-300">{business.website_source || "n/a"}</span></p>
              <p className="mt-1">Confidence: <span className="text-slate-300">{lead.website_confidence || "unknown"}</span></p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" size="sm" onClick={() => void onVerify()} loading={busy === "verify"}>
                <ShieldCheck className="h-3.5 w-3.5" /> Verify listed site
              </Button>
              <Button variant="secondary" size="sm" onClick={() => void onVerify(true)} loading={busy === "verify2"}>
                <Radar className="h-3.5 w-3.5" /> Second-stage search
              </Button>
            </div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="mb-2 flex items-center gap-2">
            <CalendarClock className="h-3.5 w-3.5 text-cyan-signal" />
            <h3 className="text-[11.5px] font-semibold text-white">Verification policy</h3>
          </div>
          <ul className="space-y-1.5 text-[10.5px] leading-relaxed text-slate-500">
            <li>• Private, loopback, and metadata IPs are blocked on every redirect hop.</li>
            <li>• Social and directory links are treated as possible websites, not confirmed sites.</li>
            <li>• A timeout does not prove a business has no website.</li>
          </ul>
        </Card>
      </div>
    </div>
  );
}
