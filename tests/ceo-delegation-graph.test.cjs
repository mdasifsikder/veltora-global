const test = require('node:test');
const assert = require('node:assert/strict');

test('LangGraph CEO workflow plans work and filters agents that are not ready', async () => {
  const { runCeoDelegationWorkflow } = await import('../lib/ceo-delegation-graph.mjs');
  const settings = [
    { agentId: 'product-research', enabled: true, integration_status: 'ready' },
    { agentId: 'affiliate-auditor', enabled: false, integration_status: 'ready' },
  ];

  const result = await runCeoDelegationWorkflow('Audit product catalog and country availability', settings);

  assert.deepEqual(
    result.plan.map((item) => item.agentId),
    ['product-research', 'affiliate-auditor'],
  );
  assert.deepEqual(
    result.readyPlan.map((item) => item.agentId),
    ['product-research'],
  );
});

test('LangGraph CEO workflow returns an empty plan for unrelated commands', async () => {
  const { runCeoDelegationWorkflow } = await import('../lib/ceo-delegation-graph.mjs');
  const result = await runCeoDelegationWorkflow('Show the system status', []);

  assert.deepEqual(result.plan, []);
  assert.deepEqual(result.readyPlan, []);
});
