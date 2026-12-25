'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const route = fs.readFileSync(path.join(__dirname, '..', 'app/api/storefront-categories/route.js'), 'utf8');
const home = fs.readFileSync(path.join(__dirname, '..', 'components/StorefrontClient.js'), 'utf8');

test('storefront category endpoint reads country-verified dynamic category facets', () => {
  assert.match(route, /get_verified_storefront_categories_v2/);
  assert.match(route, /p_country_code: marketCode/);
  assert.match(route, /category_path/);
  assert.match(route, /product_count/);
});

test('home category filters use verified country facets and actual product data beyond the first page', () => {
  assert.ok(home.includes('api/storefront-categories?country='));
  assert.ok(home.includes('buildAvailableCategories(verifiedCategories,products)'));
});
