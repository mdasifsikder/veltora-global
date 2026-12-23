'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '..', 'app/api/network-search/route.js'), 'utf8');

test('public CJ product search re-verifies the active PID for the exact Publisher CID', () => {
  assert.match(source, /import \{ verifyCjPromotionalProperty \} from ['"]\.\.\/\.\.\/\.\.\/lib\/cj-promotional-property\.cjs['"]/);
  assert.match(source, /verifyCjPromotionalProperty\(\{ publisherId: cid, propertyId: pid, token \}\)/);
});

test('network search fails closed before advertiser lookup or Product Feed API calls when PID verification fails', () => {
  const verifyAt = source.indexOf('verifyCjPromotionalProperty({');
  const failAt = source.indexOf("status: 'pid_not_verified'");
  const advertiserLookupAt = source.lastIndexOf('getJoinedActiveAdvertisers(cid, token, term)');
  const productFeedAt = source.indexOf("https://ads.api.cj.com/query");
  assert.ok(verifyAt >= 0 && failAt > verifyAt);
  assert.ok(advertiserLookupAt > failAt);
  assert.ok(productFeedAt > advertiserLookupAt);
  assert.match(source, /propertyCheck\.status === 'verification_failed' \? 502 : 409/);
});
