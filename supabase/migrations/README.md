# Supabase migration reconciliation

## Production inventory — 2026-12-15

The connected Supabase project `rchzdbjrzgqydlhiyywr` reports **34 applied migrations** in `supabase_migrations.schema_migrations`. The exact version/name pairs and stored SQL statements were read directly from that table.

**All 34 Production migration SQL sources have now been byte-for-byte compared with their active repository files. All 34 comparisons matched.** The comparison used the ordered stored `statements` joined with the original SQL separators and final newline. No Production schema, data, or migration-history records were changed during this repository-only recovery.

## Five recovered Production migrations

These exact applied SQL sources were restored directly from Production migration history:

| Production version | Production migration name | Active file |
|---|---|---|
| `20261212135616` | `restore_public_verified_storefront_rpc_compatibility` | `20261212135616_restore_public_verified_storefront_rpc_compatibility.sql` |
| `20261213100851` | `resecure_storefront_rpc_server_only_20261213` | `20261213100851_resecure_storefront_rpc_server_only_20261213.sql` |
| `20261214150230` | `add_verified_catalog_keyset_pagination` | `20261214150230_add_verified_catalog_keyset_pagination.sql` |
| `20261214161734` | `catalog_stock_tracking_and_dynamic_categories` | `20261214161734_catalog_stock_tracking_and_dynamic_categories.sql` |
| `20261214162500` | `catalog_keyset_ordering_index` | `20261214162500_catalog_keyset_ordering_index.sql` |

## Five previously renamed candidates

| Production version/name | Exact active file | Result |
|---|---|---|
| `20261212134512_restrict_storefront_rpc_to_service_role` | `20261212134512_restrict_storefront_rpc_to_service_role.sql` | Restored from Production SQL; prior `20261212120000_...` candidate archived |
| `20261214173913_20261215100000_catalog_ingestion_agent` | `20261214173913_catalog_ingestion_agent.sql` | Byte-for-byte match |
| `20261214200858_20261215040000_affiliate_credential_key_vault` | `20261215040000_affiliate_credential_key_vault.sql` | Byte-for-byte match |
| `20261215132542_20261215140000_product_quality_agent` | `20261215132542_20261215140000_product_quality_agent.sql` | Restored from Production SQL; prior `20261215140000_...` candidate archived |
| `20261215151855_add_consumer_psychology_agent` | `20261215151855_add_consumer_psychology_agent.sql` | Restored from Production SQL; prior `20261214100000_...` candidate archived |

The three replaced candidate files were copied into `supabase/migrations_archive/` as historical references and removed from the active migration directory. Archive files are not runnable migrations.

## Verification result

- All 34 active migration files were fetched from `release/netlify-readiness-candidate`.
- Each file was compared byte-for-byte against the SQL statements stored for its Production version in `supabase_migrations.schema_migrations`.
- **Result: 34 exact matches, 0 mismatches, 0 missing applied SQL sources.**
- For the two migrations whose Production names include a prior timestamp prefix, the repository's canonical active filenames were mapped explicitly as shown above.
- This verification establishes source-file integrity against the stored Production migration statements; it does not authorize applying migrations.

## Critical safety safeguards

**Do not run `supabase db push`, replay migrations, or edit remote migration history as part of this reconciliation.** Production schema and data remain unchanged by this repository-only work.

Before any database release:
1. Review any local-only pending migration separately and confirm rollout order.
2. Verify the matching application code and release checks before any schema change.
3. Keep products unpublished until provider-issued affiliate tracking links and current country-specific availability evidence are verified.

Customer merchant checkout/payment collection remains disabled.