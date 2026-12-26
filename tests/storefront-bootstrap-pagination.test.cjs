'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const page = fs.readFileSync(path.join(__dirname, '..', 'components/StorefrontClient.js'), 'utf8');
const route = fs.readFileSync(path.join(__dirname, '..', 'app/api/storefront-products/route.js'), 'utf8');
const serverPage = fs.readFileSync(path.join(__dirname, '..', 'app/page.js'), 'utf8');

test('initial storefront load obtains market and products in one request', () => {
  assert.match(serverPage, /get_verified_storefront_products_page_v2/);
  assert.match(serverPage, /x-vercel-ip-country/);
  assert.match(serverPage, /searchParams/);
  assert.match(serverPage, /normalizeCountryCode\(query\?\.market\)/);
  assert.ok(serverPage.indexOf('requestedMarket') < serverPage.indexOf("requestHeaders.get('x-vercel-ip-country')"));
  assert.ok(page.includes('initialProducts = []'));
  assert.ok(page.includes('if(initialCatalogLoaded&&Array.isArray(initialProducts))return;'));
  assert.ok(page.includes('initialCatalogLoaded = false'));
  assert.ok(serverPage.includes('initialCatalogLoaded: false'));
  assert.ok(serverPage.includes('initialCatalogLoaded={initial.initialCatalogLoaded}'));
  assert.ok(serverPage.includes('if (!products.length)'));
  assert.ok(serverPage.includes('const discoveryProducts = toDiscoveryProducts(discoveryData)'));
  assert.ok(serverPage.includes('purchase links stay disabled until country availability is verified'));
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
  assert.ok(page.includes('setVisibleCount(count=>count+24)'));
  assert.ok(page.includes('loading="lazy" decoding="async"'));
});
