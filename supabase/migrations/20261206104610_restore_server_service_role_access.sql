-- Restore backend-only CRUD access for the authenticated Admin API.
-- Keep anon/authenticated revoked; service_role is used only by server-side adminDb().
grant select, insert, update, delete on table public.affiliate_network_accounts to service_role;
grant select, insert, update, delete on table public.affiliate_network_credentials to service_role;
