import { NextResponse } from 'next/server';
import { adminDb } from '../../../lib/server-admin';
import { normalizeCountryCode } from '../../../lib/market-availability.cjs';

export const runtime = 'nodejs';
export const revalidate = 0;
const PAGE_SIZE = 48;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function parseCursor(value, marketCode) {
  if (!value) return null;
  try {
    const parsed = JSON.parse(Buffer.from(value, 'base64url').toString('utf8'));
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

function logCatalogFailure(stage, error, marketCode) {
  console.error('[storefront-products] catalog request failed', {
    stage,
    marketCode,
    errorCode: typeof error?.code === 'string' ? error.code : 'unknown',
    errorName: typeof error?.name === 'string' ? error.name : 'Error',
    hasSupabaseUrl: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL),
    hasServiceRoleKey: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
    safeError: (() => {
      const message = String(error?.message || '');
      const known = [
        'Missing SUPABASE_SERVICE_ROLE_KEY or Supabase URL.',
        'Invalid supabaseUrl: Must be a valid HTTP or HTTPS URL.',
        'supabaseUrl is required.',
        'Invalid API key'
      ];
      return known.find(item => message.includes(item)) || 'Unclassified server initialization failure.';
    })()
  });
}

export async function GET(req) {
  const url = new URL(req.url);
  const marketCode = normalizeCountryCode(url.searchParams.get('country'))
    || normalizeCountryCode(req.headers.get('x-vercel-ip-country'))
    || normalizeCountryCode(req.headers.get('x-market-country'));
  if (!marketCode) {
    return NextResponse.json({ products: [], next_cursor: null, has_more: false, market_required: true }, {
      headers: { 'Cache-Control': 'private, no-store, max-age=0' }
    });
  }

  const cursorToken = url.searchParams.get('cursor');
  const cursor = parseCursor(cursorToken, marketCode);
  if (cursorToken && !cursor) {
    return NextResponse.json({ error: 'Invalid catalog page cursor.' }, {
      status: 400,
      headers: { 'Cache-Control': 'private, no-store, max-age=0' }
    });
  }
  const category = String(url.searchParams.get('category') || '').trim().slice(0, 100) || null;

  try {
    const db = adminDb();
    const { data, error } = await db.rpc('get_verified_storefront_products_page', {
      p_country_code: marketCode,
      p_query: null,
      p_category: category,
      p_after_created_at: cursor?.created_at || null,
      p_after_id: cursor?.id || null,
      p_limit: PAGE_SIZE + 1
    });
    if (error) {
      logCatalogFailure('rpc', error, marketCode);
      return NextResponse.json({ error: 'Country-specific product availability is temporarily unavailable.' }, {
        status: 503,
        headers: { 'Cache-Control': 'private, no-store, max-age=0' }
      });
    }
    const rows = Array.isArray(data) ? data : [];
    const hasMore = rows.length > PAGE_SIZE;
    const products = rows.slice(0, PAGE_SIZE);
    return NextResponse.json({
      products,
      market_code: marketCode,
      has_more: hasMore,
      next_cursor: hasMore && products.length ? encodeCursor(products[products.length - 1], marketCode) : null
    }, {
      headers: { 'Cache-Control': 'private, no-store, max-age=0', 'Vary': 'x-vercel-ip-country, x-market-country' }
    });
  } catch (error) {
    logCatalogFailure('initialization', error, marketCode);
    return NextResponse.json({ error: 'Product catalog is temporarily unavailable.' }, {
      status: 503,
      headers: { 'Cache-Control': 'private, no-store, max-age=0' }
    });
  }
}
