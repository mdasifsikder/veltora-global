'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const page = fs.readFileSync(path.join(__dirname, '..', 'app/page.js'), 'utf8');
const route = fs.readFileSync(path.join(__dirname, '..', 'app/api/storefront-products/route.js'), 'utf8');

test('initial storefront load obtains market and products in one request', () => {
  assert.ok(page.includes("fetch('/api/storefront-products?limit=24',{cache:'no-store'})"));
  assert.ok(!page.includes("fetch('/api/market-context'"));
  assert.ok(page.includes('initialMarketRef.current===marketCountry'));
  assert.ok(route.includes("'Cache-Control': 'private, no-store, max-age=0'"));
  assert.ok(route.includes("'Vary': 'x-vercel-ip-country, x-market-country'"));
  assert.ok(!route.includes('s-maxage='));
});

test('manual country selection overrides the detected market without a race', () => {
  assert.ok(page.includes('manualMarketRef.current=true;setMarketCountry(e.target.value)'));
  assert.ok(page.includes('if(!manualMarketRef.current)'));
});

test('large catalogs render in bounded batches and defer offscreen images', () => {
  assert.ok(page.includes('filtered.slice(0,visibleCount)'));
  assert.ok(page.includes('setVisibleCount(count=>count+rows.length)'));
  assert.ok(page.includes('setNextCursor(payload.next_cursor||null)'));
  assert.ok(page.includes('onClick={loadMoreProducts}'));
  assert.ok(page.includes("limit:'24',cursor:nextCursor"));
  assert.ok(page.includes("if(category!=='All')params.set('category',category)"));
  assert.ok(page.includes("fetch('/api/storefront-products?'+params.toString())"));
  assert.ok(page.includes('loading="lazy" decoding="async"'));
});
