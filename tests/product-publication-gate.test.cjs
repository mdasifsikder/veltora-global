'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const gate = require('../lib/product-publication-gate.cjs');

const now = Date.parse('2026-12-09T19:00:00.000Z');
const currentMarket = {
  country_code: 'US',
  availability_status: 'available',
  merchant_destination_url: 'https://merchant.example/product',
  evidence_url: 'https://merchant.example/shipping',
  evidence_type: 'merchant_terms',
  verified_at: new Date(now - 60_000).toISOString(),
  expires_at: new Date(now + 86_400_000).toISOString()
};

test('link verification is retained only for the exact unchanged affiliate URL', () => {
  const existing = {
    affiliate_url: 'https://tracking.example/click?id=123',
    link_verified_at: new Date(now - 60_000).toISOString()
  };
  assert.equal(gate.resolveVerifiedLinkTimestamp(existing, existing.affiliate_url), existing.link_verified_at);
  assert.equal(gate.resolveVerifiedLinkTimestamp(existing, 'https://tracking.example/click?id=456'), null);
  assert.equal(gate.resolveVerifiedLinkTimestamp(null, existing.affiliate_url), null);
  assert.equal(gate.resolveVerifiedLinkTimestamp({ ...existing, link_verified_at: null }, existing.affiliate_url), null);
  assert.equal(gate.resolveVerifiedLinkTimestamp(existing, existing.affiliate_url, now + 31 * 86400000), null);
  assert.equal(gate.resolveVerifiedLinkTimestamp(existing, existing.affiliate_url, now - 120_000), null);
});

test('publication requires current country-specific merchant evidence', () => {
  assert.equal(gate.hasCurrentMarketEvidence([currentMarket], now), true);
  assert.equal(gate.hasCurrentMarketEvidence([], now), false);
  assert.equal(gate.hasCurrentMarketEvidence([{ ...currentMarket, evidence_url: '' }], now), false);
  assert.equal(gate.hasCurrentMarketEvidence([{ ...currentMarket, evidence_type: 'unknown' }], now), false);
  assert.equal(gate.hasCurrentMarketEvidence([{ ...currentMarket, verified_at: new Date(now - 31 * 86400000).toISOString() }], now), false);
  assert.equal(gate.hasCurrentMarketEvidence([{ ...currentMarket, expires_at: new Date(now - 1).toISOString() }], now), false);
});

test('admin publication route does not trust a browser-supplied link verification timestamp', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'app/api/admin/route.js'), 'utf8');
  assert.match(source, /resolveVerifiedLinkTimestamp\(existingProduct, affiliateUrl\)/);
  assert.match(source, /hasCurrentMarketEvidence\(marketRows\)/);
  assert.doesNotMatch(source, /link_verified_at:\s*p\.link_verified_at/);
});
