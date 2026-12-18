'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('manual CJ import always creates unpublished drafts', () => {
  const source = read('app/api/admin/networks/cj/import/route.js');
  assert.match(source, /is_published:\s*false/);
  assert.doesNotMatch(source, /is_published:\s*Boolean\s*\(/);
  assert.match(source, /drafts:\s*imported/);
  assert.match(source, /owner reviews and explicitly publishes it/i);
});

test('scheduled CJ sync always creates unpublished drafts', () => {
  const source = read('app/api/agent-run/route.js');
  assert.match(source, /is_published:false/);
  assert.doesNotMatch(source, /is_published:Boolean\s*\(/);
  assert.match(source, /published:0,drafts:imported/);
  assert.match(source, /Provider-issued tracking URLs were refreshed with their source verification timestamp; existing publication state was preserved and new products remain unpublished/i);
});

test('CJ catalog UI describes imports as unpublished drafts', () => {
  const source = read('app/owner-networks/cj/page.js');
  assert.match(source, /Import joined products as unpublished drafts/);
  assert.match(source, /create unpublished drafts/);
});


test('CJ feed fallback never infers an accepted relationship from feed presence or a PID click URL', () => {
  const scheduled = read('app/api/agent-run/route.js');
  const manual = read('app/api/admin/networks/cj/import/route.js');
  assert.match(scheduled, /status:'relationship_unverified'/);
  assert.match(scheduled, /feed presence and generated PID click URLs do not prove an accepted, active advertiser relationship/i);
  assert.doesNotMatch(scheduled, /relationship:'joined',accountStatus:'active',category:'CJ product feed'/);
  assert.match(manual, /CJ feed availability only; relationship unverified/);
  assert.match(manual, /Product feed availability does not prove that Veltora has an accepted, active advertiser relationship/i);
  assert.doesNotMatch(manual, /relationship: 'joined', accountStatus: 'active'/);
});


test('scheduled CJ sync timestamps only provider-generated PID tracking URLs', () => {
  const scheduled = read('app/api/agent-run/route.js');
  const manual = read('app/api/admin/networks/cj/import/route.js');
  assert.match(scheduled, /CJ generated this exact PID tracking URL in its authenticated Product Feed API response/);
  assert.match(scheduled, /link_verified_at:new Date\(\)\.toISOString\(\)/);
  assert.match(manual, /link_verified_at: null/);
  assert.doesNotMatch(scheduled, /link_verified_at:null/);
  assert.doesNotMatch(manual, /link_verified_at:\s*new Date\s*\(/);
});


test('manual CJ import verifies the active publisher PID before advertiser lookup or product link generation', () => {
  const manual = read('app/api/admin/networks/cj/import/route.js');
  assert.match(manual, /verifyCjPromotionalProperty\(\{ publisherId: cid, propertyId: pid, token: pat \}\)/);
  assert.match(manual, /if \(!propertyCheck\.ok\) return fail\(propertyCheck\.message/);
  assert.ok(manual.indexOf('verifyCjPromotionalProperty') < manual.indexOf('advertiser-lookup'));
  assert.ok(manual.indexOf('verifyCjPromotionalProperty') < manual.indexOf('linkCode(pid:'));
});


test('manual and scheduled CJ imports obey the Admin approval and enabled switch', () => {
  const scheduled = read('app/api/agent-run/route.js');
  const manual = read('app/api/admin/networks/cj/import/route.js');
  assert.match(scheduled, /select\('id,status,enabled'\)/);
  assert.match(scheduled, /account\.status!=='approved'\|\|account\.enabled!==true/);
  assert.match(scheduled, /status:'network_disabled'/);
  assert.match(manual, /select\('id,network_key,status,enabled'\)/);
  assert.match(manual, /account\.status !== 'approved' \|\| account\.enabled !== true/);
  assert.match(manual, /No products were imported/);
});
