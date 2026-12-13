import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { adminCookieName, verifyAdminSession, adminDb } from '../../../../../lib/server-admin';

export const runtime = 'nodejs';
const fail = (message, status = 400) => NextResponse.json({ error: message }, { status });
const allowedFields = new Set(['api_token','api_key','client_id','client_secret','publisher_id','campaign_id','tracking_id','product_feed_url','report_feed_url','advertiser_id','marketplace','rotation_id','tool_id','company_id','promotional_property_id']);

function encryptionKey() {
  const raw = process.env.AFFILIATE_CREDENTIALS_ENCRYPTION_KEY || '';
  let key;
  try { key = Buffer.from(raw, 'base64'); } catch {}
  if (!key || key.length !== 32) throw new Error('AFFILIATE_CREDENTIALS_ENCRYPTION_KEY must be a base64-encoded 32-byte key.');
  return key;
}
function encrypt(value) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(value), 'utf8'), cipher.final()]);
  return ['v1', iv.toString('base64'), cipher.getAuthTag().toString('base64'), encrypted.toString('base64')].join('.');
}
function decrypt(value) {
  const [version, iv, tag, data] = String(value).split('.');
  if (version !== 'v1') throw new Error('Unsupported credential encryption version.');
  const decipher = createDecipheriv('aes-256-gcm', encryptionKey(), Buffer.from(iv, 'base64'));
  decipher.setAuthTag(Buffer.from(tag, 'base64'));
  return JSON.parse(Buffer.concat([decipher.update(Buffer.from(data, 'base64')), decipher.final()]).toString('utf8'));
}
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
      .select('id').eq('id', accountId).single();
    if (accountError || !account) return fail('Affiliate network account not found.', 404);

    // Preserve previously saved fields when the owner adds or updates only part of a provider setup.
    const { data: existing, error: existingError } = await db.from('affiliate_network_credentials')
      .select('encrypted_payload').eq('network_account_id', accountId).maybeSingle();
    if (existingError) return fail('Could not read the existing encrypted credential record.', 500);
    let merged = {};
    // Explicit owner-requested replacement is the recovery path when an old encryption key is unavailable.
    // Do not attempt to decrypt ciphertext that the owner has explicitly chosen to replace.
    if (existing?.encrypted_payload && body.replace_existing !== true) merged = decrypt(existing.encrypted_payload);
    const encrypted_payload = encrypt({ ...merged, ...updates });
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
    return NextResponse.json({ ok: true, configured: true, connection_status: 'not_tested', message: body.replace_existing === true ? 'Credentials encrypted and stored. Previous saved fields were replaced; provider authentication has not been tested.' : 'Credentials encrypted and stored. Existing saved fields were preserved; provider authentication has not been tested.' });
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
