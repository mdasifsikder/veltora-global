import { NextResponse } from 'next/server';
import { adminDb } from '../../../lib/server-admin';
import marketAvailability from '../../../lib/market-availability.cjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const { normalizeCountryCode, isCurrentAvailableMarket } = marketAvailability;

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
    if (marketError || !isCurrentAvailableMarket(market)) {
      return NextResponse.json({ error: 'This product does not have current seller-verified availability for your selected country.' }, { status: 404 });
    }

    const { data: product, error } = await db
      .from('products')
      .select('id,title,affiliate_url,partner_name,is_published')
      .eq('id', id)
      .eq('is_published', true)
      .maybeSingle();
    if (error || !product || !/^https:\/\//i.test(market.merchant_destination_url || '')) {
      return NextResponse.json({ error: 'Product link is unavailable.' }, { status: 404 });
    }

    try {
      const host = new URL(market.merchant_destination_url).hostname;
      await db.from('affiliate_clicks').insert({
        product_id: product.id,
        product_title: product.title,
        partner_name: product.partner_name || '',
        destination_host: host
      });
    } catch {}

    return NextResponse.redirect(market.merchant_destination_url, 302);
  } catch {
    return NextResponse.json({ error: 'Product availability could not be verified. Please try again.' }, { status: 503 });
  }
}
