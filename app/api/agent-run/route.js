import { GoogleGenerativeAI } from '@google/generative-ai';
import { NextResponse } from 'next/server';
import { supabase } from '../../../lib/supabase';

export async function GET() {
  try {
    const key = process.env.GEMINI_API_KEY;
    if (!key) return NextResponse.json({ ok: false });
    const gen = new GoogleGenerativeAI(key);
    const model = gen.getGenerativeModel({ model: 'gemini-2.5-flash' });
    const p = 'Return ONLY JSON array of 2 products with keys: title, description, category, supplier_price (30-80).';
    const res = await model.generateContent(p);
    const clean = res.response.text().replace(/```json|```/g, '').trim();
    const items = JSON.parse(clean);

    for (const x of items) {
      const base = Number(x.supplier_price || 35);
      const sell = Number((base * 1.45).toFixed(2));
      await supabase.from('products').insert([{
        title: x.title,
        description: x.description,
        category: x.category || 'Tech Gadgets',
        supplier_price: base,
        selling_price: sell,
        image_url: 'https://picsum.photos' + Math.floor(Math.random() * 999) + '/600/600'
      }]);
    }
    await supabase.from('agent_logs').insert([{
      agent_name: '6-Agent $20K+ Workforce',
      action_summary: 'Added 2 high-margin items toward $20,000+ monthly floor.'
    }]);
    return NextResponse.json({ success: true });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
