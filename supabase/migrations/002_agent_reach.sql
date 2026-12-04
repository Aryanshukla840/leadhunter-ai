-- Agent-Reach research workspace (separate from main CRM discovery tables)
-- Stores jobs, discovered leads, evidence sources, research history, and job logs.

create table if not exists public.agent_reach_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  engine text not null default 'agent_reach',
  status text not null default 'queued',
  country_code text,
  country text,
  state text,
  city text,
  category text,
  keyword text,
  scope text not null default 'local',
  num_queries integer not null default 3,
  queries_executed integer not null default 0,
  queries_failed integer not null default 0,
  leads_found integer not null default 0,
  leads_new integer not null default 0,
  progress integer not null default 0,
  error text,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ix_agent_reach_jobs_user_created on public.agent_reach_jobs (user_id, created_at desc);
create index if not exists ix_agent_reach_jobs_status on public.agent_reach_jobs (status);

create table if not exists public.agent_reach_leads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  job_id uuid not null references public.agent_reach_jobs(id) on delete cascade,
  business_key text,
  business_name text not null,
  category text,
  category_key text,
  country_code text,
  country text,
  state text,
  city text,
  address text,
  phone text,
  phone_e164 text,
  email text,
  official_website text,
  public_business_profile text,
  website_status text not null default 'UNKNOWN',
  website_confidence text,
  website_note text,
  discovery_source text,
  source_url text,
  source_evidence text,
  confidence_score double precision,
  lead_score integer,
  discovery_date timestamptz,
  verification_date timestamptz,
  crm_transfer_status text not null default 'pending',
  transfer_recorded_at timestamptz,
  transfer_error text,
  crm_lead_id uuid,
  crm_business_id uuid,
  provider_metadata text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ix_agent_reach_leads_user_created on public.agent_reach_leads (user_id, created_at desc);
create index if not exists ix_agent_reach_leads_job on public.agent_reach_leads (job_id);
create index if not exists ix_agent_reach_leads_business_key on public.agent_reach_leads (user_id, business_key);
create index if not exists ix_agent_reach_leads_transfer on public.agent_reach_leads (user_id, crm_transfer_status);

create table if not exists public.agent_reach_sources (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  lead_id uuid references public.agent_reach_leads(id) on delete cascade,
  job_id uuid references public.agent_reach_jobs(id) on delete cascade,
  source_url text not null,
  source_type text not null,
  title text,
  snippet text,
  evidence_json text,
  fetched_at timestamptz
);

create index if not exists ix_agent_reach_sources_user on public.agent_reach_sources (user_id);
create index if not exists ix_agent_reach_sources_job on public.agent_reach_sources (job_id);
create index if not exists ix_agent_reach_sources_lead on public.agent_reach_sources (lead_id);

create table if not exists public.agent_reach_research_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  lead_id uuid references public.agent_reach_leads(id) on delete cascade,
  job_id uuid references public.agent_reach_jobs(id) on delete cascade,
  action text not null,
  query text,
  channel text,
  backend text,
  status text not null,
  result_summary text,
  error text,
  created_at timestamptz not null default now()
);

create index if not exists ix_agent_reach_history_user on public.agent_reach_research_history (user_id, created_at desc);
create index if not exists ix_agent_reach_history_job on public.agent_reach_research_history (job_id);

create table if not exists public.agent_reach_job_logs (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.agent_reach_jobs(id) on delete cascade,
  level text not null default 'info',
  message text not null,
  metadata text,
  created_at timestamptz not null default now()
);

create index if not exists ix_agent_reach_job_logs_job on public.agent_reach_job_logs (job_id, created_at desc);

-- updated_at triggers
drop trigger if exists trg_agent_reach_jobs_updated on public.agent_reach_jobs;
create trigger trg_agent_reach_jobs_updated before update on public.agent_reach_jobs
for each row execute function public.set_updated_at();

drop trigger if exists trg_agent_reach_leads_updated on public.agent_reach_leads;
create trigger trg_agent_reach_leads_updated before update on public.agent_reach_leads
for each row execute function public.set_updated_at();

-- RLS
alter table public.agent_reach_jobs enable row level security;
alter table public.agent_reach_leads enable row level security;
alter table public.agent_reach_sources enable row level security;
alter table public.agent_reach_research_history enable row level security;
alter table public.agent_reach_job_logs enable row level security;

drop policy if exists agent_reach_jobs_own on public.agent_reach_jobs;
create policy agent_reach_jobs_own on public.agent_reach_jobs
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists agent_reach_leads_own on public.agent_reach_leads;
create policy agent_reach_leads_own on public.agent_reach_leads
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists agent_reach_sources_own on public.agent_reach_sources;
create policy agent_reach_sources_own on public.agent_reach_sources
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists agent_reach_history_own on public.agent_reach_research_history;
create policy agent_reach_history_own on public.agent_reach_research_history
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists agent_reach_job_logs_own on public.agent_reach_job_logs;
create policy agent_reach_job_logs_own on public.agent_reach_job_logs
  for all using (
    exists (select 1 from public.agent_reach_jobs j where j.id = job_id and j.user_id = auth.uid())
  ) with check (
    exists (select 1 from public.agent_reach_jobs j where j.id = job_id and j.user_id = auth.uid())
  );
