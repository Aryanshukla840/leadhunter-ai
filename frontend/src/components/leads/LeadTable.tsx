"use client";

import Link from "next/link";
import { ExternalLink, MessageCircle, Phone, Star, Users } from "lucide-react";
import type { Lead, LeadStatus } from "@/lib/types";
import { cn, formatNumber, telLink, whatsappLink, WEBSITE_META } from "@/lib/utils";
import { WebsiteBadge, StatusBadge } from "@/components/ui/Badges";
import { ScoreRing } from "@/components/ui/ScoreRing";
import { EmptyState } from "@/components/ui/EmptyState";

export function LeadAvatar({ name, className }: { name: string; className?: string }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
  const palettes = [
    "from-[#4c8dff]/25 to-[#38e1ff]/10 text-[#9cc4ff]",
    "from-[#e9a94f]/20 to-[#ff6b81]/10 text-[#f3c176]",
    "from-[#38e1ff]/20 to-[#9fe870]/10 text-[#8fe9f7]",
    "from-[#9fe870]/20 to-[#4c8dff]/10 text-[#c5f39f]",
    "from-[#ff6b81]/20 to-[#8b7bff]/10 text-[#ffa3b2]",
  ];
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) % 997;
  const palette = palettes[hash % palettes.length];
  return (
    <div
      className={cn(
        "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/8 bg-gradient-to-br text-[10px] font-bold",
        palette,
        className,
      )}
    >
      {initials || "?"}
    </div>
  );
}

export function LeadTable({
  leads,
  selectable = true,
  selected,
  onSelectedChange,
  onSave,
  onStatus,
  onVerify,
  busyId,
  emptyAction,
}: {
  leads: Lead[];
  selectable?: boolean;
  selected: Set<string>;
  onSelectedChange: (next: Set<string>) => void;
  onSave: (lead: Lead, saved: boolean) => void | Promise<void>;
  onStatus?: (lead: Lead, status: LeadStatus) => void | Promise<void>;
  onVerify?: (lead: Lead) => void | Promise<void>;
  busyId?: string | null;
  emptyAction?: React.ReactNode;
}) {
  if (leads.length === 0) {
    return (
      <EmptyState
        icon={<Users className="h-5 w-5" />}
        title="No leads here yet"
        description="Run a discovery search or adjust your filters to see businesses."
        action={emptyAction}
      />
    );
  }

  const allSelected = leads.length > 0 && leads.every((lead) => selected.has(lead.id));

  const toggleAll = () => {
    const next = new Set(selected);
    if (allSelected) {
      leads.forEach((lead) => next.delete(lead.id));
    } else {
      leads.forEach((lead) => next.add(lead.id));
    }
    onSelectedChange(next);
  };

  const toggle = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onSelectedChange(next);
  };

  return (
    <div className="overflow-x-auto rounded-xl border border-[rgba(148,180,220,0.10)]">
      <table className="data-table min-w-[720px] table-fixed">
        <thead>
          <tr>
            {selectable ? (
              <th className="w-9">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={toggleAll}
                  className="h-3.5 w-3.5 cursor-pointer accent-[#4c8dff]"
                  aria-label="Select all"
                />
              </th>
            ) : null}
            <th>Business</th>
            <th className="hidden w-[140px] 2xl:table-cell">Location</th>
            <th className="hidden w-[180px] xl:table-cell">Contact</th>
            <th className="w-[150px]">Website</th>
            <th className="w-[95px]">Score</th>
            <th className="w-[125px]">Status</th>
            <th className="w-[155px] text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="[&>tr]:h-[46px]">
          {leads.map((lead) => {
            const b = lead.business;
            const wa = whatsappLink(b.phone_e164);
            const tel = telLink(b.phone_e164);
            const siteMeta = WEBSITE_META[lead.website_status] ?? WEBSITE_META.UNKNOWN;
            return (
              <tr key={lead.id} className={cn(selected.has(lead.id) && "bg-[rgba(76,141,255,0.07)]")}>
                {selectable ? (
                  <td>
                    <input
                      type="checkbox"
                      checked={selected.has(lead.id)}
                      onChange={() => toggle(lead.id)}
                      className="h-3.5 w-3.5 cursor-pointer accent-[#4c8dff]"
                      aria-label={`Select ${b.name}`}
                    />
                  </td>
                ) : null}
                <td>
                  <div className="flex items-center gap-2.5">
                    <LeadAvatar name={b.name} />
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/leads/${lead.id}`}
                        className="block w-full truncate font-medium text-slate-100 hover:text-cyan-signal"
                      >
                        {b.name}
                      </Link>
                      <p className="line-clamp-1 w-full text-[10px] text-slate-500">
                        {b.category || "Uncategorized"}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="hidden 2xl:table-cell">
                  <p className="max-w-[140px] truncate text-[11.5px] text-slate-300">
                    {b.city || b.state || "—"}
                  </p>
                  <p className="text-[10px] text-slate-500">{b.country_code || b.country || ""}</p>
                </td>
                <td className="hidden xl:table-cell">
                  {b.phone_e164 ? (
                    <span className="font-mono text-[10.5px] text-slate-400">{b.phone_e164}</span>
                  ) : (
                    <span className="text-[11px] text-slate-600">No phone</span>
                  )}
                  {b.rating !== null ? (
                    <p className="mt-0.5 text-[9.5px] text-slate-500">
                      ★ {b.rating.toFixed(1)} · {formatNumber(b.review_count)} reviews
                    </p>
                  ) : null}
                </td>
                <td>
                  <WebsiteBadge status={lead.website_status} short />
                  {b.website ? (
                    <a
                      href={b.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1 flex max-w-[130px] items-center gap-1 truncate text-[9.5px] text-slate-500 hover:text-cyan-signal"
                    >
                      <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                      <span className="truncate">{host(b.website)}</span>
                    </a>
                  ) : null}
                </td>
                <td>
                  <div className="flex items-center gap-2">
                    <ScoreRing score={lead.lead_score} size={36} stroke={3.5} />
                    <div className="hidden xl:block">
                      <p className="font-mono text-[10px] font-medium tabular-nums text-slate-300">
                        {lead.lead_category || "Unscored"}
                      </p>
                      <p className="text-[9px] text-slate-500">{siteMeta.short}</p>
                    </div>
                  </div>
                </td>
                <td>
                  {onStatus ? (
                    <select
                      value={lead.status}
                      onChange={(e) => void onStatus(lead, e.target.value as LeadStatus)}
                      className="field h-8 w-[112px] text-[11px]"
                    >
                      <option value="new">New</option>
                      <option value="contacted">Contacted</option>
                      <option value="interested">Interested</option>
                      <option value="follow_up">Follow up</option>
                      <option value="converted">Converted</option>
                      <option value="not_interested">Not interested</option>
                    </select>
                  ) : (
                    <StatusBadge status={lead.status} />
                  )}
                </td>
                <td>
                  <div className="flex items-center justify-end gap-0.5">
                    <button
                      onClick={() => void onSave(lead, !lead.saved)}
                      className={cn(
                        "flex h-7 w-7 items-center justify-center rounded-lg transition",
                        lead.saved
                          ? "text-azure hover:bg-azure/10"
                          : "text-slate-600 hover:bg-white/[0.06] hover:text-slate-300",
                      )}
                      title={lead.saved ? "Remove from saved" : "Save lead"}
                      aria-label={lead.saved ? "Remove from saved" : "Save lead"}
                    >
                      <Star className={cn("h-3.5 w-3.5", lead.saved && "fill-current")} />
                    </button>
                    {wa ? (
                      <a
                        href={wa}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 transition hover:bg-lime-400/10 hover:text-lime-300"
                        title="Open WhatsApp"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                      </a>
                    ) : null}
                    {tel ? (
                      <a
                        href={tel}
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 transition hover:bg-white/[0.06] hover:text-slate-200"
                        title="Call"
                      >
                        <Phone className="h-3.5 w-3.5" />
                      </a>
                    ) : null}
                    {onVerify ? (
                      <button
                        onClick={() => void onVerify(lead)}
                        disabled={busyId === lead.id}
                        className="rounded-lg px-1.5 py-1 font-mono text-[9px] font-medium uppercase tracking-[0.06em] text-slate-500 transition hover:bg-white/[0.06] hover:text-slate-200 disabled:opacity-40"
                        title="Verify website"
                      >
                        {busyId === lead.id ? "…" : "Verify"}
                      </button>
                    ) : null}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function host(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url.replace(/^https?:\/\//, "").split("/")[0];
  }
}
