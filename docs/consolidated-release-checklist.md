# Veltora Global — Consolidated Release Checklist

Release timing: **No fixed calendar date.** Release at the earliest safe opportunity after hosting credits are available, all gates below pass, and the owner explicitly approves.

This checklist is the single release gate. Mark an item complete only after testing the exact release candidate. Do not add new features after this checklist is green unless a release-blocking defect is found.

## 1. Source and build
- [x] Active migration filenames reconciled with the recorded Production migration history.
- [x] Affiliate-only product mode and publication safeguards retained.
- [x] Admin affiliate-program pagination added.
- [x] Veltora-branded support chat added using the existing official SVG logo.
- [x] Support chat request guard added: bounded request body, validated message payload, per-instance burst limiting, and explicit retry response.
- [x] GitHub Actions Veltora CI run #644 on PR head `718c4867dd0933ee5338c322cfe5177de6993029` completed successfully.
- [x] Netlify Deploy Preview #146 reached Ready.
- [ ] Re-run CI if any source or documentation change is committed after the verified head.

## 2. Exact Preview smoke tests — 2026-12-14
Target: `https://deploy-preview-146--veltora-global.netlify.app/`
- [x] Public homepage loads and displays the affiliate-discovery / seller-managed-checkout positioning.
- [x] `/admin` displays the secure owner sign-in gate.
- [x] `GET /api/auth` reports `authenticated:false` without a session.
- [x] Protected `GET /api/admin?type=overview` returns 401 without a session.
- [x] Global market API smoke tests on the exact Preview: `country=BD`, `US`, `GB`, `DE`, and `JP` each return HTTP 200 with the matching `market_code` and an empty product list; no products have passed publication evidence checks yet.
- [x] Request without an explicit country returns a detected market code from the Netlify edge geo function (observed `US` in this test environment).
- [x] Storefront market selector includes common markets plus an ISO-2 country-code entry for other countries; the API accepts normalized two-letter country codes, not a Bangladesh-only allowlist.
- [x] `GET /api/agent-run` returns 405; GET cannot execute queued work.
- [x] `GET /api/support-chat` returns 405; support chat is POST-only.
- [ ] Owner-approved Admin sign-in succeeds on the exact final Preview.
- [ ] Authenticated Admin APIs work and unauthenticated requests remain blocked.
- [ ] Test support-chat UI on desktop and mobile.
- [ ] Verify the configured AI provider responds successfully; without a valid approved provider key, keep chat marked unavailable.
- [x] Test storefront API across multiple regions (BD, US, GB, DE, JP) and automatic country detection; continue to verify genuine API failures remain explicit 503 errors, never silently converted to empty results.
- [ ] Before high-traffic launch, add and verify a shared/distributed rate limiter; current in-memory burst protection is best-effort per warm serverless instance.

## 3. Runtime configuration and integrations
- [ ] Verify required server-side environment variables are present in the hosting environment without exposing values in logs or chat.
- [ ] Verify affiliate credential encryption key is the exact key needed to decrypt existing credentials; never generate a replacement blindly.
- [ ] Test each enabled affiliate network independently, including credential validation, publisher/property identity, advertiser relationship, and tracking URL behavior.
- [ ] Do not mark a network connected unless its live provider test succeeds.
- [ ] Generic multi-network adapters are not complete merely because the Admin can store multiple network records; implement and test each adapter before enabling it.
- [ ] Keep paid AI disabled unless the owner explicitly approves the provider and any billing implications.
- [ ] Secure and rotate the existing Gemini key before any future paid-AI enablement; keep `ALLOW_PAID_AI=false` meanwhile.
- [ ] Verify an approved support-chat provider key before enabling live AI replies.

## 4. Catalog and monetization safeguards
- [ ] Keep every product unpublished until the seller relationship is approved, the affiliate tracking URL is verified, and current country-specific availability evidence passes the publication gate.
- [ ] Do not fabricate prices, availability, reviews, seller terms, or affiliate relationships.
- [ ] Confirm direct Veltora checkout remains disabled; final order and payment stay with the merchant.
- [ ] Keep advertising integrations disabled until their provider account, client ID, ad slots, policy compliance, and consent behavior are verified.

## 5. Database and one-time Production release
- [ ] Re-check live Supabase migration history against the exact release candidate immediately before migration.
- [ ] Apply only the documented pending migrations, in order, after matching application code is ready.
- [ ] Run the final Netlify Deploy Preview and smoke tests against the exact merge candidate.
- [ ] Confirm hosting credits are available and obtain the owner's explicit go-ahead.
- [ ] Merge the approved PR and perform one coordinated Production deployment.
- [ ] Verify homepage, Admin sign-in, storefront APIs, support chat, scheduled worker, and enabled affiliate connections on Production.
- [ ] If a check fails, stop further changes and report the exact failure; do not repeatedly deploy or bypass the hosting credit limit.
- [ ] If credits return sooner, do not wait for an old target date; if any gate remains blocked, keep Production unchanged until resolved.

## 6. Business and growth readiness
- [ ] Keep the business model affiliate-only: no Veltora customer checkout or payment collection.
- [ ] Ensure the Admin can manage an expanding list of affiliate programs and links without a fixed small-network limit.
- [ ] Complete real adapters and live verification before claiming any affiliate network is connected.
- [ ] Keep marketing agents in draft/planning mode until their accounts, permissions, content review, and platform integrations are verified.
- [ ] Measure the first 1–2 months after launch as a marketing, traffic, partner-onboarding, and agent-optimization ramp; do not promise a revenue date or amount.
- [ ] Build the complete operating model before launch: roles, approval gates, analytics, support, content workflow, incident handling, and owner visibility.

## Release status
The PR #146 candidate has passed CI and the listed unauthenticated Preview smoke tests, including global country-code coverage. It is **not** yet a completed Production release or fully authenticated release candidate. The remaining owner-authentication, runtime-secret, provider, affiliate-network, distributed-rate-limit, hosting-credit, and final approval gates are real blockers. Once the release checklist is green, stop feature development and move directly to the single coordinated Production release after hosting credits are available and the owner approves.
