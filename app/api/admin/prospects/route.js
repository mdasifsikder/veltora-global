import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { adminCookieName, verifyAdminSession, adminDb } from '../../../../lib/server-admin';

export const runtime = 'nodejs';

export async function GET(req) {
  const cookieStore = await cookies();
  const token = cookieStore.get(adminCookieName())?.value;
  if (!await verifyAdminSession(token)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const params = new URL(req.url).searchParams;
  const page = Math.max(1, Math.min(10000, Number.parseInt(params.get('page') || '1', 10) || 1));
  const pageSize = Math.max(10, Math.min(100, Number.parseInt(params.get('page_size') || '50', 10) || 50));
  const query = String(params.get('q') || '').trim().slice(0, 100);
  const from = (page - 1) * pageSize;
  const db = adminDb();
  let request = db.from('cj_advertiser_prospects')
    .select('advertiser_id,advertiser_name,program_url,account_status,relationship_status,category,seven_day_epc,three_month_epc,priority_score,priority_reason,application_status,last_seen_at', { count: 'exact' })
    .order('priority_score', { ascending: false })
    .order('three_month_epc', { ascending: false, nullsFirst: false })
    .range(from, from + pageSize - 1);
  if (query) {
    const escaped = query.replace(/[,%()]/g, ' ').replace(/\s+/g, ' ').trim();
    if (escaped) request = request.or('advertiser_name.ilike.%' + escaped + '%,advertiser_id.eq.' + (/^\d+$/.test(escaped) ? escaped : '0'));
  }
  const { data, error, count } = await request;
  if (error) return NextResponse.json({ error: 'Could not load CJ advertiser prospects.' }, { status: 500 });
  const total = Number(count || 0);
  return NextResponse.json({ prospects: data || [], total, page, page_size: pageSize, has_more: from + (data || []).length < total });
}
