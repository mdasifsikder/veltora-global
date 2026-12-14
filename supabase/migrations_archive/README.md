# Archived Supabase migrations and local baseline

Files in this directory are preserved for historical review or local reconstruction only. They are not part of the active `supabase/migrations/` sequence and must not be applied to Production or an existing database.

The active migration directory contains exact filename matches for all 26 migrations recorded by the live Supabase project, followed by two reviewed pending migrations. The pre-history reconstruction baseline `20261204161746_initial_schema_baseline.sql` is intentionally archived because its version is not present in the live Production migration history; leaving it active would make the Supabase CLI treat it as an unapplied migration.

Files prefixed `legacy-local-` are superseded local filenames whose exact remote-versioned counterparts are active. Do not run them.