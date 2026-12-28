-- Persist one consolidated, evidence-backed business intelligence snapshot per day.
create table if not exists public.business_intelligence_snapshots (
  id bigint generated always as identity primary key,
  snapshot_key date not null unique,
  period_start timestamptz not null,
  period_end timestamptz not null,
  metrics jsonb not null default '{}'::jsonb,
  insights jsonb not null default '[]'::jsonb,
  recommendations jsonb not null default '[]'::jsonb,
  source_status jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint business_intelligence_json_arrays check (
    jsonb_typeof(insights) = 'array' and jsonb_typeof(recommendations) = 'array'
  )
);
create index if not exists business_intelligence_snapshots_created_idx
  on public.business_intelligence_snapshots (created_at desc);
alter table public.business_intelligence_snapshots enable row level security;
revoke all on table public.business_intelligence_snapshots from public, anon, authenticated;
grant all on table public.business_intelligence_snapshots to service_role;

insert into public.agent_settings (id,display_name,enabled,integration_status,description,capabilities)
values (
 'business-intelligence-agent',
 'Business Intelligence & Strategy Assistant',
 true,
 'ready',
 'Builds a daily evidence-based business snapshot from catalog, affiliate relationships, clicks, commissions, market research, agent operations and task outcomes. Stores deduplicated history, identifies bottlenecks and prioritizes practical actions. Read-only analysis; no spending, applications, publishing or product mutations.',
 '["daily_business_snapshot","historical_business_metrics","affiliate_revenue_funnel_analysis","catalog_and_partner_concentration_analysis","market_opportunity_analysis","agent_operations_analysis","prioritized_business_recommendations"]'::jsonb
)
on conflict (id) do update set
 display_name=excluded.display_name,
 enabled=true,
 integration_status='ready',
 description=excluded.description,
 capabilities=excluded.capabilities,
 updated_at=now();
