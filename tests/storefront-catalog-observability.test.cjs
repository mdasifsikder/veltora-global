'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const route = fs.readFileSync(path.join(__dirname, '..', 'app/api/storefront-products/route.js'), 'utf8');

test('storefront catalog failures emit safe operational diagnostics', () => {
  assert.match(route, /logCatalogFailure\('rpc', error, marketCode\)/);
  assert.match(route, /logCatalogFailure\('initialization', error, marketCode\)/);
  assert.match(route, /errorCode: typeof error\?\.code === 'string' \? error\.code : 'unknown'/);
  assert.match(route, /errorName: typeof error\?\.name === 'string' \? error\.name : 'Error'/);
  assert.doesNotMatch(route, /console\.error\([^\n]*(?:error\.message|error\.details|error\.hint)/);
  assert.doesNotMatch(route, /console\.error\([^\n]*affiliate_url|console\.error\([^\n]*service_role/i);
});

test('storefront catalog failures remain generic, uncached 503 responses', () => {
  assert.match(route, /status: 503[\s\S]*headers: \{ 'Cache-Control': 'no-store' \}/);
  assert.match(route, /Country-specific product availability is temporarily unavailable\./);
  assert.match(route, /Product catalog is temporarily unavailable\./);
});
