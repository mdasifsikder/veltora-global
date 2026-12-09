const test = require('node:test');
const assert = require('node:assert/strict');
const { scoreProspect, categoryFit } = require('../lib/cj-prospect-scoring.cjs');

test('retail merchants outrank high-EPC financial services for Veltora', () => {
  const retail = scoreProspect({
    account_status: 'Active',
    program_url: 'https://merchant.example/affiliate',
    category: ['Consumer Electronics'],
    three_month_epc: 90,
    seven_day_epc: 20
  });
  const finance = scoreProspect({
    account_status: 'Active',
    program_url: 'https://finance.example/affiliate',
    category: ['Banking/Trading'],
    three_month_epc: 900,
    seven_day_epc: 100
  });

  assert.ok(retail.priority_score > finance.priority_score);
  assert.match(retail.priority_reason, /strong retail product-category fit/);
  assert.match(finance.priority_reason, /low fit for retail product discovery/);
});

test('retail category match is scored even when EPC is unavailable', () => {
  const score = scoreProspect({
    account_status: 'Active',
    program_url: 'https://shop.example/partners',
    category: ['Home Appliances'],
    three_month_epc: null,
    seven_day_epc: null
  });

  assert.equal(score.priority_score, 60);
  assert.match(score.priority_reason, /strong retail product-category fit/);
});

test('unknown and service categories are not mislabelled as retail matches', () => {
  assert.equal(categoryFit(['Language Courses']).points, 0);
  assert.equal(categoryFit(['Credit Cards']).points, -25);
});

test('EPC signals are bounded and cannot erase a poor category fit', () => {
  const score = scoreProspect({
    account_status: 'Active',
    program_url: 'https://bank.example/partners',
    category: ['Insurance'],
    three_month_epc: 1000000,
    seven_day_epc: 1000000
  });

  assert.ok(score.priority_score <= 30);
  assert.match(score.priority_reason, /low fit for retail product discovery/);
});
