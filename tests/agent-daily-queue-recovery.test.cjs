'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '..', 'app/api/agent-run/route.js'), 'utf8');
const events = fs.readFileSync(path.join(__dirname, '..', 'lib/agent-event-catalog.cjs'), 'utf8');

test('daily agent queue deduplicates every recent task outcome until the configured interval', () => {
  assert.ok(source.includes(".eq('agent_name',job.id).in('status',['queued','running','completed','failed','needs_approval']).gte('created_at',jobCutoff)"));
  assert.match(source, /if\(!control\?\.enabled\|\|control\.integration_status!=='ready'\)continue/);
  assert.match(source, /if\(!shouldAutoScheduleAgent\(job\)\)continue/);
  assert.match(source, /getAgentScheduleIntervalMinutes\(job\)/);
  assert.match(events, /'on_demand'/);
});

test('failed tasks still use the bounded retry queue rather than creating duplicate daily jobs', () => {
  assert.match(source, /const retry=canRetryTask\(activeAttemptCount,activeMaxAttempts\)/);
  assert.match(source, /const retryAt=retry\?nextRetryAt\(activeAttemptCount\):null/);
  assert.match(source, /next_retry_at:retryAt/);
});
