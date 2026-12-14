# Supabase migration reconciliation

## Current production history (read-only audit: 2026-12-14)

The connected Production project reports **26 applied migrations**. The exact versions returned by Supabase are:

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

## Known local/remote drift — do not apply migrations yet

The first 23 remote versions above match the active repository migration filenames. The three later remote records do **not** currently match the active directory:

- Remote `20261212134512_restrict_storefront_rpc_to_service_role` corresponds by name and SQL intent to local `20261212120000_restrict_storefront_rpc_to_service_role.sql`; the timestamp differs.
- Remote `20261212135616_restore_public_verified_storefront_rpc_compatibility` has no matching active migration file. Its exact SQL has not been recovered in this audit.
- Remote `20261213100851_resecure_storefront_rpc_server_only_20261213` corresponds by name and SQL intent to local `20261213150000_resecure_storefront_rpc_after_compatibility_restore.sql`; the timestamp differs.
- `20261214100000_add_consumer_psychology_agent.sql` is a new pending migration from PR #145 and is **not** in the live Production history.

Do not rename, replay, delete, or mark any of these migrations as applied based only on similar names or SQL intent. Do not apply the pending PR #145 migration until the missing compatibility migration and the exact remote/local history have been reconciled. No schema migration was applied during this audit. A separate data-only update changed all 53 existing unpublished product rows from `mode = 'dropshipping'` to `mode = 'affiliate'`; a verification query confirmed 53 affiliate-mode rows and zero published products. The Production column default is still `'dropshipping'` and must be changed in a new, reconciled migration before relying on database defaults. The application changes on the audit branch explicitly set `mode = 'affiliate'` for owner saves and both CJ import paths.

## Baseline and rollout

- `20261204161746_initial_schema_baseline.sql` is a repository-only baseline for pre-history schema objects. Its version is not present in the live migration history. It must not be replayed against Production as part of this reconciliation.
- The baseline uses idempotent creation patterns for the pre-existing UUID-based schema; it is retained to make a reconstructed local database usable.
- The server-only storefront implementation is already present on `main`: both public product/search API routes use the server-only `adminDb()` client. The Production storefront API remains on an older published commit, so the code release must be coordinated with the already-applied server-only RPC permission boundary. Do not reopen the RPC to `anon` or `authenticated`.

## Security audit note

The Supabase security advisor currently reports informational `rls_enabled_no_policy` findings for tables with RLS enabled and no row policies. A direct privilege audit covered all 18 public/private tables and views: RLS is enabled on all 18, and none grants SELECT, INSERT, UPDATE or DELETE to `anon` or `authenticated`. Keep these objects server-only unless a reviewed access model explicitly requires otherwise. Do not add blanket public grants or policies just to silence the informational advisor.

## Legacy migration archive

Files under `supabase/migrations_archive/` are historical reference only and are not active migrations. Do not run archived SQL.

## Future changes

Create every genuinely new migration with `supabase migration new <descriptive_name>`. Never edit a migration that has already been applied. Before a database release, compare `supabase migration list --remote`, inspect exact SQL and schema differences, verify the target environment and rollout order, then apply only the reconciled pending migration.
