# Veltora Global — Consolidated Release Checklist

Target release window: **9 January 2027**, subject to the owner's confirmation that the hosting credit limit has reset.

This checklist is a release gate, not evidence that a task has already passed. Mark an item complete only after testing the exact release candidate.

## 1. Source and build
- [x] Active migration filenames reconciled with the recorded Production migration history.
- [x] Affiliate-only product mode and publication safeguards retained.
- [x] Admin affiliate-program pagination added.
- [x] Veltora-branded support chat added using the existing official SVG logo.
- [x] CI on PR #146 head commit: install, tests, and production build passed.
- [x] Netlify Deploy Preview #146 reached ready.
- [ ] Re-run CI if any source change is committed after the verified head.

## 2. Preview smoke tests
- [x] Public homepage returns HTTP 200.
- [x] Admin route returns the secure owner sign-in gate.
- [x] Bangladesh storefront API returns HTTP 200; empty results are expected until products pass publication evidence checks.
- [ ] Owner-approved Admin sign-in succeeds on the exact final Preview.
- [ ] Authenticated Admin APIs work and unauthenticated requests remain blocked.
- [ ] Test support-chat UI on desktop and mobile.
- [ ] Verify the configured AI provider responds successfully; without a valid approved provider key, keep chat marked unavailable.
- [ ] Test storefront API for BD and US and confirm errors are not hidden as empty results.

## 3. Runtime configuration and integrations
- [ ] Verify required server-side environment variables are present in the hosting environment without exposing values in logs or chat.
- [ ] Verify affiliate credential encryption key is the exact key needed to decrypt existing credentials; never generate a replacement blindly.
- [ ] Test each enabled affiliate network independently, including credential validation, publisher/property identity, advertiser relationship, and tracking URL behavior.
- [ ] Do not mark a network connected unless its live provider test succeeds.
- [ ] Generic multi-network adapters are not complete merely because the Admin can store multiple network records; implement and test each adapter before enabling it.
- [ ] Keep paid AI disabled unless the owner explicitly approves the provider and any billing implications.

## 4. Catalog and monetization safeguards
- [ ] Keep every product unpublished until the seller relationship is approved, the affiliate tracking URL is verified, and current country-specific availability evidence passes the publication gate.
- [ ] Do not fabricate prices, availability, reviews, seller terms, or affiliate relationships.
- [ ] Confirm direct Veltora checkout remains disabled; final order and payment stay with the merchant.
- [ ] Keep advertising integrations disabled until their provider account, client ID, ad slots, policy compliance, and consent behavior are verified.

## 5. Database and one-time Production release
- [ ] Re-check live Supabase migration history against the exact release candidate immediately before migration.
- [ ] Apply only the documented pending migrations, in order, after matching application code is ready.
- [ ] Run the final Netlify Deploy Preview and smoke tests against the exact merge candidate.
- [ ] Obtain the owner's explicit go-ahead after the credit limit resets.
- [ ] Merge the approved PR and perform one coordinated Production deployment.
- [ ] Verify homepage, Admin sign-in, storefront APIs, support chat, scheduled worker, and enabled affiliate connections on Production.
- [ ] If a check fails, stop further changes and report the exact failure; do not repeatedly deploy or bypass the hosting credit limit.

## Release status
The code candidate is prepared for review. It is **not** yet a completed Production release. Preview readiness and CI success do not prove that Production secrets, Admin authentication, AI provider connectivity, affiliate accounts, or merchant attribution are working.
