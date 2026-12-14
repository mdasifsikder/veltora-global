import { NextResponse } from 'next/server';
import { adminDb } from '../../../lib/server-admin';
import marketAvailability from '../../../lib/market-availability.cjs';

export const runtime = 'nodejs';
const { normalizeCountryCode } = marketAvailability;

export async function POST(req) {
  try {
    const body = await req.json().catch(() => ({}));
    if (body.imageBase64) return NextResponse.json({ error: 'Image matching is not enabled yet. Only verified catalog products are shown.' }, { status: 501 });

    const term = String(body.query || '').trim().slice(0, 100);
    if (!term) return NextResponse.json({ products: [] });
    const marketCode = normalizeCountryCode(body.market) || normalizeCountryCode(req.headers.get('x-vercel-ip-country'));
    const category = String(body.category || '').trim().slice(0, 80) || null;
    if (!marketCode) return NextResponse.json({ products: [], market_required: true });

    // Keep the privileged RPC server-side; never expose SECURITY DEFINER execution to anonymous clients.
    const db = adminDb();
    const { data, error } = await db.rpc('get_verified_storefront_products_page', {
      p_country_code: marketCode,
      p_query: term,
      p_category: category && category !== 'All' ? category : null,
      p_before_created_at: null,
      p_before_id: null,
      p_limit: 30
    });
    if (error) return NextResponse.json({ error: 'Catalog search is temporarily unavailable.' }, { status: 503 });
    return NextResponse.json({ products: Array.isArray(data) ? data : [], market_code: marketCode });
  } catch {
    return NextResponse.json({ error: 'Search failed.' }, { status: 500 });
  }
}
