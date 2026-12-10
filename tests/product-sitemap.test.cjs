'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { buildProductSitemapEntries } = require('../lib/product-sitemap.cjs');

const now = Date.parse('2026-12-10T06:00:00.000Z');
const product = {
  id: '11111111-1111-4111-8111-111111111111',
  is_published: true,
  link_verified_at: '2026-12-09T06:00:00.000Z',
  affiliate_url: 'https://network.example/track/123',
  created_at: '2026-12-01T06:00:00.000Z',
};
const market = {
  product_id: product.id,
  country_code: 'BD',
  availability_status: 'available',
  currency: 'BDT',
  merchant_destination_url: 'https://merchant.example/item',
  evidence_url: 'https://merchant.example/shipping',
  evidence_type: 'merchant_page',
  verified_at: '2026-12-09T06:00:00.000Z',
  expires_at: '2026-12-20T06:00:00.000Z',
  checkout_embed_enabled: false,
};

test('includes a published product only with a verified tracking link and current country evidence', () => {
  const entries = buildProductSitemapEntries({
    products: [product], markets: [market], baseUrl: 'https://veltora.example', now,
  });
  assert.equal(entries.length, 1);
  assert.equal(entries[0].url, 'https://veltora.example/product/' + product.id + '?market=BD');
});

test('excludes products without a verified affiliate link', () => {
  const entries = buildProductSitemapEntries({
    products: [{ ...product, link_verified_at: null }], markets: [market],
    baseUrl: 'https://veltora.example', now,
  });
  assert.equal(entries.length, 0);
});

test('excludes stale or unverified market evidence', () => {
  const entries = buildProductSitemapEntries({
    products: [product], markets: [{ ...market, verified_at: '2026-10-01T06:00:00.000Z' }],
    baseUrl: 'https://veltora.example', now,
  });
  assert.equal(entries.length, 0);
});

test('deduplicates a product-market pair and keeps distinct markets', () => {
  const entries = buildProductSitemapEntries({
    products: [product],
    markets: [market, market, { ...market, country_code: 'US', currency: 'USD' }],
    baseUrl: 'https://veltora.example', now,
  });
  assert.equal(entries.length, 2);
  assert.ok(entries.some(entry => entry.url.endsWith('?market=BD')));
  assert.ok(entries.some(entry => entry.url.endsWith('?market=US')));
});
