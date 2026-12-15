'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { auditCatalogQuality } = require('../lib/catalog-quality-audit.cjs');

const now = new Date('2026-12-15T12:00:00.000Z');
const product = {
  id: 'p1', title: 'Sample item',
  affiliate_url: 'https://click.example.net/p/1',
  merchant_url: 'https://merchant.example.com/item/1',
  link_verified_at: '2026-12-15T11:00:00.000Z'
};
const market = {
  product_id: 'p1', country_code: 'US', availability_status: 'available',
  evidence_type: 'network_api', verified_at: '2026-12-15T11:00:00.000Z',
  expires_at: '2026-12-16T11:00:00.000Z', stock_status: 'in_stock',
  stock_checked_at: '2026-12-15T11:00:00.000Z',
  stock_expires_at: '2026-12-15T13:00:00.000Z'
};

test('provider-issued link, country evidence and fresh stock pass the publication readiness audit', () => {
  const result = auditCatalogQuality([product], [market], now);
  assert.equal(result.linkVerified, 1);
  assert.equal(result.marketVerified, 1);
  assert.equal(result.stockFresh, 1);
  assert.equal(result.publishReady, 1);
  assert.equal(result.blocked, 0);
});

test('missing or stale provider tracking evidence blocks product readiness', () => {
  const result = auditCatalogQuality([{ ...product, link_verified_at: null }], [market], now);
  assert.equal(result.linkBlocked, 1);
  assert.equal(result.publishReady, 0);
  assert.ok(result.issues.some(issue => issue.code === 'provider_tracking_evidence_missing_or_stale'));
});

test('unknown country delivery and stale stock never become verified by inference', () => {
  const unknown = { ...market, availability_status: 'unknown', verified_at: null, stock_expires_at: '2026-12-15T11:00:00.000Z' };
  const result = auditCatalogQuality([product], [unknown], now);
  assert.equal(result.marketBlocked, 1);
  assert.equal(result.stockUnverified, 1);
  assert.equal(result.publishReady, 0);
});

test('out-of-stock rows do not pass the stock gate', () => {
  const result = auditCatalogQuality([product], [{ ...market, stock_status: 'out_of_stock' }], now);
  assert.equal(result.stockFresh, 0);
  assert.equal(result.publishReady, 0);
});

test('tracking URL must be distinct from the merchant destination', () => {
  const same = { ...product, affiliate_url: product.merchant_url };
  const result = auditCatalogQuality([same], [market], now);
  assert.equal(result.linkBlocked, 1);
  assert.equal(result.publishReady, 0);
});
