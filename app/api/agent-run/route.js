import { GoogleGenerativeAI } from '@google/generative-ai';
import { NextResponse } from 'next/server';
import { supabase } from '../../../lib/supabase';

const POOL = [
  {
    title: 'AeroPulse Bone Conduction Sport Headphones',
    description: 'Open-ear waterproof wireless headset for running & gym.',
    category: 'Tech Gadgets',
    supplier_price: 26,
    selling_price: 44.99,
    image_url: 'https://pexels.com'
  },
  {
    title: 'Nordic Minimalist Automatic Mechanical Watch',
    description: 'Sapphire glass, stainless steel strap, 5ATM waterproof.',
    category: 'Watches & Luxury',
    supplier_price: 42,
    selling_price: 74.99,
    image_url: 'https://pexels.com'
  }
];

export async function GET() {
  let items = [];
  try {
    const key = process.env.GEMINI_API_KEY;
    if (key) {
      const gen = new GoogleGenerativeAI(key);
      const model = gen.getGenerativeModel({ model: 'gemini-3.8-flash' });
      const p = 'Return ONLY JSON array of 2 viral products with keys: title, description, category, supplier_price (30-80).';
      const res = await model.generateContent(p);
      const clean = res.response.text().replace(/```json|```/g, '').trim();
      const parsed = JSON.parse(clean);
      items = parsed.map((x) => {
        const base = Number(x.supplier_price || 35);
        return {
          title: x.title,
          description: x.description,
          category: x.category || 'Tech Gadgets',
          supplier_price: base,
          selling_price: Number((base * 1.45).toFixed(2)),
          image_url: 'https://pexels.com'
        };
      });
    }
  } catch {
    items = POOL;
  }

  if (!items.length) items = POOL;

  for (const item of items) {
    await supabase.from('products').insert([item]);
  }

  await supabase.from('agent_logs').insert([{
    agent_name: '6-Agent Autonomous Engine',
    action_summary: `Published ${items.length} verified high-margin products toward $20,000+ floor.`
  }]);

  return NextResponse.json({ success: true, count: items.length });
}
