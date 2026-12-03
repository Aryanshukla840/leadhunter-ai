"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Database,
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
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Toggle } from "@/components/ui/Toggle";
import { SearchSelect } from "@/components/ui/SearchSelect";
import { Skeleton } from "@/components/ui/Skeleton";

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
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="label-kicker mb-1.5">Workspace</p>
          <h1 className="text-[26px] font-semibold tracking-[-0.035em] text-white">Settings</h1>
          <p className="mt-1 text-[12.5px] text-slate-400">
            Defaults, integrations, and AI usage. Secrets stay in server environment variables.
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={() => void save()} loading={saving}>
          {!saving ? <Save className="h-3.5 w-3.5" /> : null} Save changes
        </Button>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          {/* Account */}
          <Card>
            <CardHeader kicker="Account" title="Your profile" subtitle="Authentication is handled server-side with an httpOnly cookie." />
            <div className="flex flex-col gap-3 p-5 pt-4 sm:flex-row sm:items-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/10 bg-gradient-to-br from-[#2a3350] to-[#161c2c] text-sm font-bold text-slate-200">
                {(user?.full_name || user?.email || "?").slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold text-white">{user?.full_name || "Your workspace"}</p>
                <p className="truncate text-[11px] text-slate-500">{user?.email}</p>
                <p className="mt-0.5 text-[9.5px] text-slate-600">
                  Provider: {user?.auth_provider || "local"} · Joined {formatDateTime(user?.created_at)}
                </p>
              </div>
              <Button variant="danger" size="sm" onClick={() => void logout()}>
                <LogOut className="h-3.5 w-3.5" /> Sign out
              </Button>
            </div>
          </Card>

          {/* AI */}
          <Card>
            <CardHeader
              kicker="Intelligence"
              title="AI configuration"
              subtitle="OpenAI is optional. The app stays fully usable with deterministic fallbacks."
              action={
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[9.5px] font-semibold",
                    settings?.openai_configured
                      ? "border-lime-400/20 bg-lime-400/[0.06] text-lime-300"
                      : "border-white/10 bg-white/[0.03] text-slate-400",
                  )}
                >
                  <span className={cn("h-1.5 w-1.5 rounded-full", settings?.openai_configured ? "bg-lime-400" : "bg-slate-500")} />
                  {settings?.openai_configured ? "Configured" : "Not configured"}
                </span>
              }
            />
            <div className="space-y-4 p-5 pt-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="field-label">OpenAI model</label>
                  <input
                    value={form.openai_model}
                    onChange={(e) => set("openai_model", e.target.value)}
                    placeholder={settings?.openai_model || "gpt-4o-mini"}
                    className="field text-[11.5px]"
                    maxLength={80}
                  />
                  <p className="mt-1 text-[9.5px] text-slate-600">
                    Must be a model your API key can access. Leave blank to use the server default.
                  </p>
                </div>
                <div>
                  <label className="field-label">Answer language</label>
                  <select
                    value={form.default_language}
                    onChange={(e) => set("default_language", e.target.value)}
                    className="field text-[11.5px]"
                  >
                    {LANGUAGES.map((l) => (
                      <option key={l.code} value={l.code}>{l.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="field-label">Default outreach tone</label>
                  <select
                    value={form.outreach_tone}
                    onChange={(e) => set("outreach_tone", e.target.value)}
                    className="field text-[11.5px]"
                  >
                    {TONES.map((tone) => (
                      <option key={tone} value={tone}>{tone}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="field-label">Results per page</label>
                  <select
                    value={form.results_per_page}
                    onChange={(e) => set("results_per_page", Number(e.target.value))}
                    className="field text-[11.5px]"
                  >
                    {[25, 50, 100].map((n) => (
                      <option key={n} value={n}>{n} results</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-lg border border-white/8 bg-white/[0.02] p-3">
                <KeyRound className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
                <p className="text-[10px] leading-relaxed text-slate-500">
                  The API key is read from <code className="rounded bg-white/5 px-1 font-mono text-[9.5px] text-slate-300">OPENAI_API_KEY</code>{" "}
                  on the server and is never sent to the browser. A ChatGPT subscription does not include API credits.
                </p>
              </div>
            </div>
          </Card>

          {/* Discovery */}
          <Card>
            <CardHeader kicker="Discovery" title="Search defaults" subtitle="Applied to new searches and imports." />
            <div className="space-y-4 p-5 pt-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="field-label">Default country</label>
                  <SearchSelect
                    options={countryOptions}
                    value={form.default_country_code}
                    onChange={(v) => set("default_country_code", v)}
                    placeholder="No default country"
                    searchPlaceholder="Search countries…"
                    allowClear
                  />
                </div>
                <div className="flex items-end">
                  <div className="w-full">
                    <Toggle
                      checked={form.verify_by_default}
                      onChange={(v) => set("verify_by_default", v)}
                      label="Verify websites by default"
                      description="Run the SSRF-protected website checker on new discoveries."
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-white/8 bg-white/[0.02] p-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <Star className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                    <div>
                      <p className="text-[11.5px] font-semibold text-slate-200">Google Places</p>
                      <p className="mt-0.5 text-[10px] leading-relaxed text-slate-500">
                        Adds ratings and reviews. Requires{" "}
                        <code className="rounded bg-white/5 px-1 font-mono text-[9px] text-slate-300">GOOGLE_PLACES_API_KEY</code>{" "}
                        and is billed by Google, not by LeadHunter.
                      </p>
                    </div>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 rounded-full px-2 py-0.5 text-[9px] font-bold uppercase",
                      settings?.google_places_configured
                        ? "bg-lime-400/10 text-lime-300"
                        : "bg-white/5 text-slate-500",
                    )}
                  >
                    {settings?.google_places_configured ? "Key present" : "No key"}
                  </span>
                </div>
                <div className="mt-3 space-y-2 border-t border-white/8 pt-3">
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

              <div className="flex items-start gap-2.5 rounded-lg border border-white/8 bg-white/[0.02] p-3">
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
        <div className="space-y-4" id="usage">
          <Card>
            <CardHeader kicker="Last 30 days" title="AI usage" subtitle="Tokens are counted from real API responses." />
            {!usage ? (
              <div className="p-4">
                <Skeleton className="h-24 w-full" />
              </div>
            ) : (
              <div className="p-4 pt-3">
                <div className="grid grid-cols-2 gap-2">
                  <UsageStat label="Requests" value={usage.requests_30d} icon={Zap} />
                  <UsageStat label="Last hour" value={usage.requests_last_hour} icon={Bot} />
                  <UsageStat label="Prompt tokens" value={usage.prompt_tokens_30d} icon={Database} />
                  <UsageStat label="Completion tokens" value={usage.completion_tokens_30d} icon={Sparkles} />
                </div>
                <div className="mt-3 rounded-lg border border-white/8 bg-black/20 px-3 py-2">
                  <p className="flex items-center justify-between text-[10.5px]">
                    <span className="text-slate-500">Total tokens</span>
                    <span className="font-semibold tabular-nums text-slate-200">{formatNumber(usage.total_tokens_30d)}</span>
                  </p>
                </div>
                {usage.by_module.length ? (
                  <div className="mt-3">
                    <p className="mb-1.5 text-[9px] font-bold uppercase tracking-wider text-slate-500">By module</p>
                    <div className="space-y-1">
                      {usage.by_module.map((row) => (
                        <div key={row.module} className="flex items-center justify-between text-[10.5px]">
                          <span className="capitalize text-slate-400">{row.module.replace(/_/g, " ")}</span>
                          <span className="tabular-nums text-slate-300">
                            {formatNumber(row.requests)} · {formatNumber(row.tokens)} tok
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="mt-3 text-[10px] leading-relaxed text-slate-600">
                    No AI requests recorded yet. Fallback responses do not consume OpenAI tokens.
                  </p>
                )}
              </div>
            )}
          </Card>

          <Card>
            <CardHeader kicker="Integrations" title="Server configuration" />
            <div className="space-y-2 p-4 pt-3">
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
            <div className="border-t border-white/8 px-4 py-2.5">
              <p className="text-[9.5px] leading-relaxed text-slate-600">
                Change keys in the backend <code className="font-mono text-slate-400">.env</code>, then restart the API.
                Keys are never editable from the browser.
              </p>
            </div>
          </Card>

          <Card>
            <CardHeader kicker="Guardrails" title="Provider limits" />
            <div className="space-y-1.5 p-4 pt-3 text-[10.5px]">
              <LimitRow label="Results / location" value={settings?.provider_limits.max_results_per_location} />
              <LimitRow label="Country city cap" value={settings?.provider_limits.country_city_limit} />
              <LimitRow label="Default radius" value={settings?.provider_limits.default_radius_km} suffix=" km" />
              <LimitRow label="AI / hour" value={settings?.provider_limits.ai_rate_limit_per_hour} />
              <LimitRow label="Google Pages" value={settings?.provider_limits.google_places_max_pages} />
            </div>
            <div className="flex items-start gap-2 border-t border-white/8 px-4 py-3">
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
                  <p className="text-[11px] font-semibold text-amber-200">Running in fallback mode</p>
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
                  <p className="text-[11px] font-semibold text-lime-200">AI modules enabled</p>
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
              <h3 className="text-[11px] font-semibold text-white">Data & compliance</h3>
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
    <div className="rounded-lg border border-white/8 bg-white/[0.025] px-2.5 py-2">
      <p className="flex items-center gap-1 text-[8.5px] font-semibold uppercase tracking-wider text-slate-500">
        <Icon className="h-2.5 w-2.5" /> {label}
      </p>
      <p className="mt-0.5 text-[15px] font-bold tabular-nums text-slate-200">{formatNumber(value)}</p>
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
    <div className="flex items-center gap-2.5 rounded-lg border border-white/8 bg-white/[0.02] px-3 py-2">
      <Icon className={cn("h-3.5 w-3.5", configured ? "text-slate-300" : "text-slate-600")} />
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-medium text-slate-200">{label}</p>
        <p className="truncate font-mono text-[8.5px] text-slate-600">{env}</p>
      </div>
      {configured === true ? (
        <span className="inline-flex items-center gap-1 rounded-full bg-lime-400/10 px-1.5 py-0.5 text-[8.5px] font-bold uppercase text-lime-300">
          <CheckCircle2 className="h-2.5 w-2.5" /> Ready
        </span>
      ) : configured === false ? (
        <span className="rounded-full bg-white/5 px-1.5 py-0.5 text-[8.5px] font-bold uppercase text-slate-500">
          Off
        </span>
      ) : null}
    </div>
  );
}

function LimitRow({ label, value, suffix = "" }: { label: string; value: number | undefined; suffix?: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-slate-500">{label}</span>
      <span className="font-semibold tabular-nums text-slate-300">
        {value === undefined ? "—" : `${value}${suffix}`}
      </span>
    </div>
  );
}
