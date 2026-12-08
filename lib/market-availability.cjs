const COUNTRY_CODE = /^[A-Z]{2}$/;
const CURRENCY_CODE = /^[A-Z]{3}$/;

function normalizeCountryCode(value) {
  const code = String(value || '').trim().toUpperCase();
  return COUNTRY_CODE.test(code) ? code : null;
}

function isHttpsUrl(value) {
  try {
    return new URL(String(value || '')).protocol === 'https:';
  } catch {
    return false;
  }
}

function isCurrentAvailableMarket(row, now = Date.now(), maxAgeDays = 30) {
  if (!row || row.availability_status !== 'available') return false;
  if (!normalizeCountryCode(row.country_code)) return false;
  if (!CURRENCY_CODE.test(String(row.currency || '').toUpperCase())) return false;
  if (!isHttpsUrl(row.merchant_destination_url) || !isHttpsUrl(row.evidence_url)) return false;
  if (!['merchant_page', 'merchant_api', 'merchant_terms', 'network_api', 'owner_verified'].includes(row.evidence_type)) return false;
  if (!row.verified_at || !Number.isFinite(Date.parse(row.verified_at))) return false;
  const verified = Date.parse(row.verified_at);
  if (verified > now || verified < now - maxAgeDays * 24 * 60 * 60 * 1000) return false;
  if (row.expires_at) {
    const expires = Date.parse(row.expires_at);
    if (!Number.isFinite(expires) || expires <= now) return false;
  }
  if (row.checkout_embed_enabled === true && !isHttpsUrl(row.checkout_url)) return false;
  return true;
}

function countryName(code, locale = 'en') {
  const normalized = normalizeCountryCode(code);
  if (!normalized) return 'Unknown market';
  try {
    return new Intl.DisplayNames([locale], { type: 'region' }).of(normalized) || normalized;
  } catch {
    return normalized;
  }
}

module.exports = { normalizeCountryCode, isHttpsUrl, isCurrentAvailableMarket, countryName };
