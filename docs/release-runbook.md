# Veltora Global Release Runbook

This runbook prepares the existing release candidate for publication. It does not authorize or trigger a deploy.

## Release candidate
- Repository: `mdasifsikder/veltora-global`
- Candidate branch: `release/netlify-readiness-candidate`
- Production host: `https://veltora-global.netlify.app`
- Admin: `https://veltora-global.netlify.app/admin`
- Hosting: existing Netlify site; do not create a replacement site.
- Hosting restriction: do not create a Preview or Production deploy until the owner confirms that Netlify deploy credits/usage are available.

## Verified pre-publication state — 2026-12-15
- [x] Latest release-candidate commit `6e9980f4d4af59e2172a7cb7895b1d529e6b15ac` passed GitHub CI run #789: `npm ci`, `npm test`, and `npm run build` all succeeded. This is a CI result only; no Netlify deploy was started.
- [x] Earlier release-candidate commit `f0c1d341b0a9c52ccc5826e85a62a21a019a6232` also passed GitHub CI run #787.
- [x] Supabase catalog keyset/stock-gate and Product Quality Agent migrations are present in live migration history.
- [x] Consumer Psychology Agent seed was applied as additive migration `20261215151855_add_consumer_psychology_agent`; verified enabled and ready.
- [x] Live Worker spot-check (latest 24-hour window, 2026-12-15): 266 of 267 `/api/agent-run` requests returned HTTP 200; one HTTP 502 occurred. The 502 request took about 31.3 seconds and returned a 543-byte plain-text response. Supabase task history around that period shows the scheduled agent tasks eventually completed without a recorded task-level error; the precise platform-side 502 cause is not yet established.
- [x] Products table contains 53 records; 0 are published. Do not publish automatically.
- [x] Legacy `orders` table has RLS enabled and zero policies. `POST /api/order` returns HTTP 410; keep this disabled for affiliate-only operations.
- [x] Public product read policy is limited to published products with HTTPS affiliate URLs.
- [x] Reconciled all 34 Production migrations against `supabase_migrations.schema_migrations`. All 34 active SQL files now match the stored Production SQL byte-for-byte. Five missing sources were restored from the database migration history; three incorrectly timestamped candidate files were archived and replaced with the exact Production version/name files. See [migration reconciliation audit](../supabase/migrations/README.md). No Production schema, data, or migration-history rows were changed. Do not run `db push` or replay migrations as part of this audit.
- [ ] Confirm Netlify Usage Limit/credits remain healthy and continue monitoring Worker reliability. Latest read-only check (2026-12-15): 266 of 267 `/api/agent-run` requests returned HTTP 200 and one returned HTTP 502. The 502 lasted about 31.3 seconds; Netlify returned the generic body `{"errorType":"Error","errorMessage":"An unknown error has occurred"}`. The Netlify server handler was active for about 30 seconds, but no application stack trace or specific cause was exposed. Supabase `net._http_response` confirms `timed_out=false`, so this was not the configured pg_net timeout. Nine agent tasks created around the same period eventually completed without task-level errors. Recent logs show activity from SEO, CEO orchestrator, analytics, catalog, affiliate audit, marketing, content, product research and market research agents. The worker is operating, but the isolated 502 and long invocation tail still require monitoring; do not describe the agent system as fully failure-free.
- [ ] Rotate the Admin password and Gemini API key before production release. A prior diagnostic output exposed their values; do not reuse old values or paste new secrets into chat. Store replacements only in the provider/Netlify secret settings.
- [ ] Security follow-up from a names-only Netlify environment audit: `GEMINI_API_KEY` exists in the required contexts but is currently configured with the Netlify non-secret flag. Rotate it and recreate it as a secret through Netlify's environment-variable controls before release; do not paste the key into chat. `ADMIN_SECRET_PASSWORD` is flagged secret and exists in production, but still requires rotation because an earlier diagnostic exposed its value. `ADMIN_SESSION_SECRET`, `SUPABASE_CRON_SECRET`, and `SUPABASE_SERVICE_ROLE_KEY` are flagged secret in production. The audit did not display or retain any variable values.

- [ ] Confirm production environment variables are present without printing values. Keep `ALLOW_PAID_AI=false` until a rotated key is stored as a secret and paid AI use is intentionally enabled.
- [ ] Verify `AFFILIATE_CREDENTIALS_ENCRYPTION_KEY`/Supabase Vault configuration. Existing CJ ciphertext may not decrypt with the recovered key; owner must replace PAT, Publisher CID and Property PID together through the secure Admin form after code is deployed.
- [ ] Confirm GA4 measurement is configured in the GTM workspace; source inspection has not confirmed the GA4 ID in the app.
- [ ] Ad integration remains inactive until publisher approval and valid client/slot IDs are available.

## Affiliate and commercial gates
- CJ Affiliate is registered as approved/enabled, but its API credential connection is not currently verified as connected.
- Amazon Associates, Awin, Daraz BD, eBay Partner Network and Rakuten are not connected. impact.com Marketplace access was declined; direct brand-program applications remain separate.
- All 53 products remain drafts. HTTPS formatting alone is not proof that tracking links work. No provider-issued tracking-link verification or current country-specific availability evidence has been confirmed for publication.
- Keep imported products unpublished by default. Publish only products with approved advertiser relationships, provider-issued tracking links and current country-specific merchant availability evidence.
- Do not collect customer payments or orders as a merchant; this project is affiliate-only. Seller checkout is external unless a merchant explicitly supports an approved embedded checkout integration.

## Publication procedure — only after explicit owner authorization
1. Confirm the candidate branch still points to the exact tested commit and CI is green.
2. Reconcile and review the complete Supabase migration history; apply only reviewed additive migrations in the correct order.
3. Confirm Netlify production environment variables are present; never print or commit their values.
4. Merge the approved release candidate into the production branch using the repository's normal review process.
5. Publish to the existing Netlify site only. Do not create a new site or change hosting providers.
6. Wait for the Production deploy to reach `ready`; if it fails, stop and inspect deploy logs before retrying.

## Post-publication verification
1. Open the homepage and confirm it loads without a server error.
2. Open `/api/storefront-products` and confirm it responds successfully. An empty product list is acceptable until approved products are imported and published.
3. Test Admin sign-in, protected Admin APIs, and session expiry.
4. In Admin, replace CJ credentials by entering PAT, Publisher CID and Property PID together; never send credentials in chat. Run the CJ connection test before enabling imports.
5. Confirm recurring Supabase worker calls the production `/api/agent-run` endpoint and receives HTTP 200; verify one controlled read-only agent task.
6. Verify Analytics events and consent/configuration behavior through the existing GTM setup.
7. Confirm ad integration remains inactive until valid publisher/client and slot IDs and required approval are available.
8. Verify that no order/payment collection flow is exposed.

## Owner-side follow-ups
- Rotate exposed Admin and Gemini secrets before release.
- Re-enter and test CJ credentials securely after the new code is live.
- Complete direct advertiser/network approvals and add verified tracking links.
- Confirm GA4 measurement in the GTM workspace.
- Apply for and configure an eligible advertising network when ready.
