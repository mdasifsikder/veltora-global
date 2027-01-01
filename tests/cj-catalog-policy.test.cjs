'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { assessFeedFreshness } = require('../lib/cj-catalog-policy.cjs');

test('pauses CJ catalog ingestion when every joined shopping feed is stale', () => {
  const result = assessFeedFreshness({
    status: 'complete',
    freshness_status: 'stale',
    shopping: { feeds: [
      { ad_id: '15374068', feed_name: 'DE', last_updated: '2026-10-21T11:00:18.410Z', age_days: 70, stale: true },
      { ad_id: '15389918', feed_name: 'EN', last_updated: '2026-10-21T10:22:33.921Z', age_days: 70, stale: true }
    ] }
  });
  assert.equal(result.pauseIngestion, true);
  assert.equal(result.stale_feed_count, 2);
  assert.equal(result.fresh_feed_count, 0);
});

test('allows current joined feeds to import even when a separate feed is stale', () => {
  const result = assessFeedFreshness({
    status: 'complete',
    freshness_status: 'stale',
    shopping: { feeds: [
      { ad_id: '10', feed_name: 'Old', last_updated: '2026-10-01T10:00:00.000Z', age_days: 90, stale: true },
      { ad_id: '11', feed_name: 'Fresh', last_updated: '2026-12-31T10:00:00.000Z', age_days: 1, stale: false }
    ] }
  });
  assert.equal(result.pauseIngestion, false);
  assert.equal(result.fresh_feed_count, 1);
  assert.deepEqual(result.fresh_feeds.map(feed => feed.ad_id), ['11']);
  assert.equal(result.stale_feed_count, 1);
});

test('allows ingestion when all joined shopping feeds are current', () => {
  const result = assessFeedFreshness({
    status: 'complete',
    freshness_status: 'current',
    shopping: { feeds: [
      { ad_id: '10', last_updated: '2026-12-30T10:00:00.000Z', age_days: 1, stale: false }
    ] }
  });
  assert.equal(result.pauseIngestion, false);
  assert.equal(result.fresh_feed_count, 1);
});

test('pauses ingestion when a complete feed summary has unknown freshness', () => {
  const result = assessFeedFreshness({
    status: 'complete',
    freshness_status: 'unknown',
    shopping: { feeds: [{ ad_id: '10', last_updated: '', age_days: null, stale: false }] }
  });
  assert.equal(result.pauseIngestion, true);
  assert.equal(result.unknown_feed_count, 1);
});

test('does not pause the fallback path when the feed summary is unavailable', () => {
  const result = assessFeedFreshness({ status: 'unavailable' });
  assert.equal(result.pauseIngestion, false);
});
