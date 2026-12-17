'use strict';

const CJ_ACCOUNTS_GRAPHQL_URL = 'https://accounts.api.cj.com/graphql';

async function verifyCjPromotionalProperty({
  publisherId,
  propertyId,
  token,
  fetchImpl = fetch,
  expectedWebsiteUrl = 'https://veltora-global.vercel.app/'
}) {
  const cid = String(publisherId || '').trim();
  const pid = String(propertyId || '').trim();
  const pat = String(token || '').trim();
  if (!/^\d+$/.test(cid) || !/^\d+$/.test(pid) || !pat) {
    return { ok: false, status: 'invalid_credentials', message: 'CJ PAT, numeric Publisher Company ID (CID), and numeric Property ID (PID) are required.' };
  }

  // Query the publisher's active PIDs using CJ's documented union selection.
  const query = '{ promotionalProperties(publisherId: "' + cid + '", status: ACTIVE, limit: 100, offset: 0) { totalCount resultList { id publisherId name status propertyTypeDetails { type ... on PromotionalPropertyWebsiteDetails { websiteUrl } } } } }';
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
  } catch (error) {
    return { ok: false, status: 'verification_failed', message: 'CJ promotional-property API request failed: ' + String(error?.message || 'network error').slice(0, 140) };
  }

  const properties = payload?.data?.promotionalProperties?.resultList;
  if (!response.ok || payload?.errors?.length || !Array.isArray(properties)) {
    const detail = payload?.errors?.[0]?.message || payload?.message || ('HTTP ' + response.status);
    const authFailure = /invalid authorization|unauthorized|token/i.test(String(detail));
    return {
      ok: false,
      status: authFailure ? 'authentication_failed' : 'verification_failed',
      http_status: response.status,
      message: 'CJ promotional-property API rejected the request (' + response.status + '): ' + String(detail).replace(/Bearer\\s+\\S+/gi, 'Bearer [redacted]').slice(0, 180)
    };
  }

  const active = properties.filter(item =>
    String(item?.publisherId || '') === cid &&
    String(item?.status || '').toUpperCase() === 'ACTIVE'
  );
  let property = active.find(item => String(item?.id || '') === pid);
  let autoCorrected = false;
  if (!property) {
    let expectedHost = '';
    try { expectedHost = new URL(expectedWebsiteUrl).hostname.toLowerCase(); } catch {}
    const websiteMatches = active.filter(item => {
      try { return new URL(String(item?.propertyTypeDetails?.websiteUrl || '')).hostname.toLowerCase() === expectedHost; }
      catch { return false; }
    });
    if (websiteMatches.length === 1) {
      property = websiteMatches[0];
      autoCorrected = true;
    }
  }
  if (!property) {
    return {
      ok: false,
      status: 'not_active_for_publisher',
      active_properties: active.slice(0, 20).map(item => ({
        id: String(item.id), name: String(item.name || ''),
        website_url: String(item.propertyTypeDetails?.websiteUrl || '')
      })),
      message: 'The supplied PID is not active for this publisher. CJ returned ' + active.length + ' active PID(s); no exact Veltora website match was found. No products were imported.'
    };
  }

  return {
    ok: true,
    status: autoCorrected ? 'verified_auto_corrected' : 'verified',
    auto_corrected: autoCorrected,
    property: {
      id: String(property.id),
      publisher_id: String(property.publisherId),
      name: String(property.name || ''),
      website_url: String(property.propertyTypeDetails?.websiteUrl || '')
    }
  };
}

module.exports = { verifyCjPromotionalProperty };
