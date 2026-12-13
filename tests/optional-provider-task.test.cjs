'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { runOptionalProviderTask } = require('../lib/optional-provider-task.cjs');

test('optional provider failure is isolated and does not expose error details', async () => {
  const result = await runOptionalProviderTask(async () => {
    const error = new Error('Bearer secret-token and private request URL');
    error.code = 'AUTH_FAILED';
    throw error;
  });

  assert.deepEqual(result, {
    ok: false,
    errorName: 'Error',
    errorCode: 'AUTH_FAILED'
  });
});

test('optional provider success returns its result unchanged', async () => {
  const payload = { imported: 3, status: 'completed' };
  const result = await runOptionalProviderTask(async () => payload);
  assert.equal(result.ok, true);
  assert.equal(result.result, payload);
});

test('optional provider runner rejects a missing task function', async () => {
  await assert.rejects(() => runOptionalProviderTask(null), /function is required/);
});
