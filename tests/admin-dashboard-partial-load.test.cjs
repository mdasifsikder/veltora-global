'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '..', 'app/admin/page.js'), 'utf8');

test('Admin dashboard loads core data and affiliate networks independently', () => {
  assert.ok(source.includes("Promise.allSettled([api('/api/admin'),api('/api/admin/networks'),api('/api/admin?type=categories')])"));
  assert.ok(source.includes("results[0].status==='fulfilled'"));
  assert.ok(source.includes("results[1].status==='fulfilled'"));
  assert.ok(source.includes("results[2].status==='fulfilled'"));
  assert.ok(source.includes("setData(results[0].value)"));
  assert.ok(source.includes("setNetworkAccounts(results[1].value.networks||[])"));
  assert.ok(source.includes("setCategories(results[2].value.categories||[])"));
  assert.ok(source.includes("if(failures.length)throw new Error"));
});

test('Admin dashboard isolates ads settings and ignores results after unmount', () => {
  assert.ok(source.includes("Promise.allSettled([load(),loadAds()])"));
  assert.ok(source.includes("if(!active)return"));
  assert.ok(source.includes("await api('/api/auth',{method:'POST'"));
  assert.ok(source.includes("setAuthenticated(true)"));
});
