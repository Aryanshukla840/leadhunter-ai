"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import {
  ArrowUp,
  Bot,
  CalendarClock,
  Globe2,
  MapPin,
  RefreshCw,
  Sparkles,
  Target,
  UserRound,
  Users,
} from "lucide-react";
import { api } from "@/lib/api";
import { useFetch } from "@/lib/useFetch";
import { useToast } from "@/lib/toast";
import type { AssistantMessage, AssistantResponse, Settings } from "@/lib/types";
import { cn, formatNumber } from "@/lib/utils";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/instrument/PageHeader";

interface AssistantContext {
  total_leads?: number;
  discovered_today?: number;
  top_cities?: { city: string; count: number }[];
  status_counts?: Record<string, number>;
  followups_due_soon?: { lead_id: string; due_at: string; note: string | null }[];
  top_leads?: { id?: string; name: string; score: number | null; score_category: string | null }[];
}

const SUGGESTIONS = [
  "Summarise my pipeline today.",
  "Which cities have the most leads?",
  "What follow-ups are due soon?",
  "Show my highest-scoring leads.",
  "Where should I focus first?",
];

const WELCOME: AssistantMessage = {
  role: "assistant",
  content:
    "I answer from your workspace's real CRM data — leads, scores, cities, and follow-ups. Ask me what to work on next, or request a summary. I will never invent leads or metrics.",
};

export default function AssistantPage() {
  const toast = useToast();
  const { data: settings } = useFetch<Settings>("/settings");
  const [messages, setMessages] = useState<AssistantMessage[]>([WELCOME]);
  const [input, setInput] = useState("");
  const [language, setLanguage] = useState("en");
  const [sending, setSending] = useState(false);
  const [context, setContext] = useState<AssistantContext | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [usedAi, setUsedAi] = useState<boolean | null>(null);
  const scroller = useRef<HTMLDivElement | null>(null);

  const scrollToEnd = () => {
    window.setTimeout(() => {
      scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
    }, 30);
  };

  const send = async (text?: string) => {
    const question = (text ?? input).trim();
    if (!question || sending) return;
    const next: AssistantMessage[] = [...messages, { role: "user", content: question }];
    setMessages(next);
    setInput("");
    setSending(true);
    scrollToEnd();
    try {
      const res = await api.post<AssistantResponse>("/ai/assistant", {
        messages: next.filter((m) => m !== WELCOME).slice(-16),
        language,
      });
      setMessages([...next, { role: "assistant", content: res.answer }]);
      setContext((res.data as AssistantContext) ?? null);
      setWarning(res.warning);
      setUsedAi(res.used_ai);
      scrollToEnd();
    } catch (err) {
      toast.error("Assistant failed", err instanceof Error ? err.message : undefined);
      setMessages(next);
    } finally {
      setSending(false);
    }
  };

  const reset = () => {
    setMessages([WELCOME]);
    setContext(null);
    setWarning(null);
    setUsedAi(null);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        kicker="Copilot"
        title="Sales assistant"
        description="Grounded in your own leads. No invented metrics, no access to other users' data."
        actions={
          <>
            <div
              className={cn(
                "hidden items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[9px] font-medium uppercase tracking-[0.06em] sm:flex",
                settings?.openai_configured
                  ? "border-lime-400/20 bg-lime-400/[0.06] text-lime-300"
                  : "border-amber-400/20 bg-amber-400/[0.06] text-amber-300",
              )}
            >
              <span className={cn("h-1.5 w-1.5 rounded-full", settings?.openai_configured ? "bg-lime-400" : "bg-amber-400")} />
              {settings?.openai_configured ? "OpenAI connected" : "Deterministic fallback"}
            </div>
            <Button variant="secondary" size="sm" onClick={reset}>
              <RefreshCw className="h-3.5 w-3.5" /> New chat
            </Button>
          </>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[1fr_330px]">
        <Card className="flex h-[calc(100dvh-210px)] min-h-[520px] flex-col overflow-hidden">
          <div ref={scroller} className="scroll-thin flex-1 space-y-3 overflow-y-auto p-4">
            {messages.map((message, i) => (
              <MessageBubble key={i} message={message} />
            ))}
            {sending ? (
              <div className="flex items-start gap-2.5">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[rgba(56,225,255,0.25)] bg-[rgba(56,225,255,0.07)]">
                  <Bot className="h-3.5 w-3.5 text-cyan-signal" />
                </div>
                <div className="rounded-xl rounded-tl-sm border border-[rgba(148,180,220,0.10)] bg-[rgba(13,20,31,0.75)] px-3.5 py-2.5">
                  <span className="flex gap-1">
                    {[0, 1, 2].map((n) => (
                      <span
                        key={n}
                        className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-500"
                        style={{ animationDelay: `${n * 120}ms` }}
                      />
                    ))}
                  </span>
                </div>
              </div>
            ) : null}
          </div>

          <div className="border-t border-[rgba(148,180,220,0.08)] p-3">
            <div className="mb-2 flex flex-wrap gap-1.5">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => void send(s)}
                  disabled={sending}
                  className="rounded-full border border-[rgba(148,180,220,0.10)] bg-[rgba(160,200,255,0.02)] px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.03em] text-slate-400 transition hover:border-[rgba(56,225,255,0.30)] hover:text-white disabled:opacity-40"
                >
                  {s}
                </button>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void send();
              }}
              className="flex items-end gap-2 rounded-xl border border-[rgba(148,180,220,0.10)] bg-[rgba(4,6,10,0.45)] p-1.5 transition focus-within:border-[rgba(56,225,255,0.35)] focus-within:shadow-[0_0_0_3px_rgba(56,225,255,0.08)]"
            >
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void send();
                  }
                }}
                rows={1}
                placeholder="Ask about your pipeline…"
                className="field max-h-32 min-h-[38px] flex-1 resize-y border-transparent bg-transparent py-2 text-[12px] focus:border-transparent focus:shadow-none"
              />
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="field h-[38px] w-auto border-transparent bg-transparent font-mono text-[10px] focus:border-transparent focus:shadow-none"
                title="Answer language"
              >
                <option value="en">EN</option>
                <option value="es">ES</option>
                <option value="fr">FR</option>
                <option value="de">DE</option>
                <option value="pt">PT</option>
                <option value="it">IT</option>
              </select>
              <button
                type="submit"
                disabled={!input.trim() || sending}
                className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-lg bg-[#4c8dff] text-[#04060a] transition hover:bg-[#38e1ff] disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Send message"
              >
                <ArrowUp className="h-4 w-4" />
              </button>
            </form>
            <p className="mt-1.5 font-mono text-[8.5px] leading-relaxed tracking-[0.02em] text-slate-600">
              Read-only · the assistant can only read the CRM context shown beside the chat
            </p>
          </div>
        </Card>

        <div className="space-y-4">
          {warning ? (
            <Card className="border-amber-400/20 bg-amber-400/[0.04] p-3.5">
              <div className="flex items-start gap-2">
                <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
                <div>
                  <p className="font-mono text-[9px] font-semibold uppercase tracking-[0.08em] text-amber-200">
                    {usedAi ? "AI answer" : "Fallback answer"}
                  </p>
                  <p className="mt-0.5 text-[10px] leading-relaxed text-slate-500">{warning}</p>
                </div>
              </div>
            </Card>
          ) : null}

          <Card>
            <CardHeader kicker="Live context" title="What the assistant sees" />
            {!context ? (
              <div className="p-5 pt-4">
                <p className="text-[10.5px] leading-relaxed text-slate-500">
                  Send a question to load a snapshot of your workspace context: totals, top cities, status
                  counts, and upcoming follow-ups.
                </p>
              </div>
            ) : (
              <div className="space-y-3 p-4 pt-3">
                <div className="grid grid-cols-2 gap-2">
                  <ContextStat icon={Users} label="Leads" value={context.total_leads} />
                  <ContextStat icon={Sparkles} label="Today" value={context.discovered_today} />
                </div>

                {context.top_cities?.length ? (
                  <div>
                    <p className="mb-1.5 flex items-center gap-1 font-mono text-[8.5px] font-medium uppercase tracking-[0.10em] text-slate-500">
                      <MapPin className="h-2.5 w-2.5" /> Top cities
                    </p>
                    <div className="space-y-1">
                      {context.top_cities.slice(0, 5).map((city) => (
                        <div key={city.city} className="flex items-center justify-between text-[10.5px]">
                          <span className="truncate text-slate-400">{city.city}</span>
                          <span className="tabular-nums text-slate-300">{city.count}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                {context.status_counts && Object.keys(context.status_counts).length ? (
                  <div>
                    <p className="mb-1.5 flex items-center gap-1 font-mono text-[8.5px] font-medium uppercase tracking-[0.10em] text-slate-500">
                      <Target className="h-2.5 w-2.5" /> Statuses
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {Object.entries(context.status_counts).map(([status, count]) => (
                        <span key={status} className="chip !text-[9px]">
                          {status.replace(/_/g, " ")} · {count}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : null}

                {context.followups_due_soon?.length ? (
                  <div>
                    <p className="mb-1.5 flex items-center gap-1 font-mono text-[8.5px] font-medium uppercase tracking-[0.10em] text-slate-500">
                      <CalendarClock className="h-2.5 w-2.5" /> Follow-ups soon
                    </p>
                    <Link href="/follow-ups" className="font-mono text-[10px] font-medium uppercase tracking-[0.04em] text-cyan-signal hover:text-white">
                      {context.followups_due_soon.length} due within 24 hours →
                    </Link>
                  </div>
                ) : null}

                {context.top_leads?.length ? (
                  <div>
                    <p className="mb-1.5 flex items-center gap-1 font-mono text-[8.5px] font-medium uppercase tracking-[0.10em] text-slate-500">
                      <Globe2 className="h-2.5 w-2.5" /> Top leads
                    </p>
                    <div className="space-y-1">
                      {context.top_leads.slice(0, 5).map((lead, i) => (
                        <div key={`${lead.name}-${i}`} className="flex items-center justify-between gap-2 text-[10.5px]">
                          <span className="truncate text-slate-400">{lead.name}</span>
                          <span className="shrink-0 font-semibold tabular-nums text-slate-300">{lead.score ?? "—"}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            )}
          </Card>

          <Card className="p-4">
            <div className="mb-2 flex items-center gap-2">
              <Bot className="h-3.5 w-3.5 text-cyan-signal" />
              <h3 className="font-display text-[11.5px] font-semibold text-white">Good questions</h3>
            </div>
            <ul className="space-y-1.5 text-[10.5px] leading-relaxed text-slate-500">
              <li>• “Which no-website leads should I call first?”</li>
              <li>• “Summarise my contacted leads.”</li>
              <li>• “What is missing before I pitch this lead?”</li>
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}

function MessageBubble({ message }: { message: AssistantMessage }) {
  const isUser = message.role === "user";
  return (
    <div className={cn("flex items-start gap-2.5", isUser && "flex-row-reverse")}>
      <div
        className={cn(
          "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border",
          isUser
            ? "border-[rgba(76,141,255,0.22)] bg-[rgba(76,141,255,0.10)] text-[#9cc4ff]"
            : "border-[rgba(56,225,255,0.25)] bg-[rgba(56,225,255,0.07)] text-cyan-signal",
        )}
      >
        {isUser ? <UserRound className="h-3.5 w-3.5" /> : <Bot className="h-3.5 w-3.5" />}
      </div>
      <div
        className={cn(
          "max-w-[85%] rounded-xl px-3.5 py-2.5 text-[11.5px] leading-relaxed",
          isUser
            ? "rounded-tr-sm border border-[rgba(76,141,255,0.28)] bg-[rgba(76,141,255,0.14)] text-slate-100"
            : "rounded-tl-sm border border-[rgba(148,180,220,0.10)] bg-[rgba(13,20,31,0.75)] text-slate-300",
        )}
      >
        {!isUser ? (
          <p className="mb-1.5 font-mono text-[8px] font-semibold uppercase tracking-[0.16em] text-cyan-signal/80">
            Assistant
          </p>
        ) : null}
        <div className="whitespace-pre-wrap">{message.content}</div>
      </div>
    </div>
  );
}

function ContextStat({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: number | undefined;
}) {
  return (
    <div className="rounded-lg border border-[rgba(148,180,220,0.08)] bg-[rgba(160,200,255,0.02)] px-2.5 py-2">
      <p className="flex items-center gap-1 font-mono text-[8px] font-medium uppercase tracking-[0.08em] text-slate-500">
        <Icon className="h-2.5 w-2.5" /> {label}
      </p>
      <p className="mt-0.5 font-display text-[15px] font-semibold tabular-nums text-slate-200">{formatNumber(value)}</p>
    </div>
  );
}
