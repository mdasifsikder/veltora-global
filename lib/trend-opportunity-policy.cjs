'use strict';

const MAX_SOURCE_AGE_DAYS = 180;
const MIN_SOURCE_COUNT = 1;
const URL_RE = /^https:\/\//i;

function validDate(value, now) {
  const time = Date.parse(value || '');
  return Number.isFinite(time) && time <= now && time >= now - MAX_SOURCE_AGE_DAYS * 86400000;
}

function evaluateTrendOpportunity(candidate, now = Date.now()) {
  const item = candidate && typeof candidate === 'object' ? candidate : {};
  const sources = Array.isArray(item.sources) ? item.sources : [];
  const validSources = sources.filter(source =>
    source && URL_RE.test(String(source.url || ''))
    && validDate(source.published_at || source.observed_at, now)
    && String(source.title || '').trim().length >= 8
  );
  const hasTrendSignal = ['rising_search_interest', 'seasonality', 'editorial_coverage', 'platform_discovery', 'community_demand']
    .includes(String(item.signal_type || ''));
  const hasGeography = /^[A-Z]{2,3}$/.test(String(item.geography || ''));
  const hasProductIdentity = Boolean(
    String(item.network_product_id || '').trim()
    && String(item.network_advertiser_id || '').trim()
    && String(item.network_catalog_id || '').trim()
  );
  const hasEligiblePartner = item.advertiser_joined === true && item.advertiser_active === true;
  const hasVerifiedTracking = URL_RE.test(String(item.affiliate_url || ''));
  const hasCatalogFacts = Boolean(String(item.product_title || '').trim() && String(item.category || '').trim());
  const evidenceComplete = validSources.length >= MIN_SOURCE_COUNT && hasTrendSignal && hasGeography;
  const feedMatchComplete = hasProductIdentity && hasEligiblePartner && hasVerifiedTracking && hasCatalogFacts;

  let status = 'research_only';
  const reasons = [];
  if (!evidenceComplete) reasons.push('current dated trend source, recognized signal type, or geography is missing');
  if (!hasProductIdentity) reasons.push('exact CJ product, advertiser, and catalog identifiers are missing');
  if (!hasEligiblePartner) reasons.push('advertiser is not verified as joined and active');
  if (!hasVerifiedTracking) reasons.push('verified HTTPS affiliate tracking URL is missing');
  if (!hasCatalogFacts) reasons.push('provider-backed product title or category is missing');

  if (evidenceComplete && feedMatchComplete) status = 'eligible_for_catalog_draft';
  return {
    status,
    source_count: validSources.length,
    source_urls: validSources.map(source => String(source.url)),
    reasons,
    may_publish: false,
    requires_product_quality_gate: status === 'eligible_for_catalog_draft'
  };
}

module.exports = { MAX_SOURCE_AGE_DAYS, evaluateTrendOpportunity };
