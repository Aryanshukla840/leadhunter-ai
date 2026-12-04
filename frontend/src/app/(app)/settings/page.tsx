"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Globe2,
  KeyRound,
  LogOut,
  MapPin,
  Save,
  Settings2,
  ShieldCheck,
  Sparkles,
  Star,
  Zap,
} from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useFetch } from "@/lib/useFetch";
import { useToast } from "@/lib/toast";
import type { AIUsage, Country, Settings } from "@/lib/types";
import { cn, formatDateTime, formatNumber } from "@/lib/utils";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Toggle } from "@/components/ui/Toggle";
import { SearchSelect } from "@/components/ui/SearchSelect";
import { Skeleton } from "@/components/ui/Skeleton";
import { PageHeader } from "@/components/instrument/PageHeader";
import { SectionLabel } from "@/components/instrument/Telemetry";

const TONES = ["professional", "friendly", "conversational", "direct", "persuasive"];
const LANGUAGES = [
  { code: "en", label: "English" },
  { code: "es", label: "Spanish" },
  { code: "fr", label: "French" },
  { code: "de", label: "German" },
  { code: "pt", label: "Portuguese" },
  { code: "it", label: "Italian" },
  { code: "nl", label: "Dutch" },
  { code: "ar", label: "Arabic" },
  { code: "hi", label: "Hindi" },
];

interface FormState {
  openai_model: string;
  default_country_code: string | null;
  default_language: string;
  outreach_tone: string;
  results_per_page: number;
  google_places_enabled: boolean;
  google_places_acknowledged: boolean;
  verify_by_default: boolean;
}

const EMPTY: FormState = {
  openai_model: "",
  default_country_code: null,
  default_language: "en",
  outreach_tone: "professional",
  results_per_page: 25,
  google_places_enabled: false,
  google_places_acknowledged: false,
  verify_by_default: false,
};

export default function SettingsPage() {
  const toast = useToast();
  const { user, logout } = useAuth();
  const { data: settings, loading, reload } = useFetch<Settings>("/settings");
  const { data: usage, reload: reloadUsage } = useFetch<AIUsage>("/ai/usage");
  const { data: countries } = useFetch<Country[]>("/geo/countries");
  const [form, setForm] = useState<FormState>(EMPTY);
  const [hydrated, setHydrated] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!settings || hydrated) return;
    setForm({
      openai_model: settings.openai_model || "",
      default_country_code: settings.default_country_code,
      default_language: settings.default_language || "en",
      outreach_tone: settings.outreach_tone || "professional",
      results_per_page: settings.results_per_page || 25,
      google_places_enabled: settings.google_places_enabled,
      google_places_acknowledged: settings.google_places_acknowledged,
      verify_by_default: settings.verify_by_default,
    });
    setHydrated(true);
  }, [settings, hydrated]);

  const countryOptions = useMemo(
    () => (countries ?? []).map((c) => ({ value: c.code, label: c.name, hint: c.code })),
    [countries],
  );

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const save = async () => {
    setSaving(true);
    try {
      await api.patch<Settings>("/settings", {
        openai_model: form.openai_model.trim() || null,
        default_country_code: form.default_country_code,
        default_language: form.default_language,
        outreach_tone: form.outreach_tone,
        results_per_page: form.results_per_page,
        google_places_enabled: form.google_places_enabled,
        google_places_acknowledged: form.google_places_acknowledged,
        verify_by_default: form.verify_by_default,
      });
      toast.success("Settings saved");
      await Promise.all([reload(true), reloadUsage(true)]);
    } catch (err) {
      toast.error("Could not save settings", err instanceof Error ? err.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  if (loading && !settings) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        kicker="Workspace"
        title="Settings"
        description="Defaults, integrations, and AI usage. Secrets stay in server environment variables."
        actions={
          <Button variant="primary" size="sm" onClick={() => void save()} loading={saving}>
            {!saving ? <Save className="h-3.5 w-3.5" /> : null} Save changes
          </Button>
        }
      />

      <nav className="sticky top-3 z-10 overflow-x-auto rounded-xl border border-[rgba(148,180,220,0.12)] bg-[rgba(10,15,24,0.82)] px-1 backdrop-blur-xl">
        <div className="flex items-center gap-0.5 py-1">
          {[
            ["account", "Account"],
            ["ai", "Intelligence"],
            ["discovery", "Discovery"],
            ["usage", "AI usage"],
            ["integrations", "Integrations"],
            ["guardrails", "Guardrails"],
          ].map(([id, label]) => (
            <a
              key={id}
              href={`#${id}`}
              className="shrink-0 rounded-md px-2.5 py-1.5 font-mono text-[9px] font-medium uppercase tracking-[0.06em] text-slate-400 transition hover:bg-white/5 hover:text-white"
            >
              {label}
            </a>
          ))}
        </div>
      </nav>

      <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          {/* Account */}
          <Card id="account" className="scroll-mt-20 overflow-hidden">
            <div className="border-b border-[rgba(148,180,220,0.08)] px-5 py-4">
              <SectionLabel>Account</SectionLabel>
              <h2 className="mt-1 font-display text-[14px] font-semibold text-white">Your profile</h2>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Authentication is handled server-side with an httpOnly cookie.
              </p>
            </div>
            <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[rgba(76,141,255,0.22)] bg-gradient-to-br from-[rgba(76,141,255,0.20)] to-[rgba(56,225,255,0.06)] font-display text-sm font-semibold text-[#9cc4ff]">
                {(user?.full_name || user?.email || "?").slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-display text-[13px] font-semibold text-white">{user?.full_name || "Your workspace"}</p>
                <p className="truncate text-[11px] text-slate-500">{user?.email}</p>
                <p className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.05em] text-slate-600">
                  Provider: {user?.auth_provider || "local"} · Joined {formatDateTime(user?.created_at)}
                </p>
              </div>
              <Button variant="danger" size="sm" onClick={() => void logout()}>
                <LogOut className="h-3.5 w-3.5" /> Sign out
              </Button>
            </div>
          </Card>

          {/* AI */}
          <Card id="ai" className="scroll-mt-20 overflow-hidden">
            <div className="flex items-start justify-between gap-3 border-b border-[rgba(148,180,220,0.08)] px-5 py-4">
              <div>
                <SectionLabel>Intelligence</SectionLabel>
                <h2 className="mt-1 font-display text-[14px] font-semibold text-white">AI configuration</h2>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  OpenAI is optional. The app stays fully usable with deterministic fallbacks.
                </p>
              </div>
              <span
                className={cn(
                  "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[9px] font-medium uppercase tracking-[0.05em]",
                  settings?.openai_configured
                    ? "border-lime-400/20 bg-lime-400/[0.06] text-lime-300"
                    : "border-[rgba(148,180,220,0.12)] bg-[rgba(160,200,255,0.02)] text-slate-400",
                )}
              >
                <span className={cn("h-1.5 w-1.5 rounded-full", settings?.openai_configured ? "bg-lime-400" : "bg-slate-500")} />
                {settings?.openai_configured ? "Configured" : "Not configured"}
              </span>
            </div>
            <div className="p-5">
              <SettingRow
                label="OpenAI model"
                hint="Must be a model your API key can access. Leave blank to use the server default."
              >
                <input
                  value={form.openai_model}
                  onChange={(e) => set("openai_model", e.target.value)}
                  placeholder={settings?.openai_model || "gpt-4o-mini"}
                  className="field text-[11.5px]"
                  maxLength={80}
                />
              </SettingRow>
              <SettingRow label="Answer language">
                <select
                  value={form.default_language}
                  onChange={(e) => set("default_language", e.target.value)}
                  className="field text-[11.5px]"
                >
                  {LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>{l.label}</option>
                  ))}
                </select>
              </SettingRow>
              <SettingRow label="Default outreach tone">
                <select
                  value={form.outreach_tone}
                  onChange={(e) => set("outreach_tone", e.target.value)}
                  className="field text-[11.5px]"
                >
                  {TONES.map((tone) => (
                    <option key={tone} value={tone}>{tone}</option>
                  ))}
                </select>
              </SettingRow>
              <SettingRow label="Results per page">
                <select
                  value={form.results_per_page}
                  onChange={(e) => set("results_per_page", Number(e.target.value))}
                  className="field text-[11.5px]"
                >
                  {[25, 50, 100].map((n) => (
                    <option key={n} value={n}>{n} results</option>
                  ))}
                </select>
              </SettingRow>

              <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-[rgba(148,180,220,0.10)] bg-[rgba(160,200,255,0.02)] p-3">
                <KeyRound className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
                <p className="text-[10px] leading-relaxed text-slate-500">
                  The API key is read from <code className="rounded bg-white/5 px-1 font-mono text-[9.5px] text-slate-300">OPENAI_API_KEY</code>{" "}
                  on the server and is never sent to the browser. A ChatGPT subscription does not include API credits.
                </p>
              </div>
            </div>
          </Card>

          {/* Discovery */}
          <Card id="discovery" className="scroll-mt-20 overflow-hidden">
            <div className="border-b border-[rgba(148,180,220,0.08)] px-5 py-4">
              <SectionLabel>Discovery</SectionLabel>
              <h2 className="mt-1 font-display text-[14px] font-semibold text-white">Search defaults</h2>
              <p className="mt-0.5 text-[11px] text-slate-500">Applied to new searches and imports.</p>
            </div>
            <div className="p-5">
              <SettingRow label="Default country">
                <SearchSelect
                  options={countryOptions}
                  value={form.default_country_code}
                  onChange={(v) => set("default_country_code", v)}
                  placeholder="No default country"
                  searchPlaceholder="Search countries…"
                  allowClear
                />
              </SettingRow>
              <SettingRow
                label="Website verification"
                hint="Run the SSRF-protected website checker on new discoveries."
              >
                <Toggle
                  checked={form.verify_by_default}
                  onChange={(v) => set("verify_by_default", v)}
                  label="Verify websites by default"
                  description="Run the SSRF-protected website checker on new discoveries."
                />
              </SettingRow>

              <div className="mt-4 rounded-xl border border-[rgba(148,180,220,0.10)] bg-[rgba(160,200,255,0.02)] p-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <Star className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                    <div>
                      <p className="font-display text-[11.5px] font-semibold text-slate-200">Google Places</p>
                      <p className="mt-0.5 text-[10px] leading-relaxed text-slate-500">
                        Adds ratings and reviews. Requires{" "}
                        <code className="rounded bg-white/5 px-1 font-mono text-[9px] text-slate-300">GOOGLE_PLACES_API_KEY</code>{" "}
                        and is billed by Google, not by LeadHunter.
                      </p>
                    </div>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 rounded-full px-2 py-0.5 font-mono text-[8.5px] font-medium uppercase tracking-[0.05em]",
                      settings?.google_places_configured
                        ? "bg-lime-400/10 text-lime-300"
                        : "bg-white/5 text-slate-500",
                    )}
                  >
                    {settings?.google_places_configured ? "Key present" : "No key"}
                  </span>
                </div>
                <div className="mt-3 space-y-2 border-t border-[rgba(148,180,220,0.08)] pt-3">
                  <Toggle
                    checked={form.google_places_enabled}
                    onChange={(v) => set("google_places_enabled", v)}
                    label="Enable Google Places as a provider"
                    description="Off by default to avoid accidental charges."
                    disabled={!settings?.google_places_configured}
                  />
                  <label
                    className={cn(
                      "flex cursor-pointer items-start gap-2.5 rounded-lg border border-amber-400/20 bg-amber-400/[0.05] p-2.5",
                      !form.google_places_enabled && "opacity-70",
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={form.google_places_acknowledged}
                      onChange={(e) => set("google_places_acknowledged", e.target.checked)}
                      className="mt-0.5 h-3.5 w-3.5 accent-amber-400"
                    />
                    <span className="text-[10px] leading-relaxed text-amber-200/80">
                      I understand Google Places API usage may incur charges on my Google account and I am
                      responsible for my own billing and terms compliance.
                    </span>
                  </label>
                </div>
              </div>

              <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-[rgba(148,180,220,0.10)] bg-[rgba(160,200,255,0.02)] p-3">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-300" />
                <p className="text-[10px] leading-relaxed text-slate-500">
                  “No website listed” reflects the provider's website tag. It is never proof that a business has
                  no website. Verify before you contact a lead.
                </p>
              </div>
            </div>
          </Card>

          <div className="flex justify-end">
            <Button variant="primary" onClick={() => void save()} loading={saving}>
              {!saving ? <Save className="h-3.5 w-3.5" /> : null} Save changes
            </Button>
          </div>
        </div>

        {/* Right rail */}
        <div className="space-y-4">
          <Card id="usage" className="scroll-mt-20 overflow-hidden">
            <div className="border-b border-[rgba(148,180,220,0.08)] px-4 py-3.5">
              <SectionLabel>Last 30 days</SectionLabel>
              <h2 className="mt-1 font-display text-[14px] font-semibold text-white">AI usage</h2>
              <p className="mt-0.5 text-[11px] text-slate-500">Tokens are counted from real API responses.</p>
            </div>
            {!usage ? (
              <div className="p-4">
                <Skeleton className="h-24 w-full" />
              </div>
            ) : (
              <div className="p-4">
                <div className="grid grid-cols-3 gap-2">
                  <UsageStat label="Requests" value={usage.requests_30d} icon={Zap} />
                  <UsageStat label="Last hour" value={usage.requests_last_hour} icon={Bot} />
                  <UsageStat label="Total tokens" value={usage.total_tokens_30d} icon={Sparkles} />
                </div>

                <div className="mt-3">
                  <div className="flex h-1.5 overflow-hidden rounded-full bg-[rgba(148,180,220,0.10)]">
                    <span
                      className="h-full bg-[#4c8dff]"
                      style={{
                        width: `${
                          usage.total_tokens_30d > 0
                            ? Math.round((usage.prompt_tokens_30d / usage.total_tokens_30d) * 100)
                            : 0
                        }%`,
                      }}
                    />
                    <span
                      className="h-full bg-cyan-signal"
                      style={{
                        width: `${
                          usage.total_tokens_30d > 0
                            ? Math.round((usage.completion_tokens_30d / usage.total_tokens_30d) * 100)
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                  <div className="mt-2 space-y-1">
                    <UsageRow label="Prompt tokens" value={usage.prompt_tokens_30d} dot="bg-[#4c8dff]" />
                    <UsageRow label="Completion tokens" value={usage.completion_tokens_30d} dot="bg-cyan-signal" />
                  </div>
                </div>

                {usage.by_module.length ? (
                  <div className="mt-3 border-t border-[rgba(148,180,220,0.08)] pt-3">
                    <SectionLabel>By module</SectionLabel>
                    <div className="mt-1.5 space-y-1">
                      {usage.by_module.map((row) => (
                        <div key={row.module} className="flex items-center justify-between gap-2">
                          <span className="truncate font-mono text-[9px] uppercase tracking-[0.04em] text-slate-400">
                            {row.module.replace(/_/g, " ")}
                          </span>
                          <span className="shrink-0 font-mono text-[9.5px] tabular-nums text-slate-300">
                            {formatNumber(row.requests)} · {formatNumber(row.tokens)} tok
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="mt-3 font-mono text-[9px] leading-relaxed tracking-[0.02em] text-slate-600">
                    No AI requests recorded yet. Fallback responses do not consume OpenAI tokens.
                  </p>
                )}
              </div>
            )}
          </Card>

          <Card id="integrations" className="scroll-mt-20 overflow-hidden">
            <div className="border-b border-[rgba(148,180,220,0.08)] px-4 py-3.5">
              <SectionLabel>Integrations</SectionLabel>
              <h2 className="mt-1 font-display text-[14px] font-semibold text-white">Server configuration</h2>
            </div>
            <div className="space-y-2 p-4">
              <IntegrationRow
                icon={Bot}
                label="OpenAI"
                configured={settings?.openai_configured}
                env="OPENAI_API_KEY"
              />
              <IntegrationRow
                icon={Star}
                label="Google Places"
                configured={settings?.google_places_configured}
                env="GOOGLE_PLACES_API_KEY"
              />
              <IntegrationRow
                icon={Globe2}
                label="Brave Search"
                configured={settings?.brave_configured}
                env="BRAVE_SEARCH_API_KEY"
              />
              <IntegrationRow icon={Globe2} label="OpenStreetMap" configured env="No key required" />
            </div>
            <div className="border-t border-[rgba(148,180,220,0.08)] px-4 py-2.5">
              <p className="font-mono text-[8.5px] leading-relaxed tracking-[0.02em] text-slate-600">
                Change keys in the backend <code className="font-mono text-slate-400">.env</code>, then restart the API.
                Keys are never editable from the browser.
              </p>
            </div>
          </Card>

          <Card id="guardrails" className="scroll-mt-20 overflow-hidden">
            <div className="border-b border-[rgba(148,180,220,0.08)] px-4 py-3.5">
              <SectionLabel>Guardrails</SectionLabel>
              <h2 className="mt-1 font-display text-[14px] font-semibold text-white">Provider limits</h2>
            </div>
            <div className="space-y-1.5 p-4">
              <LimitRow label="Results / location" value={settings?.provider_limits.max_results_per_location} />
              <LimitRow label="Country city cap" value={settings?.provider_limits.country_city_limit} />
              <LimitRow label="Default radius" value={settings?.provider_limits.default_radius_km} suffix=" km" />
              <LimitRow label="AI / hour" value={settings?.provider_limits.ai_rate_limit_per_hour} />
              <LimitRow label="Google Pages" value={settings?.provider_limits.google_places_max_pages} />
            </div>
            <div className="flex items-start gap-2 border-t border-[rgba(148,180,220,0.08)] px-4 py-3">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-300" />
              <p className="text-[9.5px] leading-relaxed text-slate-500">
                Server-side limits protect shared Overpass endpoints and your AI spend. They are configured by the
                operator.
              </p>
            </div>
          </Card>

          {settings && !settings.openai_configured ? (
            <Card className="border-amber-400/20 bg-amber-400/[0.04] p-4">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                <div>
                  <p className="font-mono text-[9px] font-semibold uppercase tracking-[0.08em] text-amber-200">Running in fallback mode</p>
                  <p className="mt-0.5 text-[10px] leading-relaxed text-amber-200/70">
                    Scoring, outreach drafts, analysis, and the assistant use deterministic templates. Everything
                    else works normally.
                  </p>
                </div>
              </div>
            </Card>
          ) : (
            <Card className="border-lime-400/20 bg-lime-400/[0.03] p-4">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-lime-300" />
                <div>
                  <p className="font-mono text-[9px] font-semibold uppercase tracking-[0.08em] text-lime-200">AI modules enabled</p>
                  <p className="mt-0.5 text-[10px] leading-relaxed text-slate-500">
                    Calls are rate-limited and logged. Failures fall back safely without breaking the app.
                  </p>
                </div>
              </div>
            </Card>
          )}

          <Card className="p-4">
            <div className="mb-2 flex items-center gap-2">
              <Settings2 className="h-3.5 w-3.5 text-slate-500" />
              <h3 className="font-display text-[11.5px] font-semibold text-white">Data &amp; compliance</h3>
            </div>
            <p className="text-[10px] leading-relaxed text-slate-500">
              Business data comes from OpenStreetMap (ODbL), Google Places (per Google terms), or your own imports.
              You are responsible for complying with marketing, privacy, and data-protection laws in the markets you
              contact.
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}

function UsageStat({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: number;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="min-w-0 rounded-lg border border-[rgba(148,180,220,0.08)] bg-[rgba(160,200,255,0.02)] px-2.5 py-2">
      <p className="flex items-center gap-1 font-mono text-[8px] font-medium uppercase tracking-[0.06em] text-slate-500">
        <Icon className="h-2.5 w-2.5" /> {label}
      </p>
      <p className="mt-0.5 truncate font-display text-[14px] font-semibold tabular-nums text-slate-200">
        {formatNumber(value)}
      </p>
    </div>
  );
}

function SettingRow({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid gap-2 border-t border-[rgba(148,180,220,0.07)] py-3 first:border-t-0 first:pt-0 sm:grid-cols-[190px_1fr] sm:items-start sm:gap-6">
      <div>
        <p className="font-mono text-[9px] font-medium uppercase tracking-[0.08em] text-slate-400">{label}</p>
        {hint ? <p className="mt-1 text-[9.5px] leading-relaxed text-slate-600">{hint}</p> : null}
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function UsageRow({ label, value, dot }: { label: string; value: number; dot: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.04em] text-slate-500">
        <span className={cn("h-1.5 w-1.5 rounded-full", dot)} />
        {label}
      </span>
      <span className="font-display text-[11px] font-semibold tabular-nums text-slate-300">
        {formatNumber(value)}
      </span>
    </div>
  );
}

function IntegrationRow({
  icon: Icon,
  label,
  configured,
  env,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  configured: boolean | undefined;
  env: string;
}) {
  return (
    <div className="flex items-center gap-2.5 rounded-lg border border-[rgba(148,180,220,0.08)] bg-[rgba(160,200,255,0.02)] px-3 py-2">
      <Icon className={cn("h-3.5 w-3.5", configured ? "text-slate-300" : "text-slate-600")} />
      <div className="min-w-0 flex-1">
        <p className="font-display text-[11px] font-medium text-slate-200">{label}</p>
        <p className="truncate font-mono text-[8.5px] text-slate-600">{env}</p>
      </div>
      {configured === true ? (
        <span className="inline-flex items-center gap-1 rounded-full bg-lime-400/10 px-1.5 py-0.5 font-mono text-[8px] font-medium uppercase tracking-[0.05em] text-lime-300">
          <CheckCircle2 className="h-2.5 w-2.5" /> Ready
        </span>
      ) : configured === false ? (
        <span className="rounded-full bg-[rgba(148,180,220,0.08)] px-1.5 py-0.5 font-mono text-[8px] font-medium uppercase tracking-[0.05em] text-slate-500">
          Off
        </span>
      ) : null}
    </div>
  );
}

function LimitRow({ label, value, suffix = "" }: { label: string; value: number | undefined; suffix?: string }) {
  return (
    <div className="flex items-center justify-between border-b border-[rgba(148,180,220,0.06)] py-1.5 last:border-0">
      <span className="font-mono text-[9.5px] uppercase tracking-[0.04em] text-slate-500">{label}</span>
      <span className="font-display text-[11px] font-semibold tabular-nums text-slate-300">
        {value === undefined ? "—" : `${value}${suffix}`}
      </span>
    </div>
  );
}
