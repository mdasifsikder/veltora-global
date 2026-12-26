'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { SPECIALIST_HANDOFFS, buildTrafficGrowthPlan } = require('../lib/traffic-growth-agent.cjs');

test('traffic plan separates visitor traffic from outbound clicks and commissions', () => {
  const result = buildTrafficGrowthPlan({
    products: [{ id: '1', title: 'Verified App', category: 'Software', description: 'Verified details.', affiliate_url: 'https://partner.example/link', is_published: true }],
    clicks7d: 5,
    clicks28d: 12,
    conversions: [{ status: 'approved' }, { status: 'pending' }],
    googleReport: { status: 'not_configured' }
  });
  assert.match(result, /5 in 7 days; 12 in 28 days/);
  assert.match(result, /not site visits/);
  assert.match(result, /1 approved; 1 pending/);
  assert.match(result, /GA4\/Search Console read-only connection is missing/);
});

test('traffic plan excludes unpublished and non-HTTPS products', () => {
  const result = buildTrafficGrowthPlan({
    products: [
      { title: 'Draft App', affiliate_url: 'https://partner.example/draft', is_published: false },
      { title: 'Unsafe App', affiliate_url: 'http://partner.example/link', is_published: true }
    ]
  });
  assert.match(result, /0 published products with HTTPS affiliate destinations/);
  assert.match(result, /Do not create product-led campaigns or invent listings/);
  assert.doesNotMatch(result, /Draft App|Unsafe App/);
});

test('traffic plan includes actual dated GA4 and Search Console evidence when connected', () => {
  const result = buildTrafficGrowthPlan({
    googleReport: {
      status: 'connected',
      source: 'OpenSEO dated snapshot',
      generatedAt: '2026-12-26T06:23:24.096Z',
      ga4: { rows: [{ channel: 'Organic Search', sessions: 3, users: 1 }] },
      searchConsole: { rows: [{ query: 'veltora', clicks: 0, impressions: 3, position: 4 }] }
    }
  });
  assert.match(result, /OpenSEO dated snapshot/);
  assert.match(result, /Organic Search/);
  assert.match(result, /veltora/);
});

test('traffic plans use current country evidence instead of implying every market is unverified', () => {
  const result = buildTrafficGrowthPlan({
    products: [{
      id: '1', title: 'Verified App', category: 'Software',
      affiliate_url: 'https://partner.example/link', is_published: true,
      market_evidence_status: 'verified', verified_market_count: 2,
      verified_market_codes: ['BD', 'US']
    }]
  });
  assert.match(result, /2 country\/territory codes \(BD, US\)/);
  assert.match(result, /does not guarantee postal-code delivery or stock/);
});

test('traffic growth has actionable organic channels and owner-safe limits', () => {
  const result = buildTrafficGrowthPlan();
  for (const phrase of ['SEARCH ENGINE DISCOVERY', 'Pinterest', 'YouTube Shorts', 'COMMUNITY & REFERRAL DISCOVERY', 'SEVEN-DAY TEST CYCLE', 'No fake traffic']) {
    assert.ok(result.includes(phrase), 'missing section: ' + phrase);
  }
  assert.deepEqual(SPECIALIST_HANDOFFS.map(x => x.agentId), ['seo-agent', 'content-agent', 'marketing-agent']);
});
