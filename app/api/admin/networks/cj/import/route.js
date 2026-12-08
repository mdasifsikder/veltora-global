import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createDecipheriv } from 'node:crypto';
import { adminCookieName, verifyAdminSession, adminDb } from '../../../../../../lib/server-admin';
import { syncAffiliateNetworkConnection } from '../../../../../../lib/server-affiliate-network';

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
  if (!verifyAdminSession(token)) return { response: fail('Unauthorized', 401) };
  try { return { db: adminDb() }; }
  catch { return { response: fail('Admin database is unavailable.', 503) }; }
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
      .select('id,network_key').eq('network_key', 'cj').single();
    if (accountError || !account) return fail('CJ Affiliate account record was not found.', 404);

    const { data: saved, error: savedError } = await db.from('affiliate_network_credentials')
      .select('encrypted_payload,connection_status').eq('network_account_id', account.id).single();
    if (savedError || !saved?.encrypted_payload) return fail('Save CJ API credentials in Secure API / Feed Setup first.', 409);
    if (saved.connection_status !== 'connected') return fail('Run the CJ API connection test successfully before importing products.', 409);

    const credentials = decrypt(saved.encrypted_payload);
    const pat = String(credentials.api_token || '').trim();
    const cid = String(credentials.company_id || '').trim();
    const pid = String(credentials.promotional_property_id || '').trim();
    if (!pat || !/^\d+$/.test(cid) || !/^\d+$/.test(pid)) return fail('CJ PAT, numeric CID and PID are required.', 409);
    const accountSync = await syncAffiliateNetworkConnection(db, { networkAccountId: account.id, publisherId: cid });
    if (accountSync.error) return fail('CJ credentials are verified, but Veltora could not synchronize the network account status.', 500);

    // CJ's publisher lookup is the source of truth for joined relationships.
    const lookupUrl = new URL('https://advertiser-lookup.api.cj.com/v2/advertiser-lookup');
    lookupUrl.searchParams.set('requestor-cid', cid);
    lookupUrl.searchParams.set('advertiser-ids', 'joined');
    lookupUrl.searchParams.set('records-per-page', '100');
    lookupUrl.searchParams.set('page-number', '1');
    let advertisers = [];
    let fallbackProductResult = null;
    let lookupFailed = false;
    try {
      const lookupResponse = await fetch(lookupUrl, {
        headers: { Authorization: 'Bearer ' + pat, Accept: 'application/xml' },
        signal: AbortSignal.timeout(20000),
        cache: 'no-store'
      });
      const lookupXml = await lookupResponse.text();
      if (!lookupResponse.ok) throw new Error('CJ Advertiser Lookup returned HTTP ' + lookupResponse.status + '.');
      advertisers = [...lookupXml.matchAll(/<advertiser>([\s\S]*?)<\/advertiser>/gi)].map(match => {
        const block = match[1];
        const categoryBlock = block.match(/<primary-category>([\s\S]*?)<\/primary-category>/i)?.[1] || '';
        return {
          id: xmlText(block, 'advertiser-id'),
          name: xmlText(block, 'advertiser-name'),
          url: xmlText(block, 'program-url'),
          relationship: xmlText(block, 'relationship-status').toLowerCase(),
          accountStatus: xmlText(block, 'account-status').toLowerCase(),
          category: xmlText(categoryBlock, 'child') || xmlText(categoryBlock, 'parent') || 'Other',
          epc: Number((xmlText(block, 'three-month-epc').match(/[-+]?(?:\d+\.?\d*|\.\d+)/) || [0])[0]) || 0
        };
      }).filter(item => item.id && item.relationship === 'joined' && item.accountStatus === 'active');
    } catch {
      lookupFailed = true;
      // Strict fallback: CJ must return an HTTPS linkCode for Veltora's PID.
      // Products without a generated click URL are never imported.
      const feedData = await cjGraphql(pat, `{ productFeeds: productFeeds(companyId: "${cid}") { totalCount count resultList { adId advertiserId advertiserName productCount } } }`);
      const feeds = feedData?.productFeeds?.resultList || [];
      const rankedFeeds = [...feeds].filter(feed => /^\d+$/.test(String(feed.adId || '')) && Number(feed.productCount || 0) > 0)
        .sort((a,b) => Number(b.productCount || 0)-Number(a.productCount || 0));
      const feedById = new Map(feeds.map(feed => [String(feed.advertiserId || ''), feed]));
      const adIds = rankedFeeds.slice(0,100).map(feed => String(feed.adId));
      const scannedFeedCount = adIds.length;
      let scanError = '';
      let verifiedProducts = [];
      if (adIds.length) {
        try {
          const previewData = await cjGraphql(pat, '{ products: products(companyId: "'+cid+'", adIds: ['+adIds.map(id => '"'+id+'"').join(', ')+'], limit: 500) { totalCount count resultList { advertiserId catalogId id title description price { amount currency } linkCode(pid: "'+pid+'") { clickUrl } ... on Shopping { imageLink } } } }');
          verifiedProducts = (previewData?.products?.resultList || []).filter(product => {
            try { return new URL(String(product?.linkCode?.clickUrl || '')).protocol === 'https:'; } catch { return false; }
          }).map(product => ({
            ...product,
            advertiserId: String(product.advertiserId || ''),
            __advertiserName: String(feedById.get(String(product.advertiserId || ''))?.advertiserName || 'CJ advertiser'),
            __category: 'CJ product feed'
          }));
        } catch (error) {
          scanError = String(error?.message || 'CJ product lookup failed').slice(0,160);
        }
      }
      fallbackProductResult = { totalCount: verifiedProducts.length, resultList: verifiedProducts };
      fallbackProductResult.scan = { scannedFeedCount, eligibleFeeds: rankedFeeds.length, scanError };
      const verified = new Map(fallbackProductResult.resultList.map(product => [product.advertiserId, product]));
      advertisers = [...verified.keys()].map(id => ({
        id, name: verified.get(id).__advertiserName, category: 'CJ product feed',
        relationship: 'joined', accountStatus: 'active', epc: 0
      }));
      fallbackProductResult.scan = { scannedFeedCount, eligibleFeeds: rankedFeeds.length, scanError };
    }

    if (!advertisers.length) {
      return NextResponse.json({
        ok: true, imported: 0, skipped: 0, joined_advertisers: 0,
        verification_method: lookupFailed ? 'CJ PID clickUrl verification' : 'CJ joined advertiser lookup',
        scanned_feeds: fallbackProductResult?.scan?.scannedFeedCount || 0,
        eligible_feeds: fallbackProductResult?.scan?.eligibleFeeds || 0,
        scan_error: fallbackProductResult?.scan?.scanError || '',
        message: lookupFailed
          ? 'CJ Product Feed API responded, but no valid HTTPS click URL was returned after checking up to 100 feeds for Veltora PID. This does not prove there are no joined advertisers; no products were imported.'
          : 'CJ API is connected, but no joined and active advertiser programs were returned. No products were imported.'
      });
    }

    // Limit the first live import to a small, reversible batch from joined advertisers only.
    const selected = advertisers.sort((a, b) => b.epc - a.epc).slice(0, 20);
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
    const productData = fallbackProductResult ? null : await cjGraphql(pat, query);
    const productResult = fallbackProductResult || productData?.products;
    if (!productResult || !Array.isArray(productResult.resultList)) {
      return fail('CJ returned an unexpected product response. No products were imported.', 502);
    }

    const advertiserMap = new Map(selected.map(item => [item.id, item]));
    const candidates = productResult.resultList.filter(product => {
      const advertiser = advertiserMap.get(String(product.advertiserId || ''));
      const clickUrl = String(product?.linkCode?.clickUrl || '');
      let validUrl = false;
      try { validUrl = new URL(clickUrl).protocol === 'https:'; } catch {}
      const price = Number(product?.price?.amount);
      return advertiser && product.id && product.title?.trim() && validUrl && Number.isFinite(price) && price > 0;
    }).slice(0, 25);

    let imported = 0;
    let published = 0;
    let withImages = 0;
    let skipped = Math.max(0, productResult.resultList.length - candidates.length);
    const importedTitles = [];
    for (const product of candidates) {
      const advertiser = advertiserMap.get(String(product.advertiserId));
      const clickUrl = String(product.linkCode.clickUrl);
      const imageCandidate = String(product.imageLink || '');
      let imageUrl = '';
      try { if (new URL(imageCandidate).protocol === 'https:') imageUrl = imageCandidate; } catch {}
      const description = String(product.description || '').trim().slice(0, 5000);
      let merchantUrl = '';
      try {
        const decoded = new URL(clickUrl).searchParams.get('url') || '';
        if (decoded && new URL(decoded).protocol === 'https:') merchantUrl = decoded;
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
        is_published: Boolean(imageUrl && description.length >= 80 && advertiser.epc > 0),
        link_verified_at: new Date().toISOString(),
        network_product_id: String(product.id),
        network_advertiser_id: String(product.advertiserId),
        network_catalog_id: String(product.catalogId || ''),
        currency: String(product.price.currency || 'USD').toUpperCase(),
        disclosure: 'As an affiliate, Veltora Global may earn a commission from qualifying purchases.'
      };
      const { data: insertedRows, error: insertError } = await db.from('products').upsert(payload, {
        onConflict: 'affiliate_network,network_advertiser_id,network_product_id',
        ignoreDuplicates: true
      }).select('id');
      if (insertError) throw new Error('Product import stopped safely: ' + insertError.message);
      if (insertedRows?.length) {
        imported += 1;
        if (payload.image_url) withImages += 1;
        if (payload.is_published) published += 1;
        importedTitles.push(payload.title);
      } else {
        skipped += 1;
      }
    }

    return NextResponse.json({
      ok: true,
      joined_advertisers: advertisers.length,
      advertisers_checked: selected.length,
      verification_method: lookupFailed ? 'CJ PID clickUrl verification' : 'CJ joined advertiser lookup',
      products_returned: productResult.resultList.length,
      scanned_feeds: fallbackProductResult?.scan?.scannedFeedCount || 0,
      eligible_feeds: fallbackProductResult?.scan?.eligibleFeeds || 0,
      imported,
      skipped,
      published,
      with_images: withImages,
      sample_titles: importedTitles.slice(0, 10),
      message: 'Only products returned for joined, active CJ advertiser relationships with HTTPS CJ-generated click URLs and valid prices were imported. Products with HTTPS image, substantial description and positive CJ 3-month EPC are published automatically; incomplete or weak-data products remain drafts. Commission rates are never invented.'
    });
  } catch (error) {
    const message = String(error?.message || 'CJ product import failed.');
    return fail(message.includes('fetch failed') || message.toLowerCase().includes('timeout')
      ? 'CJ service could not be reached. No products were imported.'
      : message.slice(0, 260), 502);
  }
}
