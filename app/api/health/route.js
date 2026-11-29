import { NextResponse } from 'next/server';
import { supabase } from '../../../lib/supabase';
import fs from 'fs';

export async function GET() {
  const files = {
    home_page: fs.existsSync('app/page.js'),
    admin_page: fs.existsSync('app/admin/page.js'),
    order_api: fs.existsSync('app/api/order/route.js'),
    chat_api: fs.existsSync('app/api/chat/route.js'),
    search_api: fs.existsSync('app/api/smart-search/route.js'),
    agent_script: fs.existsSync('agents/run_agents.py')
  };

  const env = {
    has_supabase_url: !!process.env.NEXT_PUBLIC_SUPABASE_URL,
    has_supabase_key: !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    has_gemini_key: !!process.env.GEMINI_API_KEY
  };

  let db_status = 'Unknown';
  let counts = { products: 0, orders: 0, leads: 0 };
  try {
    const p = await supabase.from('products').select('id', { count: 'exact' });
    const o = await supabase.from('orders').select('id', { count: 'exact' });
    const l = await supabase.from('customers_leads').select('id', { count: 'exact' });
    if (p.error) db_status = 'Error: ' + p.error.message;
    else {
      db_status = 'Connected OK';
      counts = { products: p.count || 0, orders: o.count || 0, leads: l.count || 0 };
    }
  } catch (e) {
    db_status = 'Exception: ' + e.message;
  }

  return NextResponse.json({
    system: 'Veltora Global Diagnostic',
    files,
    env,
    db_status,
    counts
  });
}
