"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Bookmark,
  Building2,
  Check,
  ChevronRight,
  Compass,
  Globe2,
  Info,
  Layers,
  Loader2,
  MapPin,
  Plus,
  Radar,
  Search as SearchIcon,
  Sparkles,
  Star,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import { api, buildQuery } from "@/lib/api";
import { useFetch } from "@/lib/useFetch";
import { useToast } from "@/lib/toast";
import type {
  Category,
  City,
  Country,
  SavedSearch,
  Search,
  SearchCreate,
  Settings,
  State,
} from "@/lib/types";
import { cn, formatNumber } from "@/lib/utils";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { SearchSelect } from "@/components/ui/SearchSelect";
import { Toggle } from "@/components/ui/Toggle";
import { CategoryPicker } from "@/components/discover/CategoryPicker";
import { Modal } from "@/components/ui/Modal";

type Mode = "city" | "multi_city" | "country";
type Provider = "overpass" | "google_places";

interface CityPick {
  name: string;
  state?: string | null;
  country_code?: string | null;
  lat?: number | null;
  lng?: number | null;
}

interface FormState {
  provider: Provider;
  mode: Mode;
  country_code: string | null;
  state: string | null;
  city: string | null;
  cities: CityPick[];
  category: string | null;
  keyword: string;
  radius_km: number;
  results_per_page: number;
  limit_cities: number;
  website_filter: "any" | "no_website" | "has_website" | "possible" | "unknown";
  phone_required: boolean;
  business_status: "any" | "operational" | "closed";
  min_rating: number | null;
  min_reviews: number | null;
  verify_websites: boolean;
  google_places_acknowledged: boolean;
}

interface ResolvedPlace {
  name: string;
  display_name?: string | null;
  country_code?: string | null;
  state?: string | null;
  lat: number;
  lng: number;
}

const INITIAL: FormState = {
  provider: "overpass",
  mode: "city",
  country_code: null,
  state: null,
  city: null,
  cities: [],
  category: "dental_clinics",
  keyword: "",
  radius_km: 10,
  results_per_page: 25,
  limit_cities: 8,
  website_filter: "any",
  phone_required: false,
  business_status: "any",
  min_rating: null,
  min_reviews: null,
  verify_websites: false,
  google_places_acknowledged: false,
};

export default function DiscoverPage() {
  const router = useRouter();
  const toast = useToast();
  const [form, setForm] = useState<FormState>(INITIAL);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [customPlace, setCustomPlace] = useState("");
  const [resolving, setResolving] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [saveName, setSaveName] = useState("");
  const [saving, setSaving] = useState(false);

  const { data: countries } = useFetch<Country[]>("/geo/countries");
  const { data: states } = useFetch<State[]>(
    form.country_code ? `/geo/states?country_code=${form.country_code}` : null,
  );
  const { data: cities } = useFetch<City[]>(
    form.country_code
      ? `/geo/cities${buildQuery({
          country_code: form.country_code,
          state_code: form.state || undefined,
          limit: 200,
        })}`
      : null,
  );
  const { data: categories } = useFetch<Category[]>("/meta/categories");
  const { data: settings } = useFetch<Settings>("/settings");
  const { data: savedSearches, reload: reloadSaved } = useFetch<SavedSearch[]>("/saved-searches");

  const countryOptions = useMemo(
    () =>
      (countries ?? []).map((c) => ({
        value: c.code,
        label: c.name,
        hint: [c.code, c.calling_code ? `+${c.calling_code}` : null, c.continent]
          .filter(Boolean)
          .join(" · "),
      })),
    [countries],
  );
  const stateOptions = useMemo(
    () => (states ?? []).map((s) => ({ value: s.code, label: s.name, hint: s.code })),
    [states],
  );
  const cityOptions = useMemo(
    () =>
      (cities ?? []).map((c) => ({
        value: c.name,
        label: c.name,
        hint: [c.state, c.population ? `${formatNumber(c.population)} people` : null]
          .filter(Boolean)
          .join(" · "),
      })),
    [cities],
  );

  const categoryLabel =
    categories?.find((c) => c.key === form.category)?.label ||
    (form.category ? form.category : "Custom keyword");

  const countryName = countries?.find((c) => c.code === form.country_code)?.name;

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  useEffect(() => {
    if (!form.country_code) return;
    setForm((prev) => ({ ...prev, city: null, cities: [] }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.country_code]);

  const addCity = (name: string | null) => {
    if (!name) return;
    const match = cities?.find((c) => c.name === name);
    setForm((prev) => {
      if (prev.cities.some((c) => c.name === name)) return prev;
      return {
        ...prev,
        cities: [
          ...prev.cities,
          {
            name,
            state: match?.state ?? null,
            country_code: prev.country_code,
            lat: match?.lat ?? null,
            lng: match?.lng ?? null,
          },
        ],
      };
    });
  };

  const resolveCustom = async () => {
    const q = customPlace.trim();
    if (q.length < 2) return;
    setResolving(true);
    setError(null);
    try {
      const place = await api.get<ResolvedPlace>("/geo/resolve", {
        q,
        country_code: form.country_code || undefined,
      });
      setForm((prev) => {
        const exists = prev.cities.some(
          (c) => c.name.toLowerCase() === place.name.toLowerCase() && c.lat === place.lat,
        );
        if (exists) return prev;
        return {
          ...prev,
          mode: "multi_city",
          country_code: prev.country_code || place.country_code || null,
          cities: [
            ...prev.cities,
            {
              name: place.name,
              state: place.state ?? null,
              country_code: place.country_code ?? prev.country_code,
              lat: place.lat,
              lng: place.lng,
            },
          ],
        };
      });
      toast.success("Location added", place.display_name || place.name);
      setCustomPlace("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not resolve that place");
    } finally {
      setResolving(false);
    }
  };

  const buildPayload = (): SearchCreate => {
    const keyword = form.keyword.trim();
    return {
      mode: form.mode,
      provider: form.provider,
      country_code: form.country_code,
      country: countryName || null,
      state: form.state,
      city: form.mode === "city" ? form.city : null,
      cities: form.mode === "multi_city" ? form.cities : [],
      category: form.category,
      keyword: keyword || null,
      radius_km: form.radius_km,
      results_per_page: form.results_per_page,
      verify_websites: form.verify_websites,
      limit_cities: form.limit_cities,
      website_filter: form.website_filter,
      phone_required: form.phone_required,
      business_status: form.business_status,
      min_rating: form.provider === "google_places" ? form.min_rating : null,
      min_reviews: form.provider === "google_places" ? form.min_reviews : null,
      google_places_acknowledged: form.google_places_acknowledged,
    };
  };

  const validate = (): string | null => {
    if (!form.country_code) return "Choose a country first.";
    if (!form.category && !form.keyword.trim()) return "Choose a category or enter a keyword.";
    if (form.mode === "city" && !form.city) return "Choose a city.";
    if (form.mode === "multi_city" && form.cities.length === 0)
      return "Add at least one city or resolved location.";
    if (form.provider === "google_places" && !settings?.google_places_configured)
      return "Google Places is not configured on the server. Add GOOGLE_PLACES_API_KEY or use OpenStreetMap.";
    if (form.provider === "google_places" && !form.google_places_acknowledged)
      return "Acknowledge that Google Places usage may incur charges on your Google account.";
    return null;
  };

  const submit = async () => {
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const search = await api.post<Search>("/searches", buildPayload());
      toast.success("Discovery started", "You can watch progress on the search page.");
      router.push(`/searches/${search.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start the search");
      setBusy(false);
    }
  };

  const saveSearch = async () => {
    const name = saveName.trim();
    if (!name) return;
    setSaving(true);
    try {
      await api.post("/saved-searches", { name, params: buildPayload() });
      toast.success("Search saved");
      setSaveOpen(false);
      setSaveName("");
      await reloadSaved(true);
    } catch (err) {
      toast.error("Could not save", err instanceof Error ? err.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  const loadSaved = (saved: SavedSearch) => {
    const p = (saved.params || {}) as Partial<SearchCreate>;
    setForm({
      ...INITIAL,
      ...Object.fromEntries(
        Object.entries(p).filter(([, v]) => v !== undefined && v !== null),
      ),
      cities: (p.cities as CityPick[]) || [],
      keyword: p.keyword || "",
      provider: (p.provider as Provider) || "overpass",
      mode: (p.mode as Mode) || "city",
      website_filter: p.website_filter || "any",
      business_status: p.business_status || "any",
      results_per_page: p.results_per_page || 25,
      radius_km: p.radius_km || 10,
      limit_cities: p.limit_cities || 8,
    } as FormState);
    setError(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
    toast.info("Search loaded", saved.name);
  };

  const deleteSaved = async (id: string) => {
    try {
      await api.del(`/saved-searches/${id}`);
      await reloadSaved(true);
    } catch (err) {
      toast.error("Could not delete", err instanceof Error ? err.message : undefined);
    }
  };

  const googleReady = settings?.google_places_configured;

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="label-kicker mb-1.5">Discovery</p>
          <h1 className="text-[26px] font-semibold tracking-[-0.035em] text-white">
            Find businesses in any market.
          </h1>
          <p className="mt-1 text-[12.5px] text-slate-400">
            OpenStreetMap is free and global. Google Places is optional and billed by Google.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setSaveName(
                `${categoryLabel} · ${form.mode === "country" ? countryName : form.city || "multi-city"}`,
              );
              setSaveOpen(true);
            }}
          >
            <Bookmark className="h-3.5 w-3.5" /> Save search
          </Button>
          <Button variant="primary" size="sm" onClick={() => void submit()} loading={busy}>
            Run discovery <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_330px]">
        <div className="space-y-4">
          {/* Source + mode */}
          <Card>
            <CardHeader kicker="Step 1" title="Data source & search mode" />
            <div className="space-y-4 p-5 pt-4">
              <div className="grid gap-2 sm:grid-cols-2">
                <ProviderTile
                  active={form.provider === "overpass"}
                  onClick={() => set("provider", "overpass")}
                  icon={Globe2}
                  title="OpenStreetMap"
                  subtitle="Free · no key"
                  points={["Global coverage", "No ratings or reviews", "Shared public endpoints"]}
                  accent="lime"
                />
                <ProviderTile
                  active={form.provider === "google_places"}
                  onClick={() => googleReady && set("provider", "google_places")}
                  icon={Star}
                  title="Google Places"
                  subtitle={googleReady ? "Your API key · paid" : "Not configured"}
                  points={["Ratings & reviews", "Richer place data", "Google bills your account"]}
                  accent="amber"
                  disabled={!googleReady}
                />
              </div>

              <div>
                <span className="field-label">Search area</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { key: "city", label: "City", icon: MapPin },
                      { key: "multi_city", label: "Multi-city", icon: Layers },
                      { key: "country", label: "Country-wide", icon: Compass },
                    ] as const
                  ).map((mode) => (
                    <button
                      key={mode.key}
                      type="button"
                      onClick={() => set("mode", mode.key)}
                      className={cn(
                        "flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-[11px] font-semibold transition",
                        form.mode === mode.key
                          ? "border-[#7c66ff]/50 bg-[#7c66ff]/15 text-white"
                          : "border-white/10 bg-white/[0.02] text-slate-400 hover:bg-white/[0.05]",
                      )}
                    >
                      <mode.icon className="h-3.5 w-3.5" /> {mode.label}
                    </button>
                  ))}
                </div>
                {form.mode === "country" ? (
                  <p className="mt-1.5 text-[10px] leading-relaxed text-slate-600">
                    Country mode searches the top populated cities in the offline GeoNames dataset, one
                    radius search per city. It does not scan the entire country.
                  </p>
                ) : null}
              </div>
            </div>
          </Card>

          {/* Location */}
          <Card>
            <CardHeader kicker="Step 2" title="Location" />
            <div className="space-y-3 p-5 pt-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="field-label">Country</label>
                  <SearchSelect
                    options={countryOptions}
                    value={form.country_code}
                    onChange={(v) => set("country_code", v)}
                    placeholder="Choose a country"
                    searchPlaceholder="Search countries…"
                    allowClear
                  />
                </div>
                <div>
                  <label className="field-label">State / province <span className="normal-case tracking-normal text-slate-600">(optional)</span></label>
                  <SearchSelect
                    options={stateOptions}
                    value={form.state}
                    onChange={(v) => {
                      set("state", v);
                      set("city", null);
                    }}
                    placeholder={form.country_code ? "All states" : "Choose a country first"}
                    searchPlaceholder="Search states…"
                    allowClear
                    disabled={!form.country_code || stateOptions.length === 0}
                  />
                </div>
              </div>

              {form.mode === "city" ? (
                <div>
                  <label className="field-label">City</label>
                  <SearchSelect
                    options={cityOptions}
                    value={form.city}
                    onChange={(v) => set("city", v)}
                    placeholder={form.country_code ? "Choose a city" : "Choose a country first"}
                    searchPlaceholder="Search cities by name…"
                    disabled={!form.country_code}
                    emptyText="No city found in the offline dataset"
                  />
                  <p className="mt-1 text-[10px] text-slate-600">
                    Single-city mode uses the offline GeoNames city list. For a smaller town, resolve
                    it below and it will be added as a coordinate-based multi-city search.
                  </p>
                </div>
              ) : null}

              {form.mode === "multi_city" ? (
                <div>
                  <label className="field-label">Cities</label>
                  <div className="flex gap-2">
                    <div className="flex-1">
                      <SearchSelect
                        options={cityOptions}
                        value={null}
                        onChange={(v) => addCity(v)}
                        placeholder={form.country_code ? "Add a city…" : "Choose a country first"}
                        searchPlaceholder="Search cities…"
                        disabled={!form.country_code}
                        emptyText="No city found"
                      />
                    </div>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {form.cities.length === 0 ? (
                      <p className="text-[10.5px] text-slate-600">
                        No cities added yet. Add at least one.
                      </p>
                    ) : (
                      form.cities.map((city, i) => (
                        <span key={`${city.name}-${i}`} className="chip">
                          <MapPin className="h-2.5 w-2.5 text-[#a99bff]" />
                          {city.name}
                          {city.state ? <span className="text-slate-500">· {city.state}</span> : null}
                          <button
                            type="button"
                            onClick={() =>
                              set(
                                "cities",
                                form.cities.filter((_, index) => index !== i),
                              )
                            }
                            className="ml-0.5 rounded p-0.5 text-slate-500 hover:text-white"
                            aria-label={`Remove ${city.name}`}
                          >
                            <X className="h-2.5 w-2.5" />
                          </button>
                        </span>
                      ))
                    )}
                  </div>
                </div>
              ) : null}

              {form.mode !== "country" ? (
                <div className="rounded-xl border border-white/8 bg-white/[0.02] p-3">
                  <label className="field-label">Resolve any place by name</label>
                  <div className="flex gap-2">
                    <input
                      value={customPlace}
                      onChange={(e) => setCustomPlace(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          void resolveCustom();
                        }
                      }}
                      placeholder="e.g. Trastevere, Rome or a small town"
                      className="field flex-1"
                    />
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => void resolveCustom()}
                      loading={resolving}
                      disabled={customPlace.trim().length < 2}
                    >
                      {!resolving ? <SearchIcon className="h-3.5 w-3.5" /> : null} Resolve
                    </Button>
                  </div>
                  <p className="mt-1 text-[10px] text-slate-600">
                    Uses Photon/OpenStreetMap geocoding. Resolved places carry exact coordinates and are
                    searched in multi-city mode.
                  </p>
                </div>
              ) : null}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="field-label">Radius per location</label>
                  <div className="flex items-center gap-3">
                    <input
                      type="range"
                      min={2}
                      max={50}
                      step={1}
                      value={form.radius_km}
                      onChange={(e) => set("radius_km", Number(e.target.value))}
                      className="h-1.5 flex-1 cursor-pointer accent-[#7c66ff]"
                    />
                    <span className="w-14 text-right text-[11px] font-semibold tabular-nums text-slate-300">
                      {form.radius_km} km
                    </span>
                  </div>
                </div>
                {form.mode === "country" ? (
                  <div>
                    <label className="field-label">Cities to scan</label>
                    <select
                      className="field"
                      value={form.limit_cities}
                      onChange={(e) => set("limit_cities", Number(e.target.value))}
                    >
                      {[3, 5, 8, 12, 16, 20].map((n) => (
                        <option key={n} value={n}>
                          Top {n} cities
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="field-label">Results per page</label>
                    <select
                      className="field"
                      value={form.results_per_page}
                      onChange={(e) => set("results_per_page", Number(e.target.value))}
                    >
                      {[25, 50, 100].map((n) => (
                        <option key={n} value={n}>
                          {n} results
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            </div>
          </Card>

          {/* Category */}
          <Card>
            <CardHeader
              kicker="Step 3"
              title="Category or keyword"
              subtitle={form.category ? categoryLabel : "Business-name search"}
            />
            <div className="p-5 pt-4">
              <CategoryPicker
                categories={categories ?? []}
                category={form.category}
                keyword={form.keyword}
                onChange={({ category, keyword }) => {
                  setForm((prev) => ({ ...prev, category, keyword }));
                }}
              />
            </div>
          </Card>

          {/* Filters */}
          <Card>
            <CardHeader kicker="Step 4" title="Qualification filters" />
            <div className="grid gap-4 p-5 pt-4 sm:grid-cols-2">
              <div>
                <label className="field-label">Website status</label>
                <select
                  className="field"
                  value={form.website_filter}
                  onChange={(e) =>
                    set("website_filter", e.target.value as FormState["website_filter"])
                  }
                >
                  <option value="any">Any website status</option>
                  <option value="no_website">No website listed</option>
                  <option value="has_website">Has a listed website</option>
                  <option value="possible">Possible / social website</option>
                  <option value="unknown">Unverified</option>
                </select>
                <p className="mt-1 text-[10px] leading-relaxed text-slate-600">
                  “No website listed” means the provider has no website tag — not proof the business
                  lacks a site.
                </p>
              </div>
              <div>
                <label className="field-label">Business status</label>
                <select
                  className="field"
                  value={form.business_status}
                  onChange={(e) =>
                    set("business_status", e.target.value as FormState["business_status"])
                  }
                >
                  <option value="any">Any status</option>
                  <option value="operational">Operational only</option>
                  <option value="closed">Closed only</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <Toggle
                  checked={form.phone_required}
                  onChange={(v) => set("phone_required", v)}
                  label="Require a public phone number"
                  description="Only keep businesses with a phone number that normalizes to a valid E.164 number."
                />
              </div>

              {form.provider === "google_places" ? (
                <div className="grid grid-cols-2 gap-3 sm:col-span-2">
                  <div>
                    <label className="field-label">Minimum rating</label>
                    <select
                      className="field"
                      value={form.min_rating ?? ""}
                      onChange={(e) =>
                        set("min_rating", e.target.value ? Number(e.target.value) : null)
                      }
                    >
                      <option value="">Any rating</option>
                      {[3, 3.5, 4, 4.5].map((n) => (
                        <option key={n} value={n}>
                          {n}+ stars
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="field-label">Minimum reviews</label>
                    <select
                      className="field"
                      value={form.min_reviews ?? ""}
                      onChange={(e) =>
                        set("min_reviews", e.target.value ? Number(e.target.value) : null)
                      }
                    >
                      <option value="">Any count</option>
                      {[5, 10, 25, 50, 100].map((n) => (
                        <option key={n} value={n}>
                          {n}+ reviews
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-2 rounded-lg border border-white/8 bg-white/[0.02] p-3 sm:col-span-2">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-300/80" />
                  <p className="text-[10.5px] leading-relaxed text-slate-500">
                    OpenStreetMap does not provide ratings or review counts, so those filters are not
                    available. Switch to Google Places if you need them.
                  </p>
                </div>
              )}

              <div className="sm:col-span-2">
                <Toggle
                  checked={form.verify_websites}
                  onChange={(v) => set("verify_websites", v)}
                  label="Verify listed websites after discovery"
                  description="Checks each listed URL safely (SSRF-protected). Slower, but updates website status with evidence."
                />
              </div>

              {form.provider === "google_places" ? (
                <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-amber-400/20 bg-amber-400/[0.05] p-3 sm:col-span-2">
                  <input
                    type="checkbox"
                    checked={form.google_places_acknowledged}
                    onChange={(e) => set("google_places_acknowledged", e.target.checked)}
                    className="mt-0.5 h-3.5 w-3.5 accent-amber-400"
                  />
                  <span className="text-[10.5px] leading-relaxed text-amber-200/80">
                    I understand Google Places API usage may incur charges on my Google account, and
                    that I am responsible for my own billing and terms compliance.
                  </span>
                </label>
              ) : null}
            </div>
          </Card>

          {error ? (
            <div className="flex items-start gap-2 rounded-xl border border-rose-400/25 bg-rose-400/[0.07] px-4 py-3 text-[11.5px] text-rose-300">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {error}
            </div>
          ) : null}

          <div className="panel flex flex-col items-start justify-between gap-3 p-4 sm:flex-row sm:items-center">
            <div className="text-[11px] text-slate-400">
              <p className="font-semibold text-slate-200">
                {categoryLabel} ·{" "}
                {form.mode === "country"
                  ? `${countryName || "Country"} (top ${form.limit_cities} cities)`
                  : form.mode === "multi_city"
                    ? `${form.cities.length} location${form.cities.length === 1 ? "" : "s"}`
                    : form.city || "No city selected"}
              </p>
              <p className="mt-0.5">
                {form.provider === "overpass" ? "OpenStreetMap Overpass" : "Google Places"} ·{" "}
                {form.radius_km} km radius · {form.website_filter === "any" ? "all website statuses" : form.website_filter.replace(/_/g, " ")}
              </p>
            </div>
            <Button variant="primary" size="lg" onClick={() => void submit()} loading={busy}>
              {!busy ? <Zap className="h-4 w-4" /> : null}
              {busy ? "Starting…" : "Run discovery"}
            </Button>
          </div>
        </div>

        {/* Right rail */}
        <div className="space-y-4">
          <Card className="overflow-hidden">
            <div className="border-b border-white/8 bg-gradient-to-br from-[#7c66ff]/12 to-transparent px-5 py-4">
              <p className="label-kicker mb-1">Search summary</p>
              <h3 className="text-[14px] font-semibold text-white">{categoryLabel}</h3>
              <p className="mt-0.5 text-[10.5px] text-slate-400">
                {form.mode === "country"
                  ? `${countryName || "Choose a country"} · top ${form.limit_cities} cities`
                  : form.mode === "multi_city"
                    ? `${form.cities.length} locations`
                    : form.city || "Choose a city"}
              </p>
            </div>
            <dl className="divide-y divide-white/5 text-[11px]">
              <SummaryRow label="Source" value={form.provider === "overpass" ? "OpenStreetMap" : "Google Places"} />
              <SummaryRow
                label="Country"
                value={countryName || "—"}
              />
              <SummaryRow
                label="Locations"
                value={
                  form.mode === "country"
                    ? `${form.limit_cities} cities`
                    : form.mode === "multi_city"
                      ? `${form.cities.length}`
                      : form.city
                        ? "1 city"
                        : "—"
                }
              />
              <SummaryRow label="Radius" value={`${form.radius_km} km`} />
              <SummaryRow label="Page size" value={`${form.results_per_page}`} />
              <SummaryRow label="Verify sites" value={form.verify_websites ? "Yes" : "No"} />
            </dl>
            <div className="p-3">
              <Button
                variant="secondary"
                size="sm"
                className="w-full"
                onClick={() => {
                  setSaveName(
                    `${categoryLabel} · ${form.mode === "country" ? countryName : form.city || "multi"}`,
                  );
                  setSaveOpen(true);
                }}
              >
                <Bookmark className="h-3.5 w-3.5" /> Save this search
              </Button>
            </div>
          </Card>

          <Card>
            <CardHeader
              kicker="Reuse"
              title="Saved searches"
              action={
                savedSearches && savedSearches.length > 0 ? (
                  <span className="chip">{savedSearches.length}</span>
                ) : null
              }
            />
            <div className="mt-2 divide-y divide-white/5">
              {!savedSearches || savedSearches.length === 0 ? (
                <p className="px-4 pb-4 pt-2 text-[10.5px] leading-relaxed text-slate-500">
                  Save a configuration to rerun it later. Saved searches store your filters, not
                  results.
                </p>
              ) : (
                savedSearches.map((saved) => (
                  <div key={saved.id} className="group flex items-center gap-2 px-3 py-2.5">
                    <button
                      onClick={() => loadSaved(saved)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="truncate text-[11.5px] font-medium text-slate-200 group-hover:text-white">
                        {saved.name}
                      </p>
                      <p className="text-[9.5px] text-slate-500">
                        {String((saved.params as Record<string, unknown>).mode || "search")} ·{" "}
                        {String(
                          (saved.params as Record<string, unknown>).city ||
                            (saved.params as Record<string, unknown>).country ||
                            "—",
                        )}
                      </p>
                    </button>
                    <button
                      onClick={() => void deleteSaved(saved.id)}
                      className="rounded p-1 text-slate-600 opacity-0 transition hover:bg-white/5 hover:text-rose-300 group-hover:opacity-100"
                      aria-label="Delete saved search"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </Card>

          <Card className="p-4">
            <div className="mb-2 flex items-center gap-2">
              <Info className="h-3.5 w-3.5 text-cyan-300" />
              <h3 className="text-[11.5px] font-semibold text-white">Before you run</h3>
            </div>
            <ul className="space-y-1.5 text-[10.5px] leading-relaxed text-slate-500">
              <li>• Shared Overpass endpoints can be busy; the job retries and reports failures.</li>
              <li>• Coverage varies by city. Sparse OSM data means fewer results.</li>
              <li>• Each location is capped at the server’s max results per location.</li>
              <li>• Discovery runs in the background — you can leave this page.</li>
            </ul>
          </Card>
        </div>
      </div>

      <Modal
        open={saveOpen}
        onClose={() => setSaveOpen(false)}
        title="Save this search"
        description="Save the filters so you can rerun the same discovery later."
        footer={
          <>
            <Button variant="ghost" onClick={() => setSaveOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={() => void saveSearch()} loading={saving} disabled={!saveName.trim()}>
              Save search
            </Button>
          </>
        }
      >
        <label className="field-label">Name</label>
        <input
          value={saveName}
          onChange={(e) => setSaveName(e.target.value)}
          className="field"
          placeholder="e.g. Dental clinics · Barcelona"
          maxLength={160}
          autoFocus
        />
        <div className="mt-3 rounded-lg border border-white/8 bg-white/[0.02] p-3 text-[10.5px] leading-relaxed text-slate-500">
          Saved: {categoryLabel} ·{" "}
          {form.mode === "country"
            ? `${countryName} (top ${form.limit_cities})`
            : form.mode === "multi_city"
              ? `${form.cities.length} locations`
              : form.city}{" "}
          · {form.radius_km} km
        </div>
      </Modal>
    </div>
  );
}

function ProviderTile({
  active,
  onClick,
  icon: Icon,
  title,
  subtitle,
  points,
  accent,
  disabled,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  subtitle: string;
  points: string[];
  accent: "lime" | "amber";
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "relative rounded-xl border p-3.5 text-left transition",
        active
          ? accent === "lime"
            ? "border-lime-400/35 bg-lime-400/[0.06]"
            : "border-amber-400/35 bg-amber-400/[0.06]"
          : "border-white/10 bg-white/[0.02] hover:border-white/20",
        disabled && "cursor-not-allowed opacity-55",
      )}
    >
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-2">
          <div
            className={cn(
              "flex h-8 w-8 items-center justify-center rounded-lg border",
              active
                ? accent === "lime"
                  ? "border-lime-400/30 bg-lime-400/10 text-lime-300"
                  : "border-amber-400/30 bg-amber-400/10 text-amber-300"
                : "border-white/10 bg-white/[0.03] text-slate-400",
            )}
          >
            <Icon className="h-4 w-4" />
          </div>
          <div>
            <p className="text-[12.5px] font-semibold text-white">{title}</p>
            <p className="text-[9.5px] text-slate-500">{subtitle}</p>
          </div>
        </div>
        {active ? (
          <span
            className={cn(
              "flex h-4 w-4 items-center justify-center rounded-full",
              accent === "lime" ? "bg-lime-400 text-black" : "bg-amber-400 text-black",
            )}
          >
            <Check className="h-2.5 w-2.5" />
          </span>
        ) : null}
      </div>
      <ul className="mt-2.5 space-y-1">
        {points.map((p) => (
          <li key={p} className="flex items-center gap-1.5 text-[10px] text-slate-500">
            <span className="h-1 w-1 rounded-full bg-slate-600" /> {p}
          </li>
        ))}
      </ul>
      {disabled ? (
        <p className="mt-2 text-[9.5px] font-medium text-amber-300/80">
          Add GOOGLE_PLACES_API_KEY in Settings
        </p>
      ) : null}
    </button>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-2">
      <dt className="text-slate-500">{label}</dt>
      <dd className="truncate text-right font-medium text-slate-200">{value}</dd>
    </div>
  );
}
