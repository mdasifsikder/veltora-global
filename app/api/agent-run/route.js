import { GoogleGenerativeAI } from '@google/generative-ai';
import { NextResponse } from 'next/server';
import { supabase } from '../../../lib/supabase';

const CATEGORY_PHOTOS = {
  'Tech Gadgets': 'https://unsplash.com',
  'Watches & Luxury': 'https://unsplash.com',
  'Fashion & Shirts': 'https://unsplash.com',
  'Home & Lifestyle': 'https://unsplash.com',
  'Software & AI': 'https://unsplash.com'
};

const getCleanPhoto = (category) => {
  return CATEGORY_PHOTOS[category] || CATEGORY_PHOTOS['Tech Gadgets'];
};

export async function GET() {
  let items = [];
  try {
    const key = process.env.GEMINI_API_KEY;
    if (key) {
      const gen = new GoogleGenerativeAI(key);
      const model = gen.getGenerativeModel({ model: 'gemini-2.5-flash' });
      const p = 'Return ONLY JSON array of 4 unique trending global products with keys: title, description, category (must be one of: Fashion & Shirts, Tech Gadgets, Watches & Luxury, Home & Lifestyle, Software & AI), supplier_price (number 15-60). No markdown.';
      const res = await model.generateContent(p);
      const clean = res.response.text().replace(/```json|```/g, '').trim();
      const parsed = JSON.parse(clean);
      items = parsed.map((x) => {
        const base = Number(x.supplier_price || 25);
        const cat = CATEGORY_PHOTOS[x.category] ? x.category : 'Tech Gadgets';
        return {
          title: x.title,
          description: x.description,
          category: cat,
          supplier_price: base,
          selling_price: Number((base * 1.45).toFixed(2)),
          image_url: getCleanPhoto(cat)
        };
      });
    }
  } catch (e) {
    return NextResponse.json({ success: false, error: e.message }, { status: 500 });
  }

  for (const item of items) {
    await supabase.from('products').insert([item]);
  }

  return NextResponse.json({ success: true, added: items.length });
}
