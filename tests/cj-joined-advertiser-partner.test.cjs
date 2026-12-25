'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { buildJoinedAdvertiserPartnerRow } = require('../lib/cj-joined-advertiser-partner.cjs');

const joined = {
  id: '6260179',
  name: 'Abelssoft Int',
  relationship: 'joined',
  accountStatus: 'active',
  programUrl: 'https://www.abelssoft.de/program',
  category: 'Computer SW'
};

test('only a joined and active CJ advertiser becomes an approved network partner', () => {
  const row = buildJoinedAdvertiserPartnerRow(joined, 'cj-account');
  assert.deepEqual(row, {
    name: 'Abelssoft Int',
    base_url: 'https://www.abelssoft.de',
    tracking_id: '',
    tracking_param: '',
    category_specialty: 'Computer SW',
    commission_pct: 0,
    active: true,
    source_type: 'network',
    network_account_id: 'cj-account',
    program_status: 'approved'
  });
});

test('non-joined, inactive, unnamed, or unlinked advertisers are never approved', () => {
  assert.equal(buildJoinedAdvertiserPartnerRow({ ...joined, relationship: 'notjoined' }, 'cj-account'), null);
  assert.equal(buildJoinedAdvertiserPartnerRow({ ...joined, accountStatus: 'deactive' }, 'cj-account'), null);
  assert.equal(buildJoinedAdvertiserPartnerRow({ ...joined, name: '' }, 'cj-account'), null);
  assert.equal(buildJoinedAdvertiserPartnerRow(joined, ''), null);
});

test('an HTTPS merchant origin may safely supply a fallback when CJ program URL is not HTTPS', () => {
  const row = buildJoinedAdvertiserPartnerRow({ ...joined, programUrl: 'http://abelssoft.de' }, 'cj-account', 'https://www.abelssoft.de/de/product');
  assert.equal(row.base_url, 'https://www.abelssoft.de');
  assert.equal(buildJoinedAdvertiserPartnerRow({ ...joined, programUrl: 'http://abelssoft.de' }, 'cj-account', 'http://abelssoft.de/product'), null);
});

test('CJ sync persists advertiser approval only from the joined-active lookup result', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'app/api/agent-run/route.js'), 'utf8');
  assert.match(source, /relationship:cjXmlValue\(block,'relationship-status'\)/);
  assert.match(source, /programUrl:cjXmlValue\(block,'program-url'\)/);
  assert.match(source, /syncJoinedAdvertiserPartners\(db,\{account,advertisers:selected\}\)/);
  assert.match(source, /async function fetchAllJoinedCjAdvertisers/);
  assert.match(source, /lookupUrl\.searchParams\.set\('page-number',String\(page\)\)/);
  assert.match(source, /relationship:cjXmlValue\(block,'relationship-status'\)/);
  assert.match(source, /accountStatus:cjXmlValue\(block,'account-status'\)/);
  assert.match(source, /relationship==='joined'&&a\.accountStatus==='active'/);
  assert.match(source, /seen\.has\(advertiser\.id\)/);
  assert.match(source, /lookupResult\.advertisers/);
});
