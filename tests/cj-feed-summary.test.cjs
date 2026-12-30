const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeCjFeedSummary } = require('../lib/cj-feed-summary.cjs');

test('separates all joined advertiser feeds from shopping-only feed totals', () => {
  const summary = normalizeCjFeedSummary({
    data: {
      allFeeds: { totalCount: 2, count: 2, resultList: [
        { adId: '10', advertiserId: '7', advertiserName: 'Merchant', feedName: 'Shop', sourceFeedType: 'GOOGLE', productCount: 53 },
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
