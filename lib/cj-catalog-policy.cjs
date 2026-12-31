'use strict';

function assessFeedFreshness(summary) {
  const feeds = Array.isArray(summary?.shopping?.feeds) ? summary.shopping.feeds : [];
  const status = String(summary?.status || 'unavailable');
  const freshnessStatus = String(summary?.freshness_status || summary?.shopping?.freshness_status || 'unknown');
  const staleFeeds = feeds.filter(feed => feed?.stale === true || (Number.isFinite(Number(feed?.age_days)) && Number(feed.age_days) > 30));
  const pauseIngestion = status === 'complete' && (freshnessStatus !== 'current' || staleFeeds.length > 0);
  return {
    pauseIngestion,
    freshness_status: freshnessStatus,
    stale_feed_count: staleFeeds.length,
    feeds: feeds.map(feed => ({
      ad_id: String(feed?.ad_id || ''),
      feed_name: String(feed?.feed_name || ''),
      last_updated: String(feed?.last_updated || ''),
      age_days: Number.isFinite(Number(feed?.age_days)) ? Number(feed.age_days) : null,
      stale: feed?.stale === true || (Number.isFinite(Number(feed?.age_days)) && Number(feed.age_days) > 30)
    }))
  };
}

module.exports = { assessFeedFreshness };
