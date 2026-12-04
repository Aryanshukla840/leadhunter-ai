"use client";

import { useState } from "react";
import { NotebookPen, Send, Trash2 } from "lucide-react";
import { api } from "@/lib/api";
import { useToast } from "@/lib/toast";
import type { Note } from "@/lib/types";
import { formatDateTime } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";

export function LeadNotes({
  leadId,
  items,
  onChanged,
}: {
  leadId: string;
  items: Note[];
  onChanged: () => Promise<void> | void;
}) {
  const toast = useToast();
  const [body, setBody] = useState("");
  const [saving, setSaving] = useState(false);

  const add = async () => {
    const text = body.trim();
    if (!text) return;
    setSaving(true);
    try {
      await api.post(`/leads/${leadId}/notes`, { body: text });
      setBody("");
      await onChanged();
    } catch (err) {
      toast.error("Could not add note", err instanceof Error ? err.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: string) => {
    try {
      await api.del(`/leads/${leadId}/notes/${id}`);
      await onChanged();
    } catch (err) {
      toast.error("Could not delete note", err instanceof Error ? err.message : undefined);
    }
  };

  return (
    <Card>
      <CardHeader
        kicker="Private"
        title="Notes"
        subtitle="Only you can see these notes."
        action={<span className="chip">{items.length}</span>}
      />
      <div className="p-4 pt-3">
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={3}
          maxLength={5000}
          placeholder="What did you learn about this business? Decision maker, budget, timing…"
          className="field min-h-[76px] resize-y text-[11.5px]"
        />
        <div className="mt-2 flex items-center justify-between">
          <span className="font-mono text-[9.5px] tabular-nums text-slate-600">{body.length}/5000</span>
          <Button variant="primary" size="sm" onClick={() => void add()} loading={saving} disabled={!body.trim()}>
            {!saving ? <NotebookPen className="h-3 w-3" /> : null} Add note
          </Button>
        </div>
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={<NotebookPen className="h-5 w-5" />}
          title="No notes yet"
          description="Capture the context that matters before your next touch."
          className="py-8"
        />
      ) : (
        <div className="space-y-2 border-t border-[rgba(148,180,220,0.10)] p-4 pt-3">
          {items.map((note) => (
            <div
              key={note.id}
              className="group flex items-start gap-2 rounded-lg border border-[rgba(148,180,220,0.08)] bg-[rgba(13,20,31,0.6)] p-3"
            >
              <div className="min-w-0 flex-1">
                <p className="whitespace-pre-wrap text-[11.5px] leading-relaxed text-slate-300">{note.body}</p>
                <p className="mt-1 font-mono text-[9px] tabular-nums text-slate-600">{formatDateTime(note.created_at)}</p>
              </div>
              <button
                onClick={() => void remove(note.id)}
                className="rounded p-1 text-slate-700 opacity-0 transition hover:bg-rose-400/10 hover:text-rose-300 group-hover:opacity-100 focus-visible:opacity-100"
                aria-label="Delete note"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
