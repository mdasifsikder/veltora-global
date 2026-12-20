const FAILURE_SYNC_STATES = new Set([
  'authentication_failed',
  'verification_failed',
  'invalid_credentials',
  'error',
  'unavailable'
]);

function isProductResearchTaskFailure(agentId, cjSyncStatus, cjProspectsStatus) {
  if (FAILURE_SYNC_STATES.has(String(cjSyncStatus || ''))) return true;
  return agentId === 'product-research' && cjProspectsStatus === 'error';
}

module.exports = { isProductResearchTaskFailure };
