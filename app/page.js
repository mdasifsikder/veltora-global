import StorefrontClient from '../components/StorefrontClient';
import { headers } from 'next/headers';
import { adminDb } from '../lib/server-admin';
import { normalizeCountryCode } from '../lib/market-availability.cjs';

export const runtime = 'nodejs';
export const revalidate = 0;

const PAGE_SIZE = 24;

function toDiscoveryProducts(rows) {
  return (Array.isArray(rows) ? rows : []).map(product => ({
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

async function getInitialCatalog(countryCode) {
  try {
    const db = adminDb();
    if (countryCode) {
      const { data, error } = await db.rpc('get_verified_storefront_products_page_v2', {
        p_country_code: countryCode,
        p_query: null,
        p_category: null,
        p_before_created_at: null,
        p_before_id: null,
        p_limit: PAGE_SIZE + 1
      });
      if (error) throw error;
      const rows = Array.isArray(data) ? data : [];
      const hasMore = rows.length > PAGE_SIZE;
      const products = rows.slice(0, PAGE_SIZE);
      if (!products.length) {
        const { data: discoveryData, error: discoveryError } = await db.rpc('get_public_catalog_discovery_page_v1', {
          p_limit: PAGE_SIZE
        });
        if (discoveryError) throw discoveryError;
        const discoveryProducts = toDiscoveryProducts(discoveryData);
        return {
          products: discoveryProducts,
          initialCatalogLoaded: true,
          market: countryCode,
          nextCursor: null,
          hasMore: false,
          message: discoveryProducts.length
            ? 'No verified seller offers are available for this country yet. Browse the global catalog; purchase links stay disabled until country availability is verified.'
            : 'No products are currently available for discovery.'
        };
      }
      const last = products[products.length - 1];
      return {
        products,
        initialCatalogLoaded: true,
        market: countryCode,
        nextCursor: hasMore && last ? {
          created_at: last.created_at || '1970-01-01T00:00:00.000Z',
          id: last.id
        } : null,
        hasMore,
        message: products.length ? '' : 'No verified seller offers are available for this country yet. Browse the global catalog; purchase links stay disabled until country availability is verified.'
      };
    }

    const { data, error } = await db.rpc('get_public_catalog_discovery_page_v1', {
      p_limit: PAGE_SIZE
    });
    if (error) throw error;
    const products = toDiscoveryProducts(data);
    return {
      products,
      initialCatalogLoaded: true,
      market: '',
      nextCursor: null,
      hasMore: false,
      message: products.length
        ? 'Select a country to see verified seller offers. You can browse product information now; purchase options appear only after country availability is confirmed.'
        : 'The global discovery catalog is being refreshed. Please check back soon.'
    };
  } catch (error) {
    console.error('[storefront-page] server catalog render failed', {
      market: countryCode || null,
      code: typeof error?.code === 'string' ? error.code : 'unknown'
    });
    return {
      products: [],
      initialCatalogLoaded: false,
      market: countryCode || '',
      nextCursor: null,
      hasMore: false,
      message: 'The verified product catalog is temporarily unavailable. Please refresh shortly.'
    };
  }
}

export default async function StorefrontPage({ searchParams }) {
  const [requestHeaders, query] = await Promise.all([headers(), searchParams || Promise.resolve({})]);
  // A deliberate market in a shareable URL must win over edge geolocation.
  const requestedMarket = normalizeCountryCode(query?.market);
  const country = requestedMarket
    || normalizeCountryCode(requestHeaders.get('x-vercel-ip-country'))
    || normalizeCountryCode(requestHeaders.get('x-market-country'));
  const initial = await getInitialCatalog(country);
  return (
    <StorefrontClient
      initialProducts={initial.products}
      initialCatalogLoaded={initial.initialCatalogLoaded}
      initialMarket={initial.market}
      initialCatalogMessage={initial.message}
      initialNextCursor={initial.nextCursor}
      initialHasMore={initial.hasMore}
    />
  );
}
