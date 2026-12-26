'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { classifyDuplicateTitleGroups, getPlatformVariant } = require('../lib/catalog-integrity-report.cjs');

test('classifies same-title Mac and Windows merchant editions as legitimate platform variants', () => {
  const result = classifyDuplicateTitleGroups([
    { id: 'a', title: 'Example Utility', network_product_id: '143', merchant_url: 'https://merchant.example/de/windows/example' },
    { id: 'b', title: ' Example   Utility ', network_product_id: '144', merchant_url: 'https://merchant.example/de/mac/example' }
  ]);
  assert.equal(result.length, 1);
  assert.equal(result[0].classification, 'distinct_platform_variants');
  assert.deepEqual(result[0].platforms.sort(), ['Mac', 'Windows']);
});

test('keeps same-platform title collisions as possible duplicates for review', () => {
  const result = classifyDuplicateTitleGroups([
    { id: 'a', title: 'Example Utility', network_product_id: '143', merchant_url: 'https://merchant.example/de/windows/example' },
    { id: 'b', title: 'Example Utility', network_product_id: '145', merchant_url: 'https://merchant.example/de/windows/example-pro' }
  ]);
  assert.equal(result[0].classification, 'possible_duplicate');
});

test('does not infer platform when merchant URLs are missing or unrelated', () => {
  assert.equal(getPlatformVariant('https://merchant.example/product'), null);
});
