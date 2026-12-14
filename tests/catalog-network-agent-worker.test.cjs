'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const worker = fs.readFileSync(require.resolve('../app/api/agent-run/route.js'), 'utf8');
const registry = fs.readFileSync(require.resolve('../lib/catalog-network-registry.cjs'), 'utf8');
const migration = fs.readFileSync(require.resolve('../supabase/migrations/20261214173913_catalog_ingestion_agent.sql'), 'utf8');

test('catalog ingestion agent is scheduled and registered as a supported worker', () => {
  assert.match(worker, /id:'catalog-ingestion-agent',title:'Daily Multi-Network Product Ingestion/);
  assert.match(worker, /'catalog-ingestion-agent','analytics-agent'/);
  assert.match(worker, /agentId==='catalog-ingestion-agent'/);
  assert.match(migration, /'catalog-ingestion-agent', 'AI Catalog & Network Ingestion Agent', true, 'ready'/);
});

test('all registered affiliate networks are represented without pretending pending adapters are ready', () => {
  assert.match(registry, /daraz_bd: \{ displayName: 'Daraz Bangladesh',[^}]+ready: false/);
  assert.match(registry, /impact: \{ displayName: 'impact.com',[^}]+ready: false/);
  assert.match(registry, /awin: \{ displayName: 'Awin',[^}]+ready: false/);
  assert.match(registry, /amazon_associates:[^}]+ready: false/);
  assert.match(registry, /ebay_partner_network:[^}]+ready: false/);
  assert.match(registry, /rakuten_advertising:[^}]+ready: false/);
});

test('central agent checks approval, credentials and adapter readiness before network calls', () => {
  assert.match(worker, /planProviderRuns\(accountResult\.data\|\|\[\],credentialResult\.data\|\|\[\]\)/);
  assert.match(worker, /const cjPlan=ready\.find\(item=>item\.networkKey==='cj'\)/);
  assert.match(worker, /if\(cjPlan\)/);
  assert.match(worker, /Product imports remain unpublished/);
});

test('product research no longer starts a duplicate independent CJ import', () => {
  assert.match(worker, /delegated_to_catalog_ingestion_agent/);
});

test('CJ feed ingestion uses official offset pagination and persists checkpoints', () => {
  assert.match(worker, /const pageOffset=Math\.max\(1,[^;]+/);
  assert.match(worker, /const pageArgs=pageToken\?'limit: 100, page: '/);
  assert.match(worker, /affiliate_network_sync_state/);
  assert.match(worker, /cursor_state:\{stage:'products',offset:nextOffset,page_token:savedPageToken/);
  assert.match(worker, /next_run_at:new Date\(Date\.now\(\)\+4\*60\*1000\)/);
  assert.match(worker, /More pages pending:/);
  assert.match(worker, /nextPageToken=String\(productResult\.nextPage\|\|''\)/);
  assert.match(worker, /page_token:savedPageToken/);
  assert.match(worker, /lookupPagesProcessed<2/);
  assert.match(worker, /lookupIsStale=syncState\?\.status==='completed'/);
  assert.match(worker, /Date\.now\(\)-new Date\(syncState\.last_completed_at\)\.getTime\(\)>=23\*60\*60\*1000/);
  assert.match(worker, /blocked_missing_next_page_token/);
  assert.match(worker, /will not repeatedly rescan the first 10,000 products/);
  assert.match(worker, /advertiser_lookup_page:lookupPage/);
  assert.match(worker, /advertiser_lookup_complete:false/);
  assert.match(worker, /total-matched=/);
  assert.match(worker, /const partnerIds='"'\+currentAdvertiser\.id\+'"'/);
  assert.match(worker, /needsTokenMode=!pageToken&&offsetHasMore&&proposedOffset>10000/);
  assert.match(worker, /nextPageToken=String\(productResult\.nextPage\|\|''\)/);
  assert.match(worker, /page_token:savedPageToken/);
  assert.match(worker, /pageToken\?'limit: 100, page: '/);
  assert.match(worker, /if\(pageToken\)\{/);
  assert.match(worker, /productQueryMode='joined_products_next_page'/);
  assert.match(worker, /limit: 10000\) \{ nextPage \} \}/);
  assert.match(worker, /if\(needsTokenMode\)\{/);
  assert.doesNotMatch(worker, /shoppingProducts\([^\\n]+nextPage/);
  assert.match(worker, /body:genericQuery/);
  assert.match(worker, /blocked_reason:feedLimitReached\?'provider_next_page_token_missing'/);
});

test('catalog agent only repeats a job while a provider checkpoint has more pages', () => {
  assert.match(worker, /ingestionInProgress=\(ingestionStates\|\|\[\]\)\.some\(row=>Number\(row\.cursor_state\?\.offset\|\|0\)>0\)/);
  assert.match(worker, /jobCutoff=job\.id==='catalog-ingestion-agent'&&ingestionInProgress/);
});
