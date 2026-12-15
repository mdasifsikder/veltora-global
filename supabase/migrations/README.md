# Supabase migration reconciliation

## Live inventory audit — 2026-12-15

The connected Supabase project `rchzdbjrzgqydlhiyywr` reports **34 applied migrations**. This inventory was retrieved directly from the project's migration-history API and compared against both repository directories on `release/netlify-readiness-candidate`.

Repository inventory at audit time:
- Active `supabase/migrations/`: 30 SQL migrations (plus README).
- Archived `supabase/migrations_archive/`: 29 SQL migrations (plus README).
- Live applied history: 34 migrations.

### Filename reconciliation result

| Result | Count | Meaning |
|---|---:|---|
| Live version/name has a same-named active file | 24 | Filename aligns; this alone does **not** prove the file bytes equal the SQL originally applied. |
| Active file has a different timestamp/name but same migration purpose | 5 | Candidate mapping only; not yet verified as the exact applied SQL. |
| No matching active or archived filename candidate | 5 | Original SQL must be recovered from Git history/backups or another authoritative source. |

The five active renamed candidates are:
- Live `20261212134512_restrict_storefront_rpc_to_service_role` → active file `20261212120000_restrict_storefront_rpc_to_service_role.sql`.
- Live `20261214173913_20261215100000_catalog_ingestion_agent` → active file `20261214173913_catalog_ingestion_agent.sql`.
- Live `20261214200858_20261215040000_affiliate_credential_key_vault` → active file `20261215040000_affiliate_credential_key_vault.sql`.
- Live `20261215132542_20261215140000_product_quality_agent` → active file `20261215140000_product_quality_agent.sql`.
- Live `20261215151855_add_consumer_psychology_agent` → active file `20261214100000_add_consumer_psychology_agent.sql`.

The five live migrations with no matching active or archived filename candidate are:
- `20261212135616_restore_public_verified_storefront_rpc_compatibility`
- `20261213100851_resecure_storefront_rpc_server_only_20261213`
- `20261214150230_add_verified_catalog_keyset_pagination`
- `20261214161734_catalog_stock_tracking_and_dynamic_categories`
- `20261214162500_catalog_keyset_ordering_index`

There are also archived files whose migration purpose matches a live migration but whose timestamp differs. Archived SQL is historical evidence only and must not be executed or moved back into the active directory.

## Important safety conclusion

**Do not run `supabase db push`, replay migrations, rename migration files, or edit remote migration history to force alignment.** The migration-history API returns version/name metadata, not the SQL bytes or a checksum of the SQL that was applied. A matching filename or purpose is therefore insufficient proof of exact SQL identity.

## Recovery plan

1. Recover the exact five unmatched SQL sources from Git commit/tree history, CI artifacts, trusted backups, or Supabase migration deployment records.
2. For the five renamed candidates and the 24 same-named files, compare the recovered applied SQL against the repository SQL; record hashes and provenance.
3. Confirm whether archived variants were superseded, and identify which exact version was applied when multiple historical variants exist.
4. Produce a complete 34-row manifest with source path, source commit, content hash, and verification status.
5. Only after every row is verified, expand migration-integrity tests and approve any CLI workflow. No production schema or migration-history mutation is part of this audit.

## Preserved release safeguards

- Products remain drafts unless independently verified for an approved affiliate relationship, provider-issued tracking link, and current country-specific availability evidence.
- No customer merchant checkout or payment collection is enabled by this project.
- The legacy orders endpoint remains disabled.
- The existing production schema and data must be preserved.
