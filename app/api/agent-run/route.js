import { GoogleGenerativeAI } from '@google/generative-ai';
import { NextResponse } from 'next/server';
import { supabase } from '../../../lib/supabase';

const PHOTOS = [
  'https://pexels.com',
  'https://pexels.com',
  'https://pexels.com',
  'https://pexels.com',
  'https://pexels.com'
];

export async function GET() {
  try {
    const key = process.env.GEMINI_API_KEY;
    if (!key) return NextResponse.json({ ok: false }, { status: 500 });
    const gen = new GoogleGenerativeAI(key);
    const model = gen.getGenerativeModel({ model: 'gemini-3.8-flash' });
    const p = 'Return ONLY JSON array of 2 viral products with keys: title, description, category, supplier_price (30-80), marketing_hook.';
    const res = await model.generateContent(p);
    const clean = res.response.text().replace(/```json|```/g, '').trim();
    const items = JSON.parse(clean);

    for (const x of items) {
      const base = Number(x.supplier_price || 35);
      const sell = Number((base * 1.45).toFixed(2));
      const pic = PHOTOS[Math.floor(Math.random() * PHOTOS.length)];
      await supabase.from('products').insert([{
        title: x.title,
        description: x.description,
        category: x.category || 'Tech Gadgets',
        supplier_price: base,
        selling_price: sell,
        image_url: pic
      }]);
      await supabase.from('agent_logs').insert([{
        agent_name: 'Marketing & Growth AI Agent',
        action_summary: `Product: ${x.title} ($${sell}) | Ad Hook: ${x.marketing_hook || 'Shop Global Trending Deals!'}`
      }]);
    }
    return NextResponse.json({ success: true });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
