function normalizeCjFeedSummary(payload) {
  const data = payload && payload.data ? payload.data : {};
  const normalize = (value) => {
    const rows = Array.isArray(value?.resultList) ? value.resultList : [];
    const feeds = rows.filter(row => /^\\d+$/.test(String(row?.adId || ''))).map(row => ({
      ad_id: String(row.adId),
      advertiser_id: String(row.advertiserId || ''),
      advertiser_name: String(row.advertiserName || ''),
      feed_name: String(row.feedName || ''),
      source_feed_type: String(row.sourceFeedType || ''),
      product_count: Math.max(0, Number(row.productCount) || 0),
      currency: String(row.currency || ''),
      advertiser_country: String(row.advertiserCountry || ''),
      last_updated: String(row.lastUpdated || '')
    }));
    const unique = [...new Map(feeds.map(feed => [feed.ad_id, feed])).values()];
    const reported = Math.max(0, Number(value?.totalCount) || 0);
    const returned = Number(value?.count ?? rows.length) || 0;
    return {
      feeds: unique,
      feed_count: unique.length,
      product_count: unique.reduce((sum, feed) => sum + feed.product_count, 0),
      reported_feed_count: reported,
      returned_feed_count: returned,
      complete: reported === 0 || returned >= reported
    };
  };
  const all = normalize(data.allFeeds);
  const shopping = normalize(data.shoppingFeeds);
  return {
    status: data.allFeeds && data.shoppingFeeds ? (all.complete && shopping.complete ? 'complete' : 'partial') : 'unavailable',
    all,
    shopping,
    non_shopping_product_count: Math.max(0, all.product_count - shopping.product_count)
  };
}
module.exports = { normalizeCjFeedSummary };
