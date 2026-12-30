const test = require('node:test');
const assert = require('node:assert/strict');
const { hasCommissionRateValue, hasKnownCommissionType } = require('../lib/affiliate-audit.cjs');

test('commission rate coverage treats null, blank and zero as unknown', () => {
  assert.equal(hasCommissionRateValue(null), false);
  assert.equal(hasCommissionRateValue(''), false);
  assert.equal(hasCommissionRateValue(0), false);
  assert.equal(hasCommissionRateValue('0.0'), false);
  assert.equal(hasCommissionRateValue(0.05), true);
  assert.equal(hasCommissionRateValue('7.5'), true);
});

test('commission type coverage rejects unknown and unverified values', () => {
  assert.equal(hasKnownCommissionType(null), false);
  assert.equal(hasKnownCommissionType('unknown'), false);
  assert.equal(hasKnownCommissionType('unverified'), false);
  assert.equal(hasKnownCommissionType('CPS'), true);
});
