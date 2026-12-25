import { NextResponse } from 'next/server';
import { decryptAffiliateCredentials } from '../../../../../../lib/server-affiliate-credentials';
import { cookies } from 'next/headers';
import { adminCookieName, verifyAdminSession, adminDb } from '../../../../../../lib/server-admin';
import { syncAffiliateNetworkConnection } from '../../../../../../lib/server-affiliate-network';
import { verifyCjPromotionalProperty } from '../../../../../../lib/cj-promotional-property.cjs';
import safeUrl from '../../../../../../lib/safe-public-url.cjs';
import catalogUpsert from '../../../../../../lib/catalog-upsert.cjs';
const { upsertAffiliateProductDraft } = catalogUpsert;
const { isAcceptableHttpsUrl } = safeUrl;

export const runtime = 'nodejs';
const fail = (message, status = 400) => NextResponse.json({ error: message }, { status });


function xmlText(block, tag) {
  const match = block.match(new RegExp('<' + tag + '>([\\s\\S]*?)</' + tag + '>','i'));
  if (!match) return '';
  return match[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'").trim();
}

async function ownerDb() {
  const cookieStore = await cookies();
  const token = cookieStore.get(adminCookieName())?.value;
  if (!await verifyAdminSession(token)) return { response: fail('Unauthorized', 401) };
  try { return { db: adminDb() }; }
  catch { return { response: fail('Admin database is unavailable.', 503) }; }
}

async function fetchAllJoinedCjAdvertisers({pat,cid,maxPages=20,pageSize=100}){
  const advertisers = [];
  const seen = new Set();
  let pagesFetched = 0;
  let reachedEnd = false;
  for (let page = 1; page <= maxPages; page++) {
    const lookupUrl = new URL('https://advertiser-lookup.api.cj.com/v2/advertiser-lookup');
    lookupUrl.searchParams.set('requestor-cid', String(cid));
    lookupUrl.searchParams.set('advertiser-ids', 'joined');
    lookupUrl.searchParams.set('records-per-page', String(pageSize));
    lookupUrl.searchParams.set('page-number', String(page));
    const response = await fetch(lookupUrl, {
      headers: { Authorization: 'Bearer ' + pat, Accept: 'application/xml' },
      signal: AbortSignal.timeout(20000), cache: 'no-store'
    });
    const xml = await response.text();
    if (!response.ok) throw new Error('CJ Advertiser Lookup returned HTTP ' + response.status + ' on page ' + page + '.');
    const rows = [...xml.matchAll(/<advertiser>([\\s\\S]*?)<\\/advertiser>/gi)].map(match => {
      const block = match[1];
      const categoryBlock = block.match(/<primary-category>([\\s\\S]*?)<\\/primary-category>/i)?.[1] || '';
      return {
        id: xmlText(block, 'advertiser-id'), name: xmlText(block, 'advertiser-name'),
        url: xmlText(block, 'program-url'),
        relationship: xmlText(block, 'relationship-status').toLowerCase(),
        accountStatus: xmlText(block, 'account-status').toLowerCase(),
        category: xmlText(categoryBlock, 'child') || xmlText(categoryBlock, 'parent') || 'Other',
        epc: Number((xmlText(block, 'three-month-epc').match(/[-+]?(?:\\d+\\.?\\d*|\\.\\d+)/) || [0])[0]) || 0
      };
    }).filter(item => item.id && item.relationship === 'joined' && item.accountStatus === 'active');
    pagesFetched++;
    for (const advertiser of rows) {
      if (seen.has(advertiser.id)) continue;
      seen.add(advertiser.id);
      advertisers.push(advertiser);
    }
    if ([...xml.matchAll(/<advertiser>/gi)].length < pageSize) {
      reachedEnd = true;
      break;
    }
  }
  return { advertisers, pagesFetched, truncated: !reachedEnd && pagesFetched === maxPages };
}

async function cjGraphql(pat, query) {
  const response = await fetch('https://ads.api.cj.com/query', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + pat, 'Content-Type': 'application/graphql', Accept: 'application/json' },
    body: query,
    signal: AbortSignal.timeout(25000),
    cache: 'no-store'
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || result?.errors?.length) {
    const message = result?.errors?.[0]?.message || result?.message || 'CJ Product Feed API request failed.';
    throw new Error(String(message).replace(/Bearer\s+\S+/gi, 'Bearer [redacted]').slice(0, 200));
  }
  return result?.data || {};
}

export async function POST() {
  const { db, response } = await ownerDb();
  if (response) return response;
  try {
    const { data: automationRow, error: automationError } = await db.from('site_settings').select('value').eq('key','automation_control').maybeSingle();
    if (automationError) throw automationError;
    if (automationRow?.value?.emergency_stop === true || automationRow?.value?.auto_business_enabled === false) return fail('Automation is paused by the owner control. Resume Auto Business before importing.', 423);
    const { data: account, error: accountError } = await db.from('affiliate_network_accounts')
      .select('id,network_key,status,enabled').eq('network_key', 'cj').single();
    if (accountError || !account) return fail('CJ Affiliate account record was not found.', 404);
    if (account.status !== 'approved' || account.enabled !== true) return fail('CJ network is not approved and enabled in Admin. No products were imported.', 423);

    const { data: saved, error: savedError } = await db.from('affiliate_network_credentials')
      .select('encrypted_payload,connection_status').eq('network_account_id', account.id).single();
    if (savedError || !saved?.encrypted_payload) return fail('Save CJ API credentials in Secure API / Feed Setup first.', 409);
    if (saved.connection_status !== 'connected') return fail('Run the CJ API connection test successfully before importing products.', 409);

    const credentials = await decryptAffiliateCredentials(saved.encrypted_payload, db);
    const pat = String(credentials.api_token || '').trim();
    const cid = String(credentials.company_id || '').trim();
    const pid = String(credentials.promotional_property_id || '').trim();
    if (!pat || !/^\d+$/.test(cid) || !/^\d+$/.test(pid)) return fail('CJ PAT, numeric CID and PID are required.', 409);
    // The manual path must enforce the same publisher/PID identity check as the scheduled worker.
    // A numeric PID or a successful Product Feed API response alone is not proof that it belongs to this publisher.
    const propertyCheck = await verifyCjPromotionalProperty({ publisherId: cid, propertyId: pid, token: pat });
    if (!propertyCheck.ok) return fail(propertyCheck.message, propertyCheck.status === 'verification_failed' ? 502 : 409);

    const accountSync = await syncAffiliateNetworkConnection(db, { networkAccountId: account.id, publisherId: cid });
    if (accountSync.error) return fail('CJ credentials are verified, but Veltora could not synchronize the network account status.', 500);

    // CJ's publisher lookup is the source of truth for joined relationships.
    const lookupUrl = new URL('https://advertiser-lookup.api.cj.com/v2/advertiser-lookup');
    lookupUrl.searchParams.set('requestor-cid', cid);
    lookupUrl.searchParams.set('advertiser-ids', 'joined');
    lookupUrl.searchParams.set('records-per-page', '100');
    lookupUrl.searchParams.set('page-number', '1');
    let advertisers = [];
    try {
      const lookupResult = await fetchAllJoinedCjAdvertisers({ pat, cid });
      advertisers = lookupResult.advertisers;
      if (lookupResult.truncated) throw new Error('CJ advertiser lookup exceeded the safe pagination cap; import paused rather than silently omitting joined programmes.');
    } catch (lookupError) {
      // Feed availability and PID click URLs do not establish an accepted,
      // active advertiser relationship. Keep feed candidates research-only.
      const feedData = await cjGraphql(pat, `{ productFeeds: productFeeds(companyId: "${cid}") { totalCount count resultList { adId productCount } } }`);
      const feeds = feedData?.productFeeds?.resultList || [];
      const eligibleFeeds = feeds.filter(feed => /^\d+$/.test(String(feed.adId || '')) && Number(feed.productCount || 0) > 0);
      return NextResponse.json({
        ok: true, imported: 0, skipped: 0, joined_advertisers: 0,
        verification_method: 'CJ feed availability only; relationship unverified',
        scanned_feeds: Math.min(eligibleFeeds.length, 100),
        eligible_feeds: eligibleFeeds.length,
        message: 'CJ Advertiser Lookup failed. Product feed availability does not prove that Veltora has an accepted, active advertiser relationship. No products were imported. Retry after CJ relationship status can be verified.'
      });
    }

    if (!advertisers.length) {
      return NextResponse.json({
        ok: true, imported: 0, skipped: 0, joined_advertisers: 0,
        verification_method: 'CJ joined advertiser lookup',
        message: 'CJ API is connected, but no joined and active advertiser programs were returned. No products were imported.'
      });
    }

    // Limit the first live import to a small, reversible batch from joined advertisers only.
    const selected = advertisers.sort((a, b) => b.epc - a.epc).slice(0, 100);
    const partnerIds = selected.map(item => '"' + item.id.replace(/[^0-9]/g, '') + '"').join(', ');
    const query = `{
      products: products(companyId: "${cid}", partnerIds: [${partnerIds}], limit: 100) {
        totalCount
        count
        resultList {
          advertiserId
          catalogId
          id
          title
          description
          price { amount currency }
          linkCode(pid: "${pid}") { clickUrl }
          ... on Shopping { imageLink }
        }
      }
    }`;
    const productData = await cjGraphql(pat, query);
    const productResult = productData?.products;
    if (!productResult || !Array.isArray(productResult.resultList)) {
      return fail('CJ returned an unexpected product response. No products were imported.', 502);
    }

    const advertiserMap = new Map(selected.map(item => [item.id, item]));
    const candidates = productResult.resultList.filter(product => {
      const advertiser = advertiserMap.get(String(product.advertiserId || ''));
      const clickUrl = String(product?.linkCode?.clickUrl || '');
      let validUrl = false;
      validUrl = isAcceptableHttpsUrl(clickUrl);
      const price = Number(product?.price?.amount);
      return advertiser && product.id && product.title?.trim() && validUrl && Number.isFinite(price) && price > 0;
    });

    let imported = 0;
    let refreshed = 0;
    let withImages = 0;
    let skipped = Math.max(0, productResult.resultList.length - candidates.length);
    const importedTitles = [];
    for (const product of candidates) {
      const advertiser = advertiserMap.get(String(product.advertiserId));
      const clickUrl = String(product.linkCode.clickUrl);
      const imageCandidate = String(product.imageLink || '');
      let imageUrl = '';
      if (isAcceptableHttpsUrl(imageCandidate)) imageUrl = imageCandidate;
      const description = String(product.description || '').trim();
      let merchantUrl = '';
      try {
        const decoded = new URL(clickUrl).searchParams.get('url') || '';
        if (isAcceptableHttpsUrl(decoded)) merchantUrl = decoded;
      } catch {}
      const payload = {
        title: String(product.title).trim().slice(0, 500),
        description,
        category: advertiser.category || 'Other',
        supplier_price: Number(product.price.amount),
        selling_price: Number(product.price.amount),
        image_url: imageUrl,
        supplier_url: merchantUrl,
        affiliate_link: clickUrl,
        affiliate_url: clickUrl,
        partner_name: advertiser.name,
        merchant_url: merchantUrl,
        affiliate_network: 'CJ Affiliate',
        commission_rate: null,
        commission_type: 'unknown',
        mode: 'affiliate',
        is_published: false,
        // URL syntax validation alone does not verify the affiliate redirect destination.
        link_verified_at: null,
        network_product_id: String(product.id),
        network_advertiser_id: String(product.advertiserId),
        network_catalog_id: String(product.catalogId || ''),
        currency: String(product.price.currency || 'USD').toUpperCase(),
        disclosure: 'As an affiliate, Veltora Global may earn a commission from qualifying purchases.'
      };
      const write = await upsertAffiliateProductDraft(db, payload);
      if (write.inserted) {
        imported += 1;
        if (payload.image_url) withImages += 1;
        importedTitles.push(payload.title);
      } else {
        refreshed += 1;
        skipped += 1;
      }
    }

    return NextResponse.json({
      ok: true,
      joined_advertisers: advertisers.length,
      advertisers_checked: selected.length,
      verification_method: 'CJ joined advertiser lookup',
      products_returned: productResult.resultList.length,
      imported,
      refreshed,
      skipped,
      published: 0,
      drafts: imported,
      with_images: withImages,
      sample_titles: importedTitles.slice(0, 10),
      message: 'CJ catalog sync completed. New drafts inserted: ' + imported + '; existing records refreshed: ' + refreshed + '. Existing publication state, tracking URL and verification status were preserved. New products remain unpublished pending owner review; the owner reviews and explicitly publishes it. Commission rates are never invented.'
    });
  } catch (error) {
    const message = String(error?.message || 'CJ product import failed.');
    return fail(message.includes('fetch failed') || message.toLowerCase().includes('timeout')
      ? 'CJ service could not be reached. No products were imported.'
      : message.slice(0, 260), 502);
  }
}
