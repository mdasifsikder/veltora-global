import { NextResponse } from 'next/server';
import { createDecipheriv } from 'node:crypto';
import { adminDb } from '../../../lib/server-admin';
import marketAvailability from '../../../lib/market-availability.cjs';
import catalogCategories from '../../../lib/catalog-categories.cjs';
const { categoryMatches } = catalogCategories;

// Reuse the joined/active advertiser snapshot across searches in the same server instance.
const advertiserCache = new Map();
const advertiserInFlight = new Map();
const ADVERTISER_CACHE_TTL_MS = 5 * 60 * 1000;

async function getJoinedActiveAdvertisers(cid, token) {
  const cached = advertiserCache.get(cid);
  if (cached && cached.expiresAt > Date.now()) return cached.advertisers;
  if (advertiserInFlight.has(cid)) return advertiserInFlight.get(cid);
  const pending = (async () => {
    const advertisers = await getJoinedActiveAdvertisers(cid, token);

    if (!advertisers.length) {
      return NextResponse.json({ products: [], networks: [{ network: 'CJ Affiliate', status: 'no_joined_active_advertisers' }], message: 'CJ reports no joined and active advertiser programmes. No products can be offered.' });
    }

    const partnerIds = advertisers.slice(0, 20).map(item => '"' + item.id + '"').join(', ');
    const query = '{ products: products(companyId: "' + cid + '", partnerIds: [' + partnerIds + '], limit: 100) { totalCount count resultList { advertiserId catalogId id title description price { amount currency } linkCode(pid: "' + pid + '") { clickUrl } ... on Shopping { imageLink } } } }';
    const response = await fetch('https://ads.api.cj.com/query', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/graphql', Accept: 'application/json' },
      body: query, signal: AbortSignal.timeout(5500), cache: 'no-store'
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || payload.errors?.length || !Array.isArray(payload.data?.products?.resultList)) {
      return NextResponse.json({ error: 'CJ product search is temporarily unavailable.' }, { status: 503 });
    }

    const terms = term.toLocaleLowerCase().split(/\s+/).filter(Boolean);
    const byId = new Map(advertisers.map(item => [item.id, item]));
    const products = payload.data.products.resultList.flatMap(item => {
      const advertiser = byId.get(String(item.advertiserId || ''));
      const title = String(item.title || '').trim();
      const description = String(item.description || '').trim();
      if (!advertiser || !title || (terms.length && !terms.every(word => (title + ' ' + description + ' ' + advertiser.name + ' ' + advertiser.category).toLocaleLowerCase().includes(word))) || (category !== 'All' && !categoryMatches(advertiser.category, category))) return [];
      const clickUrl = httpsUrl(item?.linkCode?.clickUrl);
      if (!clickUrl) return [];
      const amount = Number(item?.price?.amount);
      const currency = String(item?.price?.currency || '').toUpperCase();
      return [{
        id: 'cj:' + String(item.id),
        network: 'CJ Affiliate',
        network_product_id: String(item.id),
        title: title.slice(0, 300),
        description: description.slice(0, 500),
        image_url: httpsUrl(item.imageLink) || null,
        partner_name: advertiser.name,
        category: advertiser.category,
        market_code: market,
        market_status: 'unverified',
        market_message: 'Seller delivery, local price and payment eligibility have not yet been verified for this country.',
        network_price: Number.isFinite(amount) && amount > 0 && /^[A-Z]{3}$/.test(currency) ? amount : null,
        network_currency: Number.isFinite(amount) && amount > 0 && /^[A-Z]{3}$/.test(currency) ? currency : null,
        purchase_enabled: false,
        affiliate_url: clickUrl
      }];
    }).slice(0, 20);

    return NextResponse.json({
      products,
      networks: [{ network: 'CJ Affiliate', status: 'searched', joined_active_advertisers: advertisers.length }],
      market_code: market,
      message: products.length
        ? 'Network matches found. They are research-only until country-specific seller availability, price and checkout are independently verified.'
        : 'No matching products were found in the currently accessible joined CJ advertiser feed.'
    }, { headers: { 'Cache-Control': 'private, no-store, max-age=0' } });
  } catch (error) {
    const message = String(error?.message || '');
    if (message.includes('credential') || message.includes('encryption') || message.includes('publisher')) {
      return NextResponse.json({ error: 'Affiliate network credentials are not ready for live search.' }, { status: 503 });
    }
    return NextResponse.json({ error: 'Network product search failed safely. Please try again later.' }, { status: 500 });
  }
}
