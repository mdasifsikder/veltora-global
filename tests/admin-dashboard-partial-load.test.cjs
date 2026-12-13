'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '..', 'app/admin/page.js'), 'utf8');

test('Admin dashboard loads core data and affiliate networks independently', () => {
  assert.match(source, /Promise\.allSettled\(\[api\('\/api\/admin'\),api\('\/api\/admin\/networks'\)\]\)/);
  assert.match(source, /results\[0\]\.status==='fulfilled'/);
  assert.match(source, /results\[1\]\.status==='fulfilled'/);
  assert.match(source, /setData\(results\[0\]\.value\)/);
  assert.match(source, /setNetworkAccounts\(results\[1\]\.value\.networks\|\|\[\]\)/);
  assert.match(source, /if\(failures\.length\)throw new Error/);
});

test('Admin dashboard performs its initial data load only after authentication', () => {
  assert.match(source, /useEffect\(\(\)=>\{if\(!authenticated\)return;let active=true;Promise\.allSettled\(\[load\(\),loadAds\(\)\]\)/);\n  assert.match(source, /if\(!active\)return/);
  assert.match(source, /await api\('\/api\/auth',\{method:'POST'/);
  assert.match(source, /setAuthenticated\(true\)/);
});
