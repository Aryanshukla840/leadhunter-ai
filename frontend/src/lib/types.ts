export type WebsiteStatus =
  | "NO_WEBSITE_LISTED"
  | "WEBSITE_FOUND"
  | "POSSIBLE_WEBSITE"
  | "WEBSITE_INACCESSIBLE"
  | "UNKNOWN";

export type LeadStatus =
  | "new"
  | "contacted"
  | "interested"
  | "not_interested"
  | "converted"
  | "follow_up";

export type ScoreCategory =
  | "HOT LEAD"
  | "HIGH POTENTIAL"
  | "MEDIUM POTENTIAL"
  | "LOW POTENTIAL";

export interface User {
  id: string;
  email: string;
  full_name: string | null;
  auth_provider: string;
  created_at: string;
}

export interface Country {
  code: string;
  name: string;
  calling_code?: string | null;
  continent?: string | null;
  capital?: string | null;
  currency?: string | null;
}

export interface State {
  code: string;
  name: string;
  country_code: string;
}

export interface City {
  name: string;
  country_code: string;
  state?: string | null;
  lat?: number | null;
  lng?: number | null;
  population?: number | null;
}

export interface Category {
  key: string;
  label: string;
  icon: string;
  google?: string;
  osm?: [string, string][];
}

export interface Business {
  id: string;
  provider: string;
  provider_place_id: string;
  name: string;
  category: string | null;
  category_key: string | null;
  country_code: string | null;
  country: string | null;
  state: string | null;
  city: string | null;
  address: string | null;
  phone: string | null;
  phone_e164: string | null;
  website: string | null;
  website_source: string | null;
  google_maps_url: string | null;
  rating: number | null;
  review_count: number | null;
  opening_hours: string | null;
  business_status: string | null;
  lat: number | null;
  lng: number | null;
  source_attribution: string | null;
  created_at: string;
}

export interface Lead {
  id: string;
  user_id: string;
  business_id: string;
  status: LeadStatus;
  saved: boolean;
  website_status: WebsiteStatus;
  website_confidence: string | null;
  website_note: string | null;
  lead_score: number | null;
  lead_category: ScoreCategory | null;
  score_reasons: string[] | null;
  last_contacted_at: string | null;
  converted_at: string | null;
  created_at: string;
  updated_at: string;
  business: Business;
}

export interface LeadList {
  items: Lead[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
}

export interface SearchLocation {
  id: string;
  name: string;
  country_code: string | null;
  state: string | null;
  lat: number | null;
  lng: number | null;
  radius_km: number | null;
  status: string;
  found_count: number;
  new_count: number;
  error: string | null;
  started_at: string | null;
  completed_at: string | null;
}

export interface Search {
  id: string;
  mode: "country" | "city" | "multi_city";
  provider: "overpass" | "google_places" | string;
  country_code: string | null;
  country: string | null;
  state: string | null;
  city: string | null;
  category: string | null;
  keyword: string | null;
  verify_websites: boolean;
  status: "queued" | "running" | "completed" | "failed" | "cancelled" | string;
  progress: number;
  total_locations: number;
  completed_locations: number;
  total_found: number;
  new_found: number;
  duplicate_found: number;
  no_website_found: number;
  error: string | null;
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
  locations: SearchLocation[];
}

export interface SearchCreate {
  mode: "country" | "city" | "multi_city";
  provider: "overpass" | "google_places";
  country_code?: string | null;
  country?: string | null;
  state?: string | null;
  city?: string | null;
  cities?: { name: string; state?: string | null; country_code?: string | null; lat?: number | null; lng?: number | null }[];
  category?: string | null;
  keyword?: string | null;
  radius_km?: number | null;
  min_rating?: number | null;
  max_rating?: number | null;
  min_reviews?: number | null;
  max_reviews?: number | null;
  website_filter?: "any" | "no_website" | "has_website" | "possible" | "unknown";
  phone_required?: boolean;
  business_status?: "any" | "operational" | "closed";
  results_per_page?: number;
  verify_websites?: boolean;
  limit_cities?: number;
  max_results_per_location?: number | null;
  google_places_acknowledged?: boolean;
}

export interface SavedSearch {
  id: string;
  name: string;
  params: Record<string, unknown>;
  created_at: string;
}

export interface Note {
  id: string;
  lead_id: string;
  body: string;
  created_at: string;
}

export interface Outreach {
  id: string;
  lead_id: string;
  channel: "whatsapp" | "call" | "email" | "sms" | string;
  template: string | null;
  message: string | null;
  status: string;
  notes: string | null;
  contacted_at: string;
  created_at: string;
}

export interface Followup {
  id: string;
  lead_id: string;
  due_at: string;
  status: "pending" | "done" | "cancelled" | string;
  note: string | null;
  created_at: string;
  completed_at: string | null;
  lead?: Lead | null;
}

export interface Verification {
  id: string;
  business_id: string;
  url: string | null;
  source: string;
  status_code: number | null;
  result: WebsiteStatus;
  notes: string | null;
  confidence: string;
  checked_at: string;
}

export interface LeadDetail {
  lead: Lead;
  notes: Note[];
  outreach: Outreach[];
  followups: Followup[];
  verifications: Verification[];
}

export interface DashboardSummary {
  total_businesses: number;
  no_website: number;
  website_found: number;
  possible_website: number;
  website_inaccessible: number;
  unknown: number;
  hot_leads: number;
  high_potential: number;
  medium_potential: number;
  low_potential: number;
  saved: number;
  contacted: number;
  interested: number;
  not_interested: number;
  converted: number;
  follow_up: number;
  new: number;
  followups_due: number;
  outreach_total: number;
  conversion_rate: number;
}

export interface ChartPoint {
  label: string;
  value: number;
}

export interface DashboardCharts {
  by_country: ChartPoint[];
  by_city: ChartPoint[];
  by_category: ChartPoint[];
  website_status: ChartPoint[];
  score_distribution: ChartPoint[];
  lead_status: ChartPoint[];
  daily_discovery: ChartPoint[];
  weekly_outreach: ChartPoint[];
}

export interface ProviderLimitMap {
  max_results_per_location?: number;
  country_city_limit?: number;
  default_radius_km?: number;
  ai_rate_limit_per_hour?: number;
  google_places_max_pages?: number;
}

export interface Settings {
  openai_model: string | null;
  default_country_code: string | null;
  default_language: string;
  outreach_tone: string;
  results_per_page: number;
  google_places_enabled: boolean;
  google_places_acknowledged: boolean;
  verify_by_default: boolean;
  openai_configured: boolean;
  google_places_configured: boolean;
  brave_configured: boolean;
  provider_limits: ProviderLimitMap;
}

export interface AIEnvelope<T = unknown> {
  module: string;
  cached: boolean;
  model: string | null;
  data: T;
  fallback: boolean;
  warning: string | null;
  lead?: Lead;
}

export interface ScoreData {
  score: number;
  category: ScoreCategory;
  reasons: string[];
  missing_information: string[];
  recommended_next_action: string;
  breakdown?: Record<string, number>;
  engine?: string;
}

export interface OutreachData {
  messages: { whatsapp: string; email: string; sms: string };
  notes: string;
}

export interface OpportunityData {
  why_website: string;
  website_type: string;
  features: string[];
  homepage_sections: string[];
  design_style: string;
  ctas: string[];
  conversion_improvements: string[];
  domain_ideas: string[];
  package_recommendation: string;
  sales_pitch: string;
}

export interface DemoData {
  concept_name: string;
  tagline: string;
  hero_headline: string;
  hero_subheadline: string;
  about: string;
  services: string[];
  colors: string[];
  design_style: string;
  homepage_sections: string[];
  ctas: string[];
  location_line: string;
  contact_line: string;
  disclaimer: string;
}

export interface AssistantMessage {
  role: "user" | "assistant";
  content: string;
}

export interface AssistantResponse {
  answer: string;
  data?: unknown;
  used_ai: boolean;
  warning: string | null;
}

export interface AIUsage {
  requests_30d: number;
  prompt_tokens_30d: number;
  completion_tokens_30d: number;
  total_tokens_30d: number;
  requests_last_hour: number;
  by_module: { module: string; requests: number; tokens: number }[];
}

export interface ImportResult {
  imported: number;
  skipped: number;
  errors: string[];
}

export interface AuthResponse {
  user: User;
  token: string | null;
}
