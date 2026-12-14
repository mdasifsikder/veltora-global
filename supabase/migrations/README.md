# Supabase migration reconciliation

## Verified Production migration history — 2026-12-14

The connected Production project reports **26 applied migrations**. Their exact version/name pairs were read from `supabase_migrations.schema_migrations`, and their stored SQL statements were retrieved for the three previously mismatched entries. The active migration directory now contains exact filename matches for all 26 applied versions plus only the three reviewed pending migrations.

```text
20261204161747  secure_affiliate_platform
20261204161753  limit_public_product_columns
20261204161756  affiliate_conversion_ledger
20261204183740  merchant_embedded_checkout
20261204200417  index_affiliate_foreign_keys
20261204201633  marketing_autopilot
20261204204714  multi_affiliate_network_accounts
20261204204718  affiliate_credentials_vault
20261205174745  allow_multiple_affiliate_accounts
20261206045504  unified_affiliate_programs
20261206104610  restore_server_service_role_access
20261208060945  cj_advertiser_prospects
20261208063648  allow_signed_cj_commission_corrections
20261208063932  add_cj_payout_status_to_commission_ledger
20261208070107  agent_approval_inbox
20261208070937  agent_retry_policy
20261208073617  admin_login_rate_limit
20261208073635  admin_login_gate_rpc
20261208090030  consented_product_update_signups
20261208132142  product_market_availability
20261208132431  hide_generic_affiliate_destinations
20261208132653  restore_affiliate_url_until_market_release
20261210071933  require_verified_tracking_links
20261212134512  restrict_storefront_rpc_to_service_role
20261212135616  restore_public_verified_storefront_rpc_compatibility
20261213100851  resecure_storefront_rpc_server_only_20261213
```

## Exact reconciliation

- The three remote versions `20261212134512`, `20261212135616`, and `20261213100851` are now represented by active migration files using their exact Production version and name.
- Their SQL was recovered directly from the Production migration history; it was not reconstructed from assumptions.
- The two former local-only filenames `20261212120000_...` and `20261213150000_...` were moved to `supabase/migrations_archive/` as explicitly non-runnable historical copies. They were removed from the active migration directory so the CLI cannot mistake them for unapplied migrations.
- `20261204161746_initial_schema_baseline.sql` is a repository-only reconstruction baseline for pre-history schema objects. Because its version is not present in Production history, it has been moved to `supabase/migrations_archive/` so the Supabase CLI cannot mistake it for an unapplied Production migration. It is not part of the active migration sequence and must never be run against Production or an existing database.
- Two migrations are pending and intentionally not applied to Production:
  - `20261214100000_add_consumer_psychology_agent.sql` — seeds the draft-only specialist from PR #145.
  - `20261214120000_enforce_affiliate_only_product_mode.sql` — sets the database default to affiliate, makes mode non-null, and rejects non-affiliate mode values.
  - `20261214140000_expose_admin_login_rpc_safely.sql` — adds a public PostgREST wrapper for the admin login gate. The underlying table and function remain private; only `service_role` can execute the wrapper.

## Admin login RPC boundary

The rate-limit storage table and implementation function remain in the private schema. The application calls a public wrapper through the service-role client because the private schema is not exposed through the Supabase Data API. The wrapper uses `SECURITY DEFINER` with a fixed `search_path`; EXECUTE is revoked from `PUBLIC`, `anon`, and `authenticated`, and granted only to `service_role`. Do not expose the private schema or grant browser roles access to the rate-limit table.

## Affiliate-only catalog audit

A data-only update changed all 53 existing product rows from legacy dropshipping mode to `affiliate`. A subsequent verification query confirmed: 53 total rows, 53 affiliate mode, 0 dropshipping mode, 0 NULL mode, 0 published products, and 0 verified tracking links. This was a data correction, not a schema migration.

The pending `20261214120000` migration codifies the affiliate-only rule at the database level. The owner-save and both CJ import code paths on this branch also explicitly write `mode = 'affiliate'`; all CJ imports remain unpublished drafts. Do not publish products until the trusted tracking-link and country-specific availability evidence gates pass.

## Storefront RPC security and release order

Both public product and search API routes use server-only `adminDb()` and the Supabase service role. Production currently runs an older published application commit, while the RPC permission boundary is service-role-only. Do not grant the RPC back to `anon` or `authenticated` to mask the stale Production application. Release the server-side application fix before relying on the updated storefront API.

## Security audit note

The Supabase security advisor reports informational `rls_enabled_no_policy` findings for tables with RLS enabled and no row policies. A direct privilege audit covered all 18 public/private tables: RLS is enabled on all 18, and none grants SELECT, INSERT, UPDATE or DELETE to `anon` or `authenticated`. Keep these objects server-only unless a reviewed access model explicitly requires otherwise. Do not add blanket public grants or policies just to silence informational findings.

## Legacy migration archive

Files under `supabase/migrations_archive/` are historical reference only and are not active migrations. Do not run archived SQL.

## Future changes and Production gate

Create every genuinely new migration with `supabase migration new <descriptive_name>`. Never edit a migration that has already been applied. Before any database release, compare `supabase migration list --remote`, inspect exact SQL and schema differences, verify the target environment and rollout order, then apply only the two reviewed pending migrations. Do not run migrations or deploy Production until the coordinated Preview, Admin, API, and affiliate publication checks pass.
