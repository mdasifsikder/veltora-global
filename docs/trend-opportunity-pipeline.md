# Evidence-backed trend opportunity pipeline

The Marketing Growth Agent runs a bounded daily trend collection using Google's public Trending Now RSS feed for US, GB, DE, FR, JP, IN, BD, AE, SG, CA and AU. This is a free, public feed; it supplies a small country-specific snapshot, approximate traffic buckets and optional related news links. Traffic buckets are not exact search volumes, sales or purchase intent.

## Runtime flow

1. The daily Marketing Growth Agent fetches only the fixed Google Trends RSS host and the configured two-letter country feeds.
2. It keeps entries with a valid recent publication timestamp, records the country, observed time and HTTPS source URLs, and deduplicates by country, trend phrase and observed day.
3. It stores every trend in the private `trend_opportunities` table. No trend is shown publicly or converted into a product merely because it is popular.
4. It attempts an exact model-phrase match against existing CJ product records. A match also requires exact provider product/advertiser/catalog IDs, an approved and enabled CJ network account, an active approved advertiser relationship and a provider HTTPS affiliate URL.
5. Only exact joined-feed matches are marked `eligible_for_catalog_draft`; this means eligible for the separate quality review, not permission to publish. All other trends remain `research_only` with a reason.
6. The Product Quality Agent remains the only publication gate and independently checks provider facts, image, tracking URL freshness, affiliate disclosure and current country evidence.

## Ownership

- Marketing Growth owns trend research and evidence collection.
- Catalog Ingestion owns joined/active CJ feed products and provider identities.
- Product Quality independently validates the publication requirements and alone controls publication.
- SEO and Content may work only from actual published products and verified merchant facts.
- CEO owns priorities, dependencies and duplicate-task prevention.

## Evidence requirements

Each opportunity needs a dated HTTPS source, an allowed signal type and a specific geography. A catalog match additionally needs exact network product, advertiser and catalog identifiers, a joined/active advertiser relationship, an HTTPS tracking URL and provider-backed product title/category.

A trend without a joined-feed match remains research-only. No placeholder products, invented categories, generic affiliate links, assumed worldwide shipping, or fabricated traffic/search-volume figures are allowed. The policy always returns `may_publish: false`.

## Limits and failure handling

- Google Trends RSS is a current snapshot, not historical interest-over-time data and not an official general-purpose API. It returns approximate traffic buckets, not exact volume.
- Country feeds can fail or rate-limit independently; the report records per-country errors while preserving successful feeds.
- If the feed is unavailable, no synthetic trends are created.
- If no exact joined CJ product matches, the opportunity stays private research-only; the system does not create a new product or advertiser application.
- The existing worker polls on its configured 15-minute schedule; the trend collector itself runs when the daily Marketing Growth task executes, not continuously.
