const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const adminPage = fs.readFileSync(path.join(__dirname, '..', 'app/admin/page.js'), 'utf8');

test('admin login does not fetch dashboard data twice', () => {
  const authEffect = adminPage.match(/useEffect\(\(\)=>\{api\('\/api\/auth'[\s\S]*?\},\[\]\);/);
  assert.ok(authEffect, 'initial effect should only check the existing session');
  assert.doesNotMatch(authEffect[0], /\bload\(|loadAds\(/);
  const authenticatedEffect = adminPage.match(/useEffect\(\(\)=>\{if\(!authenticated\)return;[\s\S]*?\},\[authenticated\]\);/);
  assert.ok(authenticatedEffect, 'dashboard data should load after authentication');
  assert.match(authenticatedEffect[0], /Promise\\.allSettled\\(\\[load\\(\\),loadAds\\(\\)\\]\\)/);
  const loginHandler = adminPage.match(/const login=async e=>\{[\s\S]*?\};/);
  assert.ok(loginHandler);
  assert.match(loginHandler[0], /setAuthenticated\(true\)/);
  assert.doesNotMatch(loginHandler[0], /\bload\(|loadAds\(/);
});

test('admin session restoration and login share the same single data-loading path', () => {
  assert.match(adminPage, /if\(d\.authenticated\)setAuthenticated\(true\)/);
  assert.match(adminPage, /useEffect\(\(\)=>\{if\(!authenticated\)return;/);
});
