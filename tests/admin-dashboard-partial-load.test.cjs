'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '..', 'app/admin/page.js'), 'utf8');

test('Admin dashboard loads core data and affiliate networks independently', () => {
  assert.ok(source.includes("Promise.allSettled([api('/api/admin'),api('/api/admin/networks')])"));
  assert.ok(source.includes("results[0].status==='fulfilled'"));
  assert.ok(source.includes("results[1].status==='fulfilled'"));
  assert.ok(source.includes("setData({...dashboard,partners:allPartners})"));
  assert.ok(source.includes("setNetworkAccounts(results[1].value.networks||[])"));
  assert.ok(source.includes("if(failures.length)throw new Error"));
});

test('Admin dashboard isolates ads settings and ignores results after unmount', () => {
  assert.ok(source.includes("Promise.allSettled([load(),loadAds()])"));
  assert.ok(source.includes("if(!active)return"));
  assert.ok(source.includes("await api('/api/auth',{method:'POST'"));
  assert.ok(source.includes("setAuthenticated(true)"));
});


test('affiliate partner dashboard retrieves every page instead of silently stopping at 200 records', () => {
  const api = fs.readFileSync(path.join(__dirname, '..', 'app/api/admin/route.js'), 'utf8');
  assert.match(api, /PARTNER_PAGE_SIZE = 200/);
  assert.match(api, /\.range\(partnerPage \* PARTNER_PAGE_SIZE, partnerPage \* PARTNER_PAGE_SIZE \+ PARTNER_PAGE_SIZE - 1\)/);
  assert.match(api, /requestedPage < 0 \|\| requestedPage > 1000/);
  assert.match(source, /const allPartners=\[\.\.\.\(dashboard\.partners\|\|\[\]\)\]/);
  assert.match(source, /api\('\/api\/admin\?type=partners&page='\+page\)/);
  assert.match(source, /if\(rows\.length<200\)break/);
});
