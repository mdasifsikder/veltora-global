'use strict';

// Provider capabilities are declared here, not inferred from a saved account row.
// "planned" providers are visible in the owner directory but cannot run API jobs yet.
const NETWORK_ADAPTERS = Object.freeze({
  cj: Object.freeze({
    key: 'cj',
    name: 'CJ Affiliate',
    implementation: 'active',
    capabilities: Object.freeze([
      'credential_validation',
      'publisher_property_verification',
      'joined_advertiser_discovery',
      'product_feed_import',
      'commission_sync'
    ]),
    credentialFields: Object.freeze(['api_token', 'company_id', 'promotional_property_id'])
  }),
  ebay_partner_network: Object.freeze({
    key: 'ebay_partner_network',
    name: 'eBay Partner Network',
    implementation: 'partial',
    capabilities: Object.freeze(['credential_validation', 'product_search']),
    credentialFields: Object.freeze(['client_id', 'client_secret', 'campaign_id', 'marketplace'])
  }),
  awin: Object.freeze({
    key: 'awin',
    name: 'Awin',
    implementation: 'planned',
    capabilities: Object.freeze([]),
    credentialFields: Object.freeze(['api_token', 'publisher_id', 'product_feed_url'])
  }),
  impact: Object.freeze({
    key: 'impact',
    name: 'impact.com',
    implementation: 'planned',
    capabilities: Object.freeze([]),
    credentialFields: Object.freeze(['client_id', 'client_secret'])
  }),
  rakuten_advertising: Object.freeze({
    key: 'rakuten_advertising',
    name: 'Rakuten Advertising',
    implementation: 'planned',
    capabilities: Object.freeze([]),
    credentialFields: Object.freeze(['api_token', 'publisher_id', 'product_feed_url', 'report_feed_url'])
  }),
  amazon_associates: Object.freeze({
    key: 'amazon_associates',
    name: 'Amazon Associates',
    implementation: 'planned',
    capabilities: Object.freeze([]),
    credentialFields: Object.freeze(['client_id', 'client_secret', 'tracking_id', 'marketplace'])
  }),
  daraz: Object.freeze({
    key: 'daraz',
    name: 'Daraz Affiliate',
    implementation: 'planned',
    capabilities: Object.freeze([]),
    credentialFields: Object.freeze(['api_token', 'publisher_id'])
  }),
  webgains: Object.freeze({
    key: 'webgains',
    name: 'Webgains',
    implementation: 'planned',
    capabilities: Object.freeze([]),
    credentialFields: Object.freeze([])
  })
});

function getNetworkAdapter(networkKey) {
  const key = String(networkKey || '').trim().toLowerCase();
  // The live account row uses "daraz_bd"; keep the older "daraz" alias
  // compatible while returning the exact stored key to the admin runtime.
  const canonicalKey = key === 'daraz_bd' ? 'daraz' : key;
  const adapter = NETWORK_ADAPTERS[canonicalKey];
  if (adapter) {
    return key === canonicalKey ? adapter : Object.freeze({ ...adapter, key });
  }
  return Object.freeze({
    key,
    name: key || 'Unknown network',
    implementation: 'unsupported',
    capabilities: Object.freeze([]),
    credentialFields: Object.freeze([])
  });
}

function getNetworkRuntime(account, credential) {
  const adapter = getNetworkAdapter(account?.network_key);
  const programApproved = account?.status === 'approved';
  const accountEnabled = account?.enabled === true;
  const credentialsConnected = credential?.connection_status === 'connected';
  const canRun = adapter.capabilities.length > 0 && programApproved && accountEnabled && credentialsConnected;
  return {
    adapter_key: adapter.key,
    adapter_name: adapter.name,
    adapter_implementation: adapter.implementation,
    adapter_capabilities: [...adapter.capabilities],
    program_approved: programApproved,
    account_enabled: accountEnabled,
    credentials_connected: credentialsConnected,
    can_run: canRun,
    blocked_reason: canRun ? '' : (
      adapter.implementation === 'planned' ? 'provider_adapter_not_implemented' :
      adapter.implementation === 'unsupported' ? 'provider_not_registered' :
      !programApproved ? 'publisher_program_not_approved' :
      !accountEnabled ? 'network_account_disabled' :
      !credentialsConnected ? 'provider_credentials_not_verified' :
      'provider_capability_unavailable'
    )
  };
}

function listRegisteredNetworks() {
  return Object.values(NETWORK_ADAPTERS).map(adapter => ({
    key: adapter.key,
    name: adapter.name,
    implementation: adapter.implementation,
    capabilities: [...adapter.capabilities],
    credentialFields: [...adapter.credentialFields]
  }));
}

module.exports = { NETWORK_ADAPTERS, getNetworkAdapter, getNetworkRuntime, listRegisteredNetworks };
