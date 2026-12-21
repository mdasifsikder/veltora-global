import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { adminCookieName, verifyAdminSession, adminDb } from '../../../../lib/server-admin';
import networkRegistry from '../../../../lib/affiliate-network-registry.cjs';
const { getNetworkRuntime } = networkRegistry;

export const runtime = 'nodejs';
const fail = (message, status = 400) => NextResponse.json({ error: message }, { status });

async function getDb() {
  const cookieStore = await cookies();
  const token = cookieStore.get(adminCookieName())?.value;
  if (!await verifyAdminSession(token)) return { response: fail('Unauthorized', 401) };
  try { return { db: adminDb() }; }
  catch (error) { return { response: fail(error.message || 'Database unavailable', 503) }; }
}

export async function GET() {
  const { db, response } = await getDb();
  if (response) return response;
  const [{ data, error }, { data: credentials, error: credentialError }] = await Promise.all([
    db.from('affiliate_network_accounts').select('*').order('display_name', { ascending: true }),
    db.from('affiliate_network_credentials').select('network_account_id,connection_status')
  ]);
  if (error) return fail(error.message, 500);
  if (credentialError) return fail(credentialError.message, 500);
  const credentialByAccount = new Map((credentials || []).map(row => [row.network_account_id, row]));
  const networks = (data || []).map(account => ({
    ...account,
    adapter_runtime: getNetworkRuntime(account, credentialByAccount.get(account.id))
  }));
  return NextResponse.json({ networks });
}

export async function POST(req) {
  const { db, response } = await getDb();
  if (response) return response;
  try {
    const body = await req.json();
    const network = body.network || {};
    const key = String(network.network_key || '').trim().toLowerCase();
    const name = String(network.display_name || '').trim();
    const signup = String(network.signup_url || '').trim();
    const dashboard = String(network.dashboard_url || '').trim();
    const status = String(network.status || 'not_connected');
    if (!/^[a-z0-9][a-z0-9_-]{1,63}$/.test(key)) return fail('Invalid network key.');
    if (!name || !/^https:\/\//i.test(signup) || !/^https:\/\//i.test(dashboard)) return fail('Network name and official HTTPS links are required.');
    if (!['not_connected','applied','approved','rejected','paused'].includes(status)) return fail('Invalid account status.');
    const enabled = network.enabled === true;
    if (enabled && status !== 'approved') return fail('A network can only be enabled after you mark its publisher account approved.');
    const payload = {
      network_key: key, display_name: name, signup_url: signup, dashboard_url: dashboard,
      publisher_id: String(network.publisher_id || '').trim().slice(0, 180),
      account_email: String(network.account_email || '').trim().slice(0, 254),
      status, enabled, notes: String(network.notes || '').trim().slice(0, 2000),
      updated_at: new Date().toISOString()
    };
    const accountId = String(network.id || '').trim();
    const result = accountId
      ? await db.from('affiliate_network_accounts').update(payload).eq('id', accountId).select().single()
      : await db.from('affiliate_network_accounts').insert(payload).select().single();
    if (result.error) return fail(result.error.message, 500);
    return NextResponse.json({ network: result.data });
  } catch (error) { return fail(error.message || 'Request failed.', 500); }
}

export async function PATCH(req) {
  const { db, response } = await getDb();
  if (response) return response;
  try {
    const body = await req.json();
    const id = String(body.id || '');
    if (!id) return fail('Network account ID is required.');
    if (body.action === 'delete') {
      const { error } = await db.from('affiliate_network_accounts').delete().eq('id', id);
      if (error) return fail(error.message, 500);
      return NextResponse.json({ ok: true });
    }
    if (body.action !== 'toggle' || typeof body.enabled !== 'boolean') return fail('Unsupported network action.');
    const { data: current, error: lookupError } = await db.from('affiliate_network_accounts')
      .select('status').eq('id', id).single();
    if (lookupError || !current) return fail('Network account not found.', 404);
    if (body.enabled && current.status !== 'approved') return fail('Only an approved affiliate account can be enabled.', 409);
    const { data, error } = await db.from('affiliate_network_accounts')
      .update({ enabled: body.enabled, updated_at: new Date().toISOString() })
      .eq('id', id).select().single();
    if (error) return fail(error.message, 500);
    return NextResponse.json({ network: data });
  } catch (error) { return fail(error.message || 'Request failed.', 500); }
}
