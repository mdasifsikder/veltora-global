# Pending Supabase migrations

SQL files in this directory are proposed migrations only. They are intentionally excluded from `supabase/migrations` and must not be applied automatically or treated as part of Production migration history.

`20261220110000_require_approved_advertiser_program.sql` is held here until the owner can verify the relevant merchant programme is genuinely joined/active and the application has passed its regression suite. Applying it while `affiliate_partners` has no active approved advertiser records will hide existing products from public catalog RPCs. Move it into the active migrations directory only after the release gate is satisfied and the database migration is explicitly approved.
