'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const worker = fs.readFileSync(path.join(root, 'app/api/agent-run/route.js'), 'utf8');
const events = fs.readFileSync(path.join(root, 'lib/agent-event-catalog.cjs'), 'utf8');
const admin = fs.readFileSync(path.join(root, 'app/api/admin/route.js'), 'utf8');
const routing = fs.readFileSync(path.join(root, 'lib/agent-routing.cjs'), 'utf8');
const migration = fs.readFileSync(path.join(root, 'supabase/migrations/20261215151855_add_consumer_psychology_agent.sql'), 'utf8');

test('consumer psychology agent is seeded as a draft-only ready specialist', () => {
  assert.match(migration, /consumer-psychology-agent/);
  assert.match(migration, /true,\s*'ready'/);
  assert.match(migration, /ON CONFLICT \(id\) DO NOTHING/);
  assert.match(events, /consumer-psychology-agent.*On-demand Ethical Consumer Psychology/);
  assert.match(worker, /agentId==='consumer-psychology-agent'/);
  assert.match(admin, /'consumer-psychology-agent'/);
  assert.match(routing, /consumer psychology|buyer psychology|ক্রেতার মনস্তত্ত্ব/i);
});

test('consumer psychology agent drafts platform-specific and ethical marketing only', () => {
  for (const platform of ['FACEBOOK','INSTAGRAM','TIKTOK','YOUTUBE SHORTS','PINTEREST','GOOGLE / SEO']) {
    assert.ok(worker.includes(platform), 'missing platform guidance: ' + platform);
  }
  assert.match(worker, /Never infer sensitive personal traits/);
  assert.match(worker, /fake scarcity/);
  assert.match(worker, /DRAFT ONLY/);
  assert.match(worker, /No personal profiles, sensitive audience targeting, external posts/);
  assert.match(worker, /Paid AI generation is disabled or not configured/);
});
