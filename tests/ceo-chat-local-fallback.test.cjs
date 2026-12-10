'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { buildLocalContextReply } = require('../lib/ceo-local-fallback.cjs');

test('local CEO fallback reports only factual counts and explicitly stays read-only', () => {
  const reply = buildLocalContextReply({
    catalog: { total: 53, published: 0 },
    affiliateNetworks: [
      { status: 'approved', enabled: true },
      { status: 'rejected', enabled: false }
    ],
    trackedClicks: 0,
    commissions: { approved: 0, approvedUsd: 0, pending: 0 },
    pendingOwnerApprovals: [{ id: 'a' }],
    recentAgentTasks: [{ status: 'queued' }, { status: 'failed' }]
  });
  assert.match(reply, /53টি পণ্য; প্রকাশিত 0টি/);
  assert.match(reply, /1টি approved ও enabled network/);
  assert.match(reply, /approval অপেক্ষায় 1টি কাজ/);
  assert.match(reply, /read-only fallback/);
});

test('CEO chat uses a local context response when Gemini and optional free providers are unavailable', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'app/api/admin/ceo-chat/route.js'), 'utf8');
  assert.ok(source.includes('buildLocalContextReply(context)'));
  assert.ok(source.includes("aiProvider = 'local-context'"));
  assert.ok(!source.includes('কোনো AI provider কনফিগার করা নেই'));
});
