create table if not exists public.affiliate_network_accounts (
  id uuid primary key default gen_random_uuid(),
  network_key text not null unique,
  display_name text not null,
  signup_url text not null,
  dashboard_url text not null,
  publisher_id text not null default '',
  account_email text not null default '',
  status text not null default 'not_connected'
    check (status in ('not_connected','applied','approved','rejected','paused')),
  enabled boolean not null default false,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint affiliate_network_key_format check (network_key ~ '^[a-z0-9][a-z0-9_-]{1,63}$'),
  constraint affiliate_network_signup_https check (signup_url ~ '^https://'),
  constraint affiliate_network_dashboard_https check (dashboard_url ~ '^https://')
);

create index if not exists affiliate_network_accounts_status_idx
  on public.affiliate_network_accounts (status, enabled);

alter table public.affiliate_network_accounts enable row level security;
revoke all on public.affiliate_network_accounts from anon, authenticated;

insert into public.affiliate_network_accounts
  (network_key, display_name, signup_url, dashboard_url)
values
  ('awin','Awin','https://ui.awin.com/publisher-signup/en/awin/','https://ui.awin.com/'),
  ('cj','CJ Affiliate','https://signup.cj.com/member/signup/publisher/#/','https://members.cj.com/'),
  ('impact','impact.com','https://app.impact.com/signup/none/create-new-mediapartner-account-flow.ihtml','https://app.impact.com/'),
  ('amazon_associates','Amazon Associates','https://affiliate-program.amazon.com/','https://affiliate-program.amazon.com/'),
  ('ebay_partner_network','eBay Partner Network','https://partnernetwork.ebay.com/','https://partnernetwork.ebay.com/'),
  ('rakuten_advertising','Rakuten Advertising','https://rakutenadvertising.com/','https://pubhelp.rakutenadvertising.com/')
on conflict (network_key) do nothing;