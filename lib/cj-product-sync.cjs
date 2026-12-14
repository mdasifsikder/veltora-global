'use strict';

const COUNTRY_CODE = /^[A-Z]{2}$/;
const CURRENCY_CODE = /^[A-Z]{3}$/;

function normalizeCjAvailability(value, isDeleted = false, expirationDate = null, now = Date.now()) {
  if (isDeleted === true) return 'unavailable';
  if (expirationDate) {
    const expiry = Date.parse(expirationDate);
    if (Number.isFinite(expiry) && expiry <= now) return 'unavailable';
  }
  const status = String(value || '').trim().toUpperCase();
  if (status === 'IN_STOCK') return 'available';
  if (status === 'OUT_OF_STOCK') return 'unavailable';
  // Preorders/backorders are deliberately not represented as in-stock inventory.
  return 'unknown';
}

function parseCjServiceableAreas(serviceableAreas, targetCountry = '') {
  const raw = Array.isArray(serviceableAreas)
    ? serviceableAreas
    : String(serviceableAreas || '').split(/[,;|\s]+/);
  const values = raw.map(value => String(value || '').trim().toUpperCase()).filter(value => COUNTRY_CODE.test(value));
  if (!values.length) {
    const fallback = String(targetCountry || '').trim().toUpperCase();
    if (COUNTRY_CODE.test(fallback)) values.push(fallback);
  }
  return [...new Set(values)].sort();
}

function buildCjMarketRows({
  productId,
  product,
  merchantUrl,
  evidenceUrl,
  checkedAt,
  expiresAt
}) {
  const status = normalizeCjAvailability(product?.availability, product?.isDeleted, product?.expirationDate, Date.parse(checkedAt) || Date.now());
  const currency = String(product?.price?.currency || '').trim().toUpperCase();
  if (status !== 'available' || !productId || !/^https:\/\//i.test(String(merchantUrl || ''))
    || !/^https:\/\//i.test(String(evidenceUrl || '')) || !CURRENCY_CODE.test(currency)) return [];
  return parseCjServiceableAreas(product?.serviceableAreas, product?.targetCountry).map(countryCode => ({
    product_id: productId,
    country_code: countryCode,
    availability_status: 'available',
    local_price: null,
    currency,
    merchant_destination_url: merchantUrl,
    checkout_url: '',
    checkout_embed_enabled: false,
    delivery_note: 'CJ network feed reports IN_STOCK and lists this country as serviceable. Confirm final address eligibility, delivery and price with the seller.',
    evidence_url: evidenceUrl,
    evidence_type: 'network_api',
    verified_at: checkedAt,
    expires_at: expiresAt,
    updated_at: checkedAt
  }));
}

module.exports = { normalizeCjAvailability, parseCjServiceableAreas, buildCjMarketRows };
