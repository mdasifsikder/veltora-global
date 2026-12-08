import { NextResponse } from 'next/server';
import { supabase } from '../../../lib/supabase';
import marketAvailability from '../../../lib/market-availability.cjs';

export const runtime = 'nodejs';
const { normalizeCountryCode } = marketAvailability;

export async function POST(req) {
  try {
    const body = await req.json().catch(() => ({}));
    if (body.imageBase64) return NextResponse.json({ error: 'Image matching is not enabled yet. Only verified catalog products are shown.' }, { status: 501 });

    const term = String(body.query || '').trim().slice(0, 100);
    if (!term) return NextResponse.json({ products: [] });
    const marketCode = normalizeCountryCode(body.market) || normalizeCountryCode(req.headers.get('x-vercel-ip-country'));
    if (!marketCode) return NextResponse.json({ products: [], market_required: true });

    const safe = term.replace(/[%,()]/g, ' ').trim();
    const { data: marketRows, error: marketError } = await supabase
      .from('product_market_availability')
      .select('product_id,country_code,merchant_destination_url,local_price,currency,delivery_note,verified_at')
      .eq('country_code', marketCode)
      .eq('availability_status', 'available')
      .order('verified_at', { ascending: false })
      .limit(300);
    if (marketError) return NextResponse.json({ error: 'Country availability search is temporarily unavailable.' }, { status: 503 });

    const marketByProduct = new Map((marketRows || []).map(row => [row.product_id, row]));
    const ids = [...marketByProduct.keys()];
    if (!ids.length) return NextResponse.json({ products: [], market_code: marketCode });

    const { data, error } = await supabase
      .from('products')
      .select('id,title,description,category,image_url,partner_name,is_published')
      .eq('is_published', true)
      .in('id', ids)
      .ilike('title', '%' + safe + '%')
      .limit(30);
    if (error) return NextResponse.json({ error: 'Catalog search unavailable.' }, { status: 503 });

    const products = (data || []).map(product => {
      const market = marketByProduct.get(product.id);
      return {
        ...product,
        affiliate_url: market?.merchant_destination_url || '',
        market_code: marketCode,
        market_price: market?.local_price ?? null,
        market_currency: market?.currency || '',
        market_delivery_note: market?.delivery_note || '',
        market_verified_at: market?.verified_at || null
      };
    }).filter(product => /^https:\/\//i.test(product.affiliate_url));
    return NextResponse.json({ products, market_code: marketCode });
  } catch {
    return NextResponse.json({ error: 'Search failed.' }, { status: 500 });
  }
}
