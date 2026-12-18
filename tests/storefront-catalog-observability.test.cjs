'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const route = fs.readFileSync(path.join(__dirname, '..', 'app/api/storefront-products/route.js'), 'utf8');

test('storefront catalog failures emit safe operational diagnostics', () => {
  assert.ok(route.includes("logCatalogFailure('rpc', error, marketCode)"));
  assert.ok(route.includes("logCatalogFailure('initialization', error, marketCode)"));
  assert.ok(route.includes("errorCode: typeof error?.code === 'string' ? error.code : 'unknown'"));
  assert.ok(route.includes("errorName: typeof error?.name === 'string' ? error.name : 'Error'"));
  assert.ok(!route.includes('error.message'));
  assert.ok(!route.includes('error.details'));
  assert.ok(!route.includes('error.hint'));
  assert.ok(!route.includes('service_role'));
});

test('storefront catalog failures return empty verified results instead of fabricated sample products', () => {
  assert.ok(route.includes('catalog_degraded: true'));
  assert.ok(route.includes('products: []'));
  assert.ok(route.includes('No unverified products are displayed.'));
  assert.ok(route.includes('The verified product database is temporarily unreachable.'));
  assert.ok(route.includes("'Cache-Control': 'private, no-store, max-age=0'"));
  assert.ok(!route.includes('getSampleCatalog'));
  assert.ok(!route.includes('sample_mode'));
  assert.ok(!route.includes('status: 503'));
});

test('empty country catalogs never return sample products', () => {
  assert.ok(route.includes('No verified affiliate offers are available for this country yet.'));
  assert.ok(route.includes('Select a country to see verified seller offers.'));
  assert.ok(!route.includes('sample-catalog'));
});
