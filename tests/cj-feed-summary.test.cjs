const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeCjFeedSummary, mergeCjFeedProductRows, isValidCjFeedId } = require('../lib/cj-feed-summary.cjs');

test('separates all joined advertiser feeds from shopping-only feed totals', () => {
  const summary = normalizeCjFeedSummary({
    data: {
      allFeeds: { totalCount: 2, count: 2, resultList: [
        { adId: '10', advertiserId: '7', advertiserName: 'Merchant', feedName: 'Shop', language: 'de', sourceFeedType: 'GOOGLE', productCount: 53 },
        { adId: '11', advertiserId: '7', advertiserName: 'Merchant', feedName: 'Travel', sourceFeedType: 'TRAVEL', productCount: 45 }
      ] },
      shoppingFeeds: { totalCount: 1, count: 1, resultList: [
        { adId: '10', advertiserId: '7', feedName: 'Shop', productCount: 53 }
      ] }
    }
  });
  assert.equal(summary.status, 'complete');
  assert.equal(summary.all.product_count, 98);
  assert.equal(summary.shopping.product_count, 53);
  assert.equal(summary.non_shopping_product_count, 45);
});

test('marks incomplete feed summary pages as partial', () => {
  const summary = normalizeCjFeedSummary({
    data: {
      allFeeds: { totalCount: 3, count: 1, resultList: [{ adId: '10', productCount: 5 }] },
      shoppingFeeds: { totalCount: 1, count: 1, resultList: [{ adId: '10', productCount: 5 }] }
    }
  });
  assert.equal(summary.status, 'partial');
  assert.equal(summary.all.complete, false);
});

test('does not count malformed feed IDs or duplicate feed IDs', () => {
  const summary = normalizeCjFeedSummary({
    data: {
      allFeeds: { totalCount: 2, count: 2, resultList: [
        { adId: '10', productCount: 4 },
        { adId: '10', productCount: 4 },
        { adId: 'bad', productCount: 100 }
      ] },
      shoppingFeeds: { totalCount: 0, count: 0, resultList: [] }
    }
  });
  assert.equal(summary.all.feed_count, 1);
  assert.equal(summary.all.product_count, 4);
});

test('feed summaries retain language and duplicate product IDs prefer the English feed', () => {
  const summary = normalizeCjFeedSummary({
    data: {
      allFeeds: { totalCount: 2, count: 2, resultList: [
        { adId: '10', advertiserId: '7', feedName: 'DE Feed', language: 'de', productCount: 2 },
        { adId: '11', advertiserId: '7', feedName: 'EN Feed', language: 'en', productCount: 2 }
      ] },
      shoppingFeeds: { totalCount: 2, count: 2, resultList: [
        { adId: '10', advertiserId: '7', feedName: 'DE Feed', language: 'de', productCount: 2 },
        { adId: '11', advertiserId: '7', feedName: 'EN Feed', language: 'en', productCount: 2 }
      ] }
    }
  });
  assert.equal(summary.shopping.feeds[1].language, 'en');
  const merged = mergeCjFeedProductRows([
    { advertiserId: '7', id: 'p1', title: 'Deutscher Titel', sourceFeedLanguage: 'de' },
    { advertiserId: '7', id: 'p1', title: 'English title', sourceFeedLanguage: 'en' },
    { advertiserId: '7', id: 'p2', title: 'Another English title', sourceFeedLanguage: 'en' }
  ]);
  assert.equal(merged.length, 2);
  assert.equal(merged.find(row => row.id === 'p1').title, 'English title');
});

test('validates numeric CJ ad IDs without escaping the digit class', () => {
  assert.equal(isValidCjFeedId('15374068'), true);
  assert.equal(isValidCjFeedId('15389918'), true);
  assert.equal(isValidCjFeedId(''), false);
  assert.equal(isValidCjFeedId('ad-15374068'), false);
});

test('flags stale CJ Shopping feeds using a deterministic freshness threshold', () => {
  const summary = normalizeCjFeedSummary({
    data: {
      allFeeds: { totalCount: 2, count: 2, resultList: [
        { adId: '10', advertiserId: '7', feedName: 'Old feed', productCount: 53, lastUpdated: '2026-10-21T11:00:18.410Z' },
        { adId: '11', advertiserId: '7', feedName: 'Fresh feed', productCount: 45, lastUpdated: '2026-12-25T10:00:00.000Z' }
      ] },
      shoppingFeeds: { totalCount: 2, count: 2, resultList: [
        { adId: '10', advertiserId: '7', feedName: 'Old feed', productCount: 53, lastUpdated: '2026-10-21T11:00:18.410Z' },
        { adId: '11', advertiserId: '7', feedName: 'Fresh feed', productCount: 45, lastUpdated: '2026-12-25T10:00:00.000Z' }
      ] }
    }
  }, { nowMs: Date.parse('2026-12-30T00:00:00.000Z'), staleAfterMs: 30 * 86400000 });
  assert.equal(summary.freshness_status, 'stale');
  assert.equal(summary.stale_feed_count, 1);
  assert.equal(summary.stale_feeds[0].ad_id, '10');
  assert.equal(summary.shopping.feeds[0].age_days, 69);
  assert.equal(summary.shopping.feeds[0].stale, true);
  assert.equal(summary.shopping.feeds[1].stale, false);
});
