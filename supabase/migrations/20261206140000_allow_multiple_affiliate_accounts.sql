-- Allow an owner to register multiple publisher accounts under the same affiliate network.
-- The account UUID remains the stable identifier; network_key is a reusable provider/type key.
alter table public.affiliate_network_accounts
  drop constraint if exists affiliate_network_accounts_network_key_key;

create index if not exists affiliate_network_accounts_network_key_idx
  on public.affiliate_network_accounts (network_key);
