-- Private CJ advertiser prospect cache. Only server-side service_role access is granted.
create table if not exists public.cj_advertiser_prospects (
  id uuid primary key default gen_random_uuid(),
  network_key text not null default 'cj' check (network_key = 'cj'),
  advertiser_id text not null,
  advertiser_name text not null default '',
  program_url text not null default '',
  account_status text not null default '',
  relationship_status text not null default 'notjoined',
  category jsonb not null default '[]'::jsonb,
  seven_day_epc numeric,
  three_month_epc numeric,
  priority_score integer not null default 0 check (priority_score between 0 and 100),
  priority_reason text not null default '',
  application_status text not null default 'discovered'
    check (application_status in ('discovered','reviewed','applied','approved','rejected','paused')),
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (network_key, advertiser_id)
);
create index if not exists cj_advertiser_prospects_priority_idx
  on public.cj_advertiser_prospects (priority_score desc, last_seen_at desc);
create index if not exists cj_advertiser_prospects_application_status_idx
  on public.cj_advertiser_prospects (application_status, priority_score desc);
alter table public.cj_advertiser_prospects enable row level security;
revoke all on public.cj_advertiser_prospects from anon, authenticated;
grant all on public.cj_advertiser_prospects to service_role;
