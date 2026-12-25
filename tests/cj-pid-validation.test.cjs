'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '..', 'app/api/agent-run/route.js'), 'utf8');

test('scheduled CJ import verifies the active publisher PID before advertiser lookup or product link generation', () => {
  assert.match(source, /import \{ verifyCjPromotionalProperty \} from ['"]\.\.\/\.\.\/\.\.\/lib\/cj-promotional-property\.cjs['"]/);
  assert.match(source, /verifyCjPromotionalProperty\(\{publisherId:cid,propertyId:pid,token:pat\}\)/);
  assert.match(source, /if\(!propertyCheck\.ok\)/);
  // Scope ordering checks to the scheduled import function. The route also has
  // a separate read-only market-evidence diagnostic before this function; that
  // diagnostic is not advertiser lookup or product-link generation.
  const importStart = source.indexOf('async function syncJoinedCjDrafts');
  assert.ok(importStart >= 0);
  const importSource = source.slice(importStart);
  const verifyAt = importSource.indexOf('verifyCjPromotionalProperty({');
  const advertiserLookupAt = importSource.indexOf('fetchAllJoinedCjAdvertisers({pat,cid})');
  const productQueryAt = importSource.indexOf('shoppingProducts(companyId:');
  assert.ok(verifyAt >= 0 && advertiserLookupAt > verifyAt && productQueryAt > verifyAt);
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
