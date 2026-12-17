'use strict';

const CJ_ACCOUNTS_GRAPHQL_URL = 'https://accounts.api.cj.com/graphql';

async function verifyCjPromotionalProperty({
  publisherId,
  propertyId,
  token,
  fetchImpl = fetch
}) {
  const cid = String(publisherId || '').trim();
  const pid = String(propertyId || '').trim();
  const pat = String(token || '').trim();
  if (!/^\d+$/.test(cid) || !/^\d+$/.test(pid) || !pat) {
    return { ok: false, status: 'invalid_credentials', message: 'CJ PAT, numeric Publisher Company ID (CID), and numeric Property ID (PID) are required.' };
  }

  // Keep this verification query to documented scalar fields only. The
  // propertyTypeDetails interface varies by property type and is not needed
  // to prove that a PID belongs to this publisher and is ACTIVE.
  const query = '{ promotionalProperties(publisherId: "' + cid + '", status: ACTIVE, limit: 100, offset: 0) { totalCount resultList { id publisherId name status } } }';
  let response;
  let payload;
  try {
    response = await fetchImpl(CJ_ACCOUNTS_GRAPHQL_URL, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + pat,
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify({ query }),
      signal: AbortSignal.timeout(20000),
      cache: 'no-store'
    });
    payload = await response.json().catch(() => ({}));
  } catch {
    return { ok: false, status: 'verification_failed', message: 'CJ could not verify the supplied promotional property ID against this publisher account. No products were imported.' };
  }

  const properties = payload?.data?.promotionalProperties?.resultList;
  if (!response.ok || payload?.errors?.length || !Array.isArray(properties)) {
    return { ok: false, status: 'verification_failed', message: 'CJ could not verify the supplied promotional property ID against this publisher account. No products were imported.' };
  }

  const property = properties.find(item =>
    String(item?.id || '') === pid &&
    String(item?.publisherId || '') === cid &&
    String(item?.status || '').toUpperCase() === 'ACTIVE'
  );
  if (!property) {
    return {
      ok: false,
      status: 'not_active_for_publisher',
      message: 'The supplied PID is not listed as an active promotional property for this CJ publisher account. No products were imported. Select the active Veltora website property PID in Secure API / Feed Setup.'
    };
  }

  return {
    ok: true,
    status: 'verified',
    property: {
      id: String(property.id),
      publisher_id: String(property.publisherId),
      name: String(property.name || ''),
      website_url: String(property.propertyTypeDetails?.websiteUrl || '')
    }
  };
}

module.exports = { verifyCjPromotionalProperty };
