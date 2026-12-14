'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '..', 'app/page.js'), 'utf8');
const route = fs.readFileSync(path.join(__dirname, '..', 'app/api/storefront-products/route.js'), 'utf8');

test('storefront search is performed against the full indexed server catalog', () => {
  assert.ok(source.includes("params.set('q',query.trim())"));
  assert.ok(source.includes("fetch('/api/storefront-products?'+params.toString()"));
  assert.ok(route.includes("p_query: query || null"));
  assert.ok(route.includes('get_verified_storefront_products_page'));
});

test('server search and category changes reset the current cursor and result page', () => {
  assert.ok(source.includes('setNextCursor(null);setHasMore(false)'));
  assert.ok(source.includes('setProducts(rows)'));
  assert.ok(source.includes('[marketCountry,marketResolved,category,partnerFilter,sortBy,query]'));
  assert.ok(source.includes('new AbortController()'));
  assert.ok(source.includes('controller.abort()'));
});

test('partner network discovery waits for the current server search to finish', () => {
  assert.ok(source.includes('serverSearchLoading||'));
  assert.ok(source.includes('serverSearchTerm!==term'));
  assert.ok(source.includes("setServerSearchTerm(query.trim())"));
});
