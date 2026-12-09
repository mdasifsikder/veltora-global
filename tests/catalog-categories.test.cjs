const test = require('node:test');
const assert = require('node:assert/strict');
const { CATEGORIES, categoryMatches } = require('../lib/catalog-categories.cjs');

test('storefront exposes a broad shopping taxonomy', () => {
  for (const category of ['Electronics','Fashion','Home & Kitchen','Beauty & Personal Care','Sports & Outdoors','Toys & Games','Books','Software & AI','Automotive','Grocery','Office & School','Jewelry & Accessories','Travel & Luggage','Pet Supplies']) {
    assert.ok(CATEGORIES.includes(category), category + ' category is missing');
  }
});

test('legacy and feed categories map into customer-facing categories', () => {
  assert.equal(categoryMatches('Computer SW', 'Software & AI'), true);
  assert.equal(categoryMatches('Tech Gadgets', 'Electronics'), true);
  assert.equal(categoryMatches('Fashion & Shirts', 'Fashion'), true);
  assert.equal(categoryMatches('Watches & Luxury', 'Jewelry & Accessories'), true);
  assert.equal(categoryMatches('Kitchen appliances', 'Home & Kitchen'), true);
});

test('category filtering never leaks products into unrelated categories', () => {
  assert.equal(categoryMatches('Computer SW', 'Books'), false);
  assert.equal(categoryMatches('Fashion', 'Electronics'), false);
  assert.equal(categoryMatches('Books', 'All'), true);
});
