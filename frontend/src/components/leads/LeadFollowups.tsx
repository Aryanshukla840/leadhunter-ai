"use client";

import { useState } from "react";
import { CalendarClock, Check, Plus, Trash2, X } from "lucide-react";
import { api } from "@/lib/api";
import { useToast } from "@/lib/toast";
import type { Followup } from "@/lib/types";
import { cn, formatDateTime, futureDate, relativeTime } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { STATUS_META } from "@/lib/utils";

export function LeadFollowups({
  leadId,
  items,
  onChanged,
}: {
  leadId: string;
  items: Followup[];
  onChanged: () => Promise<void> | void;
}) {
  const toast = useToast();
  const [dueAt, setDueAt] = useState(futureDate(2));
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const add = async () => {
    if (!dueAt) return;
    setSaving(true);
    try {
      await api.post(`/leads/${leadId}/followups`, {
        due_at: new Date(dueAt).toISOString(),
        note: note.trim() || null,
      });
      setNote("");
      await onChanged();
      toast.success("Follow-up scheduled", formatDateTime(new Date(dueAt).toISOString()));
    } catch (err) {
      toast.error("Could not schedule follow-up", err instanceof Error ? err.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  const setStatus = async (item: Followup, status: string) => {
    try {
      await api.patch(`/followups/${item.id}`, { status });
      await onChanged();
    } catch (err) {
      toast.error("Could not update follow-up", err instanceof Error ? err.message : undefined);
    }
  };

  const remove = async (item: Followup) => {
    try {
      await api.del(`/followups/${item.id}`);
      await onChanged();
    } catch (err) {
      toast.error("Could not delete follow-up", err instanceof Error ? err.message : undefined);
    }
  };

  const pending = items.filter((i) => i.status === "pending");

  return (
    <Card>
      <CardHeader
        kicker="Next action"
        title="Follow-ups"
        subtitle="Schedule the next touch so nothing goes cold."
        action={<span className="chip">{pending.length} pending</span>}
      />
      <div className="space-y-2 p-4 pt-3">
        <div className="grid gap-2 sm:grid-cols-[170px_1fr_auto]">
          <input
            type="datetime-local"
            value={dueAt}
            onChange={(e) => setDueAt(e.target.value)}
            className="field h-9 text-[11px] [color-scheme:dark]"
          />
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={2000}
            placeholder="e.g. Call back about a new site"
            className="field h-9 text-[11px]"
          />
          <Button variant="primary" size="sm" onClick={() => void add()} loading={saving} disabled={!dueAt}>
            {!saving ? <Plus className="h-3 w-3" /> : null} Schedule
          </Button>
        </div>
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={<CalendarClock className="h-5 w-5" />}
          title="No follow-ups yet"
          description="Add one after your first outreach touch."
          className="py-8"
        />
      ) : (
        <div className="space-y-2 border-t border-[rgba(148,180,220,0.10)] p-4 pt-3">
          {items.map((item) => {
            const overdue = item.status === "pending" && new Date(item.due_at).getTime() < Date.now();
            const meta = STATUS_META[item.status] ?? STATUS_META.pending;
            const rail = overdue ? "bg-rose-400" : meta.dot;
            return (
              <div
                key={item.id}
                className="group flex items-center gap-3 rounded-lg border border-[rgba(148,180,220,0.08)] bg-[rgba(13,20,31,0.6)] px-3 py-2.5"
              >
                <span className={cn("h-8 w-[2px] shrink-0 rounded-full", rail)} />
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-[11px] font-medium tabular-nums text-slate-200">
                    {formatDateTime(item.due_at)}
                    {overdue ? <span className="ml-1.5 text-[9px] font-semibold uppercase tracking-[0.06em] text-rose-300">overdue</span> : null}
                    {item.status === "pending" ? (
                      <span className="ml-1.5 font-normal text-slate-500">{relativeTime(item.due_at)}</span>
                    ) : null}
                  </p>
                  {item.note ? <p className="truncate text-[10px] text-slate-500">{item.note}</p> : null}
                </div>
                {item.status === "pending" ? (
                  <>
                    <button
                      onClick={() => void setStatus(item, "done")}
                      className="rounded p-1 text-slate-500 transition hover:bg-lime-400/10 hover:text-lime-300"
                      title="Mark done"
                      aria-label="Mark done"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => void setStatus(item, "cancelled")}
                      className="rounded p-1 text-slate-600 transition hover:bg-white/[0.05] hover:text-slate-300"
                      title="Cancel"
                      aria-label="Cancel follow-up"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </>
                ) : (
                  <span className={cn("rounded-full px-1.5 py-0.5 text-[8.5px] font-bold uppercase ring-1 ring-inset", meta.tone)}>
                    {meta.label}
                  </span>
                )}
                <button
                  onClick={() => void remove(item)}
                  className="rounded p-1 text-slate-700 opacity-0 transition hover:bg-rose-400/10 hover:text-rose-300 group-hover:opacity-100 focus-visible:opacity-100"
                  aria-label="Delete follow-up"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
