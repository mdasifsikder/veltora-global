'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const worker = fs.readFileSync(require.resolve('../app/api/agent-run/route.js'), 'utf8');
const migration = fs.readFileSync(require.resolve('../supabase/migrations/20261215100000_catalog_ingestion_agent.sql'), 'utf8');

test('catalog ingestion agent is scheduled and registered as a supported worker', () => {
  assert.match(worker, /id:'catalog-ingestion-agent',title:'Daily Multi-Network Product Ingestion/);
  assert.match(worker, /'catalog-ingestion-agent','analytics-agent'/);
  assert.match(worker, /agentId==='catalog-ingestion-agent'/);
  assert.match(migration, /'catalog-ingestion-agent', 'AI Catalog & Network Ingestion Agent', true, 'ready'/);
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
