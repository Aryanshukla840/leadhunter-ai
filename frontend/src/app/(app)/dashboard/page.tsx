"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  CalendarClock,
  ChevronRight,
  Flame,
  Globe2,
  Radar,
  Sparkles,
  Star,
  Target,
  TrendingUp,
  Users,
} from "lucide-react";
import { useFetch } from "@/lib/useFetch";
import { useAuth } from "@/lib/auth";
import type { ChartPoint, DashboardCharts, DashboardSummary, Lead } from "@/lib/types";
import { Card, CardHeader } from "@/components/ui/Card";
import { WebsiteBadge } from "@/components/ui/Badges";
import { ScoreRing } from "@/components/ui/ScoreRing";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  DiscoveryAreaChart,
  HorizontalBars,
  PipelineFunnel,
  ScoreHistogram,
  WebsiteDonut,
} from "@/components/charts/Charts";
import { formatDateTime, formatNumber } from "@/lib/utils";

export default function DashboardPage() {
  const { user } = useAuth();
  const { data: summary, loading: loadingSummary } = useFetch<DashboardSummary>("/dashboard/summary");
  const { data: charts, loading: loadingCharts } = useFetch<DashboardCharts>("/dashboard/charts");
  const { data: recent, loading: loadingRecent } = useFetch<Lead[]>("/dashboard/recent");

  const firstName = (user?.full_name || "").trim().split(/\s+/)[0];
  const empty = !loadingSummary && summary?.total_businesses === 0;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="label-kicker mb-1.5">Overview</p>
          <h1 className="text-[26px] font-semibold tracking-[-0.035em] text-white">
            {firstName ? `Welcome back, ${firstName}.` : "Your acquisition overview."}
          </h1>
          <p className="mt-1 text-[12.5px] text-slate-400">
            Real pipeline metrics from your workspace — no sample data.
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/leads" className="btn btn-secondary btn-sm">
            <Users className="h-3.5 w-3.5" /> All leads
          </Link>
          <Link href="/discover" className="btn btn-primary btn-sm">
            <Radar className="h-3.5 w-3.5" /> Discover leads
          </Link>
        </div>
      </div>

      {empty ? <Onboarding /> : null}

      {/* KPI grid */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard
          label="Total businesses"
          value={summary?.total_businesses}
          icon={Users}
          tone="text-slate-100"
          loading={loadingSummary}
          href="/leads"
        />
        <StatCard
          label="No site listed"
          value={summary?.no_website}
          icon={Globe2}
          tone="text-amber-300"
          loading={loadingSummary}
          href="/leads?website_status=NO_WEBSITE_LISTED"
          hint="Opportunity, not proof"
        />
        <StatCard
          label="Hot leads"
          value={summary?.hot_leads}
          icon={Flame}
          tone="text-lime-300"
          loading={loadingSummary}
          href="/leads?sort=score_desc"
        />
        <StatCard
          label="Saved"
          value={summary?.saved}
          icon={Star}
          tone="text-[#c3baff]"
          loading={loadingSummary}
          href="/leads?saved=true"
        />
        <StatCard
          label="Follow-ups due"
          value={summary?.followups_due}
          icon={CalendarClock}
          tone="text-rose-300"
          loading={loadingSummary}
          href="/follow-ups"
        />
        <StatCard
          label="Conversion rate"
          value={summary?.conversion_rate}
          suffix="%"
          icon={TrendingUp}
          tone="text-cyan-300"
          loading={loadingSummary}
          hint={`${formatNumber(summary?.converted)} converted`}
        />
      </div>

      {/* Charts row */}
      <div className="grid gap-3 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader
            kicker="Last 14 days"
            title="Lead discovery"
            subtitle="New business records added to your workspace"
            action={
              <span className="chip">
                <span className="h-1.5 w-1.5 rounded-full bg-[#8b7bff]" /> Daily
              </span>
            }
          />
          <div className="px-3 pb-4 pt-3">
            {loadingCharts ? (
              <Skeleton className="h-[230px] w-full" />
            ) : (
              <DiscoveryAreaChart data={charts?.daily_discovery ?? []} />
            )}
          </div>
        </Card>

        <Card>
          <CardHeader kicker="Opportunity mix" title="Website status" />
          <div className="p-4">
            {loadingCharts ? (
              <Skeleton className="h-[200px] w-full" />
            ) : (
              <WebsiteDonut data={charts?.website_status ?? []} />
            )}
          </div>
        </Card>
      </div>

      <div className="grid gap-3 xl:grid-cols-3">
        <Card>
          <CardHeader kicker="Qualification" title="Score distribution" subtitle="0–100 lead score" />
          <div className="p-4">
            {loadingCharts ? (
              <Skeleton className="h-[190px] w-full" />
            ) : (
              <ScoreHistogram data={charts?.score_distribution ?? []} />
            )}
          </div>
        </Card>

        <Card>
          <CardHeader kicker="Territory" title="Top cities" subtitle="Where your leads are concentrated" />
          <div className="p-5 pt-4">
            {loadingCharts ? (
              <Skeleton className="h-[170px] w-full" />
            ) : (
              <TopBars data={charts?.by_city ?? []} color="#35e0f0" />
            )}
          </div>
        </Card>

        <Card>
          <CardHeader kicker="Pipeline" title="Lead status" subtitle="From new to converted" />
          <div className="p-5 pt-4">
            {loadingCharts ? (
              <Skeleton className="h-[170px] w-full" />
            ) : (
              <PipelineFunnel data={charts?.lead_status ?? []} />
            )}
          </div>
        </Card>
      </div>

      {/* Recent + categories */}
      <div className="grid gap-3 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader
            title="Recently discovered"
            subtitle="Your newest business records"
            action={
              <Link href="/leads" className="btn btn-ghost btn-sm">
                View all <ChevronRight className="h-3 w-3" />
              </Link>
            }
          />
          <div className="mt-3">
            {loadingRecent ? (
              <div className="space-y-2 px-4 pb-4">
                {[0, 1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : !recent || recent.length === 0 ? (
              <EmptyState
                icon={<Radar className="h-5 w-5" />}
                title="No discoveries yet"
                description="Choose a city and category to start building your pipeline."
                action={
                  <Link href="/discover" className="btn btn-primary btn-sm">
                    Run a search
                  </Link>
                }
              />
            ) : (
              <div className="divide-y divide-white/5">
                {recent.map((lead) => (
                  <Link
                    key={lead.id}
                    href={`/leads/${lead.id}`}
                    className="flex items-center gap-3 px-4 py-2.5 transition hover:bg-white/[0.03]"
                  >
                    <ScoreRing score={lead.lead_score} size={34} stroke={3.5} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12.5px] font-medium text-slate-100">
                        {lead.business.name}
                      </p>
                      <p className="truncate text-[10px] text-slate-500">
                        {[lead.business.category, lead.business.city, lead.business.country_code]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                    <div className="hidden sm:block">
                      <WebsiteBadge status={lead.website_status} short />
                    </div>
                    <span className="hidden text-[10px] text-slate-500 md:block">
                      {formatDateTime(lead.created_at)}
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-slate-600" />
                  </Link>
                ))}
              </div>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader kicker="Demand" title="Top categories" subtitle="Commercial categories in your list" />
          <div className="p-5 pt-4">
            {loadingCharts ? (
              <Skeleton className="h-[190px] w-full" />
            ) : (
              <TopBars data={charts?.by_category ?? []} color="#8b7bff" max={7} />
            )}
          </div>
        </Card>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <QuickAction
          href="/discover"
          icon={Radar}
          title="Discover a new city"
          description="Run a free OpenStreetMap search for any category."
        />
        <QuickAction
          href="/leads?website_status=NO_WEBSITE_LISTED"
          icon={Target}
          title="Work the opportunity list"
          description="Filter to businesses with no listed website."
        />
        <QuickAction
          href="/assistant"
          icon={Sparkles}
          title="Ask the assistant"
          description="Query your real CRM data in plain language."
        />
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  icon: Icon,
  tone,
  loading,
  href,
  suffix = "",
  hint,
}: {
  label: string;
  value: number | null | undefined;
  icon: React.ComponentType<{ className?: string }>;
  tone: string;
  loading?: boolean;
  href?: string;
  suffix?: string;
  hint?: string;
}) {
  const inner = (
    <div className="panel group relative overflow-hidden p-4 transition hover:border-white/15">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-500">
          {label}
        </span>
        <Icon className={`h-3.5 w-3.5 ${tone} opacity-80`} />
      </div>
      {loading ? (
        <Skeleton className="h-7 w-16" />
      ) : (
        <p className={`stat-value ${tone}`}>
          {value === null || value === undefined ? "—" : formatNumber(value)}
          <span className="text-base">{suffix}</span>
        </p>
      )}
      {hint ? <p className="mt-1 text-[9.5px] text-slate-600">{hint}</p> : null}
    </div>
  );
  return href ? <Link href={href}>{inner}</Link> : inner;
}

function TopBars({ data, color, max = 6 }: { data: ChartPoint[]; color: string; max?: number }) {
  if (!data.length) {
    return (
      <div className="flex h-[170px] flex-col items-center justify-center gap-2 text-center">
        <Globe2 className="h-5 w-5 text-slate-600" />
        <p className="text-[11px] text-slate-500">No location data yet</p>
      </div>
    );
  }
  return <HorizontalBars data={data} color={color} max={max} />;
}

function QuickAction({
  href,
  icon: Icon,
  title,
  description,
}: {
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
}) {
  return (
    <Link
      href={href}
      className="panel group flex items-center gap-4 p-4 transition hover:border-[#7c66ff]/30"
    >
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] text-[#a99bff] transition group-hover:bg-[#7c66ff]/15">
        <Icon className="h-[18px] w-[18px]" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[12.5px] font-semibold text-white">{title}</p>
        <p className="mt-0.5 text-[10.5px] leading-relaxed text-slate-500">{description}</p>
      </div>
      <ChevronRight className="h-4 w-4 shrink-0 text-slate-600 transition group-hover:translate-x-0.5 group-hover:text-[#c3baff]" />
    </Link>
  );
}

function Onboarding() {
  const steps = [
    {
      icon: Radar,
      title: "Run a discovery search",
      body: "Pick a country or city and a category. OpenStreetMap is free and needs no key.",
      href: "/discover",
      cta: "Start discovery",
    },
    {
      icon: Target,
      title: "Filter for opportunity",
      body: "Use the “no website listed” filter, then verify the business's link before outreach.",
      href: "/leads",
      cta: "Open leads",
    },
    {
      icon: Sparkles,
      title: "Generate outreach",
      body: "Create a WhatsApp or email draft grounded in verified facts, then send it manually.",
      href: "/assistant",
      cta: "Meet the assistant",
    },
  ];
  return (
    <div className="panel relative overflow-hidden p-6 sm:p-7">
      <div className="aurora -right-20 -top-24 h-56 w-72 bg-[#7058ff]/30" />
      <div className="relative">
        <p className="label-kicker mb-1.5">Get started</p>
        <h2 className="text-xl font-semibold tracking-[-0.025em] text-white">
          Your workspace is ready. Build your first pipeline.
        </h2>
        <div className="mt-5 grid gap-3 md:grid-cols-3">
          {steps.map((step, i) => (
            <Link
              key={step.title}
              href={step.href}
              className="group rounded-xl border border-white/8 bg-white/[0.025] p-4 transition hover:border-[#7c66ff]/35 hover:bg-[#7c66ff]/[0.06]"
            >
              <div className="mb-3 flex items-center justify-between">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-[#a99bff]">
                  <step.icon className="h-4 w-4" />
                </div>
                <span className="font-mono text-[10px] text-slate-600">0{i + 1}</span>
              </div>
              <p className="text-[12.5px] font-semibold text-white">{step.title}</p>
              <p className="mt-1 text-[10.5px] leading-relaxed text-slate-500">{step.body}</p>
              <span className="mt-3 inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#b9aeff]">
                {step.cta} <ChevronRight className="h-3 w-3" />
              </span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
