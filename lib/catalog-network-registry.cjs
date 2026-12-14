'use strict';

// Central adapter registry for Veltora's affiliate catalog ingestion agent.
// Provider credentials and approval are separate gates. Only adapters that
// pass the shared contract may execute; unknown providers remain safely paused.
const PROVIDER_CATALOG = Object.freeze({
  cj: { displayName: 'CJ Affiliate', adapter: 'legacy-cj-sync', capabilities: ['programs','products','tracking-links','stock','countries'], ready: true },
  daraz_bd: { displayName: 'Daraz Bangladesh', adapter: null, capabilities: ['products','tracking-links','stock'], ready: false },
  impact: { displayName: 'impact.com', adapter: null, capabilities: ['programs','products','tracking-links','conversions'], ready: false },
  awin: { displayName: 'Awin', adapter: null, capabilities: ['programs','products','tracking-links','conversions'], ready: false },
  amazon_associates: { displayName: 'Amazon Associates', adapter: null, capabilities: ['products','tracking-links','conversions'], ready: false },
  ebay_partner_network: { displayName: 'eBay Partner Network', adapter: null, capabilities: ['products','tracking-links','conversions'], ready: false },
  rakuten_advertising: { displayName: 'Rakuten Advertising', adapter: null, capabilities: ['programs','products','tracking-links','conversions'], ready: false }
});

function planProviderRuns(accounts, credentials) {
  const credentialByAccount = new Map((credentials || []).map(row => [row.network_account_id, row]));
  return (accounts || []).map(account => {
    const key = String(account.network_key || '').trim().toLowerCase();
    const provider = PROVIDER_CATALOG[key];
    const credential = credentialByAccount.get(account.id);
    const base = {
      accountId: account.id,
      networkKey: key,
      displayName: String(account.display_name || provider?.displayName || key || 'Unknown network'),
      publisherApproved: account.status === 'approved' && account.enabled === true,
      credentialsConnected: credential?.connection_status === 'connected'
    };
    if (!provider) return { ...base, status: 'unsupported_provider', adapterReady: false, reason: 'No provider adapter is registered. This account is kept unchanged.' };
    if (!base.publisherApproved) return { ...base, status: 'publisher_not_approved', adapterReady: provider.ready, reason: 'Publisher/network approval and enabled state are required before product ingestion.' };
    if (!base.credentialsConnected) return { ...base, status: 'credentials_not_connected', adapterReady: provider.ready, reason: 'Secure API credentials are not connected. No external request was made.' };
    if (!provider.ready) return { ...base, status: 'adapter_pending', adapterReady: false, reason: 'The official provider-specific adapter and conformance tests are not complete yet.' };
    return { ...base, status: 'ready', adapterReady: true, adapter: provider.adapter, capabilities: provider.capabilities };
  });
}

function normalizeProviderProduct(input, networkKey) {
  const row = input && typeof input === 'object' ? input : {};
  const text = value => String(value ?? '').trim();
  const https = value => {
    try { const url = new URL(text(value)); return url.protocol === 'https:' ? url.toString() : ''; }
    catch { return ''; }
  };
  const price = Number(row.price);
  const currency = text(row.currency).toUpperCase();
  const normalized = {
    networkKey: text(networkKey).toLowerCase(),
    externalId: text(row.externalId),
    programExternalId: text(row.programExternalId),
    title: text(row.title).slice(0, 500),
    description: text(row.description).slice(0, 5000),
    category: text(row.category).slice(0, 500),
    imageUrl: https(row.imageUrl),
    merchantUrl: https(row.merchantUrl),
    trackingUrl: https(row.trackingUrl),
    price: Number.isFinite(price) && price > 0 ? price : null,
    currency: /^[A-Z]{3}$/.test(currency) ? currency : '',
    countryCodes: [...new Set((Array.isArray(row.countryCodes) ? row.countryCodes : [])
      .map(code => text(code).toUpperCase()).filter(code => /^[A-Z]{2}$/.test(code)))],
    stockStatus: ['in_stock','out_of_stock','backorder','preorder','limited_availability','unknown','not_provided'].includes(row.stockStatus) ? row.stockStatus : 'unknown'
  };
  const missing = ['externalId','programExternalId','title','trackingUrl','merchantUrl'].filter(key => !normalized[key]);
  return { product: normalized, valid: missing.length === 0, missing };
}

function safeProviderError(error) {
  return {
    name: typeof error?.name === 'string' ? error.name.slice(0, 60) : 'Error',
    code: typeof error?.code === 'string' ? error.code.slice(0, 60) : 'unknown'
  };
}

module.exports = { PROVIDER_CATALOG, planProviderRuns, normalizeProviderProduct, safeProviderError };
