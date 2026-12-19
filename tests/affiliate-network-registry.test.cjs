'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  getNetworkAdapter,
  getNetworkRuntime,
  listRegisteredNetworks
} = require('../lib/affiliate-network-registry.cjs');

test('CJ adapter advertises only its implemented operations', () => {
  const adapter = getNetworkAdapter('cj');
  assert.equal(adapter.implementation, 'active');
  assert.ok(adapter.capabilities.includes('product_feed_import'));
  assert.ok(adapter.capabilities.includes('commission_sync'));
});

test('planned networks remain blocked even when owner credentials are saved and account is approved', () => {
  const runtime = getNetworkRuntime(
    { network_key: 'awin', status: 'approved', enabled: true },
    { connection_status: 'connected' }
  );
  assert.equal(runtime.adapter_implementation, 'planned');
  assert.equal(runtime.can_run, false);
  assert.equal(runtime.blocked_reason, 'provider_adapter_not_implemented');
});

test('Daraz Bangladesh database key resolves to the planned Daraz adapter without enabling it', () => {
  const adapter = getNetworkAdapter('daraz_bd');
  assert.equal(adapter.key, 'daraz_bd');
  assert.equal(adapter.name, 'Daraz Affiliate');
  assert.equal(adapter.implementation, 'planned');
  const runtime = getNetworkRuntime(
    { network_key: 'daraz_bd', status: 'approved', enabled: true },
    { connection_status: 'connected' }
  );
  assert.equal(runtime.adapter_implementation, 'planned');
  assert.equal(runtime.can_run, false);
  assert.equal(runtime.blocked_reason, 'provider_adapter_not_implemented');
});

test('provider credentials cannot override publisher program approval', () => {
  const runtime = getNetworkRuntime(
    { network_key: 'cj', status: 'applied', enabled: false },
    { connection_status: 'connected' }
  );
  assert.equal(runtime.can_run, false);
  assert.equal(runtime.blocked_reason, 'publisher_program_not_approved');
});

test('active provider still requires approval, enablement and verified credentials', () => {
  const runtime = getNetworkRuntime(
    { network_key: 'cj', status: 'approved', enabled: true },
    { connection_status: 'connected' }
  );
  assert.equal(runtime.can_run, true);
  assert.equal(runtime.blocked_reason, '');
});

test('unknown provider keys fail closed and are not treated as connected adapters', () => {
  const adapter = getNetworkAdapter('made_up_network');
  assert.equal(adapter.implementation, 'unsupported');
  assert.deepEqual(adapter.capabilities, []);
});

test('registry exposes planned network slots without claiming they are operational', () => {
  const registry = listRegisteredNetworks();
  const awin = registry.find(item => item.key === 'awin');
  assert.ok(awin);
  assert.equal(awin.implementation, 'planned');
  assert.deepEqual(awin.capabilities, []);
});

test('Webgains is registered as a planned publisher network and remains blocked until its adapter is implemented', () => {
  const adapter = getNetworkAdapter('webgains');
  assert.equal(adapter.name, 'Webgains');
  assert.equal(adapter.implementation, 'planned');
  assert.deepEqual(adapter.capabilities, []);
  const runtime = getNetworkRuntime(
    { network_key: 'webgains', status: 'approved', enabled: true },
    { connection_status: 'connected' }
  );
  assert.equal(runtime.can_run, false);
  assert.equal(runtime.blocked_reason, 'provider_adapter_not_implemented');
});
