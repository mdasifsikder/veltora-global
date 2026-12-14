import { NextResponse } from 'next/server';
import { adminDb } from '../../../lib/server-admin';
import { normalizeCountryCode } from '../../../lib/market-availability.cjs';

export const runtime = 'nodejs';
export const revalidate = 0;

export async function GET(req) {
  const url = new URL(req.url);
  const country = normalizeCountryCode(url.searchParams.get('country'))
    || normalizeCountryCode(req.headers.get('x-vercel-ip-country'))
    || normalizeCountryCode(req.headers.get('x-market-country'));

  if (!country) {
    return NextResponse.json({ categories: [], market_required: true }, {
      headers: { 'Cache-Control': 'private, no-store, max-age=0' }
    });
  }

  try {
    const db = adminDb();
    const { data, error } = await db.rpc('get_verified_storefront_categories', {
      p_country_code: country
    });
    if (error) {
      console.error('[storefront-categories] category lookup failed', {
        marketCode: country,
        errorCode: typeof error?.code === 'string' ? error.code : 'unknown'
      });
      return NextResponse.json({ error: 'Product categories are temporarily unavailable.' }, {
        status: 503,
        headers: { 'Cache-Control': 'private, no-store, max-age=0' }
      });
    }
    return NextResponse.json({
      market_code: country,
      categories: Array.isArray(data) ? data : []
    }, {
      headers: {
        'Cache-Control': 'private, no-store, max-age=0',
        'Vary': 'x-vercel-ip-country, x-market-country'
      }
    });
  } catch (error) {
    console.error('[storefront-categories] category initialization failed', {
      marketCode: country,
      errorCode: typeof error?.code === 'string' ? error.code : 'unknown'
    });
    return NextResponse.json({ error: 'Product categories are temporarily unavailable.' }, {
      status: 503,
      headers: { 'Cache-Control': 'private, no-store, max-age=0' }
    });
  }
}
