'use strict';

async function runOptionalProviderTask(task) {
  if (typeof task !== 'function') throw new TypeError('An optional provider task function is required.');
  try {
    return { ok: true, result: await task() };
  } catch (error) {
    // Provider exceptions can contain credentials, request URLs or response bodies.
    // Keep only non-sensitive diagnostic classes; callers can continue unrelated work.
    return {
      ok: false,
      errorName: typeof error?.name === 'string' ? error.name : 'Error',
      errorCode: typeof error?.code === 'string' ? error.code : 'unknown'
    };
  }
}

module.exports = { runOptionalProviderTask };
