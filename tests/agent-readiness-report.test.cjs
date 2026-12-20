const test = require('node:test');
const assert = require('node:assert/strict');
const { buildAgentReadinessReport } = require('../lib/agent-readiness-report.cjs');

test('reports every disabled or disconnected agent with its configured reason', () => {
  const report = buildAgentReadinessReport([
    { id: 'ready', display_name: 'Ready Agent', enabled: true, integration_status: 'ready' },
    { id: 'social-agent', display_name: 'Social Agent', enabled: false, integration_status: 'not_connected', description: 'Requires official OAuth.' },
    { id: 'developer-agent', display_name: 'Developer Agent', enabled: false, integration_status: 'approval_required', description: 'Requires scoped owner approval.' }
  ]);
  assert.match(report, /2\)/);
  assert.match(report, /Developer Agent \[approval_required, paused\]: Requires scoped owner approval\./);
  assert.match(report, /Social Agent \[not_connected, paused\]: Requires official OAuth\./);
  assert.doesNotMatch(report, /Ready Agent/);
  assert.match(report, /do not enable an agent/i);
});

test('reports when every configured agent is ready', () => {
  assert.equal(
    buildAgentReadinessReport([{ id: 'seo-agent', display_name: 'SEO Agent', enabled: true, integration_status: 'ready' }]),
    'All configured agents are enabled and integration-ready.'
  );
});

test('handles missing descriptions without inventing a blocker reason', () => {
  const report = buildAgentReadinessReport([{ id: 'unknown-agent', enabled: false, integration_status: 'unknown' }]);
  assert.match(report, /unknown-agent/);
  assert.match(report, /No readiness explanation is configured/);
});
