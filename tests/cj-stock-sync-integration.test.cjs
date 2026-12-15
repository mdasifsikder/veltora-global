'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const worker = fs.readFileSync(path.join(root, 'app/api/agent-run/route.js'), 'utf8');
const normalizer = fs.readFileSync(path.join(root, 'lib/cj-stock-normalizer.cjs'), 'utf8');
const migration = fs.readFileSync(path.join(root, 'supabase/migrations/20261215115900_catalog_keyset_paging_and_stock_gate.sql'), 'utf8');

test('CJ feed sync requests provider stock and explicit serviceable-market fields', () => {
  assert.match(worker, /imageLink availability/);
  assert.match(worker, /serviceableAreas targetCountry isDeleted lastUpdated/);
  assert.match(worker, /normalizeCjStockStatus\(product\?\.availability\)/);
  assert.match(worker, /normalizeCjMarketCodes\(product\)/);
});

test('CJ stock sync updates only provider-owned or unknown stock records', () => {
  assert.match(worker, /stock_source==='cj'\|\|current\.stock_source==='unknown'/);
  assert.match(worker, /stock_expires_at:stockExpiry/);
  assert.match(worker, /availability_status:'unavailable'/);
  assert.match(worker, /stock_status:'out_of_stock'/);
  assert.match(worker, /evidence_type==='network_api'/);
  assert.match(worker, /isCjProductDeleted\(product\)/);
});

test('CJ feed market evidence uses explicit HTTPS seller URLs and never auto-publishes products', () => {
  assert.match(worker, /isAcceptableHttpsUrl\(merchantUrl\)/);
  assert.match(worker, /evidence_type:'network_api'/);
  assert.match(worker, /evidence_url:'https:\/\/ads\.api\.cj\.com\/query'/);
  assert.match(worker, /is_published:false/);
  assert.match(worker, /published:0/);
  assert.match(normalizer, /IN_STOCK/);
  assert.match(normalizer, /OUT_OF_STOCK/);
  assert.match(migration, /stock_expires_at IS NOT NULL AND m\.stock_expires_at > now\(\)/);
  assert.match(worker, /productType/);
  assert.match(worker, /category:categoryPath\|\|advertiser\.category/);
});
