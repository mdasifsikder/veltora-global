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
      && (String(row?.evidence_type || '') !== 'network_api' || new RegExp('(?:^|[;\\s])advertiser_id=[A-Za-z0-9_-]+;\\s*product_id=[A-Za-z0-9_-]+;\\s*serviceableAreas=' + String(row?.country_code || '') + '(?:[.;\\s]|$)').test(String(row?.delivery_note || '')))
      && Number.isFinite(verifiedAt)
      && verifiedAt <= now
      && verifiedAt >= now - AVAILABILITY_MAX_AGE_MS
      && expiresAt > now;
  });
}

function normalizeNetworkKey(value) {
  return String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '').replace(/affiliate$/, '');
}

function hasApprovedAdvertiserProgram(partners, product, networkAccounts) {
  const partnerName = String(product?.partner_name || '').trim().toLowerCase();
  if (!partnerName) return false;
  const rows = Array.isArray(partners) ? partners : [];
  const accounts = Array.isArray(networkAccounts) ? networkAccounts : [];
  return rows.some(partner => {
    if (String(partner?.name || '').trim().toLowerCase() !== partnerName) return false;
    if (partner?.active !== true || partner?.program_status !== 'approved') return false;
    if (partner?.source_type === 'direct') return !partner?.network_account_id;
    if (partner?.source_type !== 'network' || !partner?.network_account_id) return false;
    const account = accounts.find(item => String(item?.id || '') === String(partner.network_account_id));
    return Boolean(account
      && account.status === 'approved'
      && account.enabled === true
      && normalizeNetworkKey(account.network_key) === normalizeNetworkKey(product?.affiliate_network));
  });
}

module.exports = { resolveVerifiedLinkTimestamp, hasCurrentMarketEvidence, hasApprovedAdvertiserProgram };
