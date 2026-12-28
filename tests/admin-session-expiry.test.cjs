const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const adminPage = fs.readFileSync(path.join(__dirname, '..', 'app/admin/page.js'), 'utf8');

test('expired protected Admin API sessions keep the current Admin tab and request sign-in', () => {
  const helper = adminPage.match(/async function api\(url,options=\{\}\)\{[\s\S]*?\n/);
  assert.ok(helper, 'shared Admin API helper exists');
  assert.match(helper[0], /r\.status===401/);
  assert.match(helper[0], /String\(url\)\.startsWith\('\/api\/admin'\)/);
  assert.match(helper[0], /window\.dispatchEvent\(new CustomEvent\('veltora:admin-session-expired'\)\)/);
  assert.match(adminPage, /new URLSearchParams\(window\.location\.search\)\.get\('session'\)==='expired'/);
  assert.match(adminPage, /addEventListener\('veltora:admin-session-expired'/);\n  assert.match(adminPage, /setAuthenticated\(false\)/);\n  assert.match(adminPage, /একই প্যানেলে থাকতে আবার পাসওয়ার্ড দিয়ে প্রবেশ করুন/);
});

test('wrong password responses are not treated as expired Admin API sessions', () => {
  const helper = adminPage.match(/async function api\(url,options=\{\}\)\{[\s\S]*?\n/);
  assert.ok(helper);
  assert.match(helper[0], /String\(url\)\.startsWith\('\/api\/admin'\)/);
  assert.match(adminPage, /api\('\/api\/auth',\{method:'POST'/);
});
