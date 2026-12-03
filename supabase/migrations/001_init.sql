-- LeadHunter AI — Supabase / PostgreSQL initial schema
-- Run in the Supabase SQL editor, or: supabase db push
--
-- The FastAPI backend can connect with the Postgres connection string and
-- bypasses RLS. These policies protect direct Supabase client access and
-- enforce per-user isolation when the anon key is used.

create extension if not exists pgcrypto;

-- ── updated_at helper ──────────────────────────────────────────────────────
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ── users (mirror of auth.users profile data used by the backend) ──────────
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  password_hash text,
  full_name text,
  auth_provider text not null default 'local',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_settings (
  user_id uuid primary key references public.users(id) on delete cascade,
  openai_model text,
  default_country_code text,
  default_language text not null default 'en',
  outreach_tone text not null default 'professional',
  results_per_page integer not null default 25,
  google_places_enabled boolean not null default false,
  google_places_acknowledged boolean not null default false,
  verify_by_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ── businesses (shared, public business records) ───────────────────────────
create table if not exists public.businesses (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  provider_place_id text not null,
  dedupe_key text,
  name text not null,
  category text,
  category_key text,
  country_code text,
  country text,
  state text,
  city text,
  address text,
  phone text,
  phone_e164 text,
  website text,
  website_source text,
  google_maps_url text,
  rating double precision,
  review_count integer,
  opening_hours text,
  business_status text,
  lat double precision,
  lng double precision,
  source_attribution text,
  raw_tags jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_business_provider_place unique (provider, provider_place_id)
);

create index if not exists ix_businesses_name on public.businesses (name);
create index if not exists ix_businesses_country_city on public.businesses (country_code, city);
create index if not exists ix_businesses_dedupe on public.businesses (dedupe_key);
create index if not exists ix_businesses_geo on public.businesses (lat, lng);

-- ── searches ───────────────────────────────────────────────────────────────
create table if not exists public.searches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  mode text not null check (mode in ('country', 'city', 'multi_city')),
  provider text not null default 'overpass',
  country_code text,
  country text,
  state text,
  city text,
  cities_json text,
  category text,
  keyword text,
  filters_json text,
  verify_websites boolean not null default false,
  status text not null default 'queued',
  progress integer not null default 0,
  total_locations integer not null default 0,
  completed_locations integer not null default 0,
  total_found integer not null default 0,
  new_found integer not null default 0,
  duplicate_found integer not null default 0,
  no_website_found integer not null default 0,
  error text,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ix_searches_user_created on public.searches (user_id, created_at desc);
create index if not exists ix_searches_status on public.searches (status);

create table if not exists public.search_locations (
  id uuid primary key default gen_random_uuid(),
  search_id uuid not null references public.searches(id) on delete cascade,
  name text not null,
  country_code text,
  state text,
  lat double precision,
  lng double precision,
  radius_km double precision,
  status text not null default 'pending',
  found_count integer not null default 0,
  new_count integer not null default 0,
  error text,
  started_at timestamptz,
  completed_at timestamptz
);

create index if not exists ix_search_locations_search on public.search_locations (search_id);

create table if not exists public.search_results (
  id uuid primary key default gen_random_uuid(),
  search_id uuid not null references public.searches(id) on delete cascade,
  business_id uuid not null references public.businesses(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint uq_search_result unique (search_id, business_id)
);

create index if not exists ix_search_results_search on public.search_results (search_id);
create index if not exists ix_search_results_business on public.search_results (business_id);

-- ── leads (per-user CRM record) ────────────────────────────────────────────
create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  business_id uuid not null references public.businesses(id) on delete cascade,
  status text not null default 'new'
    check (status in ('new', 'contacted', 'interested', 'not_interested', 'converted', 'follow_up')),
  saved boolean not null default false,
  website_status text not null default 'UNKNOWN'
    check (website_status in ('NO_WEBSITE_LISTED','WEBSITE_FOUND','POSSIBLE_WEBSITE','WEBSITE_INACCESSIBLE','UNKNOWN')),
  website_confidence text,
  website_note text,
  lead_score integer,
  lead_category text,
  score_reasons text,
  score_breakdown text,
  last_contacted_at timestamptz,
  converted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_lead_user_business unique (user_id, business_id)
);

create index if not exists ix_leads_user_status on public.leads (user_id, status);
create index if not exists ix_leads_user_website on public.leads (user_id, website_status);
create index if not exists ix_leads_user_score on public.leads (user_id, lead_score desc);
create index if not exists ix_leads_business on public.leads (business_id);

-- ── saved searches ─────────────────────────────────────────────────────────
create table if not exists public.saved_searches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  name text not null,
  params_json text not null,
  created_at timestamptz not null default now()
);

create index if not exists ix_saved_searches_user on public.saved_searches (user_id);

-- ── outreach ───────────────────────────────────────────────────────────────
create table if not exists public.outreach_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  lead_id uuid not null references public.leads(id) on delete cascade,
  channel text not null check (channel in ('whatsapp', 'call', 'email', 'sms')),
  template text,
  message text,
  status text not null default 'sent_manual',
  notes text,
  contacted_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists ix_outreach_lead on public.outreach_history (lead_id, contacted_at desc);
create index if not exists ix_outreach_user on public.outreach_history (user_id, contacted_at desc);

create table if not exists public.followups (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  lead_id uuid not null references public.leads(id) on delete cascade,
  due_at timestamptz not null,
  status text not null default 'pending' check (status in ('pending', 'done', 'cancelled')),
  note text,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists ix_followups_user_due on public.followups (user_id, due_at);
create index if not exists ix_followups_lead on public.followups (lead_id);

create table if not exists public.lead_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  lead_id uuid not null references public.leads(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);

create index if not exists ix_notes_lead on public.lead_notes (lead_id, created_at desc);

-- ── verification / AI ──────────────────────────────────────────────────────
create table if not exists public.website_verifications (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  url text,
  source text not null,
  status_code integer,
  result text not null,
  notes text,
  confidence text not null,
  checked_at timestamptz not null default now()
);

create index if not exists ix_verifications_business on public.website_verifications (business_id, checked_at desc);

create table if not exists public.ai_generations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  lead_id uuid references public.leads(id) on delete set null,
  module text not null,
  model text not null,
  prompt_hash text not null,
  input_summary text,
  output_json text not null,
  created_at timestamptz not null default now()
);

create index if not exists ix_ai_gen_user on public.ai_generations (user_id, created_at desc);
create index if not exists ix_ai_gen_hash on public.ai_generations (prompt_hash);

create table if not exists public.ai_usage_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  module text not null,
  model text not null,
  prompt_tokens integer not null default 0,
  completion_tokens integer not null default 0,
  total_tokens integer not null default 0,
  success boolean not null default true,
  error text,
  created_at timestamptz not null default now()
);

create index if not exists ix_ai_usage_user on public.ai_usage_logs (user_id, created_at desc);

-- ── updated_at triggers ────────────────────────────────────────────────────
drop trigger if exists trg_users_updated on public.users;
create trigger trg_users_updated before update on public.users
for each row execute function public.set_updated_at();

drop trigger if exists trg_user_settings_updated on public.user_settings;
create trigger trg_user_settings_updated before update on public.user_settings
for each row execute function public.set_updated_at();

drop trigger if exists trg_businesses_updated on public.businesses;
create trigger trg_businesses_updated before update on public.businesses
for each row execute function public.set_updated_at();

drop trigger if exists trg_leads_updated on public.leads;
create trigger trg_leads_updated before update on public.leads
for each row execute function public.set_updated_at();

drop trigger if exists trg_searches_updated on public.searches;
create trigger trg_searches_updated before update on public.searches
for each row execute function public.set_updated_at();

-- ── Row Level Security ─────────────────────────────────────────────────────
alter table public.users enable row level security;
alter table public.user_settings enable row level security;
alter table public.businesses enable row level security;
alter table public.searches enable row level security;
alter table public.search_locations enable row level security;
alter table public.search_results enable row level security;
alter table public.leads enable row level security;
alter table public.saved_searches enable row level security;
alter table public.outreach_history enable row level security;
alter table public.followups enable row level security;
alter table public.lead_notes enable row level security;
alter table public.website_verifications enable row level security;
alter table public.ai_generations enable row level security;
alter table public.ai_usage_logs enable row level security;

-- users: only your own profile
drop policy if exists users_own on public.users;
create policy users_own on public.users
  for all using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists user_settings_own on public.user_settings;
create policy user_settings_own on public.user_settings
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- businesses are public business records; authenticated users may read them.
drop policy if exists businesses_read on public.businesses;
create policy businesses_read on public.businesses
  for select using (auth.role() = 'authenticated');

drop policy if exists leads_own on public.leads;
create policy leads_own on public.leads
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists searches_own on public.searches;
create policy searches_own on public.searches
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists search_locations_own on public.search_locations;
create policy search_locations_own on public.search_locations
  for all using (
    exists (select 1 from public.searches s where s.id = search_id and s.user_id = auth.uid())
  ) with check (
    exists (select 1 from public.searches s where s.id = search_id and s.user_id = auth.uid())
  );

drop policy if exists search_results_own on public.search_results;
create policy search_results_own on public.search_results
  for all using (
    exists (select 1 from public.searches s where s.id = search_id and s.user_id = auth.uid())
  ) with check (
    exists (select 1 from public.searches s where s.id = search_id and s.user_id = auth.uid())
  );

drop policy if exists saved_searches_own on public.saved_searches;
create policy saved_searches_own on public.saved_searches
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists outreach_own on public.outreach_history;
create policy outreach_own on public.outreach_history
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists followups_own on public.followups;
create policy followups_own on public.followups
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists notes_own on public.lead_notes;
create policy notes_own on public.lead_notes
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists verifications_own on public.website_verifications;
create policy verifications_own on public.website_verifications
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists ai_generations_own on public.ai_generations;
create policy ai_generations_own on public.ai_generations
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists ai_usage_own on public.ai_usage_logs;
create policy ai_usage_own on public.ai_usage_logs
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
