import { NextResponse } from 'next/server';
import { adminDb } from '../../../lib/server-admin';
import { normalizeCountryCode } from '../../../lib/market-availability.cjs';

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

async function loadDiscoveryProducts(db, limit) {
  const { data, error } = await db.rpc('get_public_catalog_discovery_page_v1', {
    p_limit: Math.min(Math.max(Number(limit) || DEFAULT_PAGE_SIZE, 1), MAX_PAGE_SIZE)
  });
  if (error) throw error;
  return (Array.isArray(data) ? data : []).map(product => ({
    ...product,
    discovery_only: true,
    market_currency: null,
    market_price: null,
    market_delivery_note: null,
    affiliate_url: null,
    checkout_url: null,
    checkout_embed_enabled: false
  }));
}

export async function GET(req) {
  const url = new URL(req.url);
  const marketCode = normalizeCountryCode(url.searchParams.get('country'))
    || normalizeCountryCode(req.headers.get('x-vercel-ip-country'))
    || normalizeCountryCode(req.headers.get('x-market-country'));
  const rawLimit = Number(url.searchParams.get('limit') || DEFAULT_PAGE_SIZE);
  const limit = Number.isInteger(rawLimit) ? Math.min(Math.max(rawLimit, 1), MAX_PAGE_SIZE) : DEFAULT_PAGE_SIZE;
  if (!marketCode) {
    try {
      const products = await loadDiscoveryProducts(adminDb(), limit);
      return NextResponse.json({ products, market_required: true, discovery_only: true,
        catalog_empty: products.length === 0,
        catalog_message: products.length
          ? 'Select a country to see verified seller offers. You can also browse the global product catalog; choose a country to check verified seller availability and purchase options.'
          : 'The global discovery catalog is being refreshed. Please check back soon.'
      }, { headers: { 'Cache-Control': 'private, no-store, max-age=0' } });
    } catch (error) {
      logCatalogFailure('global-discovery', error, null);
      return NextResponse.json({ products: [], market_required: true, discovery_only: true, catalog_degraded: true, catalog_empty: true, catalog_message: 'The product catalog is temporarily unavailable.' }, {
        headers: { 'Cache-Control': 'private, no-store, max-age=0' }
      });
    }
  }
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
    const { data, error } = await db.rpc('get_verified_storefront_products_page_v2', {
      p_country_code: marketCode,
      p_query: query,
      p_category: category,
      p_before_created_at: beforeCreatedAt,
      p_before_id: beforeId,
      p_limit: limit + 1
    });
    if (error) {
      logCatalogFailure('rpc', error, marketCode);
      return NextResponse.json({ products: [], market_code: marketCode, catalog_degraded: true, has_more: false, next_cursor: null, catalog_message: 'Verified seller offers could not be loaded. No unverified products are displayed.' }, {
        status: 200,
        headers: { 'Cache-Control': 'private, no-store, max-age=0', 'Vary': 'x-vercel-ip-country, x-market-country' }
      });
    }

    const rows = Array.isArray(data) ? data : [];
    if (rows.length === 0) {
      try {
        const discoveryProducts = await loadDiscoveryProducts(db, limit);
        return NextResponse.json({ products: discoveryProducts, market_code: marketCode, discovery_only: true,
          catalog_empty: discoveryProducts.length === 0, has_more: false, next_cursor: null,
          catalog_message: discoveryProducts.length
            ? 'No verified affiliate offers are available for this country yet. Browse the global catalog; purchase links stay disabled until country availability is verified.'
            : 'No products are currently available for discovery.'
        }, { headers: { 'Cache-Control': 'private, no-store, max-age=0', 'Vary': 'x-vercel-ip-country, x-market-country' } });
      } catch (discoveryError) {
        logCatalogFailure('global-discovery-fallback', discoveryError, marketCode);
        return NextResponse.json({ products: [], market_code: marketCode, catalog_empty: true, has_more: false, next_cursor: null, catalog_message: 'No verified seller offers are available for this country yet.' }, {
          headers: { 'Cache-Control': 'private, no-store, max-age=0', 'Vary': 'x-vercel-ip-country, x-market-country' }
        });
      }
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
    return NextResponse.json({ products: [], market_code: marketCode, catalog_degraded: true, has_more: false, next_cursor: null, catalog_message: 'The verified product database is temporarily unreachable. No unverified products are displayed.' }, {
      status: 200,
      headers: { 'Cache-Control': 'private, no-store, max-age=0', 'Vary': 'x-vercel-ip-country, x-market-country' }
    });
  }
}
