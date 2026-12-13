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

export async function GET(req) {
  const url = new URL(req.url);
  const marketCode = normalizeCountryCode(url.searchParams.get('country')) || normalizeCountryCode(req.headers.get('x-vercel-ip-country')) || normalizeCountryCode(req.headers.get('x-market-country'));
  if (!marketCode) {
    return NextResponse.json({ products: [], market_required: true }, {
      headers: { 'Cache-Control': 'private, no-store, max-age=0' }
    });
  }

  try {
    // Use the server-only service role. The storefront RPC is not a public Data API.
    const db = adminDb();
    const { data, error } = await db.rpc('get_verified_storefront_products', {
      p_country_code: marketCode,
      p_query: null,
      p_limit: 1000
    });
    if (error) {
      logCatalogFailure('rpc', error, marketCode);
      return NextResponse.json({ error: 'Country-specific product availability is temporarily unavailable.' }, {
        status: 503,
        headers: { 'Cache-Control': 'private, no-store, max-age=0' }
      });
    }
    // Product availability is market-specific. Disable shared caching so one country's
    // catalog can never be served to another market by an intermediary cache.
    return NextResponse.json({ products: Array.isArray(data) ? data : [], market_code: marketCode }, {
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
