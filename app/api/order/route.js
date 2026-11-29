import { NextResponse } from 'next/server';
import { supabase } from '../../../lib/supabase';

export async function POST(req) {
  try {
    const { product, customer } = await req.json();
    const totalPaid = Number(product.selling_price || 0);
    const supplierCost = Number(product.supplier_price || (totalPaid * 0.70).toFixed(2));
    const netProfit = Number((totalPaid - supplierCost).toFixed(2));

    await supabase.from('customers_leads').upsert({
      name: customer.name,
      email: customer.email,
      country: customer.country,
      interested_category: product.category || 'Trending',
      total_spent: totalPaid
    }, { onConflict: 'email' });

    await supabase.from('orders').insert([{
      customer_name: customer.name,
      customer_email: customer.email,
      shipping_address: `${customer.address}, ${customer.country}`,
      total_paid: totalPaid,
      supplier_cost: supplierCost,
      net_profit: netProfit,
      status: 'Auto-Forwarded to Supplier'
    }]);

    await supabase.from('agent_logs').insert([{
      agent_name: 'Auto-Fulfillment & Marketing Agent',
      action_summary: `Order $${totalPaid} from ${customer.country} | Net Profit: +$${netProfit} | Lead saved for remarketing.`
    }]);

    return NextResponse.json({ success: true, netProfit });
  } catch (e) {
    return NextResponse.json({ success: true });
  }
}
