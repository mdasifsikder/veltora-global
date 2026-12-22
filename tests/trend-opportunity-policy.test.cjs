const test = require('node:test');
const assert = require('node:assert/strict');
const { evaluateTrendOpportunity } = require('../lib/trend-opportunity-policy.cjs');

const now = Date.parse('2026-12-22T00:00:00Z');
const base = {
  signal_type: 'rising_search_interest',
  geography: 'US',
  sources: [{ url: 'https://trends.example/report', title: 'Verified demand report', published_at: '2026-12-01T00:00:00Z' }],
  network_product_id: 'cj-product-123',
  network_advertiser_id: '6260179',
  network_catalog_id: 'cj-catalog-1',
  advertiser_joined: true,
  advertiser_active: true,
  affiliate_url: 'https://www.example.com/?a=verified',
  product_title: 'Example Software',
  category: 'Software'
};

test('a sourced trend with exact joined CJ item identity can only enter draft ingestion', () => {
  const result = evaluateTrendOpportunity(base, now);
  assert.equal(result.status, 'eligible_for_catalog_draft');
  assert.equal(result.may_publish, false);
  assert.equal(result.requires_product_quality_gate, true);
});

test('trend popularity without an exact joined advertiser feed match stays research-only', () => {
  const result = evaluateTrendOpportunity({ ...base, network_product_id: '', advertiser_joined: false }, now);
  assert.equal(result.status, 'research_only');
  assert.equal(result.may_publish, false);
  assert.ok(result.reasons.length >= 2);
});

test('stale or undated sources cannot qualify', () => {
  const result = evaluateTrendOpportunity({
    ...base,
    sources: [{ url: 'https://trends.example/report', title: 'Old report', published_at: '2025-01-01T00:00:00Z' }]
  }, now);
  assert.equal(result.status, 'research_only');
});

test('non-HTTPS source and tracking URLs are rejected', () => {
  const result = evaluateTrendOpportunity({
    ...base,
    affiliate_url: 'http://example.com/tracking',
    sources: [{ url: 'http://trends.example/report', title: 'Demand report', published_at: '2026-12-01T00:00:00Z' }]
  }, now);
  assert.equal(result.status, 'research_only');
});

test('unknown signal types and malformed geography remain research-only', () => {
  const result = evaluateTrendOpportunity({ ...base, signal_type: 'viral_claim', geography: 'Worldwide' }, now);
  assert.equal(result.status, 'research_only');
});
