const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const adminPage = fs.readFileSync(path.join(__dirname, '..', 'app/admin/page.js'), 'utf8');

test('expired protected Admin API sessions return the owner to sign-in', () => {
  const helper = adminPage.match(/async function api\(url,options=\{\}\)\{[\s\S]*?\n/);
  assert.ok(helper, 'shared Admin API helper exists');
  assert.match(helper[0], /r\.status===401/);
  assert.match(helper[0], /String\(url\)\.startsWith\('\/api\/admin'\)/);
  assert.match(helper[0], /window\.location\.replace\('\/admin\?session=expired'\)/);
  assert.match(adminPage, /new URLSearchParams\(window\.location\.search\)\.get\('session'\)==='expired'/);
  assert.match(adminPage, /Admin session expired\. Sign in again\./);
});

test('wrong password responses are not treated as expired Admin API sessions', () => {
  const helper = adminPage.match(/async function api\(url,options=\{\}\)\{[\s\S]*?\n/);
  assert.ok(helper);
  assert.match(helper[0], /String\(url\)\.startsWith\('\/api\/admin'\)/);
  assert.match(adminPage, /api\('\/api\/auth',\{method:'POST'/);
});
