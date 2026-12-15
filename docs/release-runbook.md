# Veltora Global Release Runbook

This runbook prepares the existing release candidate for publication. It does not authorize or trigger a deploy.

## Release candidate
- Repository: `mdasifsikder/veltora-global`
- Candidate branch: `release/netlify-readiness-candidate`
- Production host: `https://veltora-global.netlify.app`
- Admin: `https://veltora-global.netlify.app/admin`
- Hosting: existing Netlify site; do not create a replacement site.
- Hosting restriction: do not create a Preview or Production deploy until the owner confirms that the Netlify deploy limit/credits are available.

## Pre-publication checks
- [x] GitHub CI: `npm ci`, `npm test`, and `npm run build` completed successfully on the latest recorded candidate commit.
- [x] Supabase catalog keyset/stock-gate migration applied and RPC permissions checked.
- [x] Release branch includes the storefront API compatibility fix and homepage state initialization fix.
- [x] Existing production secrets were checked for presence without copying secret values into this repository.
- [ ] Confirm deploy credits are available before starting any Netlify deploy.
- [ ] Create/approve the release PR only when doing so will not unexpectedly consume deploy credits through an automatic Preview build.

## Publication procedure (only after explicit owner authorization)
1. Confirm the candidate branch still points to the tested commit and CI is green.
2. Confirm Netlify production environment variables are present; never print or commit their values.
3. Merge the approved release candidate into the production branch using the repository's normal review process.
4. Publish to the existing Netlify site only. Do not create a new site or change hosting providers.
5. Wait for the Production deploy to reach `ready`; if it fails, stop and inspect the deploy logs before retrying.

## Post-publication verification
1. Open the homepage and confirm it loads without a server error.
2. Open `/api/storefront-products` and confirm it responds successfully. An empty product list is acceptable until approved products are imported and published.
3. Test Admin sign-in and protected Admin APIs on the production host.
4. In Admin, replace the old CJ credentials by entering PAT, Publisher CID, and Property PID together; never send credentials in chat. Run the CJ connection test before enabling imports.
5. Confirm the recurring Supabase worker calls the production `/api/agent-run` endpoint and receives HTTP 200.
6. Verify analytics events and consent/configuration behavior through the existing GTM setup.
7. Confirm the ad integration remains inactive until valid publisher/client and slot IDs and required approval are available.

## Commercial readiness gates
- Keep every imported product unpublished by default.
- Publish only products with approved advertiser relationships, valid tracking links, and verified country-specific availability.
- Do not collect customer payments or orders as a merchant; this project is affiliate-only.
- Do not claim ad or affiliate revenue until the corresponding network reports verified activity.

## Current known owner-side follow-ups
- Re-enter and test CJ credentials securely after the new code is live.
- Complete direct advertiser/network approvals and add verified tracking links.
- Confirm GA4 measurement is configured in the GTM workspace.
- Apply for and configure an eligible advertising network when ready.
