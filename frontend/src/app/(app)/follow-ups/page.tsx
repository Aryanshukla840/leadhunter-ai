"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  CalendarClock,
  CalendarDays,
  Check,
  Clock,
  MessageCircle,
  Phone,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import { useFetch } from "@/lib/useFetch";
import { useToast } from "@/lib/toast";
import type { Followup } from "@/lib/types";
import { cn, formatDateTime, relativeTime, STATUS_META, telLink, whatsappLink } from "@/lib/utils";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { PageHeader } from "@/components/instrument/PageHeader";

type Scope = "overdue" | "today" | "week" | "all";

export default function FollowupsPage() {
  const toast = useToast();
  const [scope, setScope] = useState<Scope>("overdue");
  const [status, setStatus] = useState<"pending" | "all">("pending");
  const [busy, setBusy] = useState<string | null>(null);

  const path = `/followups?scope=${scope}&status=${status}&limit=200`;
  const { data: items, loading, reload } = useFetch<Followup[]>(path);

  const { overdue, today, upcoming } = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const endOfWeek = startOfToday + 7 * 86400000;
    const rows = items ?? [];
    return {
      overdue: rows.filter((f) => f.status === "pending" && new Date(f.due_at).getTime() < now.getTime()),
      today: rows.filter((f) => {
        const t = new Date(f.due_at).getTime();
        return f.status === "pending" && t >= now.getTime() && t < startOfToday + 86400000;
      }),
      upcoming: rows.filter((f) => {
        const t = new Date(f.due_at).getTime();
        return f.status === "pending" && t >= startOfToday + 86400000 && t < endOfWeek;
      }),
    };
  }, [items]);

  const act = async (item: Followup, action: "done" | "cancelled") => {
    setBusy(item.id);
    try {
      await api.patch(`/followups/${item.id}`, { status: action });
      toast.success(action === "done" ? "Follow-up completed" : "Follow-up cancelled");
      await reload(true);
    } catch (err) {
      toast.error("Could not update follow-up", err instanceof Error ? err.message : undefined);
    } finally {
      setBusy(null);
    }
  };

  const remove = async (item: Followup) => {
    setBusy(item.id);
    try {
      await api.del(`/followups/${item.id}`);
      await reload(true);
    } catch (err) {
      toast.error("Could not delete follow-up", err instanceof Error ? err.message : undefined);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        kicker="Cadence"
        title="Follow-ups"
        description={
          <>
            Work the next touch. Overdue items stay visible until you close them.{" "}
            <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-slate-500">
              {overdue.length} overdue · {today.length} today · {upcoming.length} this week
            </span>
          </>
        }
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => void reload()}>
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </Button>
            <Link href="/leads?status=follow_up" className="btn btn-primary btn-sm">
              <ArrowRight className="h-3.5 w-3.5" /> Follow-up leads
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-2 divide-[rgba(148,180,220,0.08)] overflow-hidden rounded-xl border border-[rgba(148,180,220,0.12)] bg-[rgba(160,200,255,0.02)] sm:grid-cols-4 sm:divide-x">
        <MiniStat label="Overdue" value={overdue.length} tone="text-rose-300" icon={Clock} />
        <MiniStat label="Due today" value={today.length} tone="text-amber-300" icon={CalendarDays} />
        <MiniStat label="Next 7 days" value={upcoming.length} tone="text-cyan-300" icon={CalendarClock} />
        <MiniStat label="In view" value={items?.length ?? 0} tone="text-slate-200" icon={CalendarClock} />
      </div>

      <Card className="flex flex-wrap items-center gap-2 p-2.5">
        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[rgba(148,180,220,0.10)] bg-[rgba(4,6,10,0.35)] p-1">
          {(
            [
              { key: "overdue", label: "Overdue" },
              { key: "today", label: "Today" },
              { key: "week", label: "Next 7 days" },
              { key: "all", label: "All" },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              onClick={() => setScope(item.key)}
              className={cn(
                "rounded-md px-3 py-1.5 font-mono text-[9.5px] font-medium uppercase tracking-[0.05em] transition",
                scope === item.key
                  ? "bg-[rgba(76,141,255,0.16)] text-white ring-1 ring-inset ring-[rgba(76,141,255,0.30)]"
                  : "text-slate-400 hover:bg-white/5 hover:text-white",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="flex-1" />
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as "pending" | "all")}
          className="field h-9 w-auto font-mono text-[10.5px]"
        >
          <option value="pending">Pending only</option>
          <option value="all">All statuses</option>
        </select>
      </Card>

      {loading && !items ? (
        <div className="space-y-2">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-[74px] w-full" />
          ))}
        </div>
      ) : !items || items.length === 0 ? (
        <Card>
          <p className="pt-4 text-center font-mono text-[8.5px] uppercase tracking-[0.12em] text-slate-600">
            {items?.length ?? 0} records · {scope} · {status}
          </p>
          <EmptyState
            icon={
              <span className="relative flex h-5 w-5 items-center justify-center">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 120 120"
                  className="pointer-events-none absolute -inset-9 h-[120px] w-[120px] text-cyan-signal/[0.16]"
                  fill="none"
                  stroke="currentColor"
                >
                  <circle cx="60" cy="60" r="16" strokeWidth="0.8" />
                  <circle cx="60" cy="60" r="30" strokeWidth="0.8" />
                  <circle cx="60" cy="60" r="44" strokeWidth="0.8" />
                  <path d="M60 4v112M4 60h112" strokeWidth="0.5" strokeDasharray="2 6" />
                </svg>
                <CalendarClock className="relative h-5 w-5" />
              </span>
            }
            title={scope === "overdue" ? "Nothing overdue" : "No follow-ups in this view"}
            description={
              scope === "overdue"
                ? "You are on top of the pipeline. Check today or the next 7 days."
                : "Schedule a follow-up from any lead detail page after an outreach touch."
            }
            action={
              <Link href="/leads" className="btn btn-primary btn-sm">
                Open leads
              </Link>
            }
          />
        </Card>
      ) : (
        <Card className="divide-y divide-[rgba(148,180,220,0.07)] overflow-hidden">
          {items.map((item) => {
            const due = new Date(item.due_at).getTime();
            const isOverdue = item.status === "pending" && due < Date.now();
            const lead = item.lead;
            const wa = lead ? whatsappLink(lead.business.phone_e164) : null;
            const tel = lead ? telLink(lead.business.phone_e164) : null;
            return (
              <div key={item.id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center">
                <div className="relative flex w-5 shrink-0 justify-center self-stretch">
                  <span className="absolute inset-y-0 w-px bg-[rgba(148,180,220,0.10)]" />
                  <span
                    className={cn(
                      "relative mt-4 h-2 w-2 shrink-0 rounded-full ring-4 ring-[#0a0f18]",
                      isOverdue
                        ? "bg-rose-400"
                        : item.status === "pending"
                          ? "bg-amber-400"
                          : "bg-slate-500",
                    )}
                  />
                </div>

                <div className="min-w-0 flex-1">
                  {lead ? (
                    <Link
                      href={`/leads/${lead.id}`}
                      className="truncate font-display text-[12.5px] font-semibold text-slate-100 transition hover:text-[#9cc4ff]"
                    >
                      {lead.business.name}
                    </Link>
                  ) : (
                    <p className="font-display text-[12.5px] font-semibold text-slate-400">Lead unavailable</p>
                  )}
                  <p className="flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono text-[9.5px] uppercase tracking-[0.04em] text-slate-500">
                    <span className={cn("tabular-nums", isOverdue && "font-semibold text-rose-300")}>
                      {formatDateTime(item.due_at)} · {relativeTime(item.due_at)}
                    </span>
                    {lead?.business.city ? <span>{lead.business.city}</span> : null}
                    {item.status !== "pending" ? (
                      <span
                        className={cn(
                          "rounded-full px-1.5 py-0.5 text-[8.5px] font-bold uppercase ring-1 ring-inset",
                          (STATUS_META[item.status] ?? STATUS_META.pending).tone,
                        )}
                      >
                        {(STATUS_META[item.status] ?? { label: item.status }).label}
                      </span>
                    ) : null}
                  </p>
                  {item.note ? (
                    <p className="mt-0.5 truncate text-[10.5px] text-slate-400">{item.note}</p>
                  ) : null}
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  {wa ? (
                    <a
                      href={wa}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-lg p-1.5 text-slate-500 transition hover:bg-lime-400/10 hover:text-lime-300"
                      title="WhatsApp"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                    </a>
                  ) : null}
                  {tel ? (
                    <a
                      href={tel}
                      className="rounded-lg p-1.5 text-slate-500 transition hover:bg-white/5 hover:text-slate-200"
                      title="Call"
                    >
                      <Phone className="h-3.5 w-3.5" />
                    </a>
                  ) : null}
                  {lead ? (
                    <Link href={`/leads/${lead.id}`} className="btn btn-ghost btn-sm">
                      Open
                    </Link>
                  ) : null}
                  {item.status === "pending" ? (
                    <>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => void act(item, "done")}
                        loading={busy === item.id}
                      >
                        <Check className="h-3 w-3" /> Done
                      </Button>
                      <button
                        onClick={() => void act(item, "cancelled")}
                        className="rounded-lg p-1.5 text-slate-600 transition hover:bg-white/5 hover:text-slate-200"
                        title="Cancel"
                        aria-label="Cancel follow-up"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </>
                  ) : null}
                  <button
                    onClick={() => void remove(item)}
                    disabled={busy === item.id}
                    className="rounded-lg p-1.5 text-slate-700 transition hover:bg-rose-400/10 hover:text-rose-300 disabled:opacity-40"
                    aria-label="Delete follow-up"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </Card>
      )}
    </div>
  );
}

function MiniStat({
  label,
  value,
  tone,
  icon: Icon,
}: {
  label: string;
  value: number;
  tone: string;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="flex items-center gap-3 p-4">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[rgba(148,180,220,0.10)] bg-[rgba(160,200,255,0.02)]">
        <Icon className={cn("h-4 w-4", tone)} />
      </div>
      <div>
        <p className="font-mono text-[8.5px] font-medium uppercase tracking-[0.10em] text-slate-500">{label}</p>
        <p className={cn("font-display text-xl font-semibold tabular-nums", tone)}>{value}</p>
      </div>
    </div>
  );
}
