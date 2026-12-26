'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeOpenSeoAnalyticsSnapshot } = require('../lib/openseo-analytics-snapshot.cjs');

const now = new Date('2026-12-26T14:00:00.000Z');
const validSnapshot = {
  generatedAt: '2026-12-26T06:23:24.096Z',
  sync: { status: 'success' },
  ga4: {
    propertyId: 'properties/567560015',
    trafficChannels: [{ channel: 'Organic Search', sessions: 3, users: 1, engagedSessions: 3 }]
  },
  searchConsole: {
    property: 'https://veltora-global.vercel.app/',
    rows: [{ query: 'veltora', clicks: 0, impressions: 1, position: 4 }],
    totalClicks: 0,
    totalImpressions: 3
  },
  dateRanges: {
    ga4: { startDate: '2026-11-28', endDate: '2026-12-25' },
    searchConsole: { startDate: '2026-11-26', endDate: '2026-12-23', dataState: 'final' }
  }
};

test('accepts a recent successful OpenSEO snapshot and normalizes GA4 trafficChannels', () => {
  const result = normalizeOpenSeoAnalyticsSnapshot(validSnapshot, {
    now, siteUrl: 'https://veltora-global.vercel.app', ga4PropertyId: '567560015'
  });
  assert.equal(result.status, 'connected');
  assert.equal(result.source, 'OpenSEO dated snapshot');
  assert.equal(result.snapshot, true);
  assert.equal(result.ga4.rows[0].channel, 'Organic Search');
  assert.equal(result.ga4.rows[0].sessions, 3);
  assert.equal(result.searchConsole.rows[0].query, 'veltora');
  assert.equal(result.searchConsole.totalImpressions, 3);
});

test('rejects snapshots for another site or another GA4 property', () => {
  assert.equal(normalizeOpenSeoAnalyticsSnapshot(validSnapshot, {
    now, siteUrl: 'https://other.example'
  }), null);
  assert.equal(normalizeOpenSeoAnalyticsSnapshot(validSnapshot, {
    now, siteUrl: 'https://veltora-global.vercel.app', ga4PropertyId: '999'
  }), null);
});

test('rejects stale, future-dated and unsuccessful snapshots', () => {
  assert.equal(normalizeOpenSeoAnalyticsSnapshot({
    ...validSnapshot, generatedAt: '2026-12-20T00:00:00.000Z'
  }, { now, siteUrl: 'https://veltora-global.vercel.app' }), null);
  assert.equal(normalizeOpenSeoAnalyticsSnapshot({
    ...validSnapshot, generatedAt: '2026-12-27T00:00:00.000Z'
  }, { now, siteUrl: 'https://veltora-global.vercel.app' }), null);
  assert.equal(normalizeOpenSeoAnalyticsSnapshot({
    ...validSnapshot, sync: { status: 'failed' }
  }, { now, siteUrl: 'https://veltora-global.vercel.app' }), null);
});
