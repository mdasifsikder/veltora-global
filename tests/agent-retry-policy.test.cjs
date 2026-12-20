'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeMaxAttempts, canRetryTask, retryDelayMs, nextRetryAt, failureDisposition } = require('../lib/agent-retry-policy.cjs');

test('retry policy defaults to three attempts and caps owner-configured attempts', () => {
  assert.equal(normalizeMaxAttempts(undefined), 3);
  assert.equal(normalizeMaxAttempts(0), 1);
  assert.equal(normalizeMaxAttempts(99), 5);
});

test('task retries stop after the configured attempt limit', () => {
  assert.equal(canRetryTask(0, 3), true);
  assert.equal(canRetryTask(2, 3), true);
  assert.equal(canRetryTask(3, 3), false);
});

test('retry delay uses bounded exponential backoff', () => {
  assert.equal(retryDelayMs(1), 5 * 60 * 1000);
  assert.equal(retryDelayMs(2), 10 * 60 * 1000);
  assert.equal(retryDelayMs(3), 20 * 60 * 1000);
  assert.equal(retryDelayMs(5), 30 * 60 * 1000);
});

test('next retry timestamp is calculated from the supplied clock', () => {
  assert.equal(nextRetryAt(1, 0), new Date(5 * 60 * 1000).toISOString());
});

test('agent-reported failures are requeued with backoff until attempts are exhausted', () => {
  assert.deepEqual(failureDisposition(1, 3, 0), {
    status: 'queued',
    nextRetryAt: new Date(5 * 60 * 1000).toISOString(),
    exhausted: false
  });
  assert.deepEqual(failureDisposition(2, 3, 0), {
    status: 'queued',
    nextRetryAt: new Date(10 * 60 * 1000).toISOString(),
    exhausted: false
  });
  assert.deepEqual(failureDisposition(3, 3, 0), {
    status: 'failed',
    nextRetryAt: null,
    exhausted: true
  });
});
