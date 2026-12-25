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
    const lookupResult = await fetchAllJoinedCjAdvertisers({ pat, cid });
    advertisers = lookupResult.advertisers;
    if (lookupResult.truncated) {
      return NextResponse.json({
        ok: false, imported: 0, skipped: 0, joined_advertisers: advertisers.length,
        verification_method: 'CJ joined advertiser lookup',
        message: 'CJ advertiser lookup exceeded the safe pagination cap. Import paused rather than silently omitting joined programmes.'
      }, { status: 502 });
    }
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
