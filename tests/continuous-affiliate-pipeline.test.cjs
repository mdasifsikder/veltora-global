'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '..', 'app/api/agent-run/route.js'), 'utf8');
const { AGENT_EVENTS } = require('../lib/agent-event-catalog.cjs');

test('catalog ingestion and advertiser discovery run on separate recurring schedules', () => {
  assert.equal(AGENT_EVENTS.find((event) => event.id === 'catalog-ingestion-agent')?.intervalMinutes, 240);
  assert.equal(AGENT_EVENTS.find((event) => event.id === 'product-research')?.intervalMinutes, 1440);
  assert.match(source, /NOT APPLICABLE — this agent discovers advertiser prospects/);
  assert.match(source, /if\(agentId==='catalog-ingestion-agent'\)/);
  assert.match(source, /if\(agentId==='product-research'\)/);
  assert.match(source, /cj_catalog_sync_state/);
  assert.match(source, /pagination_offset_start:startOffset/);
  assert.match(source, /buildProviderCategoryPath\(cjXmlValue\(cat,'parent'\),cjXmlValue\(cat,'child'\)\)/);
});

test('publication gate runs hourly and can remove products that fail later checks', () => {
  assert.equal(AGENT_EVENTS.find((event) => event.id === 'product-quality-agent')?.intervalMinutes, 60);
  assert.match(source, /for\(const p of products\)/);
  assert.match(source, /update\(\{is_published:false\}\)/);
  assert.match(source, /update\(\{is_published:true\}\)/);
  assert.match(source, /missing_current_market_evidence/);
  assert.match(source, /isOfficialCjPublisherSignupUrl\(item\.program_url,item\.advertiser_id\)/);
  assert.match(source, /select\('product_id,country_code,availability_status,merchant_destination_url,evidence_url,evidence_type,delivery_note,verified_at,expires_at'\)/);
});

test('CJ provider-generated tracking links receive a timestamp without self-clicking', () => {
  assert.match(source, /CJ generated this exact PID tracking URL in its authenticated Product Feed API response/);
  assert.match(source, /link_verified_at:new Date\(\)\.toISOString\(\)/);
  assert.doesNotMatch(source, /fetch\(clickUrl/);
});


test('catalog agent report exposes stale CJ feed IDs, counts, freshness and safe next action', () => {
  assert.match(source, /CJ FEED RECONCILIATION:/);
  assert.match(source, /shopping_product_count:cjSync\.feed_summary\?\.shopping\?\.product_count/);
  assert.match(source, /subscription_diagnostics:cjSync\.feed_subscription_diagnostics/);
  assert.match(source, /Do not bypass the freshness gate/);
});

test('CJ catalog report distinguishes a successful duplicate-safe refresh from a blocked import', () => {
  assert.match(source, /NO NEW PRODUCTS — '\+Number\(cjSync\.refreshed\)\+' existing provider product records were refreshed/);
  assert.match(source, /Number\(cjSync\.imported\|\|0\)>0\?'REAL PRODUCT DRAFTS IMPORTED'/);
});


test('market research builds official CJ publisher signup URLs from verified advertiser IDs', () => {
  assert.match(source, /buildCjPublisherSignupUrl\(item\.advertiser_id\)/);
  assert.match(source, /isOfficialCjPublisherSignupUrl\(item\.program_url,item\.advertiser_id\)/);
});

test('affiliate auditor loads affiliate network account IDs for the shared advertiser approval gate', () => {
  const start = source.indexOf("}else if(agentId==='affiliate-auditor'){");
  const end = source.indexOf("}else if(agentId==='catalog-manager'){", start);
  assert.ok(start >= 0 && end > start, 'affiliate auditor branch should exist');
  const branch = source.slice(start, end);
  assert.match(branch, /from\('affiliate_network_accounts'\)\.select\('id,network_key,status,enabled'\)/);
});
