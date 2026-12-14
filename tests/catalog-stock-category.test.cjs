'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const migration = fs.readFileSync(path.join(root, 'supabase/migrations/20261214161734_catalog_stock_tracking_and_dynamic_categories.sql'), 'utf8');
const sortIndexMigration = fs.readFileSync(path.join(root, 'supabase/migrations/20261214162500_catalog_keyset_ordering_index.sql'), 'utf8');
const categoryRoute = fs.readFileSync(path.join(root, 'app/api/storefront-categories/route.js'), 'utf8');
const page = fs.readFileSync(path.join(root, 'app/page.js'), 'utf8');
const cjSearch = fs.readFileSync(path.join(root, 'app/api/network-search/route.js'), 'utf8');

test('stock state is stored per product and country with bounded freshness', () => {
  for (const required of [
    'stock_status text NOT NULL DEFAULT',
    'stock_quantity integer',
    'stock_source text NOT NULL DEFAULT',
    'stock_checked_at timestamptz',
    'stock_expires_at timestamptz',
    "m.stock_status<>'out_of_stock'",
    "m.stock_checked_at>=now()-interval '24 hours'",
    'apply_product_market_stock_update'
  ]) assert.ok(migration.includes(required), 'missing stock control: ' + required);
  assert.match(migration, /REVOKE ALL ON FUNCTION public\.apply_product_market_stock_update[\s\S]*FROM PUBLIC,anon,authenticated/);
  assert.match(migration, /GRANT EXECUTE ON FUNCTION public\.apply_product_market_stock_update[\s\S]*TO service_role/);
});

test('verified category facets are generated per country, not limited to the first product page', () => {
  assert.match(migration, /CREATE OR REPLACE FUNCTION public\.get_verified_storefront_categories/);
  assert.match(migration, /GROUP BY btrim\(p\.category\)/);
  assert.match(migration, /GRANT EXECUTE ON FUNCTION public\.get_verified_storefront_categories[\s\S]*TO service_role/);
  assert.match(categoryRoute, /get_verified_storefront_categories/);
  assert.match(categoryRoute, /adminDb\(\)/);
  assert.match(page, /\/api\/storefront-categories\?country=/);
  assert.match(page, /marketCategories/);
  assert.ok(page.includes("catalogParams.set('category',category)"));
});

test('CJ network discovery reads provider stock state but keeps unverified matches non-purchasable', () => {
  assert.match(cjSearch, /Shopping \{ imageLink availability \}/);
  assert.match(cjSearch, /OUT_OF_STOCK: 'out_of_stock'/);
  assert.match(cjSearch, /network_stock_checked_at/);
  assert.match(cjSearch, /purchase_enabled: false/);
  assert.match(cjSearch, /network_stock_source: 'cj'/);
});

test('storefront exposes all 249 unique ISO country and territory choices', () => {
  const match = page.match(/const COUNTRY_CODES='([^']+)'/);
  assert.ok(match, 'country list must be present');
  const codes = match[1].split(' ');
  assert.equal(codes.length, 249);
  assert.equal(new Set(codes).size, 249);
  assert.ok(codes.every(code => /^[A-Z]{2}$/.test(code)));
  for (const code of ['BD', 'US', 'GB', 'JP', 'DE', 'NG', 'BR', 'IN', 'AE', 'ZA', 'SG', 'CA']) {
    assert.ok(codes.includes(code), 'missing country code: ' + code);
  }
});
