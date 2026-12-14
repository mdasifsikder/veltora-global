import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { adminCookieName, verifyAdminSession, adminDb } from '../../../../../lib/server-admin';
import { encryptAffiliateCredentials, decryptAffiliateCredentials } from '../../../../../lib/server-affiliate-credential-crypto';

export const runtime = 'nodejs';
const fail = (message, status = 400) => NextResponse.json({ error: message }, { status });
const allowedFields = new Set(['api_token','api_key','client_id','client_secret','publisher_id','campaign_id','tracking_id','product_feed_url','report_feed_url','advertiser_id','marketplace','rotation_id','tool_id','company_id','promotional_property_id']);

async function context() {
  const cookieStore = await cookies();
  const token = cookieStore.get(adminCookieName())?.value;
  if (!verifyAdminSession(token)) return { response: fail('Unauthorized', 401) };
  try { return { db: adminDb() }; }
  catch (error) { return { response: fail(error.message || 'Database unavailable', 503) }; }
}

export async function GET() {
  const { db, response } = await context();
  if (response) return response;
  const { data, error } = await db.from('affiliate_network_credentials')
    .select('network_account_id,connection_status,last_tested_at,last_error,updated_at');
  if (error) return fail(error.message, 500);
  return NextResponse.json({ credentials: (data || []).map(row => ({
    network_account_id: row.network_account_id,
    configured: true,
    connection_status: row.connection_status,
    last_tested_at: row.last_tested_at,
    last_error: row.last_error,
    updated_at: row.updated_at
  })) });
}

export async function PUT(req) {
  const { db, response } = await context();
  if (response) return response;
  try {
    const body = await req.json();
    const accountId = String(body.network_account_id || '');
    const credentials = body.credentials || {};
    if (!accountId || typeof credentials !== 'object' || Array.isArray(credentials)) return fail('Network account and credential fields are required.');
    const updates = {};
    for (const [key, value] of Object.entries(credentials)) {
      if (!allowedFields.has(key)) return fail('Unsupported credential field: ' + key);
      if (typeof value !== 'string' || value.length > 12000) return fail('Credential values must be text up to 12000 characters.');
      if (value.trim()) updates[key] = value.trim();
    }
    if (!Object.keys(updates).length) return fail('Enter at least one new credential or feed setting.');
    const { data: account, error: accountError } = await db.from('affiliate_network_accounts')
      .select('id,network_key').eq('id', accountId).single();
    if (accountError || !account) return fail('Affiliate network account not found.', 404);

    // Preserve previously saved fields when the owner adds or updates only part of a provider setup.
    const { data: existing, error: existingError } = await db.from('affiliate_network_credentials')
      .select('encrypted_payload').eq('network_account_id', accountId).maybeSingle();
    if (existingError) return fail('Could not read the existing encrypted credential record.', 500);
    let merged = {};
    let replacedExisting = body.replace_existing === true;
    // Preserve partial updates when the old ciphertext is readable. If an old key
    // is unavailable, allow a safe CJ replacement only when all required CJ fields
    // are supplied together; never silently discard a partial credential set.
    if (existing?.encrypted_payload && !replacedExisting) {
      try {
        merged = await decryptAffiliateCredentials(existing.encrypted_payload);
      } catch {
        const required = account.network_key === 'cj'
          ? ['api_token', 'company_id', 'promotional_property_id']
          : [];
        if (required.length && required.every(field => Boolean(updates[field]))) {
          replacedExisting = true;
        } else {
          return fail('The previous saved credentials use an unavailable encryption key. Re-enter all required fields for this network together to replace them safely.', 409);
        }
      }
    }
    const encrypted_payload = await encryptAffiliateCredentials({ ...merged, ...updates });
    const { error } = await db.from('affiliate_network_credentials').upsert({
      network_account_id: accountId,
      encrypted_payload,
      encryption_version: 1,
      connection_status: 'not_tested',
      last_tested_at: null,
      last_error: '',
      updated_at: new Date().toISOString()
    }, { onConflict: 'network_account_id' });
    if (error) return fail(error.message, 500);
    return NextResponse.json({ ok: true, configured: true, connection_status: 'not_tested', message: replacedExisting ? 'Credentials encrypted and stored with the new Vault key. Previous saved fields were replaced; provider authentication has not been tested.' : 'Credentials encrypted and stored. Existing saved fields were preserved; provider authentication has not been tested.' });
  } catch (error) {
    return fail(error.message || 'Credential save failed.', 500);
  }
}

export async function DELETE(req) {
  const { db, response } = await context();
  if (response) return response;
  try {
    const body = await req.json();
    if (!body.network_account_id) return fail('Network account ID is required.');
    const { error } = await db.from('affiliate_network_credentials').delete()
      .eq('network_account_id', String(body.network_account_id));
    if (error) return fail(error.message, 500);
    return NextResponse.json({ ok: true, configured: false });
  } catch (error) { return fail(error.message || 'Credential removal failed.', 500); }
}
