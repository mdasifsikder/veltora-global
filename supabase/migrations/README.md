# Supabase migration reconciliation

## Production inventory — 2026-12-15

The connected Supabase project `rchzdbjrzgqydlhiyywr` reports **34 applied migrations** in `supabase_migrations.schema_migrations`. The exact version/name pairs and stored SQL statements were read directly from that table.

The active migration directory now contains an exact version/name filename for each of the 34 applied Production migrations. The five previously unmatched SQL sources were recovered directly from the Production migration-history records and restored as active files. No SQL was reconstructed from assumptions.

## Five recovered Production migrations

These exact applied SQL sources were restored from `supabase_migrations.schema_migrations`:

| Production version | Production migration name | Active file |
|---|---|---|
| `20261212135616` | `restore_public_verified_storefront_rpc_compatibility` | `20261212135616_restore_public_verified_storefront_rpc_compatibility.sql` |
| `20261213100851` | `resecure_storefront_rpc_server_only_20261213` | `20261213100851_resecure_storefront_rpc_server_only_20261213.sql` |
| `20261214150230` | `add_verified_catalog_keyset_pagination` | `20261214150230_add_verified_catalog_keyset_pagination.sql` |
| `20261214161734` | `catalog_stock_tracking_and_dynamic_categories` | `20261214161734_catalog_stock_tracking_and_dynamic_categories.sql` |
| `20261214162500` | `catalog_keyset_ordering_index` | `20261214162500_catalog_keyset_ordering_index.sql` |

## Five previously renamed candidates

The live version/name pairs were reconciled to the exact Production filenames:

| Production version/name | Exact active file | Result |
|---|---|---|
| `20261212134512_restrict_storefront_rpc_to_service_role` | `20261212134512_restrict_storefront_rpc_to_service_role.sql` | Restored from Production SQL; prior `20261212120000_...` candidate archived |
| `20261214173913_20261215100000_catalog_ingestion_agent` | `20261214173913_catalog_ingestion_agent.sql` | Existing file byte-matched the stored SQL |
| `20261214200858_20261215040000_affiliate_credential_key_vault` | `20261215040000_affiliate_credential_key_vault.sql` | Existing file byte-matched the stored SQL |
| `20261215132542_20261215140000_product_quality_agent` | `20261215132542_20261215140000_product_quality_agent.sql` | Restored from Production SQL; prior `20261215140000_...` candidate archived |
| `20261215151855_add_consumer_psychology_agent` | `20261215151855_add_consumer_psychology_agent.sql` | Restored from Production SQL; prior `20261214100000_...` candidate archived |

The three replaced candidate files were copied into `supabase/migrations_archive/` as historical references and removed from the active migration directory. Archive files are not runnable migrations.

## Verification limits

- The five recovered files above were created from the exact SQL statements returned by Production migration history.
- Two of the five renamed candidates were independently byte-compared with the stored Production SQL and matched exactly.
- The remaining 24 same-filename migrations have not yet all undergone byte-for-byte comparison. Filename alignment is not proof of SQL identity.
- The migration-history table does not expose a checksum column; a full integrity manifest still needs to compare every remaining active file with its stored SQL statements.

## Critical safety safeguards

**Do not run `supabase db push`, replay migrations, edit remote migration history, or apply any migration as part of this reconciliation.** Production schema and data remain unchanged by this repository-only work.

Before any database release:
1. Byte-compare all 34 active files with the SQL stored in Production migration history.
2. Record source path, source commit, content hash, and verification result for every row.
3. Review any local-only pending migration separately and confirm rollout order.
4. Verify the matching application code and release checks before any schema change.

Products remain unpublished until provider-issued affiliate tracking links and current country-specific availability evidence are verified. Customer merchant checkout/payment collection remains disabled.