# Supabase migration reconciliation

## Verified Production migration history — 2026-12-21

The connected Production project reports **46 applied migrations**. The exact version/name pairs are recorded below. The active repository migration directory must contain exact version/name matches for every applied migration.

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
20261216080338  enforce_affiliate_only_product_mode
20261220071547  require_approved_advertiser_program_20261220
20261220092129  storefront_cj_feed_price
20261220193555  global_catalog_discovery_fallback
20261220204138  agent_capability_descriptions
20261221131414  enable_security_auditor_passive_daily
20261221132226  security_rls_metadata_inventory
20261221140748  security_storage_auth_metadata_inventory
20261221145319  admin_session_server_revocation
20261222113941  security_definer_function_metadata_inventory
20261222123544  security_definer_function_metadata_inventory
```

## Reconciliation and release state

- All 46 applied Production migrations are restored in the active repository migration directory with their exact remote versions and names.
- The old local-only baseline and compatibility copies remain under `supabase/migrations_archive/`; never run archived SQL.
- The former pending Consumer Psychology seed `supabase/migrations_archive/legacy-unapplied-20261214100000_add_consumer_psychology_agent.sql` remains archived because its equivalent was already applied in Production as `20261215151855_add_consumer_psychology_agent`.
- The affiliate-only product-mode constraint is applied. Product records must remain affiliate-only; merchants handle checkout and fulfilment.
- The global discovery RPC migration is applied as `20261220193555_global_catalog_discovery_fallback`. It exposes approved published product facts only and never returns affiliate or checkout URLs.
- The discovery RPC returned 38 eligible product records at the last verification. Country-specific purchase eligibility remains separate and the strict Product Quality gate is unchanged.
- `20261223180000_restore_storefront_affiliate_tracking_urls` is staged in PR #259 only; it has not been applied to Production. It restores the stored CJ tracking destination as the storefront outbound URL while keeping the merchant destination as separate market evidence. Merge/deploy remains blocked until CI passes and the migration is explicitly reviewed.
- PR #206 and PR #207 are merged. Their GitHub CI checks passed. The production deployment is still pending because the Vercel deployment API reported its daily deployment quota has been reached; do not claim the new code is live until a READY deployment and live endpoint checks pass.
- `20261220204138_agent_capability_descriptions` is applied in Production; it updates Admin descriptions/capability metadata only.
- `20261221023000_security_passive_baseline_capability` remains staged for review; it records the limited four-route read-only capability.
- `20261221145319_admin_session_server_revocation` is applied in Production; it adds private server-side admin session records so logout can revoke sessions immediately. The table has RLS enabled and no browser-role privileges.
- `20261221132226_security_rls_metadata_inventory` is applied in Production; it adds a service-role-only, read-only inventory of public-schema RLS/ACL metadata and does not read table rows or change policies.
- `20261221140748_security_storage_auth_metadata_inventory` is applied in Production; it inventories Storage bucket configuration, `storage.objects` RLS/ACL and policy metadata only. The current audit found zero buckets, RLS enabled on `storage.objects`, and no unprotected public access. It also reports the custom admin session design (30-minute HMAC cookie backed by a server-side session record with immediate logout revocation, strict/HttpOnly, production Secure, server-side revocation); it does not read Storage objects, Auth session rows, tokens or visitor data.
- `20261221131414_enable_security_auditor_passive_daily` is applied in Production and matches the live Security Auditor activation.
- `20261222113941_security_definer_function_metadata_inventory` and `20261222123544_security_definer_function_metadata_inventory` are both recorded in Production. The first deployment stored a capability label with an extra `_metadata` suffix; the second deployment corrected it to `read_only_security_definer_function_inventory`. Both versions define the same service-role-only, read-only metadata RPC; the final `agent_settings` capability value matches the worker and tests. The repository keeps both exact timestamps to preserve the remote ledger and does not attempt to delete or rewrite either history row.

## Credential vault and integrations

- The credential vault uses AES-256-GCM. Never replace its encryption key with an unrelated key or commit it to source control. Existing unreadable credentials must be replaced only through the owner-only secure Admin flow, followed by a provider connection test.
- CJ is the only connected affiliate network in current scope. Market Research must not activate or apply to other networks without owner instruction.
- The Analytics Agent now has a read-only GA4 Data API and Search Console API connector. It remains unconfigured until `GOOGLE_SERVICE_ACCOUNT_JSON` (or split service-account credentials), `GA4_PROPERTY_ID`, and `GOOGLE_SEARCH_CONSOLE_SITE_URL` are set in Vercel and the service-account email is granted Viewer/Read-only access to the GA4 property and Search Console property. Affiliate clicks must never be presented as total visitors.
- Social publishing remains disabled until official OAuth authorization and owner-approved scopes are present. Paid AI and paid advertising remain disabled unless explicitly approved.

## Access control and safety

- Storefront discovery is server-only and granted to `service_role`; public and authenticated roles must not receive execute permission.
- RLS remains enabled on private operational tables. Do not add broad policies to silence informational advisor findings.
- Product publication requires the existing approved network and advertiser programme, exact provider-issued HTTPS tracking link, trusted link verification timestamp, complete product facts, disclosure and current country-specific merchant evidence. Never weaken this gate.

## Remaining release verification

- Complete the full 17-agent code and task-output audit; fix the identified capability gaps and test every enabled handler plus every disabled-agent safety gate.
- Run all GitHub CI checks on the consolidated agent-quality release.
- When Vercel deployment quota permits, deploy the merged catalog/CEO changes and verify production homepage, discovery endpoint, country-specific purchase flow and the worker endpoint.
- Configure the GA4 and Search Console read-only connector using `docs/google-readonly-analytics-setup.md`, then verify returned sessions, channel groups, landing pages, search queries, impressions and clicks before describing Analytics as connected.
- Keep external posts, advertiser applications, legal acceptance, paid spend and other external account actions approval-gated.
