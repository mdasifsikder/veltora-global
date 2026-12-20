import { NextResponse } from 'next/server';
import { adminDb } from '../../../lib/server-admin';
import { normalizeCountryCode } from '../../../lib/market-availability.cjs';

export const runtime = 'nodejs';
export const revalidate = 0;

export async function GET(req) {
  const url = new URL(req.url);
  const marketCode = normalizeCountryCode(url.searchParams.get('country'))
    || normalizeCountryCode(req.headers.get('x-vercel-ip-country'))
    || normalizeCountryCode(req.headers.get('x-market-country'));
  if (!marketCode) {
    return NextResponse.json({ categories: [], market_required: true }, {
      headers: { 'Cache-Control': 'private, no-store, max-age=0' }
    });
  }

  try {
    const db = adminDb();
    const { data, error } = await db.rpc('get_verified_storefront_categories_v2', {
      p_country_code: marketCode
    });
    if (error) throw error;
    const categories = (Array.isArray(data) ? data : [])
      .map(row => ({
        category_path: String(row?.category_path || '').trim(),
        product_count: Math.max(0, Number(row?.product_count || 0))
      }))
      .filter(row => row.category_path && row.category_path.toLowerCase() !== 'other');
    return NextResponse.json({ categories, market_code: marketCode }, {
      headers: { 'Cache-Control': 'private, no-store, max-age=0', 'Vary': 'x-vercel-ip-country, x-market-country' }
    });
  } catch (error) {
    console.error('[storefront-categories] category facet lookup failed', {
      marketCode,
      errorCode: typeof error?.code === 'string' ? error.code : 'unknown'
    });
    return NextResponse.json({ categories: [], market_code: marketCode, category_degraded: true }, {
      headers: { 'Cache-Control': 'private, no-store, max-age=0', 'Vary': 'x-vercel-ip-country, x-market-country' }
    });
  }
}
