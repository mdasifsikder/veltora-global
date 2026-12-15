# Supabase migration reconciliation

## Current verified state — 2026-12-15

The connected Supabase project currently records **34 applied migrations**, latest version `20261215151855` (`add_consumer_psychology_agent`). The Consumer Psychology Agent seed is additive and has been verified as enabled/ready.

**Important: do not run `supabase db push` yet.** The active repository migration filenames do not currently map one-to-one to every live migration version/name. For example, the live history contains versions `20261212134512`, `20261212135616`, and `20261213100851`, while the active directory contains differently versioned storefront RPC files. The local directory also contains a consumer-psychology seed migration that was applied remotely under the generated version `20261215151855`. This history must be reconciled against the exact SQL before any CLI push or migration replay.

## Safe operating rules

- Never rename or replay an applied migration merely to make filenames look aligned.
- Never run archived SQL from `supabase/migrations_archive/`.
- Never use a migration push as a shortcut to repair history.
- Compare the complete remote migration history with the exact SQL source and repository files first.
- Preserve the current production schema and data; use additive, reviewed migrations for future changes.
- The baseline file is historical documentation of pre-history schema objects; do not rerun it against production without a separately reviewed plan.
- Keep affiliate-only safeguards: products are drafts by default; no merchant-side order/payment collection; publication requires approved affiliate relationship, provider-issued tracking link and current country-specific availability evidence.

## Release gate

Before release, reconcile all 34 live migration versions and names with their exact SQL source, confirm no pending or duplicate migrations, and run the migration-integrity tests against that reconciled inventory. The current repository migration integrity test checks only a historical subset and must be expanded after the exact source mapping is recovered.
