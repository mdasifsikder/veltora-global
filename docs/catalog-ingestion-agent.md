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
| CJ Affiliate | Connected-adapter path | Uses the existing verified publisher/program workflow. Product feed pages are partitioned by joined advertiser and checkpointed. |
| impact.com | Adapter pending | Marketplace access or a direct brand relationship does not itself prove API access or program approval. |
| Awin | Adapter pending | Requires its official publisher API/feed contract and a successful credential test. |
| Amazon Associates | Adapter pending | Requires the appropriate account approval and official API eligibility. |
| eBay Partner Network | Adapter pending | Requires provider-issued credentials and an approved partner account. |
| Rakuten Advertising | Adapter pending | Requires the provider-specific feed/API contract and account access. |

Additional networks can be added through the same registry and normalized adapter contract. Unknown providers remain visible but are not called.

## Resumable work

- CJ Shopping Product Feed pages use a bounded batch of 100.
- The current joined-advertiser lookup reads one provider page of up to 100 advertisers; advertiser-lookup pagination remains a follow-up before claiming exhaustive discovery across every CJ advertiser.
- Pagination is stored in `affiliate_network_sync_state` by network account.
- The worker processes one task per scheduled invocation and resumes only while a feed checkpoint indicates more pages.
- A page is idempotent: provider product identifiers are retained and duplicate inserts are skipped.
- A failed task is returned to the existing durable retry policy rather than being marked successful.
- CJ's documented offset pagination supports up to 10,000 records per query. If one advertiser feed exceeds that ceiling, the agent records a blocked checkpoint instead of pretending the feed is complete. A documented search-mode adapter is required for that exceptional feed.

## Operational dependencies

The new migration must be reconciled and applied before the worker can use the checkpoint table. The code is prepared on the release candidate branch only. Do not enable a provider in production until its adapter passes the shared tests and a real end-to-end smoke test.
