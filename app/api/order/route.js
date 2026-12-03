import { NextResponse } from 'next/server';
import { supabase } from '../../../lib/supabase';

export async function POST(req) {
  try {
    const body = await req.json();
    const paid = Number(body.product?.selling_price || 0);
    const isAffiliate = Boolean(body.product?.affiliate_url);
    const cost = Number(body.product?.supplier_price || (paid / 1.45).toFixed(2));
    const profit = isAffiliate ? Number((paid * 0.45).toFixed(2)) : Number((paid - cost).toFixed(2));

    await supabase.from('customers_leads').upsert({
      name: body.customer.name,
      email: body.customer.email,
      country: body.customer.country,
      total_spent: paid
    }, { onConflict: 'email' });

    const { error } = await supabase.from('orders').insert([{
      customer_name: body.customer.name,
      customer_email: body.customer.email,
      shipping_address: `${body.customer.address}, ${body.customer.country}`,
      product_title: body.product?.title || '',
      payment_method: body.customer.payment || '',
      payment_currency: body.customer.currency || 'USD',
      total_paid: paid,
      supplier_cost: isAffiliate ? 0 : cost,
      net_profit: profit,
      trx_id: body.trxId || '',
      tracking_code: body.trackingCode
    }]);

    if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    return NextResponse.json({
      success: true,
      receipt: {
        code: body.trackingCode,
        total_paid: paid,
        payment_method: body.customer.payment,
        trx_id: body.trxId || ''
      }
    });
  } catch (e) {
    return NextResponse.json({ success: false, error: e.message }, { status: 500 });
  }
}