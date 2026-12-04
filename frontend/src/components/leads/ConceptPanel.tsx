"use client";

import { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Compass,
  Copy,
  Layers,
  Lightbulb,
  Loader2,
  Palette,
  Rocket,
  Sparkles,
  Target,
  Wand2,
} from "lucide-react";
import { api } from "@/lib/api";
import { useToast } from "@/lib/toast";
import type {
  AIEnvelope,
  DemoData,
  Lead,
  OpportunityData,
  ScoreData,
} from "@/lib/types";
import { cn, scoreTone } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { CopyButton } from "@/components/ui/CopyButton";
import { SectionLabel } from "@/components/instrument/Telemetry";

export function ConceptPanel({
  lead,
  onScored,
}: {
  lead: Lead;
  onScored: () => Promise<void> | void;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [score, setScore] = useState<AIEnvelope<ScoreData> | null>(null);
  const [opportunity, setOpportunity] = useState<AIEnvelope<OpportunityData> | null>(null);
  const [demo, setDemo] = useState<AIEnvelope<DemoData> | null>(null);

  const run = async (kind: "score" | "opportunity" | "demo") => {
    setBusy(kind);
    try {
      if (kind === "score") {
        const res = await api.post<AIEnvelope<ScoreData>>(`/ai/score/${lead.id}`);
        setScore(res);
        await onScored();
        toast.success("Lead scored", `${res.data.score}/100 · ${res.data.category}`);
      } else if (kind === "opportunity") {
        const res = await api.post<AIEnvelope<OpportunityData>>(`/ai/opportunity/${lead.id}`);
        setOpportunity(res);
      } else {
        const res = await api.post<AIEnvelope<DemoData>>(`/ai/demo/${lead.id}`);
        setDemo(res);
      }
    } catch (err) {
      toast.error("AI request failed", err instanceof Error ? err.message : undefined);
    } finally {
      setBusy(null);
    }
  };

  const scoreToneMeta = scoreTone(lead.lead_score);

  return (
    <div className="space-y-4">
      <Card className="overflow-hidden">
        <CardHeader
          kicker="Qualification engine"
          title="Score this lead"
          subtitle="Evidence-based signals, optionally analyzed by OpenAI. The heuristic engine always works."
          action={
            <span className="chip !text-[9px]">
              <Target className="h-2.5 w-2.5 text-cyan-signal" /> 0–100
            </span>
          }
        />
        <div className="p-5 pt-4">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <SectionLabel>Score</SectionLabel>
            <Button variant="primary" size="sm" onClick={() => void run("score")} loading={busy === "score"}>
              {busy !== "score" ? <Sparkles className="h-3.5 w-3.5" /> : null}
              Re-score lead
            </Button>
          </div>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl border border-[rgba(148,180,220,0.12)] bg-[rgba(160,200,255,0.02)]">
                <span className={cn("font-display text-2xl font-semibold tabular-nums tracking-tight", scoreToneMeta.text)}>
                  {lead.lead_score ?? "—"}
                </span>
              </div>
              <div>
                <p className="font-display text-[13px] font-semibold text-white">
                  {lead.lead_category || "Unscored"}
                </p>
                <p className="text-[10.5px] text-slate-500">
                  {lead.score_reasons?.length
                    ? `${lead.score_reasons.length} evidence point${lead.score_reasons.length === 1 ? "" : "s"} stored`
                    : "No score evidence yet"}
                </p>
              </div>
            </div>
          </div>

          {lead.score_reasons && lead.score_reasons.length > 0 ? (
            <ul className="mt-4 grid gap-1.5 sm:grid-cols-2">
              {lead.score_reasons.map((reason, i) => (
                <li key={i} className="flex items-start gap-2 rounded-lg border border-[rgba(148,180,220,0.08)] bg-[rgba(160,200,255,0.02)] px-2.5 py-2 text-[10.5px] leading-relaxed text-slate-400">
                  <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-lime-300/80" />
                  {reason}
                </li>
              ))}
            </ul>
          ) : null}

          {score ? (
            <div className="mt-4 rounded-xl border border-[rgba(76,141,255,0.22)] bg-[rgba(76,141,255,0.05)] p-3.5">
              <p className="mb-1 font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-cyan-signal">
                {score.fallback ? "Heuristic analysis" : `AI analysis${score.cached ? " · cached" : ""}`}
              </p>
              {score.warning ? (
                <p className="mb-2 flex items-start gap-1.5 text-[10px] text-amber-200/80">
                  <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" /> {score.warning}
                </p>
              ) : null}
              <p className="text-[11.5px] leading-relaxed text-slate-300">
                {score.data.recommended_next_action}
              </p>
              {score.data.missing_information?.length ? (
                <p className="mt-2 text-[9.5px] text-slate-500">
                  Missing: {score.data.missing_information.join(" · ")}
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
      </Card>

      <Card>
        <CardHeader
          kicker="Website strategy"
          title="Opportunity analysis"
          subtitle="A practical website concept grounded in this business's real data."
        />
        <div className="p-5 pt-4">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <SectionLabel>Opportunity</SectionLabel>
            <Button variant="secondary" size="sm" onClick={() => void run("opportunity")} loading={busy === "opportunity"}>
              {busy !== "opportunity" ? <Compass className="h-3.5 w-3.5" /> : null} Analyze
            </Button>
          </div>
          {!opportunity ? (
            <div className="rounded-xl border border-dashed border-[rgba(160,200,255,0.22)] px-4 py-8 text-center">
              <Lightbulb className="mx-auto mb-2 h-5 w-5 text-slate-600" />
              <p className="text-[11.5px] font-medium text-slate-300">No analysis generated yet</p>
              <p className="mx-auto mt-1 max-w-sm text-[10px] leading-relaxed text-slate-500">
                Generates the website type, feature set, homepage structure, conversion improvements,
                domain ideas, and a sales pitch.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {opportunity.warning ? (
                <p className="flex items-start gap-1.5 rounded-lg border border-amber-400/20 bg-amber-400/[0.05] px-3 py-2 text-[10px] text-amber-200/80">
                  <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" /> {opportunity.warning}
                </p>
              ) : null}

              <div className="grid gap-3 sm:grid-cols-2">
                <InfoBlock label="Why a website" value={opportunity.data.why_website} />
                <InfoBlock label="Recommended build" value={`${opportunity.data.website_type}\n\n${opportunity.data.package_recommendation}`} />
              </div>

              <TagSection title="Features" icon={Layers} items={opportunity.data.features} />
              <NumberedSection title="Homepage sections" items={opportunity.data.homepage_sections} />
              <TagSection title="Calls to action" icon={Rocket} items={opportunity.data.ctas} />
              <TagSection title="Conversion improvements" icon={Target} items={opportunity.data.conversion_improvements} />
              <TagSection title="Domain ideas" icon={Wand2} items={opportunity.data.domain_ideas} mono />

              <div className="rounded-xl border border-[rgba(148,180,220,0.10)] bg-[rgba(4,6,10,0.45)] p-3.5">
                <div className="mb-1.5 flex items-center justify-between">
                  <SectionLabel>Sales pitch</SectionLabel>
                  <CopyButton text={opportunity.data.sales_pitch} />
                </div>
                <p className="text-[11.5px] leading-relaxed text-slate-300">{opportunity.data.sales_pitch}</p>
              </div>
            </div>
          )}
        </div>
      </Card>

      <Card>
        <CardHeader
          kicker="Concept generator"
          title="Independent website concept"
          subtitle="A clearly-labeled outreach concept — never presented as the business's official site."
        />
        <div className="p-5 pt-4">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <SectionLabel>Demo</SectionLabel>
            <Button variant="secondary" size="sm" onClick={() => void run("demo")} loading={busy === "demo"}>
              {busy !== "demo" ? <Palette className="h-3.5 w-3.5" /> : null} Generate
            </Button>
          </div>
          {!demo ? (
            <div className="rounded-xl border border-dashed border-[rgba(160,200,255,0.22)] px-4 py-8 text-center">
              <Palette className="mx-auto mb-2 h-5 w-5 text-slate-600" />
              <p className="text-[11.5px] font-medium text-slate-300">No concept generated yet</p>
              <p className="mx-auto mt-1 max-w-sm text-[10px] leading-relaxed text-slate-500">
                Creates a concept name, hero copy, services, color direction, and section plan you can
                use in a redesign pitch.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {demo.warning ? (
                <p className="flex items-start gap-1.5 rounded-lg border border-amber-400/20 bg-amber-400/[0.05] px-3 py-2 text-[10px] text-amber-200/80">
                  <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" /> {demo.warning}
                </p>
              ) : null}

              {/* Mini preview */}
              <div className="overflow-hidden rounded-xl border border-[rgba(148,180,220,0.12)]">
                <div
                  className="px-5 py-7"
                  style={{
                    background: `linear-gradient(135deg, ${demo.data.colors[0] || "#0B0F19"}, ${demo.data.colors[1] || "#3B82F6"}44)`,
                  }}
                >
                  <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-white/50">
                    {demo.data.concept_name}
                  </p>
                  <h3 className="mt-1.5 font-display text-2xl font-semibold tracking-tight text-white">
                    {demo.data.hero_headline}
                  </h3>
                  <p className="mt-1 max-w-md text-[11.5px] leading-relaxed text-white/70">
                    {demo.data.hero_subheadline}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {demo.data.ctas.slice(0, 3).map((cta, i) => (
                      <span
                        key={cta}
                        className="rounded-lg px-2.5 py-1.5 text-[10px] font-semibold text-black"
                        style={{ background: demo.data.colors[i + 2] || "#fff" }}
                      >
                        {cta}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[rgba(148,180,220,0.10)] bg-[rgba(4,6,10,0.55)] px-4 py-2.5">
                  <div className="flex items-center gap-1.5">
                    {demo.data.colors.map((color) => (
                      <span
                        key={color}
                        className="h-4 w-4 rounded-full border border-white/20"
                        style={{ background: color }}
                        title={color}
                      />
                    ))}
                    <span className="ml-1 font-mono text-[9px] text-slate-500">{demo.data.design_style}</span>
                  </div>
                  <CopyButton text={JSON.stringify(demo.data, null, 2)} label="Copy concept JSON" />
                </div>
              </div>

              <InfoBlock label="About concept" value={demo.data.about} />
              <TagSection title="Services" icon={Layers} items={demo.data.services} />
              <NumberedSection title="Homepage sections" items={demo.data.homepage_sections} />
              <p className="rounded-lg border border-amber-400/15 bg-amber-400/[0.04] px-3 py-2 text-[9.5px] leading-relaxed text-amber-200/70">
                {demo.data.disclaimer}
              </p>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}

function InfoBlock({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-[rgba(148,180,220,0.10)] bg-[rgba(160,200,255,0.02)] p-3.5">
      <SectionLabel>{label}</SectionLabel>
      <p className="whitespace-pre-wrap text-[11.5px] leading-relaxed text-slate-300">{value}</p>
    </div>
  );
}

function TagSection({
  title,
  icon: Icon,
  items,
  mono,
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  items: string[];
  mono?: boolean;
}) {
  if (!items?.length) return null;
  return (
    <div>
      <div className="mb-1.5 flex items-center gap-1.5">
        <Icon className="h-3 w-3 text-slate-600" />
        <SectionLabel>{title}</SectionLabel>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {items.map((item, i) => (
          <span
            key={`${item}-${i}`}
            className={cn(
              "rounded-lg border border-[rgba(148,180,220,0.10)] bg-[rgba(160,200,255,0.02)] px-2.5 py-1.5 text-[10.5px] text-slate-300",
              mono && "font-mono text-[10px]",
            )}
          >
            {item}
          </span>
        ))}
      </div>
    </div>
  );
}

function NumberedSection({ title, items }: { title: string; items: string[] }) {
  if (!items?.length) return null;
  return (
    <div>
      <div className="mb-1.5"><SectionLabel>{title}</SectionLabel></div>
      <div className="grid gap-1.5 sm:grid-cols-2">
        {items.map((item, i) => (
          <div key={`${item}-${i}`} className="flex items-center gap-2 rounded-lg border border-[rgba(148,180,220,0.08)] bg-[rgba(160,200,255,0.02)] px-2.5 py-1.5">
            <span className="font-mono text-[9px] text-violet-signal">{String(i + 1).padStart(2, "0")}</span>
            <span className="text-[10.5px] text-slate-300">{item}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
