import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createDecipheriv } from 'node:crypto';
import { adminCookieName, verifyAdminSession, adminDb } from '../../../../../../lib/server-admin';

export const runtime = 'nodejs';
const fail = (message, status = 400) => NextResponse.json({ error: message }, { status });

function decrypt(value) {
  const [version, iv, tag, data] = String(value || '').split('.');
  if (version !== 'v1' || !iv || !tag || !data) throw new Error('Stored credentials have an unsupported format.');
  const raw = Buffer.from(process.env.AFFILIATE_CREDENTIALS_ENCRYPTION_KEY || '', 'base64');
  if (raw.length !== 32) throw new Error('Credential encryption is not configured correctly.');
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

async function ownerDb() {
  const cookieStore = await cookies();
  const token = cookieStore.get(adminCookieName())?.value;
  if (!verifyAdminSession(token)) return { response: fail('Unauthorized', 401) };
  try { return { db: adminDb() }; }
  catch { return { response: fail('Admin database is unavailable.', 503) }; }
}

export async function POST(request) {
  let externalStage = 'CJ Advertiser Lookup';
  const { db, response } = await ownerDb();
  if (response) return response;
  try {
    const body = await request.json().catch(() => ({}));
    const relationship = body.relationship === 'notjoined' ? 'notjoined' : 'joined';
    const page = Math.max(1, Math.min(100, Number.parseInt(body.page, 10) || 1));
    const { data: account, error: accountError } = await db.from('affiliate_network_accounts')
      .select('id,network_key').eq('network_key', 'cj').single();
    if (accountError || !account) return fail('CJ Affiliate account record was not found.', 404);

    const { data: saved, error: savedError } = await db.from('affiliate_network_credentials')
      .select('encrypted_payload,connection_status').eq('network_account_id', account.id).single();
    if (savedError || !saved?.encrypted_payload) return fail('CJ API credentials are not saved in the secure vault.', 409);
    if (saved.connection_status !== 'connected') return fail('CJ API connection test must succeed before discovery.', 409);

    const credentials = decrypt(saved.encrypted_payload);
    const pat = String(credentials.api_token || '').trim();
    const cid = String(credentials.company_id || '').trim();
    if (!pat || !/^\d+$/.test(cid)) return fail('CJ PAT and numeric Publisher Company ID are required.', 409);

    const lookupUrl = new URL('https://advertiser-lookup.api.cj.com/v2/advertiser-lookup');
    lookupUrl.searchParams.set('requestor-cid', cid);
    lookupUrl.searchParams.set('advertiser-ids', relationship);
    lookupUrl.searchParams.set('page-number', String(page));
    lookupUrl.searchParams.set('records-per-page', '100');
    const lookupResponse = await fetch(lookupUrl, {
      headers: { Authorization: 'Bearer ' + pat, Accept: 'application/xml' },
      signal: AbortSignal.timeout(20000),
      cache: 'no-store'
    });
    const xml = await lookupResponse.text();
    if (!lookupResponse.ok) return fail('CJ Advertiser Lookup returned HTTP ' + lookupResponse.status + '.', 502);

    const totalMatch = xml.match(/<advertisers\b[^>]*total-matched="(\d+)"/i);
    const totalMatched = totalMatch ? Number(totalMatch[1]) : 0;
    const advertisers = [...xml.matchAll(/<advertiser>([\s\S]*?)<\/advertiser>/gi)].map(match => {
      const block = match[1];
      const categoryBlock = block.match(/<primary-category>([\s\S]*?)<\/primary-category>/i)?.[1] || '';
      return {
        advertiser_id: xmlValue(block, 'advertiser-id'),
        name: xmlValue(block, 'advertiser-name'),
        program_url: xmlValue(block, 'program-url'),
        account_status: xmlValue(block, 'account-status'),
        relationship_status: xmlValue(block, 'relationship-status').toLowerCase(),
        seven_day_epc: xmlValue(block, 'seven-day-epc'),
        three_month_epc: xmlValue(block, 'three-month-epc'),
        category: [...categoryBlock.matchAll(/<child>([\s\S]*?)<\/child>/gi)].map(x => xmlValue(x[0], 'child'))
      };
    }).filter(item => /^\d+$/.test(item.advertiser_id) && item.relationship_status === relationship);

    let feeds = [];
    let products = [];
    let productPreviewError = '';
    if (advertisers.length) {
      externalStage = 'CJ Product Feed';
      const partnerIds = advertisers.map(item => item.advertiser_id).slice(0, 100);
      const idsLiteral = partnerIds.map(id => '"' + id + '"').join(', ');
      const feedQuery = `{ productFeeds: productFeeds(companyId: "${cid}", partnerIds: [${idsLiteral}]) { totalCount count resultList { adId feedName advertiserId productCount advertiserCountry lastUpdated advertiserName language currency sourceFeedType } } }`;
      const feedResponse = await fetch('https://ads.api.cj.com/query', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + pat, 'Content-Type': 'application/graphql', Accept: 'application/json' },
        body: feedQuery,
        signal: AbortSignal.timeout(20000),
        cache: 'no-store'
      });
      const payload = await feedResponse.json().catch(() => ({}));
      if (!feedResponse.ok || payload.errors?.length || !payload.data?.productFeeds) {
        return fail('CJ returned advertisers, but their product-feed summaries could not be loaded. No catalog data was changed.', 502);
      }
      feeds = (payload.data.productFeeds.resultList || []).map(feed => ({
        advertiser_id: String(feed.advertiserId || ''),
        advertiser_name: String(feed.advertiserName || ''),
        feed_id: String(feed.adId || ''),
        feed_name: String(feed.feedName || ''),
        product_count: Number(feed.productCount || 0),
        country: String(feed.advertiserCountry || ''),
        currency: String(feed.currency || ''),
        last_updated: feed.lastUpdated || null
      }));

      // Product previews are research-only. Query the actual feed IDs returned by CJ.
      // No tracking URL is generated or stored for non-joined programs.
      try {
        const feedIdsLiteral = feeds.map(feed => feed.feed_id).filter(id => /^\\d+$/.test(id)).slice(0, 10).map(id => '"' + id + '"').join(', ');
        if (!feedIdsLiteral) throw new Error('No product feed IDs were returned for this advertiser page.');
        const productQuery = `{ products: products(companyId: "${cid}", adIds: [${feedIdsLiteral}], limit: 50) { totalCount count resultList { advertiserId catalogId id title description price { amount currency } } } }`;
        const productResponse = await fetch('https://ads.api.cj.com/query', {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + pat, 'Content-Type': 'application/graphql', Accept: 'application/json' },
          body: productQuery,
          signal: AbortSignal.timeout(25000),
          cache: 'no-store'
        });
        const productPayload = await productResponse.json().catch(() => ({}));
        if (!productResponse.ok || productPayload.errors?.length || !productPayload.data?.products) {
          productPreviewError = 'CJ advertiser and feed lookup worked, but product preview is currently unavailable.';
        } else {
          const advertiserMap = new Map(advertisers.map(item => [item.advertiser_id, item]));
          products = (productPayload.data.products.resultList || []).map(item => ({
            advertiser_id: String(item.advertiserId || ''),
            advertiser_name: advertiserMap.get(String(item.advertiserId || ''))?.name || '',
            product_id: String(item.id || ''),
            catalog_id: String(item.catalogId || ''),
            title: String(item.title || ''),
            description: String(item.description || '').slice(0, 600),
            price: String(item.price?.amount || ''),
            currency: String(item.price?.currency || '')
          })).filter(item => item.product_id && item.title && advertiserMap.has(item.advertiser_id));
        }
      } catch {
        productPreviewError = 'CJ advertiser and feed lookup worked, but product preview timed out. Retry the scan.';
      }
    }

    const joinedCount = relationship === 'joined' ? totalMatched : null;
    const notJoinedCount = relationship === 'notjoined' ? totalMatched : null;
    return NextResponse.json({
      ok: true,
      relationship_filter: relationship,
      total_matched: totalMatched,
      page,
      page_size: 100,
      has_more: page * 100 < totalMatched,
      joined_advertiser_count: joinedCount,
      not_joined_advertiser_count: notJoinedCount,
      returned_advertisers: advertisers.length,
      feed_count: feeds.length,
      reported_product_count: feeds.reduce((sum, feed) => sum + feed.product_count, 0),
      preview_products_returned: products.length,
      product_preview_error: productPreviewError,
      advertisers,
      feeds,
      products,
      note: relationship === 'joined'
        ? 'Only joined CJ relationships are shown. Use the separate CJ import action to create unpublished product drafts with verified CJ tracking links.'
        : 'These are non-joined advertiser opportunities. Product previews are research-only; no affiliate tracking link, commission eligibility, product record or public listing is claimed. Apply to the advertiser and wait for acceptance before importing.'
    });
  } catch (error) {
    const message = String(error?.message || 'CJ advertiser discovery failed.');
    const causeCode = String(error?.cause?.code || error?.code || error?.name || 'unknown').slice(0, 60);
    const networkFailure = message.toLowerCase().includes('fetch failed') || message.toLowerCase().includes('timeout') || causeCode.toLowerCase().includes('timeout');
    return fail(networkFailure
      ? `${externalStage} connection failed (${causeCode}). No catalog data was changed; retry after checking CJ API reachability.`
      : message.slice(0, 240), 502);
  }
}
