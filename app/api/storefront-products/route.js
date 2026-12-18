import { NextResponse } from 'next/server';
import { adminDb } from '../../../lib/server-admin';
import { normalizeCountryCode } from '../../../lib/market-availability.cjs';
import { getSampleCatalog } from '../../../lib/sample-catalog.cjs';

export const runtime = 'nodejs';
export const revalidate = 0;

const DEFAULT_PAGE_SIZE = 48;
const MAX_PAGE_SIZE = 100;

function logCatalogFailure(stage, error, marketCode) {
  console.error('[storefront-products] catalog request failed', {
    stage,
    marketCode,
    errorCode: typeof error?.code === 'string' ? error.code : 'unknown',
    errorName: typeof error?.name === 'string' ? error.name : 'Error',
    hasSupabaseUrl: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL),
    hasServiceRoleKey: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY)
  });
}

export async function GET(req) {
  const url = new URL(req.url);
  const marketCode = normalizeCountryCode(url.searchParams.get('country'))
    || normalizeCountryCode(req.headers.get('x-vercel-ip-country'))
    || normalizeCountryCode(req.headers.get('x-market-country'));
  if (!marketCode) {
    return NextResponse.json({ products: getSampleCatalog(), sample_mode: true, market_required: true, catalog_message: 'Showing sample previews until a country is selected and verified products are available.' }, {
      headers: { 'Cache-Control': 'private, no-store, max-age=0' }
    });
  }

  const rawLimit = Number(url.searchParams.get('limit') || DEFAULT_PAGE_SIZE);
  const limit = Number.isInteger(rawLimit) ? Math.min(Math.max(rawLimit, 1), MAX_PAGE_SIZE) : DEFAULT_PAGE_SIZE;
  const query = String(url.searchParams.get('q') || '').trim().slice(0, 100) || null;
  const category = String(url.searchParams.get('category') || '').trim().slice(0, 80) || null;
  const beforeCreatedAt = url.searchParams.get('before_created_at');
  const beforeId = url.searchParams.get('before_id');
  if (Boolean(beforeCreatedAt) !== Boolean(beforeId)
    || (beforeCreatedAt && !Number.isFinite(Date.parse(beforeCreatedAt)))
    || (beforeId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(beforeId))) {
    return NextResponse.json({ error: 'Invalid catalog page cursor.' }, { status: 400 });
  }

  try {
    const db = adminDb();
    const { data, error } = await db.rpc('get_verified_storefront_products_page', {
      p_country_code: marketCode,
      p_query: query,
      p_category: category,
      p_before_created_at: beforeCreatedAt,
      p_before_id: beforeId,
      p_limit: limit + 1
    });
    if (error) {
      logCatalogFailure('rpc', error, marketCode);
      return NextResponse.json({ products: getSampleCatalog(), market_code: marketCode, sample_mode: true, catalog_degraded: true, has_more: false, next_cursor: null, catalog_message: 'Live product data is temporarily unavailable. Sample previews are shown instead.' }, {
        status: 200,
        headers: { 'Cache-Control': 'private, no-store, max-age=0', 'Vary': 'x-vercel-ip-country, x-market-country' }
      });
    }

    const rows = Array.isArray(data) ? data : [];
    if (rows.length === 0) {
      return NextResponse.json({ products: getSampleCatalog(), market_code: marketCode, sample_mode: true, has_more: false, next_cursor: null, catalog_message: 'No verified products are available for this market yet. Sample previews are shown instead.' }, {
        headers: { 'Cache-Control': 'private, no-store, max-age=0', 'Vary': 'x-vercel-ip-country, x-market-country' }
      });
    }
    const hasMore = rows.length > limit;
    const products = rows.slice(0, limit);
    const last = products[products.length - 1];
    const nextCursor = hasMore && last ? {
      created_at: last.created_at || '1970-01-01T00:00:00.000Z',
      id: last.id
    } : null;

    return NextResponse.json({
      products,
      market_code: marketCode,
      page_size: limit,
      has_more: hasMore,
      next_cursor: nextCursor
    }, {
      headers: {
        'Cache-Control': 'private, no-store, max-age=0',
        'Vary': 'x-vercel-ip-country, x-market-country'
      }
    });
  } catch (error) {
    logCatalogFailure('initialization', error, marketCode);
    return NextResponse.json({ products: getSampleCatalog(), market_code: marketCode, sample_mode: true, catalog_degraded: true, has_more: false, next_cursor: null, catalog_message: 'Product data could not be reached. Sample previews are shown instead.' }, {
      status: 200,
      headers: { 'Cache-Control': 'private, no-store, max-age=0', 'Vary': 'x-vercel-ip-country, x-market-country' }
    });
  }
}
