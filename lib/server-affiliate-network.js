/**
 * Shared account-summary synchronization for affiliate network adapters.
 * Call only after a provider's credentials have been positively verified.
 * A connection is not an advertiser approval: never enable publishing here.
 */
export async function syncAffiliateNetworkConnection(db, {
  networkAccountId,
  publisherId = '',
  connectedAt = new Date().toISOString()
}) {
  if (!networkAccountId) return { error: new Error('Network account ID is required.') };
  const update = {
    status: 'connected',
    publisher_id: String(publisherId || '').trim(),
    updated_at: connectedAt
  };
  const { error } = await db.from('affiliate_network_accounts')
    .update(update)
    .eq('id', networkAccountId);
  return { error: error || null };
}
