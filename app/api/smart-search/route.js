import { NextResponse } from 'next/server';
import { adminDb } from '../../../lib/server-admin';
import marketAvailability from '../../../lib/market-availability.cjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const { normalizeCountryCode } = marketAvailability;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function parseCursor(value, marketCode) {
  if (!value) return null;
  try {
    const parsed = JSON.parse(Buffer.from(String(value), 'base64url').toString('utf8'));
    const createdAt = new Date(parsed.created_at);
    if (!Number.isFinite(createdAt.getTime()) || !UUID.test(String(parsed.id || '')) || parsed.market_code !== marketCode) return null;
    return { created_at: createdAt.toISOString(), id: parsed.id };
  } catch {
    return null;
  }
}

function encodeCursor(row, marketCode) {
  return Buffer.from(JSON.stringify({ created_at: row.created_at, id: row.id, market_code: marketCode })).toString('base64url');
}

export async function POST(req) {
  try {
    const body = await req.json().catch(() => ({}));
    if (body.imageBase64) {
      return NextResponse.json({ error: 'Image matching is not enabled yet. Only verified catalog products are shown.' }, { status: 501 });
    }

    const term = String(body.query || '').trim().slice(0, 100);
    if (term.length < 2) return NextResponse.json({ products: [], has_more: false, next_cursor: null });
    const marketCode = normalizeCountryCode(body.market) || normalizeCountryCode(req.headers.get('x-vercel-ip-country'));
    if (!marketCode) return NextResponse.json({ products: [], market_required: true });

    const cursor = parseCursor(body.cursor, marketCode);
    if (body.cursor && !cursor) return NextResponse.json({ error: 'Invalid search page cursor.' }, { status: 400 });

    const category = String(body.category || '').trim().slice(0, 100) || null;
    const db = adminDb();
    const { data, error } = await db.rpc('get_verified_storefront_products_page', {
      p_country_code: marketCode,
      p_query: term,
      p_category: category,
      p_after_created_at: cursor?.created_at || null,
      p_after_id: cursor?.id || null,
      p_limit: 51
    });
    if (error) return NextResponse.json({ error: 'Catalog search is temporarily unavailable.' }, { status: 503 });
    const rows = Array.isArray(data) ? data : [];
    const hasMore = rows.length > 50;
    const products = rows.slice(0, 50);
    return NextResponse.json({
      products,
      has_more: hasMore,
      next_cursor: hasMore && products.length ? encodeCursor(products[products.length - 1], marketCode) : null,
      market_code: marketCode
    }, { headers: { 'Cache-Control': 'private, no-store, max-age=0' } });
  } catch {
    return NextResponse.json({ error: 'Search failed.' }, { status: 500 });
  }
}
