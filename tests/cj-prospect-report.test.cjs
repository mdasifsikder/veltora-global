const test = require('node:test');
const assert = require('node:assert/strict');
const { buildCjProspectSummary, isOfficialCjPublisherSignupUrl, buildCjPublisherSignupUrl } = require('../lib/cj-prospect-report.cjs');

test('CJ prospect report includes shortlist and clearly labels EPC limitations', () => {
  const report = buildCjProspectSummary({
    total_saved: 500,
    total_matched: 1200,
    last_run_at: '2026-12-08T10:00:00.000Z',
    prospects: [{
      advertiser_name: 'Example Merchant',
      program_url: 'https://example.com/affiliate',
      account_status: 'active',
      category: 'Home',
      seven_day_epc: 12.5,
      three_month_epc: 18.25,
      priority_score: 88,
      priority_reason: 'active programme; positive 3-month EPC'
    }]
  });

  assert.match(report.join('\n'), /Saved non-joined prospects in database: 500/);
  assert.match(report.join('\n'), /Example Merchant/);
  assert.match(report.join('\n'), /EPC is a network-reported historical metric/);
  assert.match(report.join('\n'), /No applications were submitted/);
});

test('CJ prospect report omits non-HTTPS programme URLs', () => {
  const report = buildCjProspectSummary({
    prospects: [{
      advertiser_name: 'Unsafe URL Merchant',
      program_url: 'http://example.com/apply',
      priority_score: 10
    }]
  }).join('\n');

  assert.match(report, /official programme URL not supplied/);
  assert.doesNotMatch(report, /http:\/\/example\.com\/apply/);
});

test('CJ prospect report does not include joined advertisers in a non-joined shortlist', () => {
  const report = buildCjProspectSummary({
    prospects: [
      { advertiser_name: 'Joined Merchant', relationship_status: 'joined' },
      { advertiser_name: 'Prospect Merchant', relationship_status: 'notjoined' }
    ]
  }).join('\n');

  assert.doesNotMatch(report, /Joined Merchant/);
  assert.match(report, /Prospect Merchant/);
});

test('CJ prospect report handles unavailable data without inventing prospects', () => {
  const report = buildCjProspectSummary(null);
  assert.match(report.join('\n'), /unavailable/);
  assert.doesNotMatch(report.join('\n'), /approved advertiser/);
});

test('CJ application proposals accept only official publisher signup URLs tied to the exact advertiser ID', () => {
  assert.equal(isOfficialCjPublisherSignupUrl('https://signup.cj.com/member/signup/publisher/?cid=7951124', '7951124'), true);
  assert.equal(isOfficialCjPublisherSignupUrl('https://public.cj.com/signup/publisher?advertiserId=7961854', '7961854'), true);
  assert.equal(isOfficialCjPublisherSignupUrl('https://www.fromyouflowers.com/', '5798892'), false);
  assert.equal(isOfficialCjPublisherSignupUrl('https://signup.cj.com/member/signup/publisher/?cid=7951124', '4655834'), false);
  assert.equal(isOfficialCjPublisherSignupUrl('http://signup.cj.com/member/signup/publisher/?cid=7951124', '7951124'), false);
  assert.equal(isOfficialCjPublisherSignupUrl('https://signup.cj.com.evil.example/member/signup/publisher/?cid=7951124', '7951124'), false);
  assert.equal(isOfficialCjPublisherSignupUrl('https://signup.cj.com/member/signup/publisher/?cid=7951124&next=https://evil.example', '7951124'), false);
});


test('CJ advertiser IDs are converted only into exact official publisher signup URLs', () => {
  assert.equal(buildCjPublisherSignupUrl('7951124'), 'https://signup.cj.com/member/signup/publisher/?cid=7951124');
  assert.equal(buildCjPublisherSignupUrl('not-an-id'), '');
  assert.equal(buildCjPublisherSignupUrl(''), '');
});
