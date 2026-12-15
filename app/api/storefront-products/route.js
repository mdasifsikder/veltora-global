import { NextResponse } from 'next/server';
import { adminDb } from '../../../lib/server-admin';
import { normalizeCountryCode } from '../../../lib/market-availability.cjs';

export const runtime = 'nodejs';
export const revalidate = 0;

function logCatalogFailure(stage, error, marketCode) {
  // Keep operational diagnostics useful without logging credentials, SQL, URLs or product data.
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

function decodeCursor(value) {
  if (!value) return null;
  if (String(value).length > 512) return undefined;
  try {
    const decoded = JSON.parse(Buffer.from(String(value), 'base64url').toString('utf8'));
    const createdAtValue = decoded?.created_at;
    const createdAt = new Date(createdAtValue);
    const id = String(decoded?.id || '');
    if (typeof createdAtValue !== 'string' || !createdAtValue.trim() ||
      !Number.isFinite(createdAt.getTime()) ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) return undefined;
    // Preserve PostgreSQL's full timestamp precision; Date.toISOString() truncates microseconds.
    return { created_at: createdAtValue, id };
  } catch {
    return undefined;
  }
}

export async function GET(req) {
  const url = new URL(req.url);
  const marketCode = normalizeCountryCode(url.searchParams.get('country')) || normalizeCountryCode(req.headers.get('x-vercel-ip-country')) || normalizeCountryCode(req.headers.get('x-market-country'));
  if (!marketCode) {
    return NextResponse.json({ products: [], next_cursor: null, market_required: true }, {
      headers: { 'Cache-Control': 'private, no-store, max-age=0' }
    });
  }

  const requestedLimit = Number(url.searchParams.get('limit') || 24);
  const pageSize = Number.isInteger(requestedLimit) ? Math.min(Math.max(requestedLimit, 1), 48) : 24;
  const categoryParam = String(url.searchParams.get('category') || '').trim();
  if (categoryParam.length > 500) {
    return NextResponse.json({ error: 'Category filter is too long.' }, {
      status: 400,
      headers: { 'Cache-Control': 'private, no-store, max-age=0' }
    });
  }
  const requestedCategory = categoryParam;
  const cursorValue = url.searchParams.get('cursor');
  const cursor = decodeCursor(cursorValue);
  if (cursor === undefined) {
    return NextResponse.json({ error: 'Invalid catalog page cursor.' }, {
      status: 400,
      headers: { 'Cache-Control': 'private, no-store, max-age=0' }
    });
  }

  try {
    // Use the server-only service role. The paged RPC is keyset-based so large
    // catalogs do not need to be downloaded into the browser or scanned by offset.
    const db = adminDb();
    const { data, error } = await db.rpc('get_verified_storefront_products_page', {
      p_country_code: marketCode,
      p_query: null,
      p_limit: pageSize + 1,
      p_after_created_at: cursor?.created_at || null,
      p_after_id: cursor?.id || null,
      p_category: requestedCategory || null
    });
    if (error) {
      logCatalogFailure('rpc', error, marketCode);
      return NextResponse.json({ error: 'Country-specific product availability is temporarily unavailable.' }, {
        status: 503,
        headers: { 'Cache-Control': 'private, no-store, max-age=0' }
      });
    }
    const rows = Array.isArray(data) ? data : [];
    const hasMore = rows.length > pageSize;
    const products = hasMore ? rows.slice(0, pageSize) : rows;
    const last = products[products.length - 1];
    const nextCursor = hasMore && last?.created_at && last?.id
      ? Buffer.from(JSON.stringify({ created_at: last.created_at, id: last.id })).toString('base64url')
      : null;

    let categories = [];
    if (!cursor) {
      const { data: categoryRows, error: categoryError } = await db.rpc('get_verified_storefront_categories_v2', {
        p_country_code: marketCode
      });
      if (categoryError) {
        logCatalogFailure('category_facets', categoryError, marketCode);
      } else {
        categories = Array.isArray(categoryRows)
          ? categoryRows.map(row => ({ category_path: String(row.category_path || ''), product_count: Number(row.product_count || 0) }))
            .filter(row => row.category_path)
          : [];
      }
    }

    // Market-specific responses are never shared between countries or visitors.
    return NextResponse.json({ products, market_code: marketCode, next_cursor: nextCursor, categories }, {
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
