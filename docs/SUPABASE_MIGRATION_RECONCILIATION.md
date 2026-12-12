# Supabase migration reconciliation

## Source of truth

The live Supabase project records 23 applied migrations in `supabase_migrations.schema_migrations`. The active migration files have been rebuilt from the exact stored SQL statements and exact remote version/name pairs. This makes the repository's local migration versions comparable with the live history.

## Baseline and rollout

- `20261204161746_initial_schema_baseline.sql` supplies the UUID-based base tables and schema objects that existed before the first tracked remote migration. It uses `CREATE TABLE IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`, and `ON CONFLICT DO NOTHING`; it does not delete or update existing records.
- The baseline also includes the existing `site_settings`, `agent_settings`, product network identity fields, and generated search vector. Those objects existed in the live schema but were not represented in the remote migration history.
- The 23 applied migrations retain the exact versions and SQL stored by Supabase.
- `20261212120000_restrict_storefront_rpc_to_service_role.sql` is a new pending migration from PR #136. Apply it only after the matching server-only storefront code is deployed to Production. Applying it before that code is live would break the old Production storefront API.
- No Supabase schema or data changes are made by this repository-only reconciliation.

## Legacy migration archive

The previous local migration files are retained under `supabase/migrations_archive/` for audit history. They are not active migrations. Several had duplicate timestamp prefixes, and the earliest legacy store migration described a bigint/open-write schema that does not match the live UUID/locked-down affiliate schema. Do not run archived SQL.

## Future changes

Create every new migration with `supabase migration new <descriptive_name>`. Never edit a migration that has already been applied. Before a database release, compare `supabase migration list --remote`, inspect the SQL diff, and verify the target environment and rollout order.
