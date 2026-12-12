'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '..', 'app/api/agent-run/route.js'), 'utf8');

test('CJ import verifies the active publisher PID before product link generation', () => {
  assert.match(source, /promotionalProperties\(publisherId:/);
  assert.match(source, /pid_not_active_for_publisher/);
  assert.match(source, /No product tracking links were generated or imported/);
});

test('CJ import reports whether the provider returned a usable PID click URL', () => {
  assert.match(source, /link_code_null/);
  assert.match(source, /click_url_missing/);
  assert.match(source, /non_https_click_url/);
  assert.match(source, /sample_tracking_link_states/);
});

test('CJ product sync retries without partner filtering only when all initial click URLs are null', () => {
  assert.match(source, /company_id_fallback_with_joined_filter/);
  assert.match(source, /productResult\.resultList\.every\(p=>!String\(p\?\.linkCode\?\.clickUrl/);
  assert.match(source, /joinedFallback\.some\(p=>String\(p\?\.linkCode\?\.clickUrl/);
  assert.match(source, /product_query_mode/);
});


test('Admin CJ connection test verifies the active publisher PID before marking credentials connected', () => {
  const testRoute = fs.readFileSync(path.join(__dirname, '..', 'app/api/admin/networks/cj/test/route.js'), 'utf8');
  assert.match(testRoute, /verifyCjPromotionalProperty\(\{ publisherId: cid, propertyId: pid, token: pat \}\)/);
  assert.ok(testRoute.indexOf('verifyCjPromotionalProperty') < testRoute.indexOf('const query ='));
  assert.match(testRoute, /connection_status: 'error'/);
  assert.match(testRoute, /promotional_property: propertyCheck\.property/);
});


test('CJ advertiser discovery UI runs the API connection test before any discovery request', () => {
  const page = fs.readFileSync(path.join(__dirname, '..', 'app/owner-networks/cj/page.js'), 'utf8');
  assert.match(page, /fetch\('\/api\/admin\/networks\/cj\/test'/);
  assert.match(page, /const connected = await testCjConnection\(\);\s*if \(connected\) await loadProspects\(false\);/);
  assert.match(page, /const discover = async[\s\S]*?if \(!\(await testCjConnection\(\)\)\) return;/);
  assert.match(page, /if \(refresh && !\(await testCjConnection\(\)\)\) return null;/);
});


test('CJ saved prospect discovery endpoint rejects requests until API connection is verified', () => {
  const prospectsRoute = fs.readFileSync(path.join(__dirname, '..', 'app/api/admin/networks/cj/prospects/route.js'), 'utf8');
  assert.match(prospectsRoute, /connection_status/);
  assert.match(prospectsRoute, /CJ API connection test must succeed before advertiser prospect discovery/);
  assert.ok(prospectsRoute.indexOf("cjCredentials?.connection_status !== 'connected'") < prospectsRoute.indexOf('discoverCjAdvertiserProspects(db)'));
});


test('CJ advertiser discovery performs a fresh live PID and Product Feed API test before lookup', () => {
  const discoveryRoute = fs.readFileSync(path.join(__dirname, '..', 'app/api/admin/networks/cj/discover/route.js'), 'utf8');
  assert.match(discoveryRoute, /verifyCjPromotionalProperty/);
  assert.match(discoveryRoute, /productFeeds: productFeeds\(companyId:/);
  assert.match(discoveryRoute, /connection_status: 'connected'/);
  assert.match(discoveryRoute, /CJ Product Feed API connection test failed\. Discovery was not started\./);
  assert.ok(discoveryRoute.indexOf('connectionResponse.ok') < discoveryRoute.indexOf("new URL('https://advertiser-lookup.api.cj.com/v2/advertiser-lookup')"));
  assert.ok(!discoveryRoute.includes("saved.connection_status !== 'connected'"));
});


test('CJ API connection test requires a valid Product Feed resultList before marking connected', () => {
  const testRoute = fs.readFileSync(path.join(__dirname, '..', 'app/api/admin/networks/cj/test/route.js'), 'utf8');
  assert.match(testRoute, /!Array\.isArray\(feedData\.resultList\)/);
  assert.ok(testRoute.indexOf('!Array.isArray(feedData.resultList)') < testRoute.indexOf("connection_status: 'connected'"));
});
