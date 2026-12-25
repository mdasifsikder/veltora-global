import { NextResponse } from 'next/server';
import { adminDb } from '../../../lib/server-admin';
import marketAvailability from '../../../lib/market-availability.cjs';
import safeUrl from '../../../lib/safe-public-url.cjs';
import publicationGate from '../../../lib/product-publication-gate.cjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const { normalizeCountryCode, isCurrentAvailableMarket } = marketAvailability;
const { isAcceptableHttpsUrl } = safeUrl;
const { hasApprovedAdvertiserProgram, resolveVerifiedLinkTimestamp } = publicationGate;

export async function GET(req, { params }) {
  const { id: routeId } = await params;
  const id = String(routeId || '');
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    return NextResponse.json({ error: 'Invalid product.' }, { status: 400 });
  }
  const requestUrl = new URL(req.url);
  const marketCode = normalizeCountryCode(requestUrl.searchParams.get('market')) ||
    normalizeCountryCode(req.headers.get('x-vercel-ip-country'));
  if (!marketCode) {
    return NextResponse.json({ error: 'Choose a shopping country before continuing.' }, { status: 400 });
  }

  try {
    const db = adminDb();
    const { data: market, error: marketError } = await db
      .from('product_market_availability')
      .select('product_id,country_code,availability_status,merchant_destination_url,evidence_url,evidence_type,verified_at,expires_at,currency,checkout_embed_enabled,checkout_url')
      .eq('product_id', id)
      .eq('country_code', marketCode)
      .eq('availability_status', 'available')
      .maybeSingle();
    if (marketError) {
      console.error('[affiliate-click] market availability lookup failed', {
        productId: id,
        marketCode,
        code: marketError.code || 'unknown'
      });
      return NextResponse.json({ error: 'Product availability could not be verified. Please try again.' }, { status: 503 });
    }
    if (!isCurrentAvailableMarket(market)) {
      return NextResponse.json({ error: 'This product does not have current seller-verified availability for your selected country.' }, { status: 404 });
    }

    const { data: product, error } = await db
      .from('products')
      .select('id,title,affiliate_url,link_verified_at,partner_name,affiliate_network,is_published')
      .eq('id', id)
      .eq('is_published', true)
      .maybeSingle();
    if (error) {
      console.error('[affiliate-click] product lookup failed', {
        productId: id,
        code: error.code || 'unknown'
      });
      return NextResponse.json({ error: 'Product details could not be verified. Please try again.' }, { status: 503 });
    }
    if (product) {
      const [{ data: approvedPartners, error: partnerError }, { data: networkAccounts, error: networkError }] = await Promise.all([
        db.from('affiliate_partners').select('name,source_type,network_account_id,active,program_status').eq('active', true).eq('program_status', 'approved'),
        db.from('affiliate_network_accounts').select('id,network_key,status,enabled')
      ]);
      if (partnerError || networkError) return NextResponse.json({ error: 'Advertiser programme approval could not be verified.' }, { status: 503 });
      if (!hasApprovedAdvertiserProgram(approvedPartners, product, networkAccounts)) {
        return NextResponse.json({ error: 'This advertiser programme is not confirmed as active and approved.' }, { status: 404 });
      }
    }
    const trackingUrl = String(product?.affiliate_url || '').trim();
    const verifiedLinkAt = resolveVerifiedLinkTimestamp(product, trackingUrl);
    if (!product || !isAcceptableHttpsUrl(trackingUrl) ||
        !verifiedLinkAt ||
        !isAcceptableHttpsUrl(market.merchant_destination_url || '')) {
      return NextResponse.json({ error: 'A current seller-verified product and network-issued tracking link are required.' }, { status: 404 });
    }

    const trackingDestination = new URL(trackingUrl);
    const merchantDestination = new URL(market.merchant_destination_url);
    if (trackingDestination.href === merchantDestination.href) {
      return NextResponse.json({ error: 'The affiliate tracking URL is not configured for this product.' }, { status: 409 });
    }

    try {
      const { error: clickError } = await db.from('affiliate_clicks').insert({
        product_id: product.id,
        product_title: product.title,
        partner_name: product.partner_name || '',
        destination_host: merchantDestination.hostname
      });
      if (clickError) {
        console.error('[affiliate-click] analytics insert failed', {
          productId: product.id,
          code: clickError.code || 'unknown'
        });
      }
    } catch (clickError) {
      console.error('[affiliate-click] analytics insert threw', {
        productId: product.id,
        name: clickError?.name || 'Error'
      });
    }

    // Keep the affiliate network's tracking redirect intact so qualifying sales
    // can be attributed. The merchant URL above is evidence/logging only.
    return NextResponse.redirect(trackingDestination.toString(), 302);
  } catch {
    return NextResponse.json({ error: 'Product availability could not be verified. Please try again.' }, { status: 503 });
  }
}
