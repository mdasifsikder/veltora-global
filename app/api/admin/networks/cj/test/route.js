import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createDecipheriv } from 'node:crypto';
import { adminCookieName, verifyAdminSession, adminDb } from '../../../../../../lib/server-admin';
import { syncAffiliateNetworkConnection } from '../../../../../../lib/server-affiliate-network';
import { verifyCjPromotionalProperty } from '../../../../../../lib/cj-promotional-property.cjs';

export const runtime = 'nodejs';
const fail = (message, status = 400) => NextResponse.json({ error: message }, { status });

function decrypt(value) {
  const [version, iv, tag, data] = String(value || '').split('.');
  if (version !== 'v1' || !iv || !tag || !data) throw new Error('Stored credentials have an unsupported format.');
  const raw = Buffer.from(process.env.AFFILIATE_CREDENTIALS_ENCRYPTION_KEY || '', 'base64');
  if (raw.length !== 32) throw new Error('Credential encryption is not configured correctly.');
  const decipher = createDecipheriv('aes-256-gcm', raw, Buffer.from(iv, 'base64'));
  decipher.setAuthTag(Buffer.from(tag, 'base64'));
  return JSON.parse(Buffer.concat([decipher.update(Buffer.from(data, 'base64')), decipher.final()]).toString('utf8'));
}

async function ownerDb() {
  const cookieStore = await cookies();
  const token = cookieStore.get(adminCookieName())?.value;
  if (!verifyAdminSession(token)) return { response: fail('Unauthorized', 401) };
  try { return { db: adminDb() }; }
  catch { return { response: fail('Admin database is unavailable.', 503) }; }
}

export async function POST() {
  const { db, response } = await ownerDb();
  if (response) return response;
  let accountId = '';
  try {
    const { data: account, error: accountError } = await db.from('affiliate_network_accounts')
      .select('id,network_key').eq('network_key', 'cj').single();
    if (accountError || !account) return fail('CJ Affiliate account record was not found.', 404);
    accountId = account.id;

    const { data: saved, error: savedError } = await db.from('affiliate_network_credentials')
      .select('encrypted_payload').eq('network_account_id', accountId).single();
    if (savedError || !saved?.encrypted_payload) return fail('Save the CJ PAT, CID and PID in Secure API / Feed Setup first.', 409);

    const credentials = decrypt(saved.encrypted_payload);
    const pat = String(credentials.api_token || '').trim();
    const cid = String(credentials.company_id || '').trim();
    const pid = String(credentials.promotional_property_id || '').trim();
    if (!pat || !/^\d+$/.test(cid) || !/^\d+$/.test(pid)) {
      return fail('CJ PAT, numeric Publisher Company ID (CID), and numeric Property ID (PID) are required.', 409);
    }

    const propertyCheck = await verifyCjPromotionalProperty({ publisherId: cid, propertyId: pid, token: pat });
    if (!propertyCheck.ok) {
      const testedAt = new Date().toISOString();
      const { error: statusError } = await db.from('affiliate_network_credentials').update({
        connection_status: 'error', last_tested_at: testedAt, last_error: propertyCheck.message, updated_at: testedAt
      }).eq('network_account_id', accountId);
      if (statusError) return fail('CJ promotional property verification failed, and Veltora could not save the test status.', 500);
      return fail(propertyCheck.message, propertyCheck.status === 'verification_failed' ? 502 : 409);
    }

    // Publisher accounts must use productFeeds; shoppingProductFeeds is the advertiser-side query.
    const query = `{ productFeeds: productFeeds(companyId: "${cid}") { totalCount count resultList { adId feedName advertiserId productCount advertiserCountry lastUpdated advertiserName language currency sourceFeedType } } }`;
    const apiResponse = await fetch('https://ads.api.cj.com/query', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + pat,
        'Content-Type': 'application/graphql',
        Accept: 'application/json'
      },
      body: query,
      signal: AbortSignal.timeout(15000),
      cache: 'no-store'
    });
    const result = await apiResponse.json().catch(() => ({}));
    const feedData = result?.data?.productFeeds;
    const apiErrors = Array.isArray(result?.errors) ? result.errors : [];
    if (!apiResponse.ok || apiErrors.length || !feedData || !Array.isArray(feedData.resultList)) {
      const detail = apiErrors[0]?.message || result?.message || 'CJ did not return the expected Product Feed API response.';
      const safeMessage = 'CJ connection test failed: ' + String(detail).replace(/Bearer\s+\S+/gi, 'Bearer [redacted]').slice(0, 220);
      await db.from('affiliate_network_credentials').update({
        connection_status: 'error',
        last_tested_at: new Date().toISOString(),
        last_error: safeMessage,
        updated_at: new Date().toISOString()
      }).eq('network_account_id', accountId);
      return fail(safeMessage, 502);
    }

    const feeds = Array.isArray(feedData.resultList) ? feedData.resultList : [];
    const now = new Date().toISOString();
    const { error: updateError } = await db.from('affiliate_network_credentials').update({
      connection_status: 'connected',
      last_tested_at: now,
      last_error: '',
      updated_at: now
    }).eq('network_account_id', accountId);
    if (updateError) return fail('CJ responded successfully, but Veltora could not save the credential test status.', 500);

    // Keep the network account summary in sync with the verified encrypted credentials.
    // A successful API connection does not mean any advertiser programme is approved,
    // so this helper deliberately leaves enabled=false unchanged.
    const accountSync = await syncAffiliateNetworkConnection(db, {
      networkAccountId: accountId,
      publisherId: cid,
      connectedAt: now
    });
    if (accountSync.error) return fail('CJ API was verified, but the network account status could not be synchronized.', 500);

    return NextResponse.json({
      ok: true,
      provider: 'CJ Affiliate Product Feed API',
      connection_status: 'connected',
      publisher_company_id: cid,
      promotional_property_id: pid,
      promotional_property: propertyCheck.property,
      feed_count: Number(feedData.totalCount ?? feeds.length),
      returned_feed_count: feeds.length,
      feeds: feeds.slice(0, 20).map(feed => ({
        advertiser_id: String(feed.advertiserId || ''),
        advertiser_name: String(feed.advertiserName || ''),
        feed_name: String(feed.feedName || ''),
        product_count: Number(feed.productCount || 0),
        country: String(feed.advertiserCountry || ''),
        currency: String(feed.currency || '')
      })),
      note: 'PAT and CID authentication succeeded. This test does not confirm approval for individual advertiser programs or verify product click links.'
    });
  } catch (error) {
    const message = String(error?.message || 'CJ connection test failed.');
    if (accountId) {
      await db.from('affiliate_network_credentials').update({
        connection_status: 'error',
        last_tested_at: new Date().toISOString(),
        last_error: message.slice(0, 240),
        updated_at: new Date().toISOString()
      }).eq('network_account_id', accountId);
    }
    return fail(message.includes('fetch failed') || message.toLowerCase().includes('timeout')
      ? 'CJ service could not be reached. Try again later.'
      : message.slice(0, 260), 502);
  }
}
