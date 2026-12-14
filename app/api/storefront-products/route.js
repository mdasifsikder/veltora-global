import { NextResponse } from 'next/server';
import { adminDb } from '../../../lib/server-admin';
import { normalizeCountryCode } from '../../../lib/market-availability.cjs';
import catalogCategories from '../../../lib/catalog-categories.cjs';
const { CATEGORIES, categoryMatches } = catalogCategories;

export const runtime = 'nodejs';
export const revalidate = 0;

function logCatalogFailure(stage, error, marketCode) {
  console.error('[storefront-products] catalog request failed', {
    stage, marketCode,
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

function decodeCursor(token) {
  if (!token) return null;
  try {
    const value = JSON.parse(Buffer.from(String(token), 'base64url').toString('utf8'));
    if (!value || typeof value !== 'object' || !/^[0-9a-f-]{36}$/i.test(String(value.id || ''))) return null;
    if (value.sort === 'az') {
      return typeof value.title === 'string' ? { id: value.id, title: value.title, sort: 'az' } : null;
    }
    return typeof value.created_at === 'string' && Number.isFinite(Date.parse(value.created_at))
      ? { id: value.id, created_at: value.created_at, sort: 'newest' }
      : null;
  } catch { return null; }
}

function encodeCursor(row, sort) {
  if (!row?.id) return null;
  const value = sort === 'az'
    ? { id: row.id, title: String(row.title || ''), sort: 'az' }
    : { id: row.id, created_at: row.created_at || '1970-01-01T00:00:00.000Z', sort: 'newest' };
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

function fallbackSort(rows, sort) {
  return [...rows].sort((a, b) => {
    if (sort === 'az') {
      const title = String(a.title || '').localeCompare(String(b.title || ''));
      return title || String(a.id).localeCompare(String(b.id));
    }
    const date = Date.parse(b.created_at || 0) - Date.parse(a.created_at || 0);
    return date || String(b.id).localeCompare(String(a.id));
  });
}

function afterCursor(rows, cursor, sort) {
  if (!cursor) return rows;
  const index = rows.findIndex(row => row.id === cursor.id);
  if (index >= 0) return rows.slice(index + 1);
  return rows.filter(row => {
    if (sort === 'az') {
      const title = String(row.title || '').localeCompare(String(cursor.title || ''));
      return title > 0 || (title === 0 && String(row.id).localeCompare(String(cursor.id)) > 0);
    }
    const date = Date.parse(row.created_at || 0) - Date.parse(cursor.created_at || 0);
    return date < 0 || (date === 0 && String(row.id).localeCompare(String(cursor.id)) < 0);
  });
}

function facetsFromRows(rows) {
  return {
    categories: [...new Set(rows.map(row => { const raw=String(row.category||'').trim(); return CATEGORIES.find(category=>category!=='All'&&categoryMatches(raw,category))||raw; }).filter(Boolean))].sort(),
    partners: [...new Set(rows.map(row => String(row.partner_name || '').trim()).filter(Boolean))].sort()
  };
}

export async function GET(req) {
  const url = new URL(req.url);
  const marketCode = normalizeCountryCode(url.searchParams.get('country'))
    || normalizeCountryCode(req.headers.get('x-vercel-ip-country'))
    || normalizeCountryCode(req.headers.get('x-market-country'));
  const headers = { 'Cache-Control': 'private, no-store, max-age=0', 'Vary': 'x-vercel-ip-country, x-market-country' };
  if (!marketCode) return NextResponse.json({ products: [], categories: [], partners: [], market_required: true, has_more: false }, { headers });

  const pageSize = Math.max(1, Math.min(48, Number.parseInt(url.searchParams.get('limit') || '24', 10) || 24));
  const query = String(url.searchParams.get('q') || '').trim().slice(0, 100);
  const category = String(url.searchParams.get('category') || '').trim().slice(0, 100);
  const partner = String(url.searchParams.get('partner') || '').trim().slice(0, 160);
  const sort = url.searchParams.get('sort') === 'az' ? 'az' : 'newest';
  const cursor = decodeCursor(url.searchParams.get('cursor'));
  if (url.searchParams.has('cursor') && !cursor) {
    return NextResponse.json({ error: 'Invalid catalog page cursor.' }, { status: 400, headers });
  }

  try {
    const db = adminDb();
    const args = {
      p_country_code: marketCode,
      p_query: query || null,
      p_category: category || null,
      p_partner_name: partner || null,
      p_sort: sort,
      p_cursor_created_at: cursor?.created_at || null,
      p_cursor_id: cursor?.id || null,
      p_cursor_title: cursor?.title || null,
      p_limit: pageSize + 1
    };
    let rows = null;
    let fallbackRows = null;
    const paged = await db.rpc('get_verified_storefront_products_page', args);
    if (!paged.error) {
      rows = Array.isArray(paged.data) ? paged.data : [];
    } else if (['PGRST202', '42883'].includes(paged.error.code) || /get_verified_storefront_products_page.*(not found|schema cache|does not exist)/i.test(String(paged.error.message || ''))) {
      // Existing Preview databases may not yet have the additive pagination migration.
      // This bounded compatibility path keeps the current catalog testable until migration.
      const legacy = await db.rpc('get_verified_storefront_products', {
        p_country_code: marketCode,
        p_query: query || null,
        p_limit: 1000
      });
      if (legacy.error) throw legacy.error;
      fallbackRows = fallbackSort((Array.isArray(legacy.data) ? legacy.data : []).filter(row =>
        (!category || categoryMatches(row.category, category)) &&
        (!partner || String(row.partner_name || '') === partner)
      ), sort);
      rows = afterCursor(fallbackRows, cursor, sort).slice(0, pageSize + 1);
    } else {
      throw paged.error;
    }

    const hasMore = rows.length > pageSize;
    const products = rows.slice(0, pageSize);
    let categories = [];
    let partners = [];
    if (!cursor) {
      if (fallbackRows) {
        ({ categories, partners } = facetsFromRows(fallbackRows));
      } else {
        const facets = await db.rpc('get_verified_storefront_facets', { p_country_code: marketCode });
        if (!facets.error && Array.isArray(facets.data) && facets.data[0]) {
          categories = Array.isArray(facets.data[0].categories) ? facets.data[0].categories : [];
          partners = Array.isArray(facets.data[0].partners) ? facets.data[0].partners : [];
        } else {
          ({ categories, partners } = facetsFromRows(products));
        }
      }
    }

    return NextResponse.json({
      products,
      categories,
      partners,
      market_code: marketCode,
      has_more: hasMore,
      next_cursor: hasMore && products.length ? encodeCursor(products[products.length - 1], sort) : null,
      page_size: pageSize,
      catalog_mode: fallbackRows ? 'legacy-preview-compatibility' : 'keyset-pagination'
    }, { headers });
  } catch (error) {
    logCatalogFailure('catalog', error, marketCode);
    return NextResponse.json({ error: 'Country-specific product availability is temporarily unavailable.' }, { status: 503, headers });
  }
}
