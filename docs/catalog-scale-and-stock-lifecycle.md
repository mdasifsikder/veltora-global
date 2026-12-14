# Global product catalog and stock lifecycle

## Catalog shape

- `products` is the global product master. One row represents one network/advertiser/product identity; the unique network identity index makes repeat imports idempotent.
- `product_market_availability` is the country-specific offer/availability row. Its unique key is `(product_id, country_code)`, so one product can be available in one market and unavailable in another.
- Product categories and seller names are metadata, not fixed six-item slots. New values are discovered from the verified catalog and surfaced as filters.
- The public site never downloads the full catalog. It requests 48 rows at a time and follows a stable database keyset cursor. Search runs against the database full-text index and pages through matches; categories are aggregated in the database for the selected country.
- The owner dashboard product and country-availability tables request 50 rows at a time, show exact totals, support product-title search, and load more rows without fetching the entire database.

## Product import and scale

1. Each approved affiliate network gets its own connector adapter and credentials.
2. The adapter imports feed pages in bounded batches and upserts on the network + advertiser + network product identity.
3. A repeated feed item updates its existing product instead of creating a duplicate.
4. Country-specific availability is upserted separately for every country the merchant/network has actually verified. A network's default country or feed currency is not proof of delivery.
5. Imports remain unpublished until the affiliate tracking link, merchant destination and country evidence pass the existing release gate.

This supports a growing catalog without putting hundreds of thousands or millions of rows into one browser response. Database indexes, server-side search, and keyset pagination keep the work on the database side.

## Stock and visibility lifecycle

| Feed state | Stored availability | Storefront behavior |
|---|---|---|
| Merchant/network confirms in stock for this country | `available` with fresh evidence and expiry | Visible, if the affiliate link and product are also verified/published |
| Merchant/network confirms out of stock | `unavailable` | Hidden immediately for that country |
| Feed is missing, ambiguous, or errors | `unknown` (or the prior evidence expires) | Hidden; never assume stock |
| Product becomes available again | New verified `available` evidence | Automatically eligible to reappear on the next catalog request |

The storefront query already excludes `unavailable`, `unknown`, expired evidence, and evidence older than 30 days. Thus hiding and reappearing are automatic **after a trusted connector updates the country row**.

## Important connector limitation

The current CJ Affiliate Product Feed documentation describes country/serviceable-area and product-feed search, but the product search fields used by the current Veltora integration do not provide a documented live on-hand inventory quantity/status. The current CJ integration therefore returns research candidates only; it does not claim they are in stock or publish them.

True automatic stock transitions require a merchant or affiliate-network feed/API that explicitly reports stock for the destination market. Each adapter must map the provider's positive, negative, and unknown states to the three database states above and include a source URL/type, verification time, and expiry. If a provider has no stock field, Veltora must use a separately authorized merchant availability source or leave availability unknown. Do not infer inventory from an image, price, product page response code, advertiser location, or a dropshipping API.

## Release safety

The new pagination/category migration is pending and has not been applied to the connected Production database. The application changes are on `feature/global-catalog-scale`. Production, Supabase data, admin credentials, and affiliate credentials have not been changed by this work. Complete the private Preview build and API smoke tests, apply the reviewed migration in the coordinated release window, then verify all supported markets before publishing.
