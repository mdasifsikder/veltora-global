'use strict';

const AVAILABILITY_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
const EVIDENCE_TYPES = new Set(['merchant_page', 'merchant_api', 'merchant_terms', 'network_api', 'owner_verified']);

function resolveVerifiedLinkTimestamp(existingProduct, nextAffiliateUrl, now = Date.now()) {
  const previousUrl = String(existingProduct?.affiliate_url || '').trim();
  const nextUrl = String(nextAffiliateUrl || '').trim();
  const verifiedAt = Date.parse(existingProduct?.link_verified_at || '');
  if (!previousUrl || previousUrl !== nextUrl || !Number.isFinite(verifiedAt) || verifiedAt > now || verifiedAt < now - AVAILABILITY_MAX_AGE_MS) return null;
  return new Date(verifiedAt).toISOString();
}

function hasCurrentMarketEvidence(rows, now = Date.now()) {
  return (Array.isArray(rows) ? rows : []).some(row => {
    const verifiedAt = Date.parse(row?.verified_at || '');
    const expiresAt = row?.expires_at ? Date.parse(row.expires_at) : Number.POSITIVE_INFINITY;
    return row?.availability_status === 'available'
      && /^[A-Z]{2}$/.test(String(row?.country_code || ''))
      && /^https:\/\//i.test(String(row?.merchant_destination_url || ''))
      && /^https:\/\//i.test(String(row?.evidence_url || ''))
      && EVIDENCE_TYPES.has(String(row?.evidence_type || ''))
      && Number.isFinite(verifiedAt)
      && verifiedAt <= now
      && verifiedAt >= now - AVAILABILITY_MAX_AGE_MS
      && expiresAt > now;
  });
}

module.exports = { resolveVerifiedLinkTimestamp, hasCurrentMarketEvidence };
