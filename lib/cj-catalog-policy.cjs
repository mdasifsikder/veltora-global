'use strict';

function assessFeedFreshness(summary) {
  const feeds = Array.isArray(summary?.shopping?.feeds) ? summary.shopping.feeds : [];
  const status = String(summary?.status || 'unavailable');
  const freshnessStatus = String(summary?.freshness_status || summary?.shopping?.freshness_status || 'unknown');
  const isStale = feed => feed?.stale === true || (Number.isFinite(Number(feed?.age_days)) && Number(feed.age_days) > 30);
  const staleFeeds = feeds.filter(isStale);
  const unknownFeeds = feeds.filter(feed => feed?.age_days == null || !String(feed?.last_updated || '').trim());
  const freshFeeds = feeds.filter(feed => !isStale(feed) && feed?.age_days != null && String(feed?.last_updated || '').trim());
  // Do not let one expired feed block independent, current feeds. Unknown dates
  // are never treated as fresh. If every joined feed is stale/unknown, pause.
  const pauseIngestion = status === 'complete' && feeds.length > 0 && freshFeeds.length === 0;
  return {
    pauseIngestion,
    freshness_status: freshnessStatus,
    stale_feed_count: staleFeeds.length,
    unknown_feed_count: unknownFeeds.length,
    fresh_feed_count: freshFeeds.length,
    fresh_feeds: freshFeeds.map(feed => ({ ...feed })),
    stale_feeds: staleFeeds.map(feed => ({ ...feed })),
    unknown_feeds: unknownFeeds.map(feed => ({ ...feed })),
    feeds: feeds.map(feed => ({
      ad_id: String(feed?.ad_id || ''),
      feed_name: String(feed?.feed_name || ''),
      last_updated: String(feed?.last_updated || ''),
      age_days: Number.isFinite(Number(feed?.age_days)) ? Number(feed.age_days) : null,
      stale: isStale(feed),
      fresh: freshFeeds.includes(feed)
    }))
  };
}

module.exports = { assessFeedFreshness };
