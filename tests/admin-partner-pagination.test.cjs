'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const adminApi = fs.readFileSync(path.join(root, 'app/api/admin/route.js'), 'utf8');
const adminPage = fs.readFileSync(path.join(root, 'app/admin/page.js'), 'utf8');

test('affiliate partner directory exposes bounded pages with an exact total count', () => {
  assert.match(adminApi, /if \(type === 'partners'\)/);
  assert.match(adminApi, /pageSize = Math\.max\(1, Math\.min\(200/);
  assert.match(adminApi, /select\('\*', \{ count: 'exact' \}\)/);
  assert.match(adminApi, /\.range\(from, from \+ pageSize - 1\)/);
  assert.match(adminApi, /has_more:/);
  assert.match(adminApi, /partner_count:/);
});

test('affiliate partner pagination uses a stable ordering across page boundaries', () => {
  assert.match(adminApi, /partners: db\.from\('affiliate_partners'\)[\s\S]*?\.order\('created_at', \{ ascending: false \}\)\.order\('id', \{ ascending: true \}\)\.limit\(200\)/);
  assert.match(adminApi, /\.order\('created_at', \{ ascending: false \}\)[\s\S]*?\.order\('id', \{ ascending: true \}\)[\s\S]*?\.range\(from, from \+ pageSize - 1\)/);
});

test('Admin loads further affiliate programs and appends them without replacing earlier pages', () => {
  assert.match(adminPage, /const loadMorePartners=async/);
  assert.match(adminPage, /type=partners&page=/);
  assert.match(adminPage, /partners:\[\.\.\.\(current\.partners\|\|\[\]\),\.\.\.\(result\.partners\|\|\[\]\)\]/);
  assert.match(adminPage, /Load more affiliate programs/);
  assert.match(adminPage, /data\.partners\.length<partnersTotal/);
});

test('partner pagination does not depend on unrelated overview settings', () => {
  assert.ok(adminApi.indexOf("if (type === 'partners')") < adminApi.indexOf("const { data: automationRow"));
});
