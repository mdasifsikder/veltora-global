create table if not exists public.trend_opportunities (
  id uuid primary key default gen_random_uuid(),
  trend_key text not null unique,
  trend_title text not null,
  signal_type text not null check (signal_type in ('rising_search_interest','seasonality','editorial_coverage','platform_discovery','community_demand')),
  geography text not null check (geography ~ '^[A-Z]{2,3}$'),
  observed_at timestamptz not null,
  sources jsonb not null default '[]'::jsonb check (jsonb_typeof(sources) = 'array'),
  network_key text,
  network_advertiser_id text,
  network_catalog_id text,
  network_product_id text,
  advertiser_joined boolean not null default false,
  advertiser_active boolean not null default false,
  product_id uuid references public.products(id) on delete set null,
  product_title text,
  category text,
  affiliate_url text,
  evaluation_status text not null default 'research_only'
    check (evaluation_status in ('research_only','eligible_for_catalog_draft','rejected','stale')),
  evaluation_reasons jsonb not null default '[]'::jsonb check (jsonb_typeof(evaluation_reasons) = 'array'),
  may_publish boolean not null default false check (may_publish = false),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists trend_opportunities_status_observed_idx
  on public.trend_opportunities (evaluation_status, observed_at desc);
create index if not exists trend_opportunities_network_product_idx
  on public.trend_opportunities (network_key, network_advertiser_id, network_product_id);

alter table public.trend_opportunities enable row level security;
revoke all on public.trend_opportunities from anon, authenticated;
grant all on public.trend_opportunities to service_role;

comment on table public.trend_opportunities is
  'Private evidence-backed trend research backlog. Never a storefront catalog; publication requires the separate product quality gate.';
