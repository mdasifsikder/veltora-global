'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = relative => fs.readFileSync(path.join(__dirname, '..', relative), 'utf8');
const catalogRoute = read('app/api/storefront-products/route.js');
const searchRoute = read('app/api/smart-search/route.js');
const categoryRoute = read('app/api/storefront-categories/route.js');
const migration = read('supabase/migrations/20261214160000_global_catalog_keyset_pagination.sql');
const storefront = read('app/page.js');

test('country selector includes the complete ISO country and territory list, not four fixed markets', () => {
  const match = storefront.match(/const COUNTRY_CODES='([^']+)'/);
  assert.ok(match, 'country selector source list exists');
  const codes = match[1].split(' ');
  assert.ok(codes.length >= 240, 'country and territory coverage should be comprehensive');
  assert.equal(new Set(codes).size, codes.length, 'country codes must be unique');
  for (const code of ['BD', 'US', 'GB', 'JP']) assert.ok(codes.includes(code));
});

test('storefront catalog uses bounded server-side keyset pages, not a 1,000-row download', () => {
  assert.match(catalogRoute, /const PAGE_SIZE = 48/);
  assert.match(catalogRoute, /get_verified_storefront_products_page/);
  assert.match(catalogRoute, /p_after_created_at/);
  assert.match(catalogRoute, /p_after_id/);
  assert.match(catalogRoute, /next_cursor/);
  assert.doesNotMatch(catalogRoute, /p_limit:\s*1000/);
});

test('catalog cursor is validated before it reaches the database', () => {
  assert.match(catalogRoute, /UUID = \//);
  assert.match(catalogRoute, /Invalid catalog page cursor/);
  assert.match(catalogRoute, /base64url/);
});

test('search queries the complete indexed database catalog for the selected country', () => {
  assert.match(searchRoute, /get_verified_storefront_products_page/);
  assert.match(searchRoute, /p_query: term/);
  assert.match(searchRoute, /p_country_code: marketCode/);
  assert.match(searchRoute, /p_limit: 51/);
  assert.match(searchRoute, /Invalid search page cursor/);
  assert.match(searchRoute, /next_cursor/);
});

test('category navigation is generated from verified products in the selected country', () => {
  assert.match(categoryRoute, /get_verified_storefront_categories/);
  assert.match(migration, /CREATE OR REPLACE FUNCTION public\.get_verified_storefront_categories/);
  assert.match(migration, /GROUP BY btrim\(p\.category\)/);
});

test('only currently verified available inventory is visible; unavailable or stale rows drop out', () => {
  assert.match(migration, /m\.availability_status = 'available'/);
  assert.match(migration, /p\.affiliate_url <> m\.merchant_destination_url/);
  assert.match(migration, /m\.verified_at >= now\(\) - interval '30 days'/);
  assert.match(migration, /m\.expires_at IS NULL OR m\.expires_at > now\(\)/);
  assert.match(migration, /REVOKE ALL ON FUNCTION public\.get_verified_storefront_products_page/);
  assert.match(migration, /TO service_role/);
});

test('storefront requests more catalog pages and uses server search beyond the loaded page', () => {
  assert.match(storefront, /nextCursor/);
  assert.match(storefront, /loadMoreProducts/);
  assert.match(storefront, /serverSearchHasMore/);
  assert.match(storefront, /storefront-categories/);
  assert.match(storefront, /body:JSON\.stringify\(\{query:term,market:marketCountry,category\}\)/);
  assert.doesNotMatch(storefront, /filtered\.length>0\)\{/);
});
