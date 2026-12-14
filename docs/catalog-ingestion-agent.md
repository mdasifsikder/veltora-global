# Veltora AI Catalog & Affiliate Network Ingestion Agent

## Purpose

One scheduled worker coordinates product discovery and synchronization across the affiliate networks registered in Admin. It uses provider-specific adapters behind one normalized contract; it never assumes every network exposes the same API.

## Safety gates

A provider run requires all of the following:
- The publisher account is approved and enabled.
- The account's API credentials are connected in the encrypted credential store.
- A provider-specific adapter is implemented and has passed its conformance tests.
- Product records have provider identifiers and HTTPS merchant/tracking destinations.
- Country availability and stock are taken only from provider/merchant evidence.

API connectivity never changes publisher approval. Imported records remain drafts until the separate publication gate is satisfied. The agent never creates accounts, submits applications, spends money, or publishes unverified products.

## Current adapter readiness

| Network | Registry state | Notes |
| --- | --- | --- |
| CJ Affiliate | Adapter implemented; account blocked | The CJ worker adapter is implemented, but the production credential record currently reports `error`; a valid reconnected credential and encryption key are required before calls can run. |
| Daraz Bangladesh | Adapter pending | Requires an approved publisher account and an official supported feed/API contract. |\n| impact.com | Adapter pending | Marketplace access or a direct brand relationship does not itself prove API access or program approval. |
| Awin | Adapter pending | Requires its official publisher API/feed contract and a successful credential test. |
| Amazon Associates | Adapter pending | Requires the appropriate account approval and official API eligibility. |
| eBay Partner Network | Adapter pending | Requires provider-issued credentials and an approved partner account. |
| Rakuten Advertising | Adapter pending | Requires the provider-specific feed/API contract and account access. |

Additional networks can be added through the same registry and normalized adapter contract. Unknown providers remain visible but are not called.

## Resumable work

- CJ Shopping Product Feed pages use a bounded batch of 100.
- CJ Advertiser Lookup reads up to two pages (100 records each) per worker run and persists the next page plus joined/active advertiser IDs. The next scheduled run resumes lookup; no advertiser pages are silently skipped.
- Pagination is stored in `affiliate_network_sync_state` by network account.
- The worker processes one task per scheduled invocation and resumes only while a feed checkpoint indicates more pages.
- A page is idempotent: provider product identifiers are retained and duplicate inserts are skipped.
- A failed task is returned to the existing durable retry policy rather than being marked successful.
- CJ's official Product Feed API supports offset pagination up to 10,000 records and `nextPage` token pagination beyond that boundary. The `shoppingProducts` resolver supports offset but not `page` or `nextPage`; at the 10,000-record boundary the worker requests only the `nextPage` field from a generic `products(limit: 10000)` bootstrap query, then switches to the generic `products(page: token)` resolver for continuation. It stores the opaque `nextPage` token in `affiliate_network_sync_state` and resumes it on the next scheduled run, using a bounded 100-record batch. If CJ does not return a token at the boundary, the checkpoint is marked `blocked` with `provider_next_page_token_missing`; the worker never claims the feed is complete.

## Official API references

- [CJ Advertiser Lookup](https://developers.cj.com/docs/rest-apis/advertiser-lookup) — 100 records per page, `page-number`, and `total-matched` response metadata.
- [CJ Product Feed API Reference](https://developers.cj.com/graphql/reference/Product%20Feed) — `Products.nextPage`, offset pagination, and next-page token pagination for feeds above 10,000 records.

## Operational dependencies

The new migration `20261215100000_catalog_ingestion_agent` has been applied to the production database and verified: the checkpoint table exists with RLS enabled and access restricted to `service_role`; the agent setting is enabled and ready. The five-minute Supabase Cron job is active and its latest production requests returned HTTP 200. The new agent code is not yet deployed to the canonical Netlify site, so the production worker has not started creating tasks for this agent. The required Vault-backed cron secret is present. The affiliate encryption key is also absent from both Netlify and Vault, while the existing CJ credential row is in `error` state. Do not rotate or overwrite the encryption key blindly: the original encrypted credential cannot be recovered without the original key. The code is prepared on the release candidate branch only. Do not enable a provider in production until its adapter passes the shared tests and a real end-to-end smoke test.
