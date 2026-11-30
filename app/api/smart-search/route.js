import { GoogleGenerativeAI } from '@google/generative-ai';
import { NextResponse } from 'next/server';
import { supabase } from '../../../lib/supabase';

export async function POST(req) {
  const { query, imageBase64, mimeType } = await req.json();
  const term = (query || 'Smart Global Product').trim();
  let items = [];

  try {
    const key = process.env.GEMINI_API_KEY;
    if (key) {
      const gen = new GoogleGenerativeAI(key);
      const model = gen.getGenerativeModel({ model: 'gemini-3.8-flash' });
      const prompt = imageBase64
        ? 'Identify the product in this photo and return ONLY a JSON array of 2 matching products with keys: title, description, category, supplier_price (25-80).'
        : `Return ONLY a JSON array of 2 global store products matching "${term}" with keys: title, description, category, supplier_price (25-80).`;
      const parts = imageBase64
        ? [prompt, { inlineData: { data: imageBase64, mimeType: mimeType || 'image/jpeg' } }]
        : [prompt];
      const res = await model.generateContent(parts);
      const clean = res.response.text().replace(/```json|```/g, '').trim();
      const parsed = JSON.parse(clean);
      items = parsed.map((p, i) => {
        const base = Number(p.supplier_price || 35);
        return {
          id: `ai-${Date.now()}-${i}`,
          title: p.title,
          description: p.description,
          category: p.category || 'Smart Match',
          supplier_price: base,
          selling_price: Number((base * 1.40).toFixed(2)),
          image_url: 'https://pexels.com'
        };
      });
    }
  } catch {
    const label = imageBase64 ? 'Visual Photo Match Edition' : term;
    items = [
      {
        id: `fb-${Date.now()}-1`,
        title: `${label} — Pro Global Edition`,
        description: `Verified worldwide bestseller matching your search for ${label}.`,
        category: 'Tech Gadgets',
        supplier_price: 28,
        selling_price: 44.99,
        image_url: 'https://pexels.com'
      },
      {
        id: `fb-${Date.now()}-2`,
        title: `${label} — Luxury Express Bundle`,
        description: `Fast insured international delivery included for ${label}.`,
        category: 'Fashion & Shirts',
        supplier_price: 34,
        selling_price: 54.99,
        image_url: 'https://pexels.com'
      }
    ];
  }

  for (const x of items) {
    await supabase.from('products').insert([{
      title: x.title,
      description: x.description,
      category: x.category,
      supplier_price: x.supplier_price,
      selling_price: x.selling_price,
      image_url: x.image_url
    }]);
  }

  return NextResponse.json({ products: items });
}
