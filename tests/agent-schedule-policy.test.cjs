const test = require('node:test');
const assert = require('node:assert/strict');
const {
  DEFAULT_RECURRING_INTERVAL_MINUTES,
  shouldAutoScheduleAgent,
  getAgentScheduleIntervalMinutes
} = require('../lib/agent-schedule-policy.cjs');

test('on-demand specialists are never auto-enqueued by the recurring scheduler', () => {
  for (const id of ['content-agent', 'consumer-psychology-agent', 'catalog-manager']) {
    const job = { id, scheduleMode: 'on_demand' };
    assert.equal(shouldAutoScheduleAgent(job), false);
    assert.equal(getAgentScheduleIntervalMinutes(job), null);
  }
});

test('recurring agents use their configured interval', () => {
  const job = { id: 'catalog-ingestion-agent', intervalMinutes: 240 };
  assert.equal(shouldAutoScheduleAgent(job), true);
  assert.equal(getAgentScheduleIntervalMinutes(job), 240);
});

test('recurring agents without a custom interval keep the established daily cadence', () => {
  assert.equal(shouldAutoScheduleAgent({ id: 'seo-agent' }), true);
  assert.equal(getAgentScheduleIntervalMinutes({ id: 'seo-agent' }), DEFAULT_RECURRING_INTERVAL_MINUTES);
});

test('invalid recurring intervals fall back to the daily cadence', () => {
  assert.equal(getAgentScheduleIntervalMinutes({ id: 'analytics-agent', intervalMinutes: 0 }), DEFAULT_RECURRING_INTERVAL_MINUTES);
});
