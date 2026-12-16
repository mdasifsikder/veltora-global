# Supabase migration reconciliation

## Verified Production migration history — 2026-12-16

The connected Production project reports **35 applied migrations**. The exact version/name pairs and SQL statements were retrieved read-only from `supabase_migrations.schema_migrations`. The active migration directory must contain exact version/name matches for every applied migration.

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
20261214150230  add_verified_catalog_keyset_pagination
20261214161734  catalog_stock_tracking_and_dynamic_categories
20261214162500  catalog_keyset_ordering_index
20261214173913  20261215100000_catalog_ingestion_agent
20261214200858  20261215040000_affiliate_credential_key_vault
20261215115900  catalog_keyset_paging_and_stock_gate
20261215132542  20261215140000_product_quality_agent
20261215151855  add_consumer_psychology_agent
20261216075738  route_agent_worker_to_vercel
```

## Reconciliation and safety

- All 35 applied migrations are represented in the active repository migration directory using their exact remote version and name.
- SQL for migrations added during this reconciliation was recovered from the stored Production migration statements, not reconstructed from assumptions.
- The old local-only baseline and compatibility copies remain under `supabase/migrations_archive/`; never run archived SQL.
- The former pending Consumer Psychology seed `supabase/migrations_archive/legacy-unapplied-20261214100000_add_consumer_psychology_agent.sql` is archived because the equivalent seed was already applied in Production as `20261215151855_add_consumer_psychology_agent`.
- One reviewed migration remains pending: `20261214120000_enforce_affiliate_only_product_mode.sql`. Production data was previously audited as 53 affiliate-mode rows, 0 dropshipping-mode rows, and 0 NULL mode rows. Do not apply the pending constraint until the exact release code is reviewed and the release rollout is authorized.
- The worker scheduler migration `20261216075738_route_agent_worker_to_vercel.sql` has been applied and verified in Production. One reviewed migration remains pending: `20261214120000_enforce_affiliate_only_product_mode.sql`; do not apply it until the release code is approved. Do not run further migrations or deploy Production without the owner's explicit approval.

## Affiliate-only catalog audit

Production contains 53 total rows, 53 affiliate mode, 0 dropshipping mode, 0 NULL mode, and 0 published products. Product-market availability, affiliate partner, click and conversion tables were previously read-only audited. No product has been made public by this reconciliation. Products must remain unpublished until a real approved affiliate relationship, independently verified tracking URL, current merchant evidence, country eligibility, currency and availability are recorded.

## Credential vault

The credential vault uses AES-256-GCM. A new encryption key was generated and stored inside Supabase Vault by the applied `20261214200858` migration. Never replace it with an unrelated key or commit it to source control. Existing unreadable credentials must be explicitly replaced through the owner-only secure Admin flow, then the provider connection test must pass.

## Access control

The storefront RPC functions are server-only and granted to `service_role`; public and authenticated roles must not receive execute permission. RLS is enabled on private operational tables. Tables intentionally lacking user-facing policies remain inaccessible to anon/authenticated roles; do not add broad policies to silence informational advisor findings.

## Release verification still required

- Run all GitHub CI checks on the consolidated release branch.
- Reach and test the exact branch Preview, including the storefront, Admin sign-in, protected APIs and country-specific catalog pagination.
- Verify the Supabase scheduled worker after the next Vercel Production deployment, then complete credential vault recovery and approved CJ publisher/advertiser setup.
- Keep paid AI disabled and ads disabled until the relevant provider accounts and IDs are approved.
- Keep products unpublished until real market and tracking evidence is present.
- Publish only after the owner explicitly approves the exact tested release.
