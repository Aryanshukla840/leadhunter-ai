import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Bot,
  Building2,
  Database,
  Globe2,
  KanbanSquare,
  MapPin,
  MessageSquareText,
  Radar,
  ShieldCheck,
  Sparkles,
  Target,
  Zap,
} from "lucide-react";

const FEATURES = [
  {
    icon: Radar,
    title: "Global discovery",
    body: "Search by country, state, city, or multiple cities. Pull real business records from OpenStreetMap with optional Google Places enrichment.",
  },
  {
    icon: Globe2,
    title: "Website opportunity detection",
    body: "Separate “no website listed” from “website inaccessible” and “possible website” with stored evidence, timestamps, and confidence.",
  },
  {
    icon: Target,
    title: "Evidence-based scoring",
    body: "Rank leads on verified signals — contactability, category value, reviews, activity, and website status. No invented ratings.",
  },
  {
    icon: MessageSquareText,
    title: "Outreach that stays honest",
    body: "Generate WhatsApp, email, and SMS variants from verified facts. You review and send manually — no fake claims, no auto-spam.",
  },
  {
    icon: KanbanSquare,
    title: "A CRM built for the work",
    body: "Pipeline statuses, notes, outreach history, follow-up reminders, bulk actions, deduplication, and CSV import/export.",
  },
  {
    icon: MapPin,
    title: "Territory map",
    body: "See discovered businesses on a clustered OpenStreetMap view. Spot dense opportunity zones and plan your next search.",
  },
];

const STEPS = [
  {
    n: "01",
    title: "Define a territory",
    body: "Pick a country, state, city, or a custom list of cities, then choose a category or keyword.",
  },
  {
    n: "02",
    title: "Discover real businesses",
    body: "The backend queries public data sources, deduplicates records, and stores the evidence behind every lead.",
  },
  {
    n: "03",
    title: "Qualify the opportunity",
    body: "Filter to businesses without a listed site, verify their link, and score them on real signals.",
  },
  {
    n: "04",
    title: "Reach out and track",
    body: "Open a pre-filled WhatsApp chat or call, record the touch, and schedule the follow-up.",
  },
];

export default function LandingPage() {
  return (
    <div className="relative min-h-dvh overflow-hidden">
      <div className="grid-bg pointer-events-none absolute inset-0 opacity-40" />
      <div className="aurora -top-40 right-[8%] h-[420px] w-[520px] bg-[#7058ff]/40" />
      <div className="aurora top-24 left-[-120px] h-[360px] w-[420px] bg-[#35e0f0]/15" />

      {/* Nav */}
      <header className="relative z-20 mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-gradient-to-br from-[#8a76ff] to-[#5a41f0] shadow-lg shadow-[#7058ff]/25">
            <Radar className="h-4.5 w-4.5 text-white" />
          </div>
          <span className="text-[15px] font-semibold tracking-tight text-white">
            LeadHunter <span className="text-[#a99bff]">AI</span>
          </span>
        </Link>
        <nav className="hidden items-center gap-6 text-[12.5px] font-medium text-slate-400 md:flex">
          <a href="#product" className="transition hover:text-white">Product</a>
          <a href="#how" className="transition hover:text-white">How it works</a>
          <a href="#data" className="transition hover:text-white">Data & limits</a>
        </nav>
        <div className="flex items-center gap-2">
          <Link href="/login" className="btn btn-ghost text-xs">Sign in</Link>
          <Link href="/signup" className="btn btn-primary btn-sm">
            Start free <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </header>

      {/* Hero */}
      <section className="relative z-10 mx-auto max-w-7xl px-5 pb-16 pt-14 sm:px-8 sm:pt-20">
        <div className="grid items-center gap-12 lg:grid-cols-[1.05fr_0.95fr]">
          <div>
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.035] px-3 py-1 text-[11px] font-medium text-slate-300">
              <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-lime-400" />
              Built for agencies that sell websites
            </div>
            <h1 className="text-balance text-[42px] font-semibold leading-[1.03] tracking-[-0.045em] text-white sm:text-[58px]">
              Find the businesses
              <br />
              <span className="gradient-text">that need a website.</span>
            </h1>
            <p className="mt-6 max-w-xl text-[15px] leading-relaxed text-slate-400">
              LeadHunter AI turns public business data into a qualified pipeline. Discover real
              local businesses worldwide, identify website gaps with evidence, and work every lead
              through outreach and follow-up in one focused workspace.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/signup" className="btn btn-primary btn-lg">
                Create your workspace <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/login" className="btn btn-secondary btn-lg">
                Sign in
              </Link>
            </div>
            <div className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-[11.5px] text-slate-500">
              <span className="inline-flex items-center gap-1.5"><BadgeCheck className="h-3.5 w-3.5 text-lime-400/80" /> No credit card</span>
              <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-3.5 w-3.5 text-cyan-400/80" /> Per-user isolation</span>
              <span className="inline-flex items-center gap-1.5"><Database className="h-3.5 w-3.5 text-violet-400/80" /> Real data, real evidence</span>
            </div>
          </div>

          {/* Product preview */}
          <div className="relative">
            <div className="absolute -inset-6 rounded-[32px] bg-gradient-to-tr from-[#7058ff]/20 via-transparent to-[#35e0f0]/10 blur-2xl" />
            <div className="panel relative overflow-hidden p-2">
              <div className="rounded-[14px] border border-white/8 bg-[#080c15]">
                <div className="flex items-center justify-between border-b border-white/8 px-4 py-3">
                  <div className="flex items-center gap-2">
                    <div className="flex gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-rose-400/60" />
                      <span className="h-2 w-2 rounded-full bg-amber-400/60" />
                      <span className="h-2 w-2 rounded-full bg-lime-400/60" />
                    </div>
                    <span className="ml-2 text-[10px] font-medium text-slate-500">Discovery · Barcelona</span>
                  </div>
                  <span className="chip !text-[9px]"><span className="h-1.5 w-1.5 rounded-full bg-lime-400" /> Live</span>
                </div>
                <div className="grid grid-cols-3 gap-2 p-3">
                  <PreviewStat label="Discovered" value="218" tone="text-white" />
                  <PreviewStat label="No site listed" value="141" tone="text-amber-300" />
                  <PreviewStat label="Hot leads" value="37" tone="text-lime-300" />
                </div>
                <div className="space-y-1.5 px-3 pb-3">
                  {[
                    ["Clínica Dental Gracia", "Dental clinic · Barcelona", "No site listed", "92", "text-lime-300"],
                    ["Reformas Nova Casa", "Construction · Barcelona", "No site listed", "86", "text-lime-300"],
                    ["Bella Piel Estética", "Beauty clinic · Barcelona", "Possible site", "71", "text-amber-300"],
                    ["Café del Born", "Cafe · Barcelona", "Site found", "44", "text-slate-400"],
                  ].map(([name, meta, status, score, tone]) => (
                    <div key={name} className="flex items-center gap-3 rounded-lg border border-white/6 bg-white/[0.025] px-3 py-2">
                      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#7c66ff]/15 text-[9px] font-bold text-[#b9aeff]">
                        {name.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[11px] font-medium text-slate-200">{name}</p>
                        <p className="truncate text-[9px] text-slate-500">{meta}</p>
                      </div>
                      <span className="hidden rounded-full bg-white/5 px-2 py-0.5 text-[8.5px] text-slate-400 sm:block">{status}</span>
                      <span className={`text-[11px] font-bold tabular-nums ${tone}`}>{score}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="panel absolute -bottom-6 -left-4 hidden w-[210px] p-3 sm:block">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-lime-400/10 text-lime-300">
                  <Zap className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-[10px] font-semibold text-white">Website opportunity</p>
                  <p className="text-[9px] text-slate-500">Evidence stored · verified</p>
                </div>
              </div>
              <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-white/8">
                <div className="h-full w-[82%] rounded-full bg-gradient-to-r from-[#7c66ff] to-[#35e0f0]" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="product" className="relative z-10 mx-auto max-w-7xl px-5 py-16 sm:px-8">
        <div className="mb-9 max-w-2xl">
          <p className="label-kicker mb-2">The workspace</p>
          <h2 className="text-3xl font-semibold tracking-[-0.03em] text-white sm:text-[38px]">
            One pipeline from discovery to deal.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-400">
            Every module is connected to the same database of real business records. Nothing is
            faked to make a demo look good.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => (
            <div key={feature.title} className="panel group p-5 transition hover:border-white/15">
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-[#a99bff] transition group-hover:bg-[#7c66ff]/15">
                <feature.icon className="h-4.5 w-4.5" />
              </div>
              <h3 className="text-[14px] font-semibold text-white">{feature.title}</h3>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-slate-400">{feature.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Workflow */}
      <section id="how" className="relative z-10 mx-auto max-w-7xl px-5 py-16 sm:px-8">
        <div className="panel overflow-hidden">
          <div className="grid lg:grid-cols-[0.85fr_1.15fr]">
            <div className="border-b border-white/8 p-8 sm:p-10 lg:border-b-0 lg:border-r">
              <p className="label-kicker mb-2">How it works</p>
              <h2 className="text-3xl font-semibold tracking-[-0.03em] text-white">
                A repeatable acquisition loop.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-400">
                You bring the offer. LeadHunter handles the repetitive research, qualification, and
                record-keeping around it.
              </p>
              <div className="mt-6 flex items-center gap-2 text-[11px] text-slate-500">
                <Bot className="h-3.5 w-3.5 text-[#a99bff]" />
                AI is optional — every module has a deterministic fallback.
              </div>
            </div>
            <div className="divide-y divide-white/6">
              {STEPS.map((step) => (
                <div key={step.n} className="flex gap-5 p-6 sm:px-8">
                  <span className="font-mono text-[11px] text-[#8b7bff]">{step.n}</span>
                  <div>
                    <h3 className="text-[13.5px] font-semibold text-white">{step.title}</h3>
                    <p className="mt-1 text-[12.5px] leading-relaxed text-slate-400">{step.body}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Data transparency */}
      <section id="data" className="relative z-10 mx-auto max-w-7xl px-5 py-16 sm:px-8">
        <div className="grid gap-3 lg:grid-cols-3">
          <div className="panel p-6 lg:col-span-2">
            <div className="mb-4 flex items-center gap-2">
              <Database className="h-4 w-4 text-cyan-300" />
              <h3 className="text-sm font-semibold text-white">Where the data comes from</h3>
            </div>
            <div className="space-y-3 text-[12.5px] leading-relaxed text-slate-400">
              <p>
                <span className="font-medium text-slate-200">OpenStreetMap Overpass</span> is the
                default: free, keyless, and global. It is a shared public service, so searches can
                queue or time out. LeadHunter retries across endpoints and reports failures honestly.
              </p>
              <p>
                <span className="font-medium text-slate-200">Google Places</span> is optional. Add
                your own API key to enable ratings, reviews, and richer place data. Google bills your
                account directly — the app asks you to acknowledge this before each paid search.
              </p>
              <p>
                <span className="font-medium text-slate-200">OpenAI</span> is optional and
                server-side only. Without a key, scoring, outreach, analysis, and the assistant fall
                back to deterministic templates and real CRM queries.
              </p>
              <p className="text-slate-500">
                No scraping of Google Maps HTML. No fabricated businesses. No claims that a business
                “has no website” when the source only omits a listing.
              </p>
            </div>
          </div>
          <div className="space-y-3">
            <div className="panel p-5">
              <div className="mb-2 flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-lime-300" />
                <h3 className="text-[12.5px] font-semibold text-white">Secure by default</h3>
              </div>
              <p className="text-[11.5px] leading-relaxed text-slate-400">
                Per-user data isolation, httpOnly sessions, request validation, rate limits, SSRF
                protection for website checks, and CSV injection protection on export.
              </p>
            </div>
            <div className="panel p-5">
              <div className="mb-2 flex items-center gap-2">
                <Building2 className="h-4 w-4 text-amber-300" />
                <h3 className="text-[12.5px] font-semibold text-white">Free-tier reality</h3>
              </div>
              <p className="text-[11.5px] leading-relaxed text-slate-400">
                Overpass is free but shared. Google Places and OpenAI are pay-as-you-go. Supabase
                free projects can pause. The app is designed to keep working when optional services
                don’t.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="relative z-10 mx-auto max-w-7xl px-5 pb-20 pt-6 sm:px-8">
        <div className="panel relative overflow-hidden px-6 py-12 text-center sm:px-12">
          <div className="aurora left-1/2 top-0 h-64 w-[520px] -translate-x-1/2 bg-[#7058ff]/30" />
          <div className="relative">
            <Sparkles className="mx-auto mb-4 h-5 w-5 text-[#b9aeff]" />
            <h2 className="text-3xl font-semibold tracking-[-0.03em] text-white sm:text-4xl">
              Start with your first city.
            </h2>
            <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-slate-400">
              Run a free OpenStreetMap search, filter to businesses without a listed website, and
              see the opportunity in your own market.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Link href="/signup" className="btn btn-primary btn-lg">
                Create your workspace <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <footer className="relative z-10 border-t border-white/8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-5 py-6 text-[11px] text-slate-500 sm:flex-row sm:px-8">
          <p>© {new Date().getFullYear()} LeadHunter AI. Built for honest lead generation.</p>
          <p className="text-slate-600">
            Business data © OpenStreetMap contributors · optional Google Places & OpenAI
          </p>
        </div>
      </footer>
    </div>
  );
}

function PreviewStat({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className="rounded-lg border border-white/6 bg-white/[0.025] px-3 py-2.5">
      <p className="text-[8.5px] font-semibold uppercase tracking-wider text-slate-500">{label}</p>
      <p className={`mt-0.5 text-lg font-bold tabular-nums tracking-tight ${tone}`}>{value}</p>
    </div>
  );
}
