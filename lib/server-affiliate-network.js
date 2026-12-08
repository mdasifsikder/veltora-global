/**
 * Shared publisher-identity synchronization for affiliate network adapters.
 * Call only after a provider's credentials have been positively verified.
 *
 * IMPORTANT: affiliate_network_accounts.status is the advertiser-program
 * lifecycle (not_connected/applied/approved/rejected/paused), not API
 * connectivity. API connectivity is stored separately in
 * affiliate_network_credentials.connection_status. Never overwrite program
 * approval state as a side effect of testing API credentials.
 */
export async function syncAffiliateNetworkConnection(db, {
  networkAccountId,
  publisherId = '',
  connectedAt = new Date().toISOString()
}) {
  if (!networkAccountId) return { error: new Error('Network account ID is required.') };
  const update = {
    publisher_id: String(publisherId || '').trim(),
    updated_at: connectedAt
  };
  const { data, error } = await db.from('affiliate_network_accounts')
    .update(update)
    .eq('id', networkAccountId)
    .select('id')
    .maybeSingle();
  if (error) return { error };
  if (!data?.id) return { error: new Error('Affiliate network account was not updated.') };
  return { error: null };
}
