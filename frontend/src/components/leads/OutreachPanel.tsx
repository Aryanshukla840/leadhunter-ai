"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  Loader2,
  Mail,
  MessageCircle,
  MessageSquare,
  PhoneCall,
  Send,
  Sparkles,
  Trash2,
} from "lucide-react";
import { api } from "@/lib/api";
import { useToast } from "@/lib/toast";
import type { AIEnvelope, Lead, Outreach, OutreachData } from "@/lib/types";
import { cn, formatDateTime, STATUS_META, whatsappLink } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";

const CHANNELS = [
  { key: "whatsapp", label: "WhatsApp", icon: MessageCircle },
  { key: "email", label: "Email", icon: Mail },
  { key: "sms", label: "SMS", icon: MessageSquare },
  { key: "call", label: "Call", icon: PhoneCall },
] as const;

const TONES = ["professional", "friendly", "conversational", "direct", "persuasive"] as const;
const KINDS = [
  { key: "initial", label: "First contact" },
  { key: "followup", label: "Follow-up" },
  { key: "redesign", label: "Redesign pitch" },
] as const;
const LANGUAGES = [
  "English",
  "Spanish",
  "French",
  "German",
  "Portuguese",
  "Italian",
  "Arabic",
  "Hindi",
  "Dutch",
];

export function OutreachPanel({
  lead,
  items,
  onChanged,
}: {
  lead: Lead;
  items: Outreach[];
  onChanged: () => Promise<void> | void;
}) {
  const toast = useToast();
  const [kind, setKind] = useState<"initial" | "followup" | "redesign">("initial");
  const [tone, setTone] = useState<(typeof TONES)[number]>("professional");
  const [language, setLanguage] = useState("English");
  const [generating, setGenerating] = useState(false);
  const [result, setResult] = useState<AIEnvelope<OutreachData> | null>(null);
  const [activeMessage, setActiveMessage] = useState<"whatsapp" | "email" | "sms">("whatsapp");
  const [copied, setCopied] = useState(false);

  const [channel, setChannel] = useState<"whatsapp" | "email" | "sms" | "call">("whatsapp");
  const [status, setStatus] = useState("sent_manual");
  const [message, setMessage] = useState("");
  const [notes, setNotes] = useState("");
  const [logging, setLogging] = useState(false);

  const generate = async () => {
    setGenerating(true);
    try {
      const res = await api.post<AIEnvelope<OutreachData>>(`/ai/outreach/${lead.id}`, {
        channel: "intro",
        tone,
        language,
        kind,
      });
      setResult(res);
      setActiveMessage("whatsapp");
      if (res.fallback) {
        toast.info("Template generated", "OpenAI is not configured or unavailable — deterministic template shown.");
      }
    } catch (err) {
      toast.error("Could not generate outreach", err instanceof Error ? err.message : undefined);
    } finally {
      setGenerating(false);
    }
  };

  const useMessage = (text: string, targetChannel: "whatsapp" | "email" | "sms" | "call") => {
    setMessage(text);
    setChannel(targetChannel);
    if (targetChannel === "whatsapp") {
      const textValue = result?.data.messages.whatsapp || text;
      const link = whatsappLink(lead.business.phone_e164, textValue);
      if (link) window.open(link, "_blank", "noopener,noreferrer");
    }
  };

  const copyMessage = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      toast.error("Clipboard is unavailable");
    }
  };

  const logOutreach = async () => {
    setLogging(true);
    try {
      await api.post(`/leads/${lead.id}/outreach`, {
        channel,
        status,
        message: message.trim() || null,
        notes: notes.trim() || null,
        template: result ? `ai-${kind}-${tone}` : null,
      });
      toast.success("Outreach recorded");
      setMessage("");
      setNotes("");
      await onChanged();
    } catch (err) {
      toast.error("Could not record outreach", err instanceof Error ? err.message : undefined);
    } finally {
      setLogging(false);
    }
  };

  const removeOutreach = async (id: string) => {
    try {
      await api.del(`/leads/${lead.id}/outreach/${id}`);
      await onChanged();
    } catch (err) {
      toast.error("Could not delete record", err instanceof Error ? err.message : undefined);
    }
  };

  const messages = result?.data?.messages;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader
          kicker="AI outreach"
          title="Draft a message grounded in verified facts"
          subtitle="You review and send manually. Nothing is sent automatically."
          action={
            result ? (
              <span className="chip !text-[9px]">
                <Sparkles className="h-2.5 w-2.5 text-cyan-signal" />
                {result.fallback ? "Template" : "AI generated"}
              </span>
            ) : null
          }
        />
        <div className="space-y-3 p-5 pt-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="field-label">Message type</label>
              <select
                className="field"
                value={kind}
                onChange={(e) => setKind(e.target.value as typeof kind)}
              >
                {KINDS.map((k) => (
                  <option key={k.key} value={k.key}>{k.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="field-label">Tone</label>
              <select
                className="field"
                value={tone}
                onChange={(e) => setTone(e.target.value as typeof tone)}
              >
                {TONES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="field-label">Language</label>
              <select className="field" value={language} onChange={(e) => setLanguage(e.target.value)}>
                {LANGUAGES.map((l) => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </select>
            </div>
          </div>

          <Button variant="primary" className="w-full sm:w-auto" onClick={() => void generate()} loading={generating}>
            {!generating ? <Sparkles className="h-3.5 w-3.5" /> : null}
            {generating ? "Generating…" : "Generate outreach"}
          </Button>

          {result?.warning ? (
            <p className="flex items-start gap-2 rounded-lg border border-amber-400/20 bg-amber-400/[0.05] px-3 py-2 text-[10.5px] leading-relaxed text-amber-200/80">
              <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
              {result.warning}
            </p>
          ) : null}

          {messages ? (
            <div className="rounded-xl border border-[rgba(148,180,220,0.10)] bg-[rgba(4,6,10,0.45)]">
              <div className="flex gap-1 border-b border-[rgba(148,180,220,0.10)] p-1.5">
                {(
                  [
                    { key: "whatsapp", label: "WhatsApp" },
                    { key: "email", label: "Email" },
                    { key: "sms", label: "SMS" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    onClick={() => setActiveMessage(tab.key)}
                    className={cn(
                      "rounded-md px-2.5 py-1 font-mono text-[10px] font-medium uppercase tracking-[0.07em] transition",
                      activeMessage === tab.key
                        ? "bg-[rgba(76,141,255,0.16)] text-white ring-1 ring-inset ring-[rgba(76,141,255,0.30)]"
                        : "text-slate-400 hover:bg-white/[0.05] hover:text-slate-200",
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
                <div className="flex-1" />
                <button
                  onClick={() => void copyMessage(messages[activeMessage])}
                  className="flex items-center gap-1 rounded-md px-2 py-1 font-mono text-[9.5px] uppercase tracking-[0.06em] text-slate-400 hover:bg-white/[0.05] hover:text-white"
                >
                  {copied ? <Check className="h-3 w-3 text-lime-300" /> : <Copy className="h-3 w-3" />}
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>
              <pre className="scroll-thin max-h-[260px] overflow-y-auto whitespace-pre-wrap px-3.5 py-3 font-mono text-[11px] leading-relaxed text-slate-300">
                {messages[activeMessage]}
              </pre>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[rgba(148,180,220,0.10)] px-3 py-2">
                <p className="font-mono text-[9.5px] tabular-nums text-slate-600">
                  {messages[activeMessage].length} characters · review before sending
                </p>
                <div className="flex gap-1.5">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => useMessage(messages[activeMessage], activeMessage)}
                  >
                    <Send className="h-3 w-3" /> Use & log
                  </Button>
                  {activeMessage === "whatsapp" && lead.business.phone_e164 ? (
                    <a
                      href={whatsappLink(lead.business.phone_e164, messages.whatsapp) || "#"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-primary btn-sm"
                    >
                      <MessageCircle className="h-3 w-3" /> Open WhatsApp
                    </a>
                  ) : null}
                </div>
              </div>
              {result?.data.notes ? (
                <p className="border-t border-[rgba(148,180,220,0.10)] px-3.5 py-2 font-mono text-[9.5px] leading-relaxed text-slate-500">
                  {result.data.notes}
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
      </Card>

      <Card>
        <CardHeader kicker="Manual log" title="Record an outreach touch" subtitle="Keep the pipeline honest — log what you actually did." />
        <div className="space-y-3 p-5 pt-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="field-label">Channel</label>
              <div className="grid grid-cols-4 gap-1.5">
                {CHANNELS.map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => setChannel(c.key)}
                    className={cn(
                      "flex flex-col items-center gap-1 rounded-lg border px-1 py-2 text-[9.5px] font-semibold transition",
                      channel === c.key
                        ? "border-[rgba(76,141,255,0.50)] bg-[rgba(76,141,255,0.15)] text-white"
                        : "border-[rgba(148,180,220,0.12)] bg-[rgba(160,200,255,0.02)] text-slate-500 hover:text-slate-200",
                    )}
                  >
                    <c.icon className="h-3.5 w-3.5" /> {c.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="field-label">Outcome</label>
              <select className="field" value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="sent_manual">Sent manually</option>
                <option value="no_answer">No answer</option>
                <option value="replied">Replied</option>
                <option value="scheduled">Scheduled</option>
                <option value="bounced">Bounced</option>
              </select>
            </div>
          </div>
          <div>
            <label className="field-label">Message sent <span className="normal-case tracking-normal text-slate-600">(optional)</span></label>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={4}
              className="field resize-y"
              placeholder="Paste the exact message you sent, or leave blank for a call note…"
              maxLength={8000}
            />
          </div>
          <div>
            <label className="field-label">Internal notes <span className="normal-case tracking-normal text-slate-600">(optional)</span></label>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="field"
              placeholder="e.g. Owner asked me to call back Monday morning"
              maxLength={4000}
            />
          </div>
          <Button variant="primary" onClick={() => void logOutreach()} loading={logging}>
            <Send className="h-3.5 w-3.5" /> Record outreach
          </Button>
        </div>
      </Card>

      <Card>
        <CardHeader kicker="History" title="Outreach timeline" subtitle={`${items.length} recorded touch${items.length === 1 ? "" : "es"}`} />
        {items.length === 0 ? (
          <EmptyState
            icon={<MessageCircle className="h-5 w-5" />}
            title="No outreach recorded"
            description="Generate a draft above, send it manually, then log the outcome here."
          />
        ) : (
          <div className="divide-y divide-[rgba(148,180,220,0.07)] border-t border-[rgba(148,180,220,0.10)]">
            {items.map((item) => {
              const meta = STATUS_META[item.status] ?? {
                label: item.status.replace(/_/g, " "),
                tone: "bg-slate-500/10 text-slate-300 ring-slate-500/20",
              };
              return (
                <div key={item.id} className="group flex items-start gap-3 px-4 py-3">
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[rgba(148,180,220,0.10)] bg-[rgba(160,200,255,0.02)] text-slate-400">
                    {item.channel === "email" ? (
                      <Mail className="h-3.5 w-3.5" />
                    ) : item.channel === "call" ? (
                      <PhoneCall className="h-3.5 w-3.5" />
                    ) : item.channel === "sms" ? (
                      <MessageSquare className="h-3.5 w-3.5" />
                    ) : (
                      <MessageCircle className="h-3.5 w-3.5" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-slate-200">
                        {item.channel.toUpperCase()}
                      </p>
                      <span className={cn("rounded-full px-1.5 py-0.5 text-[8.5px] font-bold uppercase ring-1 ring-inset", meta.tone)}>
                        {meta.label}
                      </span>
                      <span className="font-mono text-[9.5px] tabular-nums text-slate-500">
                        {formatDateTime(item.contacted_at)}
                      </span>
                    </div>
                    {item.message ? (
                      <p className="mt-1 whitespace-pre-wrap text-[10.5px] leading-relaxed text-slate-400">
                        {item.message}
                      </p>
                    ) : null}
                    {item.notes ? (
                      <p className="mt-1 text-[9.5px] text-slate-500">Note: {item.notes}</p>
                    ) : null}
                  </div>
                  <button
                    onClick={() => void removeOutreach(item.id)}
                    className="rounded p-1 text-slate-600 opacity-0 transition hover:bg-rose-400/10 hover:text-rose-300 group-hover:opacity-100 focus-visible:opacity-100"
                    aria-label="Delete outreach record"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
