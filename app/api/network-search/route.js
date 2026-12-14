import { NextResponse } from 'next/server';
import { createDecipheriv } from 'node:crypto';
import { adminDb } from '../../../lib/server-admin';
import { verifyCjPromotionalProperty } from '../../../lib/cj-promotional-property.cjs';
import marketAvailability from '../../../lib/market-availability.cjs';
import catalogCategories from '../../../lib/catalog-categories.cjs';
const { categoryMatches } = catalogCategories;

const advertiserCache = new Map();
const advertiserInFlight = new Map();
const ADVERTISER_CACHE_TTL_MS = 5 * 60 * 1000;

async function getJoinedActiveAdvertisers(cid, token) {
  const cached = advertiserCache.get(cid);
  if (cached && cached.expiresAt > Date.now()) return cached.advertisers;
  if (advertiserInFlight.has(cid)) return advertiserInFlight.get(cid);
  const pending = (async () => {
    const lookupUrl = new URL('https://advertiser-lookup.api.cj.com/v2/advertiser-lookup');
    lookupUrl.searchParams.set('requestor-cid', cid);
    lookupUrl.searchParams.set('advertiser-ids', 'joined');
    lookupUrl.searchParams.set('page-number', '1');
    lookupUrl.searchParams.set('records-per-page', '100');
    const lookup = await fetch(lookupUrl, { headers: { Authorization: 'Bearer ' + token, Accept: 'application/xml' }, signal: AbortSignal.timeout(4500), cache: 'no-store' });
    const xml = await lookup.text();
    if (!lookup.ok) throw new Error('CJ advertiser eligibility could not be verified right now.');
    const advertisers = [...xml.matchAll(/<advertiser>([\s\S]*?)<\/advertiser>/gi)].map(match => {
      const block = match[1];
      const categoryBlock = block.match(/<primary-category>([\s\S]*?)<\/primary-category>/i)?.[1] || '';
      return { id: xmlValue(block, 'advertiser-id'), name: xmlValue(block, 'advertiser-name'), status: xmlValue(block, 'account-status').toLowerCase(), relationship: xmlValue(block, 'relationship-status').toLowerCase(), category: xmlValue(categoryBlock, 'child') || xmlValue(categoryBlock, 'parent') || 'Other' };
    }).filter(item => /^\d+$/.test(item.id) && item.relationship === 'joined' && item.status === 'active');
    advertiserCache.set(cid, { advertisers, expiresAt: Date.now() + ADVERTISER_CACHE_TTL_MS });
    return advertisers;
  })();
  advertiserInFlight.set(cid, pending);
  try { return await pending; } finally { advertiserInFlight.delete(cid); }
}

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function decrypt(value) {
  const [version, iv, tag, data] = String(value || '').split('.');
  if (version !== 'v1' || !iv || !tag || !data) throw new Error('Stored affiliate credentials have an unsupported format.');
  const raw = Buffer.from(process.env.AFFILIATE_CREDENTIALS_ENCRYPTION_KEY || '', 'base64');
  if (raw.length !== 32) throw new Error('Affiliate credential encryption is not configured.');
  const decipher = createDecipheriv('aes-256-gcm', raw, Buffer.from(iv, 'base64'));
  decipher.setAuthTag(Buffer.from(tag, 'base64'));
  return JSON.parse(Buffer.concat([decipher.update(Buffer.from(data, 'base64')), decipher.final()]).toString('utf8'));
}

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

    const credentials = decrypt(saved.encrypted_payload);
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

    const advertisers = await getJoinedActiveAdvertisers(cid, token);

    if (!advertisers.length) {
      return NextResponse.json({ products: [], networks: [{ network: 'CJ Affiliate', status: 'no_joined_active_advertisers' }], message: 'CJ reports no joined and active advertiser programmes. No products can be offered.' });
    }

    const partnerIds = advertisers.slice(0, 20).map(item => '"' + item.id + '"').join(', ');
    const query = '{ products: products(companyId: "' + cid + '", partnerIds: [' + partnerIds + '], limit: 100) { totalCount count resultList { advertiserId catalogId id title description price { amount currency } linkCode(pid: "' + pid + '") { clickUrl } ... on Shopping { imageLink availability } } } }';
    const response = await fetch('https://ads.api.cj.com/query', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/graphql', Accept: 'application/json' },
      body: query, signal: AbortSignal.timeout(5500), cache: 'no-store'
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || payload.errors?.length || !Array.isArray(payload.data?.products?.resultList)) {
      return NextResponse.json({ error: 'CJ product search is temporarily unavailable.' }, { status: 503 });
    }

    const stockObservedAt = new Date().toISOString();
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
        network_stock_status: ({ IN_STOCK: 'in_stock', OUT_OF_STOCK: 'out_of_stock', PREORDER: 'preorder', BACKORDER: 'backorder' })[String(item.availability || '').toUpperCase()] || 'unknown',
        network_stock_source: 'cj',
        network_stock_checked_at: stockObservedAt,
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
