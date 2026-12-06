import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createDecipheriv } from 'node:crypto';
import { adminCookieName, verifyAdminSession, adminDb } from '../../../../../../lib/server-admin';

export const runtime = 'nodejs';
const fail = (message, status = 400) => NextResponse.json({ error: message }, { status });
const marketplaces = new Set(['EBAY_US','EBAY_GB','EBAY_DE','EBAY_AU','EBAY_CA','EBAY_FR','EBAY_IT','EBAY_ES','EBAY_NL','EBAY_BE','EBAY_AT','EBAY_CH','EBAY_IE']);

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

async function ebayToken(clientId, clientSecret) {
  const basic = Buffer.from(clientId + ':' + clientSecret).toString('base64');
  const response = await fetch('https://api.ebay.com/identity/v1/oauth2/token', {
    method: 'POST',
    headers: {
      Authorization: 'Basic ' + basic,
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      scope: 'https://api.ebay.com/oauth/api_scope'
    }),
    signal: AbortSignal.timeout(12000),
    cache: 'no-store'
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.access_token) {
    const detail = data.error_description || data.error || 'eBay OAuth token request failed.';
    throw new Error('eBay authentication failed: ' + String(detail).slice(0, 240));
  }
  return data.access_token;
}

export async function POST(req) {
  const { db, response } = await ownerDb();
  if (response) return response;
  try {
    const body = await req.json();
    const q = String(body.q || '').trim().slice(0, 160);
    const marketplace = String(body.marketplace || 'EBAY_US').toUpperCase();
    if (q.length < 2) return fail('Enter a product search phrase (at least 2 characters).');
    if (!marketplaces.has(marketplace)) return fail('Unsupported eBay marketplace.');
    const { data: account, error: accountError } = await db.from('affiliate_network_accounts')
      .select('id,status,enabled').eq('network_key', 'ebay_partner_network').single();
    if (accountError || !account) return fail('Add the eBay Partner Network account first.', 404);
    if (account.status !== 'approved' || !account.enabled) return fail('The eBay publisher account must be marked approved and enabled before API use.', 409);
    const { data: saved, error: savedError } = await db.from('affiliate_network_credentials')
      .select('encrypted_payload').eq('network_account_id', account.id).single();
    if (savedError || !saved?.encrypted_payload) return fail('Save eBay Developer credentials and EPN campaign details first.', 409);
    const credentials = decrypt(saved.encrypted_payload);
    const clientId = String(credentials.client_id || '');
    const clientSecret = String(credentials.client_secret || '');
    const campaignId = String(credentials.campaign_id || '');
    if (!clientId || !clientSecret || !/^\d{10}$/.test(campaignId)) {
      return fail('eBay Client ID, Client Secret and a 10-digit EPN Campaign ID are required.', 409);
    }

    const accessToken = await ebayToken(clientId, clientSecret);
    const affiliateContext = 'affiliateCampaignId=' + campaignId;
    const endpoint = new URL('https://api.ebay.com/buy/browse/v1/item_summary/search');
    endpoint.searchParams.set('q', q);
    endpoint.searchParams.set('limit', '20');
    const apiResponse = await fetch(endpoint, {
      headers: {
        Authorization: 'Bearer ' + accessToken,
        'X-EBAY-C-MARKETPLACE-ID': marketplace,
        'X-EBAY-C-ENDUSERCTX': affiliateContext,
        Accept: 'application/json'
      },
      signal: AbortSignal.timeout(15000),
      cache: 'no-store'
    });
    const result = await apiResponse.json().catch(() => ({}));
    if (!apiResponse.ok) {
      const detail = result.errors?.[0]?.message || 'eBay Browse API request failed.';
      return fail('eBay product search failed: ' + String(detail).slice(0, 240), apiResponse.status === 401 ? 502 : 502);
    }
    const items = (result.itemSummaries || []).map(item => ({
      itemId: item.itemId || '',
      title: item.title || '',
      price: item.price || null,
      imageUrl: item.image?.imageUrl || '',
      affiliateUrl: item.itemAffiliateWebUrl || '',
      condition: item.condition || '',
      itemEndDate: item.itemEndDate || null
    })).filter(item => item.itemId && item.title && item.affiliateUrl);
    return NextResponse.json({
      provider: 'eBay Browse API',
      marketplace,
      query: q,
      count: items.length,
      items,
      note: 'Only eBay-provided affiliate URLs are returned. Results are not yet imported into the Veltora product catalog.'
    });
  } catch (error) {
    const message = String(error?.message || 'eBay request failed.');
    return fail(message.includes('fetch failed') || message.includes('timeout') ? 'eBay service could not be reached. Try again later.' : message.slice(0, 300), 502);
  }
}
