# Evidence-backed trend opportunity pipeline

This migration and policy module establish a private research backlog; they do not create storefront products or claim that a trend is a sale.

## Ownership

- Marketing Growth researches dated public demand signals and channel-fit ideas.
- Market Research identifies advertiser opportunities and prepares owner-review proposals only.
- Catalog Ingestion matches an opportunity to an exact product identity in a genuinely joined and active CJ feed.
- Product Quality independently validates the current tracking URL, product facts, image and country/market evidence. It alone controls publication.
- SEO and Content receive handoffs only after an eligible product is actually published.
- CEO owns priority, dependency resolution and duplicate-task prevention.

## Evidence requirements

Each opportunity needs a dated HTTPS source, an allowed signal type and a specific geography. A catalog handoff additionally needs exact network product, advertiser and catalog identifiers, a joined/active advertiser relationship, an HTTPS tracking URL and provider-backed product title/category.

A trend without a joined-feed match remains research-only. Do not create placeholder products, invent categories, infer worldwide shipping, or use generic affiliate links. The policy always returns `may_publish: false`; product publication remains controlled by the existing independent quality gate.

## Runtime integration still required

The policy and private table are a foundation, not an operational autonomous trend crawler. The worker still needs a tested scheduled handler that collects public trend evidence, validates source freshness, deduplicates opportunities, writes this table, performs exact CJ feed matching and emits unique handoff tasks. Do not enable a new recurring agent until that integration and its failure/retry tests pass.
