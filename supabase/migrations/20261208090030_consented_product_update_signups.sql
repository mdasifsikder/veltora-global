create table if not exists public.marketing_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  email_normalized text not null unique,
  status text not null default 'pending_confirmation'
    check (status in ('pending_confirmation','active','unsubscribed')),
  consent_given boolean not null default true check (consent_given = true),
  consent_at timestamptz not null default now(),
  consent_source text not null default 'website_footer',
  consent_version text not null default '2026-12-08',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.marketing_subscribers enable row level security;
revoke all on table public.marketing_subscribers from anon, authenticated, public;
grant select, insert, update on table public.marketing_subscribers to service_role;

create index if not exists marketing_subscribers_status_created_idx
  on public.marketing_subscribers(status, created_at desc);

comment on table public.marketing_subscribers is
  'Consent-based product update signups. Pending confirmation until an email delivery and double-opt-in flow is configured.';
