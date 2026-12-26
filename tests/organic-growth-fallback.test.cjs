'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { buildOrganicGrowthFallback } = require('../lib/organic-growth-fallback.cjs');

test('fallback creates a multi-channel plan from verified published products', () => {
  const result = buildOrganicGrowthFallback([{
    id: 'product-1',
    title: 'Example Utility',
    category: 'Software',
    description: 'A verified product description.',
    affiliate_url: 'https://partner.example/track',
    partner_name: 'Example Seller'
  }], 4, { status: 'not_configured' });

  assert.match(result, /Tracked affiliate outbound clicks in the last 7 days: 4/);
  assert.match(result, /not visits, orders or commissions/);
  assert.match(result, /Pinterest pin draft/);
  assert.match(result, /YouTube Shorts draft/);
  assert.match(result, /SEVEN-DAY EXECUTION SEQUENCE/);
  assert.match(result, /not volume-validated/);
  assert.match(result, /No social account is accessed/);
});

test('fallback uses measured GA4 and Search Console snapshot rows when connected', () => {
  const result = buildOrganicGrowthFallback([{
    id: 'product-1', title: 'Verified Utility', category: 'Software',
    affiliate_url: 'https://partner.example/track', market_evidence_status: 'verified',
    verified_market_count: 242, verified_market_codes: ['BD', 'US']
  }], 4, {
    status: 'connected',
    source: 'OpenSEO dated snapshot',
    generatedAt: '2026-12-26T06:23:24.096Z',
    snapshot: true,
    liveApiStatus: 'not_configured',
    ga4: { rows: [{ channel: 'Organic Search', sessions: 3, users: 1 }] },
    searchConsole: { rows: [{ query: 'veltora', clicks: 0, impressions: 3, position: 4 }] }
  });
  assert.match(result, /OpenSEO dated snapshot/);
  assert.match(result, /Organic Search/);
  assert.match(result, /veltora/);
  assert.match(result, /242 country\/territory codes \(BD, US, plus 240 more\)/);
  assert.match(result, /Live Google API service-account access is not configured/);
});

test('fallback excludes products without verified HTTPS affiliate destinations', () => {
  const result = buildOrganicGrowthFallback([
    { id: 'bad', title: 'Unverified Product', affiliate_url: 'javascript:alert(1)' },
    { id: 'no-link', title: 'Missing Link' }
  ], 0, { status: 'not_configured' });

  assert.match(result, /reviewed: 0/);
  assert.match(result, /do not invent product-led articles/);
  assert.doesNotMatch(result, /Unverified Product/);
});

test('fallback distinguishes missing Google analytics from measured traffic', () => {
  const result = buildOrganicGrowthFallback([], 0, { status: 'not_configured' });
  assert.match(result, /GA4\/Search Console read-only evidence is unavailable/);
  assert.match(result, /Do not report sessions, users, rankings, impressions or search volume/);
  assert.match(result, /No eligible published product records were supplied/);
});
