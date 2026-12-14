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
| CJ Affiliate | Adapter implemented; account blocked | The CJ worker adapter is implemented. A fresh 256-bit key now exists in Supabase Vault and server-side code retrieves it through a `service_role`-only RPC. The old CJ ciphertext remains preserved but cannot be authenticated with the unavailable former key; the owner must re-enter PAT, CID and PID together, then pass the CJ connection test. |
| Daraz Bangladesh | Adapter pending | The public Open Platform documentation describes seller-side APIs, not a verified publisher-side affiliate catalog feed; do not treat seller credentials as affiliate access. |
| impact.com | Adapter pending | The official Partner Catalog API uses Account SID + Auth Token and lists catalogs/items for accessible brand programs; marketplace rejection does not establish product API access. |
| Awin | Adapter pending | Official Enhanced Feed uses Publisher ID + Bearer token and advertiser/locale feed access; the separate Data Feed key is not the Publisher API token. Feed downloads are rate-limited. |
| Amazon Associates | Adapter pending | Use the current Creators API only after account registration/eligibility; legacy PA-API assumptions are not used. |
| eBay Partner Network | Adapter pending | Browse API requires OAuth credentials; affiliate forwarding must use the official itemAffiliateWebUrl returned with EPN affiliate headers. |
| Rakuten Advertising | Adapter pending | Product Search API uses a Bearer token, XML responses, advertiser MID/search terms and paginated results; it is search-based rather than an unrestricted full catalog dump. |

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

## Provider API contracts and owner prerequisites

- [impact.com Partner Catalog API](https://integrations.impact.com/partner-api-reference/reference/catalogs/catalogs): Account SID + Auth Token, plus access to specific joined brand catalogs.
- [Awin Enhanced Product Feed](https://help.awin.com/apidocs/retail-publisher-productapidocumentation-1): Publisher ID + Bearer token and approved advertiser/locale feed access. The separate [feed-list key](https://help.awin.com/developers/docs/downloading-a-list-of-your-product-feeds.md) is not interchangeable with the Publisher API token.
- [Amazon Creators API](https://affiliate-program.amazon.com/creatorsapi/docs/en-us/api-reference): register for the current Creators API and use the account's approved partner tag/credentials.
- [eBay Browse API](https://developer.ebay.com/api-docs/buy/browse/resources/item_summary/methods/search): OAuth access plus EPN affiliate headers; only the returned itemAffiliateWebUrl is accepted as a tracking destination.
- [Rakuten Product Search API](https://developers.rakutenadvertising.com/guides/product_search): Bearer token, advertiser MID/search terms, XML page results and provider rate limits.
- [Daraz Open Platform](https://open.daraz.com/doc/api.htm): the public documentation describes seller Open Platform operations; this is not evidence of an affiliate publisher product-feed API.

These integrations remain disabled until the matching account is approved, the exact credential fields are securely connected, and the adapter passes a real API smoke test. A network being listed in Admin is not equivalent to being connected.
## Operational dependencies

The catalog-ingestion migration has been applied to production and verified: the checkpoint table exists with RLS enabled and access restricted to `service_role`; the agent setting is enabled and ready. The five-minute Supabase Cron job is active and its latest production requests returned HTTP 200. The new agent code is not yet deployed to the canonical Netlify site, so the production worker has not started creating tasks for this agent. The required Vault-backed cron secret is present. A new 256-bit affiliate credential encryption key has been generated inside Supabase Vault; a server-side RPC exposes it only to `service_role`. The previous CJ ciphertext is preserved, but its former key could not be recovered; the owner must re-enter PAT, CID and PID together, then pass the CJ connection test. The code is prepared on the release candidate branch only. Do not enable a provider in production until its adapter passes the shared tests and a real end-to-end smoke test.
