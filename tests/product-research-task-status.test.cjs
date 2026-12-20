const test = require('node:test');
const assert = require('node:assert/strict');
const { isProductResearchTaskFailure } = require('../lib/product-research-task-status.cjs');

test('product research task fails when live CJ prospect discovery errors', () => {
  assert.equal(isProductResearchTaskFailure('product-research', 'not_run', 'error'), true);
});

test('product research task completes when live CJ prospect discovery succeeds', () => {
  assert.equal(isProductResearchTaskFailure('product-research', 'not_run', 'completed'), false);
});

test('catalog ingestion task is not failed by a separate prospect discovery status', () => {
  assert.equal(isProductResearchTaskFailure('catalog-ingestion-agent', 'completed', 'error'), false);
});

test('provider authentication and connection failures still fail catalog ingestion', () => {
  for (const status of ['authentication_failed', 'verification_failed', 'invalid_credentials', 'error', 'unavailable']) {
    assert.equal(isProductResearchTaskFailure('catalog-ingestion-agent', status, 'not_run'), true);
  }
});

test('empty and not-run statuses are not falsely marked as failures', () => {
  assert.equal(isProductResearchTaskFailure('product-research', 'not_run', 'not_configured'), false);
  assert.equal(isProductResearchTaskFailure('product-research', 'completed', 'completed'), false);
});
