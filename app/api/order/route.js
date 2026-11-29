import { NextResponse } from 'next/server';
import { supabase } from '../../../lib/supabase';
export async function POST(req) {
  try {
    const body = await req.json();
    const paid = Number(body.product?.selling_price || 0);
    const cost = Number(body.product?.supplier_price || (paid * 0.7).toFixed(2));
    const profit = Number((paid - cost).toFixed(2));
    await supabase.from('customers_leads').upsert({
      name: body.customer.name, email: body.customer.email,
      country: body.customer.country, total_spent: paid
    }, { onConflict: 'email' });
    await supabase.from('orders').insert([{
      customer_name: body.customer.name, customer_email: body.customer.email,
      shipping_address: `${body.customer.address}, ${body.customer.country}`,
      total_paid: paid, supplier_cost: cost, net_profit: profit
    }]);
    return NextResponse.json({ success: true });
  } catch (e) {
    return NextResponse.json({ success: false }, { status: 500 });
  }
}
