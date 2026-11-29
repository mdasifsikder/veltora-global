import { NextResponse } from 'next/server';
import { supabase } from '../../../lib/supabase';
export async function POST(req) {
  try {
    const { product, customer } = await req.json();
    const paid = Number(product.selling_price || 0);
    const cost = Number(product.supplier_price || (paid * 0.7).toFixed(2));
    const profit = Number((paid - cost).toFixed(2));
    await supabase.from('customers_leads').upsert({
      name: customer.name, email: customer.email,
      country: customer.country, total_spent: paid
    }, { onConflict: 'email' });
    await supabase.from('orders').insert([{
      customer_name: customer.name, customer_email: customer.email,
      shipping_address: `${customer.address}, ${customer.country}`,
      total_paid: paid, supplier_cost: cost, net_profit: profit
    }]);
    return NextResponse.json({ success: true });
  } catch { return NextResponse.json({ success: false }, { status: 500 }); }
}
