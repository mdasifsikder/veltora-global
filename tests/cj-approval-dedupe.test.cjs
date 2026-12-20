const test = require('node:test');
const assert = require('node:assert/strict');
const { buildCjApplicationCandidates } = require('../lib/cj-approval-dedupe.cjs');

const officialUrl = (url, id) => url === 'https://www.cj.com/advertiser/' + id;

function prospect(id, overrides = {}) {
  return {
    advertiser_id: String(id),
    advertiser_name: 'Advertiser ' + id,
    program_url: 'https://www.cj.com/advertiser/' + id,
    application_status: 'discovered',
    category: ['Software'],
    ...overrides
  };
}

test('does not re-propose candidates already approved in the Admin inbox', () => {
  const candidates = buildCjApplicationCandidates(
    [prospect(101), prospect(102)],
    [{ requested_payload: { candidates: [{ advertiser_id: '101' }] } }],
    officialUrl,
    5
  );
  assert.deepEqual(candidates.map(item => item.advertiser_id), ['102']);
});

test('does not re-propose candidates with pending or rejected owner decisions', () => {
  const candidates = buildCjApplicationCandidates(
    [prospect(201), prospect(202), prospect(203)],
    [
      { requested_payload: { candidates: [{ advertiser_id: '201' }] } },
      { requested_payload: { candidates: [{ advertiser_id: '202' }] } }
    ],
    officialUrl,
    5
  );
  assert.deepEqual(candidates.map(item => item.advertiser_id), ['203']);
});

test('keeps application states and official URL validation as hard gates', () => {
  const candidates = buildCjApplicationCandidates(
    [
      prospect(301, { application_status: 'submitted' }),
      prospect(302, { application_status: 'approved' }),
      prospect(303, { program_url: 'https://example.com/not-cj' }),
      prospect(304)
    ],
    [],
    officialUrl,
    5
  );
  assert.deepEqual(candidates.map(item => item.advertiser_id), ['304']);
});

test('returns no candidates when all known advertisers have prior decisions', () => {
  const candidates = buildCjApplicationCandidates(
    [prospect(401)],
    [{ requested_payload: { candidates: [{ advertiser_id: '401' }] } }],
    officialUrl,
    5
  );
  assert.deepEqual(candidates, []);
});
