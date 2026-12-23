import { NextResponse } from 'next/server';
import { decryptAffiliateCredentials } from '../../../lib/server-affiliate-credentials';
import { adminDb } from '../../../lib/server-admin';
import { verifyCjPromotionalProperty } from '../../../lib/cj-promotional-property.cjs';
import marketAvailability from '../../../lib/market-availability.cjs';
import catalogCategories from '../../../lib/catalog-categories.cjs';
const { categoryMatches } = catalogCategories;

const advertiserCache = new Map();
const advertiserInFlight = new Map();
const ADVERTISER_CACHE_TTL_MS = 5 * 60 * 1000;

function buildAdvertiserLookupKeywords(term) {
  const tokens = String(term || '').normalize('NFKC').toLowerCase().split(/\s+/)
    .map(token => token.replace(/[^\p{L}\p{N}-]/gu, ''))
    .filter(token => token.length >= 2).slice(0, 5);
  // Keep CJ's default OR matching: requiring every word hides valid catalogue
  // matches when buyers use a broader, multi-word phrase.
  return tokens.join(' ');
}

async function getJoinedActiveAdvertisers(cid, token, term) {
  const keywords = buildAdvertiserLookupKeywords(term);
  const cacheKey = cid + ':' + (keywords || 'all');
  const cached = advertiserCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return cached.advertisers;
  if (advertiserInFlight.has(cacheKey)) return advertiserInFlight.get(cacheKey);
  const pending = (async () => {
    const lookupUrl = new URL('https://advertiser-lookup.api.cj.com/v2/advertiser-lookup');
    lookupUrl.searchParams.set('requestor-cid', cid);
    lookupUrl.searchParams.set('advertiser-ids', 'joined');
    lookupUrl.searchParams.set('page-number', '1');
    lookupUrl.searchParams.set('records-per-page', '100');
    if (keywords) lookupUrl.searchParams.set('keywords', keywords);
    const lookup = await fetch(lookupUrl, { headers: { Authorization: 'Bearer ' + token, Accept: 'application/xml' }, signal: AbortSignal.timeout(4500), cache: 'no-store' });
    const xml = await lookup.text();
    if (!lookup.ok) throw new Error('CJ advertiser eligibility could not be verified right now.');
    const advertisers = [...xml.matchAll(/<advertiser>([\s\S]*?)<\/advertiser>/gi)].map(match => {
      const block = match[1];
      const categoryBlock = block.match(/<primary-category>([\s\S]*?)<\/primary-category>/i)?.[1] || '';
      return { id: xmlValue(block, 'advertiser-id'), name: xmlValue(block, 'advertiser-name'), status: xmlValue(block, 'account-status').toLowerCase(), relationship: xmlValue(block, 'relationship-status').toLowerCase(), category: xmlValue(categoryBlock, 'child') || xmlValue(categoryBlock, 'parent') || 'Other' };
    }).filter(item => /^\d+$/.test(item.id) && item.relationship === 'joined' && item.status === 'active');
    advertiserCache.set(cacheKey, { advertisers, expiresAt: Date.now() + ADVERTISER_CACHE_TTL_MS });
    return advertisers;
  })();
  advertiserInFlight.set(cacheKey, pending);
  try { return await pending; } finally { advertiserInFlight.delete(cacheKey); }
}

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';


function xmlValue(block, tag) {
  const match = block.match(new RegExp('<' + tag + '>([\\s\\S]*?)</' + tag + '>', 'i'));
  if (!match) return '';
  return match[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'").trim();
}

function httpsUrl(value) {
  try { const url = new URL(String(value || '')); return url.protocol === 'https:' ? url.toString() : ''; }
  catch { return ''; }
}

export async function POST(req) {
  try {
    const body = await req.json().catch(() => ({}));
    const term = String(body.query || '').trim().slice(0, 80);
    const category = String(body.category || 'All').trim().slice(0, 80) || 'All';
    const market = marketAvailability.normalizeCountryCode(body.market);
    if (term.length < 2 && category === 'All') return NextResponse.json({ products: [], message: 'Enter a search or choose a category.' });
    if (!market) return NextResponse.json({ error: 'Choose a valid shopping country first.' }, { status: 400 });

    const db = adminDb();
    const { data: account, error: accountError } = await db.from('affiliate_network_accounts')
      .select('id,status,enabled').eq('network_key', 'cj').maybeSingle();
    if (accountError) throw accountError;
    if (!account || account.status !== 'approved' || account.enabled !== true) {
      return NextResponse.json({ products: [], networks: [{ network: 'CJ Affiliate', status: 'not_enabled' }], message: 'No approved live product-search network is enabled.' });
    }
    const { data: saved, error: credentialError } = await db.from('affiliate_network_credentials')
      .select('encrypted_payload,connection_status').eq('network_account_id', account.id).maybeSingle();
    if (credentialError) throw credentialError;
    if (!saved?.encrypted_payload || saved.connection_status !== 'connected') {
      return NextResponse.json({ products: [], networks: [{ network: 'CJ Affiliate', status: 'not_connected' }], message: 'CJ Affiliate API credentials are not connected.' });
    }

    const credentials = await decryptAffiliateCredentials(saved.encrypted_payload, db);
    const token = String(credentials.api_token || '').trim();
    const cid = String(credentials.company_id || '').trim();
    const pid = String(credentials.promotional_property_id || '').trim();
    if (!token || !/^\d+$/.test(cid) || !/^\d+$/.test(pid)) throw new Error('CJ publisher credentials are incomplete.');

    // Re-verify the active PID against this exact publisher before any public product search.
    const propertyCheck = await verifyCjPromotionalProperty({ publisherId: cid, propertyId: pid, token });
    if (!propertyCheck.ok) {
      return NextResponse.json({
        products: [],
        networks: [{ network: 'CJ Affiliate', status: 'pid_not_verified' }],
        message: 'CJ promotional property could not be verified for this publisher. No network products were searched.'
      }, {
        status: propertyCheck.status === 'verification_failed' ? 502 : 409,
        headers: { 'Cache-Control': 'private, no-store, max-age=0' }
      });
    }

    const advertisers = await getJoinedActiveAdvertisers(cid, token, term);

    if (!advertisers.length) {
      const status = term ? 'no_matching_joined_active_advertisers' : 'no_joined_active_advertisers';
      const message = term
        ? 'No joined and active CJ advertiser programme matched this product search. Try a broader product term or another category.'
        : 'CJ reports no joined and active advertiser programmes. No products can be offered.';
      return NextResponse.json({ products: [], networks: [{ network: 'CJ Affiliate', status }], market_code: market, message });
    }

    const searchTokens = term.normalize('NFKC').toLocaleLowerCase().split(/\s+/).filter(Boolean);
    const advertiserRelevance = advertiser => {
      const text = (advertiser.name + ' ' + advertiser.category).normalize('NFKC').toLocaleLowerCase();
      return searchTokens.reduce((score, word) => score + (text.includes(word) ? 2 : 0), 0);
    };
    // CJ's product query accepts a bounded partner list. Rank relevant joined
    // advertisers first rather than silently searching an arbitrary first 20.
    const rankedAdvertisers = [...advertisers].sort((a, b) =>
      advertiserRelevance(b) - advertiserRelevance(a) || a.name.localeCompare(b.name)
    );
    const partnerIds = rankedAdvertisers.slice(0, 20).map(item => '"' + item.id + '"').join(', ');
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

    const byId = new Map(rankedAdvertisers.map(item => [item.id, item]));
    const products = payload.data.products.resultList.flatMap(item => {
      const advertiser = byId.get(String(item.advertiserId || ''));
      const title = String(item.title || '').trim();
      const description = String(item.description || '').trim();
      const searchableText = (title + ' ' + description + ' ' + advertiser?.name + ' ' + advertiser?.category).normalize('NFKC').toLocaleLowerCase();
      // A buyer phrase is a relevance hint, not an AND gate.
      if (!advertiser || !title || (searchTokens.length && !searchTokens.some(word => searchableText.includes(word))) || (category !== 'All' && !categoryMatches(advertiser.category, category))) return [];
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
        tracking_link_available: true
      }];
    }).sort((a, b) => {
      const relevance = product => {
        const titleText = product.title.normalize('NFKC').toLocaleLowerCase();
        const descriptionText = String(product.description || '').normalize('NFKC').toLocaleLowerCase();
        const partnerText = (product.partner_name + ' ' + product.category).normalize('NFKC').toLocaleLowerCase();
        const phrase = term.normalize('NFKC').toLocaleLowerCase();
        return (phrase && titleText.includes(phrase) ? 12 : 0)
          + searchTokens.reduce((score, word) => score
            + (titleText.includes(word) ? 5 : descriptionText.includes(word) ? 2 : partnerText.includes(word) ? 1 : 0), 0);
      };
      return relevance(b) - relevance(a) || a.title.localeCompare(b.title);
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
