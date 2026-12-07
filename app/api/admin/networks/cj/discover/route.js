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
  const match = block.match(new RegExp('<' + tag + '>([\\s\\S]*?)</' + tag + '>'));
  if (!match) return '';
  return match[1].replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'");
}

async function ownerDb() {
  const cookieStore = await cookies();
  const token = cookieStore.get(adminCookieName())?.value;
  if (!verifyAdminSession(token)) return { response: fail('Unauthorized', 401) };
  try { return { db: adminDb() }; }
  catch { return { response: fail('Admin database is unavailable.', 503) }; }
}

export async function POST() {
  let externalStage = 'CJ Advertiser Lookup';
  const { db, response } = await ownerDb();
  if (response) return response;
  try {
    const { data: account, error: accountError } = await db.from('affiliate_network_accounts')
      .select('id,network_key').eq('network_key', 'cj').single();
    if (accountError || !account) return fail('CJ Affiliate account record was not found.', 404);

    const { data: saved, error: savedError } = await db.from('affiliate_network_credentials')
      .select('encrypted_payload,connection_status').eq('network_account_id', account.id).single();
    if (savedError || !saved?.encrypted_payload) return fail('Save CJ API credentials in the secure setup first.', 409);
    if (saved.connection_status !== 'connected') return fail('Run the CJ API connection test successfully before discovery.', 409);

    const credentials = decrypt(saved.encrypted_payload);
    const pat = String(credentials.api_token || '').trim();
    const cid = String(credentials.company_id || '').trim();
    if (!pat || !/^\d+$/.test(cid)) return fail('CJ PAT and numeric Publisher Company ID are required.', 409);

    const lookupUrl = new URL('https://advertiser-lookup.api.cj.com/v2/advertiser-lookup');
    lookupUrl.searchParams.set('requestor-cid', cid);
    lookupUrl.searchParams.set('advertiser-ids', 'joined');
    lookupUrl.searchParams.set('page-number', '1');
    lookupUrl.searchParams.set('records-per-page', '100');

    const lookupResponse = await fetch(lookupUrl, {
      headers: { Authorization: 'Bearer ' + pat, Accept: 'application/xml' },
      signal: AbortSignal.timeout(20000),
      cache: 'no-store'
    });
    const xml = await lookupResponse.text();
    if (!lookupResponse.ok) return fail('CJ Advertiser Lookup returned HTTP ' + lookupResponse.status + '.', 502);

    const totalMatch = xml.match(/<advertisers\b[^>]*total-matched="(\d+)"/i);
    const totalJoined = totalMatch ? Number(totalMatch[1]) : 0;
    const advertisers = [...xml.matchAll(/<advertiser>([\s\S]*?)<\/advertiser>/gi)].map((match) => {
      const block = match[1];
      return {
        advertiser_id: xmlValue(block, 'advertiser-id'),
        name: xmlValue(block, 'advertiser-name'),
        program_url: xmlValue(block, 'program-url'),
        account_status: xmlValue(block, 'account-status'),
        relationship_status: xmlValue(block, 'relationship-status'),
        seven_day_epc: xmlValue(block, 'seven-day-epc'),
        three_month_epc: xmlValue(block, 'three-month-epc'),
        category: [...block.matchAll(/<child>([\s\S]*?)<\/child>/gi)].map(x => x[1].replace(/&amp;/g, '&'))
      };
    }).filter(item => /^\d+$/.test(item.advertiser_id) && item.relationship_status.toLowerCase() === 'joined');

    let feeds = [];
    if (advertisers.length) {
      externalStage = 'CJ Product Feed';
      const partnerIds = advertisers.map(item => item.advertiser_id).slice(0, 100);
      const idsLiteral = partnerIds.map(id => '"' + id + '"').join(', ');
      const query = `{ productFeeds: productFeeds(companyId: "${cid}", partnerIds: [${idsLiteral}]) { totalCount count resultList { adId feedName advertiserId productCount advertiserCountry lastUpdated advertiserName language currency sourceFeedType } } }`;
      const feedResponse = await fetch('https://ads.api.cj.com/query', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + pat, 'Content-Type': 'application/graphql', Accept: 'application/json' },
        body: query,
        signal: AbortSignal.timeout(20000),
        cache: 'no-store'
      });
      const payload = await feedResponse.json().catch(() => ({}));
      if (!feedResponse.ok || payload.errors?.length || !payload.data?.productFeeds) {
        return fail('Joined advertisers were verified, but CJ Product Feed lookup failed. No products were imported.', 502);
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
    }

    const joinedIds = new Set(advertisers.map(item => item.advertiser_id));
    const joinedFeeds = feeds.filter(feed => joinedIds.has(feed.advertiser_id));
    return NextResponse.json({
      ok: true,
      relationship_filter: 'joined',
      joined_advertiser_count: totalJoined,
      returned_joined_advertisers: advertisers.length,
      advertiser_page_size: 100,
      feed_count_for_joined_advertisers: joinedFeeds.length,
      joined_product_count_reported: joinedFeeds.reduce((sum, feed) => sum + feed.product_count, 0),
      advertisers,
      feeds: joinedFeeds.slice(0, 100),
      note: 'Only CJ relationships marked joined are included. This is discovery only; no product records or public listings were created.'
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
