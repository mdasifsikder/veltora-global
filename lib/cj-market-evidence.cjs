'use strict';

const COUNTRY_CODE = /^[A-Z]{2}$/;
const CURRENCY_CODE = /^[A-Z]{3}$/;
const CJ_EVIDENCE_URL = 'https://docs.cj.com/docs/productfeed-api-search-query';
const DEFAULT_CJ_MARKET_COUNTRIES = Object.freeze(["AD","AE","AF","AG","AI","AL","AM","AO","AQ","AR","AS","AT","AU","AW","AX","AZ","BA","BB","BD","BE","BF","BG","BH","BI","BJ","BL","BM","BN","BO","BQ","BR","BS","BT","BV","BW","BY","BZ","CA","CC","CD","CF","CG","CH","CI","CK","CL","CM","CN","CO","CR","CU","CV","CW","CX","CY","CZ","DE","DJ","DK","DM","DO","DZ","EC","EE","EG","EH","ER","ES","ET","FI","FJ","FK","FM","FO","FR","GA","GB","GD","GE","GF","GG","GH","GI","GL","GM","GN","GP","GQ","GR","GS","GT","GU","GW","GY","HK","HM","HN","HR","HT","HU","ID","IE","IL","IM","IN","IO","IQ","IR","IS","IT","JE","JM","JO","JP","KE","KG","KH","KI","KM","KN","KP","KR","KW","KY","KZ","LA","LB","LC","LI","LK","LR","LS","LT","LU","LV","LY","MA","MC","MD","ME","MF","MG","MH","MK","ML","MM","MN","MO","MP","MQ","MR","MS","MT","MU","MV","MW","MX","MY","MZ","NA","NC","NE","NF","NG","NI","NL","NO","NP","NR","NU","NZ","OM","PA","PE","PF","PG","PH","PK","PL","PM","PN","PR","PS","PT","PW","PY","QA","RE","RO","RS","RU","RW","SA","SB","SC","SD","SE","SG","SH","SI","SJ","SK","SL","SM","SN","SO","SR","SS","ST","SV","SX","SY","SZ","TC","TD","TF","TG","TH","TJ","TK","TL","TM","TN","TO","TR","TT","TV","TW","TZ","UA","UG","UM","US","UY","UZ","VA","VC","VE","VG","VI","VN","VU","WF","WS","YE","YT","ZA","ZM","ZW"]);

function normalizeCountryCodes(value, fallback = DEFAULT_CJ_MARKET_COUNTRIES) {
  const values = Array.isArray(value) ? value : (String(value || '').trim() ? String(value).split(',') : fallback);
  return [...new Set(values.map(item => String(item || '').trim().toUpperCase())
    .filter(item => COUNTRY_CODE.test(item)))];
}

const VALID_COUNTRY_CODES = new Set(DEFAULT_CJ_MARKET_COUNTRIES);

function extractServiceableAreaCodes(value) {
  const values = (Array.isArray(value) ? value : [value])
    .flatMap(item => String(item || '').split(/[;,\s]+/));
  return [...new Set(values.map(item => String(item || '').trim().toUpperCase())
    .filter(code => VALID_COUNTRY_CODES.has(code)))];
}
function hasServiceableArea(value, countryCode) {
  const country = String(countryCode || '').trim().toUpperCase();
  return VALID_COUNTRY_CODES.has(country) && extractServiceableAreaCodes(value).includes(country);
}

function quoteGraphqlString(value) {
  return JSON.stringify(String(value));
}

function buildCountryProductsQuery({ companyId, advertiserId, productIds, countryCode, limit }) {
  const cid = String(companyId || '').trim();
  const advertiser = String(advertiserId || '').trim();
  const country = String(countryCode || '').trim().toUpperCase();
  const ids = [...new Set((Array.isArray(productIds) ? productIds : [])
    .map(value => String(value || '').trim()).filter(Boolean))];
  if (!/^\d+$/.test(cid) || !/^\d+$/.test(advertiser)) throw new Error('CJ company and advertiser IDs must be numeric.');
  if (!COUNTRY_CODE.test(country)) throw new Error('A valid ISO country code is required.');
  if (!ids.length || ids.length > 50) throw new Error('Between 1 and 50 CJ product IDs are required.');
  const safeLimit = Math.max(1, Math.min(50, Number(limit) || ids.length));
  const productIdList = ids.map(quoteGraphqlString).join(', ');
  return '{ products: shoppingProducts(companyId: ' + quoteGraphqlString(cid)
    + ', partnerIds: [' + quoteGraphqlString(advertiser) + ']'
    + ', productIds: [' + productIdList + ']'
    + ', serviceableAreas: [' + quoteGraphqlString(country) + ']'
    + ', limit: ' + safeLimit + ') { resultList { id advertiserId title price { amount currency } } } }';
}

function extractCountryMatchedProducts(payload, { advertiserId, productIds }) {
  const rows = payload?.data?.products?.resultList;
  if (!Array.isArray(rows)) return [];
  const expectedAdvertiser = String(advertiserId || '');
  const expectedIds = new Set((productIds || []).map(value => String(value)));
  return rows.filter(row =>
    row
    && String(row.advertiserId || '') === expectedAdvertiser
    && expectedIds.has(String(row.id || ''))
    && String(row.title || '').trim()
    && CURRENCY_CODE.test(String(row.price?.currency || '').toUpperCase())
  );
}

function buildCountryEvidenceRow({ product, countryProduct, countryCode, now = new Date(), ttlHours = 24 }) {
  const country = String(countryCode || '').trim().toUpperCase();
  const merchantUrl = String(product?.merchant_url || product?.supplier_url || '').trim();
  let parsed;
  try { parsed = new URL(merchantUrl); } catch { return null; }
  if (parsed.protocol !== 'https:' || !COUNTRY_CODE.test(country)) return null;
  if (!hasServiceableArea(countryProduct?.serviceableAreas, country)) return null;
  const currency = String(countryProduct?.price?.currency || '').trim().toUpperCase();
  if (!CURRENCY_CODE.test(currency)) return null;
  const verifiedAt = new Date(now).toISOString();
  const expiresAt = new Date(new Date(now).getTime() + ttlHours * 60 * 60 * 1000).toISOString();
  return {
    product_id: product.id,
    country_code: country,
    availability_status: 'available',
    local_price: null,
    currency,
    merchant_destination_url: parsed.toString(),
    checkout_url: '',
    checkout_embed_enabled: false,
    delivery_note: 'CJ Product Feed API exact-product response: advertiser_id=' + String(countryProduct?.advertiserId || '') + '; product_id=' + String(countryProduct?.id || '') + '; serviceableAreas=' + country + '. This confirms advertiser service-area eligibility only; it does not guarantee postal-code delivery, item-level stock, shipping cost or delivery time. Buyer must confirm at the merchant checkout.',
    evidence_url: CJ_EVIDENCE_URL,
    evidence_type: 'network_api',
    verified_at: verifiedAt,
    expires_at: expiresAt,
    stock_status: 'unknown',
    stock_source: 'unknown',
    stock_checked_at: null,
    stock_expires_at: null,
    updated_at: verifiedAt
  };
}

function buildUnknownCountryEvidenceRow({ productId, countryCode, now = new Date(), reason = 'CJ country-filtered product search did not confirm this product for the requested market.' }) {
  const verifiedAt = new Date(now).toISOString();
  return {
    product_id: productId,
    country_code: String(countryCode || '').trim().toUpperCase(),
    availability_status: 'unknown',
    local_price: null,
    currency: '',
    merchant_destination_url: '',
    checkout_url: '',
    checkout_embed_enabled: false,
    delivery_note: String(reason).slice(0, 500),
    evidence_url: '',
    evidence_type: 'unknown',
    verified_at: null,
    expires_at: verifiedAt,
    stock_status: 'unknown',
    stock_source: 'unknown',
    stock_checked_at: null,
    stock_expires_at: null,
    updated_at: verifiedAt
  };
}

async function upsertMarketEvidenceBatches(db, rows, batchSize = 500) {
  if (!db || typeof db.from !== 'function') throw new TypeError('A database client is required.');
  const records = Array.isArray(rows) ? rows : [];
  const size = Math.max(1, Math.min(500, Math.floor(Number(batchSize) || 500)));
  let written = 0;
  for (let offset = 0; offset < records.length; offset += size) {
    const batch = records.slice(offset, offset + size);
    const { error } = await db.from('product_market_availability')
      .upsert(batch, { onConflict: 'product_id,country_code' });
    if (error) throw error;
    written += batch.length;
  }
  return { written, batches: Math.ceil(records.length / size) };
}

module.exports = {
  CJ_EVIDENCE_URL,
  DEFAULT_CJ_MARKET_COUNTRIES,
  normalizeCountryCodes,
  extractServiceableAreaCodes,
  hasServiceableArea,
  buildCountryProductsQuery,
  extractCountryMatchedProducts,
  buildCountryEvidenceRow,
  buildUnknownCountryEvidenceRow,
  upsertMarketEvidenceBatches
};
