'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const route = fs.readFileSync(path.join(__dirname, '..', 'app/api/storefront-products/route.js'), 'utf8');

test('storefront catalog failures emit safe operational diagnostics', () => {
  assert.ok(route.includes("logCatalogFailure('catalog', error, marketCode)"));
  assert.ok(route.includes("logCatalogFailure('catalog', error, marketCode)"));
  assert.ok(route.includes("errorCode: typeof error?.code === 'string' ? error.code : 'unknown'"));
  assert.ok(route.includes("errorName: typeof error?.name === 'string' ? error.name : 'Error'"));
  assert.ok(!route.includes('error: error.message'));
  assert.ok(!route.includes('error.details'));
  assert.ok(!route.includes('error.hint'));
  assert.ok(!route.includes('service_role'));
});

test('storefront catalog failures remain generic, uncached 503 responses', () => {
  assert.ok(route.includes('status: 503'));
  assert.match(route, /const headers = \{ 'Cache-Control': 'private, no-store, max-age=0'/);
  assert.ok(route.includes('Country-specific product availability is temporarily unavailable.'));
  assert.ok(route.includes('Country-specific product availability is temporarily unavailable.'));
});
