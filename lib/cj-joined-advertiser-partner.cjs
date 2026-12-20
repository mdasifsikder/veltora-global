'use strict';

function secureOrigin(value) {
  try {
    const url = new URL(String(value || '').trim());
    return url.protocol === 'https:' ? url.origin : '';
  } catch {
    return '';
  }
}

function buildJoinedAdvertiserPartnerRow(advertiser, networkAccountId, fallbackMerchantUrl = '') {
  const name = String(advertiser?.name || '').trim();
  if (!name || !String(networkAccountId || '').trim()) return null;
  if (String(advertiser?.relationship || '').toLowerCase() !== 'joined') return null;
  if (String(advertiser?.accountStatus || '').toLowerCase() !== 'active') return null;
  const baseUrl = secureOrigin(advertiser?.programUrl) || secureOrigin(fallbackMerchantUrl);
  if (!baseUrl) return null;
  return {
    name,
    base_url: baseUrl,
    tracking_id: '',
    tracking_param: '',
    category_specialty: String(advertiser?.category || 'All').trim() || 'All',
    commission_pct: 0,
    active: true,
    source_type: 'network',
    network_account_id: String(networkAccountId),
    program_status: 'approved'
  };
}

module.exports = { buildJoinedAdvertiserPartnerRow };
