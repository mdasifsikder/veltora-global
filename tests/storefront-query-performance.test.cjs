'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const baseline = fs.readFileSync(path.join(root, 'supabase/migrations/20261204161746_initial_schema_baseline.sql'), 'utf8');
const migration = fs.readFileSync(path.join(root, 'supabase/migrations/20261210071933_require_verified_tracking_links.sql'), 'utf8');
const storefront = fs.readFileSync(path.join(root, 'app/page.js'), 'utf8');
const catalogRoute = fs.readFileSync(path.join(root, 'app/api/storefront-products/route.js'), 'utf8');
const searchRoute = fs.readFileSync(path.join(root, 'app/api/smart-search/route.js'), 'utf8');

test('storefront reads country availability and products through one bounded database RPC', () => {
  assert.ok(storefront.includes("new URLSearchParams({country:marketCountry})"));
  assert.ok(storefront.includes("fetch('/api/storefront-products?'+catalogParams.toString()"));
  assert.ok(storefront.includes("catalogParams.set('category',category)"));
  assert.doesNotMatch(storefront, /from\('product_market_availability'\)/);
  assert.doesNotMatch(storefront, /from\('products'\)/);
  assert.match(catalogRoute, /get_verified_storefront_products_page/);
  assert.ok(catalogRoute.includes('p_limit: limit + 1'));
  assert.match(catalogRoute, /DEFAULT_PAGE_SIZE = 48/);
  assert.match(storefront, /loadMoreProducts/);
});

test('country-specific catalog responses disable shared caching to prevent cross-market leakage', () => {
  assert.match(catalogRoute, /Cache-Control': 'private, no-store, max-age=0/);
  assert.match(catalogRoute, /Vary': 'x-vercel-ip-country, x-market-country/);
  assert.doesNotMatch(catalogRoute, /s-maxage=/);
});

test('search uses a GIN-backed full-text index rather than downloading up to 1000 rows', () => {
  assert.match(baseline, /USING GIN \(search_vector\)/);
  assert.match(migration, /websearch_to_tsquery\('simple'/);
  assert.match(searchRoute, /get_verified_storefront_products/);
  assert.doesNotMatch(searchRoute, /\.limit\(1000\)/);
});

test('public RPC only returns current verified country-specific products', () => {
  for (const required of [
    "p.is_published = true",
    "m.availability_status = 'available'",
    "m.verified_at >= now() - interval '30 days'",
    "m.evidence_url ~* '^https://'",
    "m.merchant_destination_url ~* '^https://'",
    "m.expires_at IS NULL OR m.expires_at > now()",
    "TO anon, authenticated, service_role"
  ]) assert.ok(migration.includes(required), 'missing SQL safety condition: ' + required);
});
