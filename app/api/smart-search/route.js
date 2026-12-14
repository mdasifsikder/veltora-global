import { NextResponse } from 'next/server';
import { adminDb } from '../../../lib/server-admin';
import marketAvailability from '../../../lib/market-availability.cjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const { normalizeCountryCode } = marketAvailability;

export async function POST(req) {
  try {
    const body = await req.json().catch(() => ({}));
    if (body.imageBase64) {
      return NextResponse.json({ error: 'Image matching is not enabled yet. Only verified catalog products are shown.' }, { status: 501 });
    }

    const term = String(body.query || '').trim().slice(0, 100);
    if (term.length < 2) return NextResponse.json({ products: [] });
    const marketCode = normalizeCountryCode(body.market) || normalizeCountryCode(req.headers.get('x-vercel-ip-country'));
    if (!marketCode) return NextResponse.json({ products: [], market_required: true });

    const category = String(body.category || '').trim().slice(0, 100) || null;
    const db = adminDb();
    const { data, error } = await db.rpc('get_verified_storefront_products_page', {
      p_country_code: marketCode,
      p_query: term,
      p_category: category,
      p_after_created_at: null,
      p_after_id: null,
      p_limit: 51
    });
    if (error) return NextResponse.json({ error: 'Catalog search is temporarily unavailable.' }, { status: 503 });
    const rows = Array.isArray(data) ? data : [];
    return NextResponse.json({
      products: rows.slice(0, 50),
      has_more: rows.length > 50,
      market_code: marketCode
    }, { headers: { 'Cache-Control': 'private, no-store, max-age=0' } });
  } catch {
    return NextResponse.json({ error: 'Search failed.' }, { status: 500 });
  }
}
