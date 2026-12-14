'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const api = fs.readFileSync(path.join(root, 'app/api/admin/route.js'), 'utf8');
const admin = fs.readFileSync(path.join(root, 'app/admin/page.js'), 'utf8');

test('admin product and market endpoints use bounded exact-count pagination', () => {
  assert.match(api, /type === 'products' \|\| type === 'markets'/);
  assert.match(api, /pageSize = Math\.max\(1, Math\.min\(100/);
  assert.match(api, /\.range\(from, from \+ pageSize - 1\)/);
  assert.match(api, /count: 'exact'/);
  assert.match(api, /product_count:/);
  assert.match(api, /market_count:/);
});

test('admin product table supports title search and load-more without changing admin authentication', () => {
  assert.match(api, /query\.ilike\('title'/);
  assert.match(admin, /searchProducts/);
  assert.match(admin, /loadMoreProducts/);
  assert.match(admin, /productsTotal/);
  assert.match(admin, /Load more catalog products/);
  assert.match(admin, /loadMoreMarkets/);
  assert.match(admin, /Load more country records/);
  assert.match(admin, /api\('\/api\/admin'\)/);
});
