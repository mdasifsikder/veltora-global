import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { adminCookieName, verifyAdminSession, adminDb } from '../../../../../../lib/server-admin';
import { discoverCjAdvertiserProspects, listCjAdvertiserProspects } from '../../../../../../lib/server-cj-prospects';

export const runtime = 'nodejs';
const fail = (message, status = 500) => NextResponse.json({ error: message }, { status });

async function ownerDb() {
  const cookieStore = await cookies();
  if (!await verifyAdminSession(cookieStore.get(adminCookieName())?.value)) {
    return { response: fail('Unauthorized', 401) };
  }
  try { return { db: adminDb() }; }
  catch { return { response: fail('Admin database is unavailable.', 503) }; }
}

export async function GET() {
  const { db, response } = await ownerDb();
  if (response) return response;
  try {
    return NextResponse.json({ ok: true, ...(await listCjAdvertiserProspects(db, 50)) });
  } catch (error) {
    return fail(String(error?.message || 'Could not load saved CJ advertiser prospects.').slice(0, 240));
  }
}

export async function POST() {
  const { db, response } = await ownerDb();
  if (response) return response;
  try {
    const { data: automationRow, error: automationError } = await db.from('site_settings').select('value').eq('key','automation_control').maybeSingle();
    if (automationError) throw automationError;
    if (automationRow?.value?.emergency_stop === true || automationRow?.value?.auto_business_enabled === false) return fail('Automation is paused by the owner control. Resume Auto Business before discovery.', 423);
    const discovery = await discoverCjAdvertiserProspects(db);
    const saved = await listCjAdvertiserProspects(db, 50);
    return NextResponse.json({ ok: true, discovery, ...saved });
  } catch (error) {
    return fail(String(error?.message || 'CJ advertiser discovery failed.').slice(0, 240), 502);
  }
}
