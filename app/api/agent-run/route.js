import { GoogleGenerativeAI } from '@google/generative-ai';
import { NextResponse } from 'next/server';
import { supabase } from '../../../lib/supabase';

const getRealImage = (title, category) => {
  const query = encodeURIComponent(`${title} ${category} product`);
  return `https://pollinations.ai{query}?width=600&height=600&nologo=true`;
};

const POOL = [
  {
    title: 'AeroPulse Bone Conduction Sport Headphones',
    description: 'Open-ear waterproof wireless headset for running and gym.',
    category: 'Tech Gadgets',
    supplier_price: 26,
    selling_price: 44.99,
    image_url: getRealImage('wireless sport headphones', 'tech')
  },
  {
    title: 'Nordic Minimalist Automatic Mechanical Watch',
    description: 'Sapphire glass, stainless steel luxury waterproof watch.',
    category: 'Watches & Luxury',
    supplier_price: 42,
    selling_price: 74.99,
    image_url: getRealImage('luxury mechanical wristwatch', 'watch')
  }
];
export async function GET() {
  let items = [];
  try {
    const key = process.env.GEMINI_API_KEY;
    if (key) {
      const gen = new GoogleGenerativeAI(key);
      const model = gen.getGenerativeModel({ model: 'gemini-1.5-flash' });
      const p = 'Return ONLY JSON array of 4 viral ecommerce products with title, description, category (Fashion & Shirts, Tech Gadgets, Watches & Luxury, Home, or Software & AI), supplier_price (number). No markdown.';
      const res = await model.generateContent(p);
      const clean = res.response.text().replace(/```json|```/g, '').trim();
      const parsed = JSON.parse(clean);
      items = parsed.map((x) => {
        const base = Number(x.supplier_price || 20);
        const cat = x.category || 'Tech Gadgets';
        return {
          title: x.title,
          description: x.description,
          category: cat,
          supplier_price: base,
          selling_price: Number((base * 1.45).toFixed(2)),
          image_url: getRealImage(x.title, cat)
        };
      });
    }
  } catch {
    items = POOL;
  }

  if (!items.length) items = POOL;

  await supabase.from('products').delete().eq('image_url', 'https://pexels.com');

  for (const item of items) {
    await supabase.from('products').insert([item]);
  }

  await supabase.from('agent_logs').insert([{
    agent_name: '6-Agent Autonomous Engine',
    action_summary: `Published ${items.length} viral products with real images`
  }]);

  return NextResponse.json({ success: true, count: items.length });
    }
