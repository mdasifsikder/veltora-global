const test = require('node:test');
const assert = require('node:assert/strict');
const {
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
} = require('../lib/cj-market-evidence.cjs');

test('defaults to all 249 ISO 3166-1 countries and territories and accepts explicit overrides', () => {
  assert.equal(DEFAULT_CJ_MARKET_COUNTRIES.length, 249);
  assert.equal(new Set(DEFAULT_CJ_MARKET_COUNTRIES).size, 249);
  assert.deepEqual(normalizeCountryCodes(), DEFAULT_CJ_MARKET_COUNTRIES);
  assert.deepEqual(normalizeCountryCodes('bd, US,bd,USA,1A'), ['BD', 'US']);
});


test('parses CJ serviceableAreas from provider product rows and ignores non-ISO legacy codes', () => {
  const areas = extractServiceableAreaCodes('BD, US; GB, AN AP CS ZZ');
  assert.deepEqual(areas, ['BD', 'US', 'GB']);
  assert.equal(hasServiceableArea('BD, US, GB', 'BD'), true);
  assert.equal(hasServiceableArea('US, GB', 'BD'), false);
  assert.equal(hasServiceableArea('BD, US', 'AN'), false);
  assert.equal(hasServiceableArea(['BD', 'US'], 'US'), true);
  assert.deepEqual(extractServiceableAreaCodes(['BD, US, GB', 'DE; FR']), ['BD', 'US', 'GB', 'DE', 'FR']);
  assert.equal(hasServiceableArea(['AG, IO, BD, US'], 'BD'), true);
  assert.equal(hasServiceableArea(['AG, IO, BD, US'], 'US'), true);
});

test('builds an exact CJ query constrained to joined advertiser, product IDs and serviceable area', () => {
  const query = buildCountryProductsQuery({
    companyId: '12345', advertiserId: '67890', productIds: ['sku-1', 'sku-2'],
    countryCode: 'BD', limit: 2
  });
  assert.match(query, /partnerIds: \["67890"\]/);
  assert.match(query, /productIds: \["sku-1", "sku-2"\]/);
  assert.match(query, /serviceableAreas: \["BD"\]/);
  assert.throws(() => buildCountryProductsQuery({
    companyId: 'abc', advertiserId: '67890', productIds: ['sku-1'], countryCode: 'BD'
  }));
});

test('accepts only exact product and advertiser matches from the authenticated CJ response', () => {
  const rows = extractCountryMatchedProducts({ data: { products: { resultList: [
    { id: 'p1', advertiserId: 'a1', title: 'Item 1', price: { currency: 'USD' } },
    { id: 'p2', advertiserId: 'a2', title: 'Wrong advertiser', price: { currency: 'USD' } },
    { id: 'p3', advertiserId: 'a1', title: 'Wrong product', price: { currency: 'USD' } },
    { id: 'p4', advertiserId: 'a1', title: 'Bad currency', price: { currency: 'US' } }
  ] } } }, { advertiserId: 'a1', productIds: ['p1', 'p4'] });
  assert.deepEqual(rows.map(row => row.id), ['p1']);
});

test('creates expiring network evidence without claiming local price or stock', () => {
  const row = buildCountryEvidenceRow({
    product: { id: 'db-id', merchant_url: 'https://merchant.example/item' },
    countryProduct: { id: 'p1', advertiserId: 'a1', serviceableAreas: 'BD, US', price: { currency: 'USD', amount: '12.00' } },
    countryCode: 'BD',
    now: new Date('2026-12-18T00:00:00.000Z')
  });
  assert.equal(row.availability_status, 'available');
  assert.equal(row.evidence_type, 'network_api');
  assert.equal(row.currency, 'USD');
  assert.equal(row.local_price, null);
  assert.equal(row.stock_status, 'unknown');
  assert.equal(row.expires_at, '2026-12-19T00:00:00.000Z');
  assert.equal(row.evidence_url, CJ_EVIDENCE_URL);
  assert.match(row.delivery_note, /advertiser_id=a1; product_id=p1; serviceableAreas=BD/);
  assert.match(row.delivery_note, /does not guarantee postal-code delivery/);
});

test('does not create positive country evidence without an exact CJ serviceableAreas match', () => {
  const base = {
    product: { id: 'db-id', merchant_url: 'https://merchant.example/item' },
    countryProduct: { id: 'p1', advertiserId: 'a1', serviceableAreas: 'US, GB', price: { currency: 'USD' } },
    countryCode: 'BD'
  };
  assert.equal(buildCountryEvidenceRow(base), null);
  assert.equal(buildCountryEvidenceRow({ ...base, countryProduct: { ...base.countryProduct, serviceableAreas: 'BD, US' } }).availability_status, 'available');
});

test('does not create evidence without a safe merchant destination', () => {
  assert.equal(buildCountryEvidenceRow({
    product: { id: 'db-id', merchant_url: 'http://merchant.example/item' },
    countryProduct: { price: { currency: 'USD' } },
    countryCode: 'BD'
  }), null);
});

test('removes a stale positive market claim when a successful country query does not match', () => {
  const row = buildUnknownCountryEvidenceRow({
    productId: 'db-id', countryCode: 'BD', now: new Date('2026-12-18T00:00:00.000Z')
  });
  assert.equal(row.availability_status, 'unknown');
  assert.equal(row.evidence_type, 'unknown');
  assert.equal(row.verified_at, null);
  assert.equal(row.expires_at, '2026-12-18T00:00:00.000Z');
});

test('writes large country evidence sets in bounded batches and stops on database errors', async () => {
  const calls = [];
  const db = {
    from(table) {
      assert.equal(table, 'product_market_availability');
      return {
        async upsert(rows, options) {
          calls.push({ rows: rows.length, options });
          return { error: null };
        }
      };
    }
  };
  const records = Array.from({ length: 1001 }, (_, index) => ({ product_id: String(index), country_code: 'BD' }));
  const result = await upsertMarketEvidenceBatches(db, records, 500);
  assert.deepEqual(result, { written: 1001, batches: 3 });
  assert.deepEqual(calls.map(call => call.rows), [500, 500, 1]);
  assert.ok(calls.every(call => call.options.onConflict === 'product_id,country_code'));

  const failingDb = { from: () => ({ upsert: async () => ({ error: new Error('write failed') }) }) };
  await assert.rejects(() => upsertMarketEvidenceBatches(failingDb, records, 500), /write failed/);
});
