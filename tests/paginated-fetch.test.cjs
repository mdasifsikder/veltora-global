'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { fetchAllRows } = require('../lib/paginated-fetch.cjs');

test('fetchAllRows reads every page beyond the 1,000-row PostgREST cap', async () => {
  const source = Array.from({ length: 2305 }, (_, id) => ({ id }));
  const ranges = [];
  const rows = await fetchAllRows(async (from, to) => {
    ranges.push([from, to]);
    return { data: source.slice(from, to + 1), error: null };
  }, { pageSize: 1000, maxRows: 5000 });

  assert.equal(rows.length, 2305);
  assert.deepEqual(ranges, [[0, 999], [1000, 1999], [2000, 2999]]);
  assert.equal(rows[2304].id, 2304);
});

test('fetchAllRows fails closed when the safe cap is reached without a final short page', async () => {
  await assert.rejects(
    () => fetchAllRows(async () => ({ data: Array.from({ length: 1000 }, (_, id) => ({ id })), error: null }),
      { pageSize: 1000, maxRows: 2000 }),
    /exceeded the safe row cap/
  );
});

test('fetchAllRows propagates database query errors', async () => {
  await assert.rejects(
    () => fetchAllRows(async () => ({ data: null, error: new Error('database unavailable') })),
    /database unavailable/
  );
});
