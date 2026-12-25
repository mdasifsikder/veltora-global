'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const migration = fs.readFileSync(path.join(root, 'supabase/migrations/20261220092129_storefront_cj_feed_price.sql'), 'utf8');
const api = fs.readFileSync(path.join(root, 'app/api/storefront-products/route.js'), 'utf8');
const page = fs.readFileSync(path.join(root, 'components/StorefrontClient.js'), 'utf8');

test('storefront returns original CJ feed price separately from country-local price', () => {
  assert.match(migration, /get_verified_storefront_products_page_v2/);
  assert.match(migration, /feed_price numeric,\s*feed_currency text/);
  assert.match(migration, /CASE WHEN p\.supplier_price > 0 THEN p\.supplier_price ELSE NULL END AS feed_price,[\s\S]*p\.currency AS feed_currency/);
  assert.match(migration, /GRANT EXECUTE ON FUNCTION public\.get_verified_storefront_products_page_v2[\s\S]*TO service_role/);
  assert.match(migration, /REVOKE ALL ON FUNCTION public\.get_verified_storefront_products_page_v2[\s\S]*FROM PUBLIC, anon, authenticated/);
  assert.match(api, /rpc\(['"]get_verified_storefront_products_page_v2['"]/);
});

test('storefront never presents a network feed price as country-local currency', () => {
  assert.match(page, /Seller listing:/);
  assert.match(page, /product\.feed_price/);
  assert.match(page, /product\.feed_currency/);
  assert.match(page, /product\.market_price/);
});
