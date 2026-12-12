create table if not exists public.affiliate_network_credentials (
  id uuid primary key default gen_random_uuid(),
  network_account_id uuid not null unique references public.affiliate_network_accounts(id) on delete cascade,
  encrypted_payload text not null,
  encryption_version integer not null default 1,
  connection_status text not null default 'configured'
    check (connection_status in ('configured','not_tested','connected','error','revoked')),
  last_tested_at timestamptz,
  last_error text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists affiliate_network_credentials_status_idx
  on public.affiliate_network_credentials(connection_status);
alter table public.affiliate_network_credentials enable row level security;
revoke all on public.affiliate_network_credentials from anon, authenticated;
