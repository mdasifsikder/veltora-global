import { GoogleGenerativeAI } from '@google/generative-ai';
import { NextResponse } from 'next/server';
import { supabase } from '../../../lib/supabase';

export async function POST(req) {
  try {
    const { query, imageBase64, mimeType } = await req.json();
    const key = process.env.GEMINI_API_KEY;
    if (!key) return NextResponse.json({ products: [] });

    const gen = new GoogleGenerativeAI(key);
    const model = gen.getGenerativeModel({ model: 'gemini-3.8-flash' });

    const prompt = imageBase64
      ? 'Identify the exact product in this photo and return ONLY a JSON array of 2 matching global store products with keys: title, description, category, supplier_price (number 20-80).'
      : `Return ONLY a JSON array of 2 global store products matching "${query}" with keys: title, description, category, supplier_price (number 20-80).`;

    const parts = imageBase64
      ? [prompt, { inlineData: { data: imageBase64, mimeType: mimeType || 'image/jpeg' } }]
      : [prompt];

    const res = await model.generateContent(parts);
    const raw = res.response.text();
    const clean = raw.replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(clean);

    const items = parsed.map((p, i) => {
      const base = Number(p.supplier_price || 30);
      const sell = Number((base * 1.40).toFixed(2));
      return {
        id: `ai-${Date.now()}-${i}`,
        title: p.title,
        description: p.description,
        category: p.category || 'Smart Match',
        supplier_price: base,
        selling_price: sell,
        image_url: `https://pollinations.ai{encodeURIComponent(p.title)}?width=600&height=600&nologo=true`
      };
    });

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
  } catch (e) {
    return NextResponse.json({ products: [], error: e.message });
  }
}
