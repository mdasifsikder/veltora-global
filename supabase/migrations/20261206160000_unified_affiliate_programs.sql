-- Unify direct brand programs and network-mediated merchant programs in one registry.
alter table public.affiliate_partners
  add column if not exists source_type text not null default 'direct',
  add column if not exists network_account_id uuid references public.affiliate_network_accounts(id) on delete set null,
  add column if not exists program_status text not null default 'not_applied';

update public.affiliate_partners
set program_status = case when active then 'approved' else 'not_applied' end
where program_status = 'not_applied';

alter table public.affiliate_partners
  add constraint affiliate_partners_source_type_check
    check (source_type in ('direct','network')),
  add constraint affiliate_partners_program_status_check
    check (program_status in ('not_applied','applied','approved','rejected','paused')),
  add constraint affiliate_partners_network_source_check
    check ((source_type = 'direct' and network_account_id is null) or source_type = 'network');

create index if not exists affiliate_partners_source_type_idx
  on public.affiliate_partners(source_type, program_status);
create index if not exists affiliate_partners_network_account_idx
  on public.affiliate_partners(network_account_id);
