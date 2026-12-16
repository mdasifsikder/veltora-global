'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const route = fs.readFileSync(path.join(__dirname, '..', 'app/api/storefront-products/route.js'), 'utf8');

test('public catalog is bounded and CDN-cached without caching errors or market-required responses', () => {
  assert.match(route, /DEFAULT_PAGE_SIZE = 48/);
  assert.match(route, /MAX_PAGE_SIZE = 100/);
  assert.match(route, /Math\.min\(Math\.max\(rawLimit, 1\), MAX_PAGE_SIZE\)/);
  assert.match(route, /public, s-maxage=60, stale-while-revalidate=300/);
  assert.match(route, /private, no-store, max-age=0/);
  assert.match(route, /Vary': 'x-vercel-ip-country, x-market-country'/);
});
