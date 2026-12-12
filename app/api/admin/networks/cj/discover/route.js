import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createDecipheriv } from 'node:crypto';
import { adminCookieName, verifyAdminSession, adminDb } from '../../../../../../lib/server-admin';
import { syncAffiliateNetworkConnection } from '../../../../../../lib/server-affiliate-network';
import { verifyCjPromotionalProperty } from '../../../../../../lib/cj-promotional-property.cjs';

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

    const credentials = decrypt(saved.encrypted_payload);
    const pat = String(credentials.api_token || '').trim();
    const cid = String(credentials.company_id || '').trim();
    const pid = String(credentials.promotional_property_id || '').trim();
    if (!pat || !/^\d+$/.test(cid) || !/^\d+$/.test(pid)) return fail('CJ PAT, numeric Publisher Company ID and Property ID are required.', 409);

    // Re-verify live before discovery so a stale saved error cannot block a valid account.
    const propertyCheck = await verifyCjPromotionalProperty({ publisherId: cid, propertyId: pid, token: pat });
    if (!propertyCheck.ok) {
      const testedAt = new Date().toISOString();
      await db.from('affiliate_network_credentials').update({
        connection_status: 'error', last_tested_at: testedAt, last_error: propertyCheck.message, updated_at: testedAt
      }).eq('network_account_id', account.id);
      return fail(propertyCheck.message, propertyCheck.status === 'verification_failed' ? 502 : 409);
    }

    const connectionQuery = `{ productFeeds: productFeeds(companyId: "${cid}") { totalCount count resultList { adId advertiserId productCount } } }`;
    let connectionResponse;
    let connectionPayload;
    try {
      connectionResponse = await fetch('https://ads.api.cj.com/query', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + pat, 'Content-Type': 'application/graphql', Accept: 'application/json' },
        body: connectionQuery,
        signal: AbortSignal.timeout(15000),
        cache: 'no-store'
      });
      connectionPayload = await connectionResponse.json().catch(() => ({}));
    } catch (connectionError) {
      const testedAt = new Date().toISOString();
      await db.from('affiliate_network_credentials').update({
        connection_status: 'error', last_tested_at: testedAt,
        last_error: 'CJ Product Feed API network request failed: ' + String(connectionError?.name || 'network error').slice(0, 80),
        updated_at: testedAt
      }).eq('network_account_id', account.id);
      return fail('CJ Product Feed API connection test failed. Discovery was not started.', 502);
    }
    const connectionData = connectionPayload?.data?.productFeeds;
    if (!connectionResponse.ok || connectionPayload?.errors?.length || !connectionData || !Array.isArray(connectionData.resultList)) {
      const testedAt = new Date().toISOString();
      const detail = connectionPayload?.errors?.[0]?.message || connectionPayload?.message || 'Unexpected Product Feed API response.';
      const safeMessage = 'CJ Product Feed API connection test failed: ' + String(detail).replace(/Bearer\s+\S+/gi, 'Bearer [redacted]').slice(0, 180);
      await db.from('affiliate_network_credentials').update({
        connection_status: 'error', last_tested_at: testedAt, last_error: safeMessage, updated_at: testedAt
      }).eq('network_account_id', account.id);
      return fail('CJ Product Feed API connection test failed. Discovery was not started.', 502);
    }

    const verifiedAt = new Date().toISOString();
    const { error: connectionSaveError } = await db.from('affiliate_network_credentials').update({
      connection_status: 'connected', last_tested_at: verifiedAt, last_error: '', updated_at: verifiedAt
    }).eq('network_account_id', account.id);
    if (connectionSaveError) return fail('CJ API was verified, but Veltora could not save the connection status. Discovery was not started.', 500);

    const lookupUrl = new URL('https://advertiser-lookup.api.cj.com/v2/advertiser-lookup');
    lookupUrl.searchParams.set('requestor-cid', cid);
    lookupUrl.searchParams.set('advertiser-ids', relationship);
    lookupUrl.searchParams.set('page-number', String(page));
    lookupUrl.searchParams.set('records-per-page', '100');
    let lookupResponse;
    let xml = '';
    let lookupTransportError = null;
    try {
      lookupResponse = await fetch(lookupUrl, {
        headers: { Authorization: 'Bearer ' + pat, Accept: 'application/xml' },
        signal: AbortSignal.timeout(20000),
        cache: 'no-store'
      });
      xml = await lookupResponse.text();
    } catch (error) {
      lookupTransportError = error;
    }

    // CJ's GraphQL Product Feed API is already authenticated by the same PAT.
    // Its linkCode(pid) field returns a publisher click URL only when CJ can
    // generate a valid tracking link for that product/property. Use this as
    // a strict fallback if the separate Advertiser Lookup REST host is unreachable.
    if (lookupTransportError && relationship === 'joined') {
      externalStage = 'CJ Product Feed fallback';
      // Keep fallback state local to this request; never rely on undeclared globals.
      let verifiedProducts = [];
      let productPreviewError = '';
      const feedQuery = `{ productFeeds: productFeeds(companyId: "${cid}") { totalCount count resultList { adId feedName advertiserId productCount advertiserCountry lastUpdated advertiserName language currency sourceFeedType } } }`;
      const feedResponse = await fetch('https://ads.api.cj.com/query', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + pat, 'Content-Type': 'application/graphql', Accept: 'application/json' },
        body: feedQuery,
        signal: AbortSignal.timeout(20000),
        cache: 'no-store'
      });
      const feedPayload = await feedResponse.json().catch(() => ({}));
      if (!feedResponse.ok || feedPayload.errors?.length || !feedPayload.data?.productFeeds) {
        const code = String(lookupTransportError?.cause?.code || lookupTransportError?.code || lookupTransportError?.name || 'unknown');
        return fail('CJ Advertiser Lookup transport failed (' + code + '), and the CJ Product Feed fallback also failed. No catalog data was changed.', 502);
      }
      const feedData = feedPayload.data.productFeeds;
      const accountSync = await syncAffiliateNetworkConnection(db, { networkAccountId: account.id, publisherId: cid });
      if (accountSync.error) return fail('CJ responded successfully, but Veltora could not synchronize the network account status.', 500);
      const allFeeds = (feedData.resultList || []).map(feed => ({
        advertiser_id: String(feed.advertiserId || ''),
        advertiser_name: String(feed.advertiserName || ''),
        feed_id: String(feed.adId || ''),
        feed_name: String(feed.feedName || ''),
        product_count: Number(feed.productCount || 0),
        country: String(feed.advertiserCountry || ''),
        currency: String(feed.currency || ''),
        last_updated: feed.lastUpdated || null
      }));
      // Check up to 100 high-volume feeds in one bounded CJ GraphQL request.
      // This avoids serial serverless requests timing out and surfacing as "Failed to fetch".
      const rankedFeeds = [...allFeeds].filter(feed => /^\d+$/.test(feed.feed_id) && feed.product_count > 0)
        .sort((a,b) => b.product_count-a.product_count);
      const adIds = rankedFeeds.slice(0,100).map(feed => feed.feed_id);
      const scannedFeedCount = adIds.length;
      const feedByAdvertiser = new Map(allFeeds.map(feed => [feed.advertiser_id, feed]));
      let scanError = '';
      if (adIds.length) {
        const productQuery = '{ products: products(companyId: "'+cid+'", adIds: ['+adIds.map(id => '"'+id+'"').join(', ')+'], limit: 500) { totalCount count resultList { advertiserId catalogId id title description price { amount currency } linkCode(pid: "'+pid+'") { clickUrl } } } }';
        try {
          const productResponse = await fetch('https://ads.api.cj.com/query', {
            method: 'POST',
            headers: { Authorization: 'Bearer ' + pat, 'Content-Type': 'application/graphql', Accept: 'application/json' },
            body: productQuery,
            signal: AbortSignal.timeout(30000),
            cache: 'no-store'
          });
          const productPayload = await productResponse.json().catch(() => ({}));
          if (!productResponse.ok || productPayload.errors?.length || !productPayload.data?.products) {
            scanError = 'CJ product lookup failed for the widened 100-feed sample.';
          } else {
            verifiedProducts = (productPayload.data.products.resultList || []).map(item => {
              const clickUrl = String(item?.linkCode?.clickUrl || '');
              let validClickUrl = false;
              try { validClickUrl = new URL(clickUrl).protocol === 'https:'; } catch {}
              return {
                advertiser_id: String(item.advertiserId || ''),
                advertiser_name: feedByAdvertiser.get(String(item.advertiserId || ''))?.advertiser_name || '',
                product_id: String(item.id || ''),
                catalog_id: String(item.catalogId || ''),
                title: String(item.title || ''),
                description: String(item.description || '').slice(0, 600),
                price: String(item.price?.amount || ''),
                currency: String(item.price?.currency || ''),
                click_url: validClickUrl ? clickUrl : ''
              };
            }).filter(item => item.product_id && item.title && item.click_url);
          }
        } catch {
          scanError = 'CJ product lookup timed out for the widened 100-feed sample.';
        }
      }
      if (!verifiedProducts.length) {
        productPreviewError = scanError || ('CJ feed summaries loaded, but no HTTPS PID tracking URL was found in '+scannedFeedCount+' feeds checked (of '+rankedFeeds.length+' eligible feeds). This is not proof that no joined advertisers exist.');
      } else if (scanError) {
        productPreviewError = scanError+' Partial verified results are shown.';
      }
      const verifiedAdvertiserIds = new Set(verifiedProducts.map(item => item.advertiser_id));
      const verifiedAdvertisers = allFeeds.filter(feed => verifiedAdvertiserIds.has(feed.advertiser_id))
        .filter((feed,index,array)=>array.findIndex(item=>item.advertiser_id===feed.advertiser_id)===index)
        .map(feed => ({
          advertiser_id: feed.advertiser_id,
          name: feed.advertiser_name,
          account_status: 'CJ returned an HTTPS tracking URL; advertiser relationship not independently confirmed',
          relationship_status: 'unconfirmed',
          category: ['CJ product feed'],
          three_month_epc: ''
        }));
      return NextResponse.json({
        ok: true,
        relationship_filter: 'joined',
        relationship_status_verified: false,
        verification_method: 'CJ Product Feed linkCode(pid) only; advertiser relationship unconfirmed',
        advertiser_lookup_fallback: true,
        advertiser_lookup_error_code: String(lookupTransportError?.cause?.code || lookupTransportError?.code || lookupTransportError?.name || 'unknown'),
        total_matched: verifiedAdvertisers.length,
        page,
        page_size: 100,
        has_more: false,
        joined_advertiser_count: null,
        returned_advertisers: verifiedAdvertisers.length,
        feed_count: allFeeds.filter(feed => verifiedAdvertiserIds.has(feed.advertiser_id)).length,
        scanned_feed_count: scannedFeedCount,
        eligible_feed_count: rankedFeeds.length,
        reported_product_count: allFeeds.filter(feed => verifiedAdvertiserIds.has(feed.advertiser_id)).reduce((sum,feed)=>sum+feed.product_count,0),
        preview_products_returned: verifiedProducts.length,
        product_preview_error: productPreviewError,
        advertisers: verifiedAdvertisers,
        feeds: allFeeds.filter(feed => verifiedAdvertiserIds.has(feed.advertiser_id)),
        products: verifiedProducts,
        note: 'Fallback mode: CJ returned HTTPS PID tracking URLs for these feed products, but the advertiser relationship could not be independently confirmed because Advertiser Lookup was unreachable. Do not treat these advertisers as joined or import them until the relationship is confirmed.'
      });
    }
    if (lookupTransportError) {
      const code = String(lookupTransportError?.cause?.code || lookupTransportError?.code || lookupTransportError?.name || 'unknown');
      return fail('CJ Advertiser Lookup transport failed (' + code + '). No catalog data was changed.', 502);
    }
    if (!lookupResponse.ok) return fail('CJ Advertiser Lookup returned HTTP ' + lookupResponse.status + '.', 502);
    const accountSync = await syncAffiliateNetworkConnection(db, { networkAccountId: account.id, publisherId: cid });
    if (accountSync.error) return fail('CJ responded successfully, but Veltora could not synchronize the network account status.', 500);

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
      const feedPayload = await feedResponse.json().catch(() => ({}));
      if (!feedResponse.ok || feedPayload.errors?.length || !feedPayload.data?.productFeeds) {
        return fail('CJ returned joined advertisers, but their product feeds could not be loaded. No catalog data was changed.', 502);
      }
      feeds = (feedPayload.data.productFeeds.resultList || []).map(feed => ({
        advertiser_id: String(feed.advertiserId || ''),
        advertiser_name: String(feed.advertiserName || ''),
        feed_id: String(feed.adId || ''),
        feed_name: String(feed.feedName || ''),
        product_count: Number(feed.productCount || 0),
        country: String(feed.advertiserCountry || ''),
        currency: String(feed.currency || ''),
        last_updated: feed.lastUpdated || null
      }));
      const adIds = feeds.map(feed => feed.feed_id).filter(id => /^\d+$/.test(id)).slice(0, 10);
      if (adIds.length) {
        try {
          const productQuery = `{ products: products(companyId: "${cid}", adIds: [${adIds.map(id => '"' + id + '"').join(', ')}], limit: 50) { totalCount count resultList { advertiserId catalogId id title description price { amount currency } linkCode(pid: "${pid}") { clickUrl } } } }`;
          const productResponse = await fetch('https://ads.api.cj.com/query', {
            method: 'POST',
            headers: { Authorization: 'Bearer ' + pat, 'Content-Type': 'application/graphql', Accept: 'application/json' },
            body: productQuery,
            signal: AbortSignal.timeout(25000),
            cache: 'no-store'
          });
          const productPayload = await productResponse.json().catch(() => ({}));
          if (!productResponse.ok || productPayload.errors?.length || !productPayload.data?.products) {
            productPreviewError = 'CJ joined feeds loaded, but product details or PID tracking-link verification could not be loaded.';
          } else {
            const advertiserMap = new Map(advertisers.map(item => [item.advertiser_id, item]));
            products = (productPayload.data.products.resultList || []).map(item => {
              const clickUrl = String(item?.linkCode?.clickUrl || '');
              let clickUrlHttps = false;
              try { clickUrlHttps = new URL(clickUrl).protocol === 'https:'; } catch {}
              return {
                advertiser_id: String(item.advertiserId || ''),
                advertiser_name: advertiserMap.get(String(item.advertiserId || ''))?.name || '',
                product_id: String(item.id || ''),
                catalog_id: String(item.catalogId || ''),
                title: String(item.title || ''),
                description: String(item.description || '').slice(0, 600),
                price: String(item.price?.amount || ''),
                currency: String(item.price?.currency || ''),
                click_url_https: clickUrlHttps
              };
            }).filter(item => item.product_id && item.title && advertiserMap.has(item.advertiser_id));
          }
        } catch {
          productPreviewError = 'CJ joined feeds loaded, but product preview timed out. Retry the scan.';
        }
      } else {
        productPreviewError = 'CJ returned joined advertisers but no feed IDs were available for product preview.';
      }
    }

    const joinedCount = relationship === 'joined' ? totalMatched : null;
    const notJoinedCount = relationship === 'notjoined' ? totalMatched : null;
    return NextResponse.json({
      ok: true,
      relationship_filter: relationship,
      relationship_status_verified: true,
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
