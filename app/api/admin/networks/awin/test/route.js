import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createDecipheriv } from 'node:crypto';
import { adminCookieName, verifyAdminSession, adminDb } from '../../../../../../lib/server-admin';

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
      .select('id,network_key').eq('network_key', 'awin').single();
    if (accountError || !account) return fail('Awin account record was not found.', 404);
    accountId = account.id;

    const { data: saved, error: savedError } = await db.from('affiliate_network_credentials')
      .select('encrypted_payload').eq('network_account_id', accountId).single();
    if (savedError || !saved?.encrypted_payload) return fail('Save the Awin API token and Publisher ID in Secure API / Feed Setup first.', 409);

    const credentials = decrypt(saved.encrypted_payload);
    const token = String(credentials.api_token || '').trim();
    const publisherId = String(credentials.publisher_id || '').trim();
    if (!token || !/^\d+$/.test(publisherId)) {
      return fail('Awin Personal Access Token and numeric Publisher ID are required.', 409);
    }

    const endpoint = new URL('https://api.awin.com/public/v1/publishers/' + encodeURIComponent(publisherId) + '/advertisers');
    endpoint.searchParams.set('status', 'ACTIVE');
    endpoint.searchParams.set('limit', '100');
    endpoint.searchParams.set('offset', '0');
    const apiResponse = await fetch(endpoint, {
      headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' },
      signal: AbortSignal.timeout(15000),
      cache: 'no-store'
    });
    const result = await apiResponse.json().catch(() => ({}));
    if (!apiResponse.ok) {
      const safe = String(result.detail || result.title || result.message || 'Awin rejected the API request.')
        .replace(/Bearer\s+\S+/gi, 'Bearer [redacted]').slice(0, 220);
      const message = 'Awin API test failed (' + apiResponse.status + '): ' + safe;
      await db.from('affiliate_network_credentials').update({
        connection_status: 'error', last_tested_at: new Date().toISOString(),
        last_error: message, updated_at: new Date().toISOString()
      }).eq('network_account_id', accountId);
      return fail(message, apiResponse.status === 401 || apiResponse.status === 403 ? 409 : 502);
    }

    const advertisers = Array.isArray(result.results) ? result.results : (Array.isArray(result) ? result : []);
    const now = new Date().toISOString();
    const { error: updateError } = await db.from('affiliate_network_credentials').update({
      connection_status: 'connected', last_tested_at: now, last_error: '', updated_at: now
    }).eq('network_account_id', accountId);
    if (updateError) return fail('Awin responded successfully, but Veltora could not save the test status.', 500);

    return NextResponse.json({
      ok: true,
      provider: 'Awin Publisher Partnerships API',
      connection_status: 'connected',
      publisher_id: publisherId,
      active_partnership_count: Number(result.total ?? advertisers.length),
      returned_active_partnerships: advertisers.length,
      advertisers: advertisers.slice(0, 30).map(item => ({
        advertiser_id: String(item.id || ''),
        name: String(item.name || ''),
        status: String(item.partnership?.status || 'ACTIVE')
      })),
      note: 'Awin token and Publisher ID were accepted. This read-only test lists active advertiser partnerships only; it does not confirm product-feed access or import/publish products.'
    });
  } catch (error) {
    const message = String(error?.message || 'Awin API test failed.');
    if (accountId) await db.from('affiliate_network_credentials').update({
      connection_status: 'error', last_tested_at: new Date().toISOString(),
      last_error: message.slice(0, 240), updated_at: new Date().toISOString()
    }).eq('network_account_id', accountId);
    return fail(message.toLowerCase().includes('timeout') || message.toLowerCase().includes('fetch failed')
      ? 'Awin service could not be reached. Try again later.'
      : message.slice(0, 240), 502);
  }
}
