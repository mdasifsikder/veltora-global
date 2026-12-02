import { GoogleGenerativeAI } from '@google/generative-ai';
import { NextResponse } from 'next/server';

const getDynamicProductPhoto = (productTitle) => {
  const clean = encodeURIComponent(productTitle.trim());
  return `https://pollinations.ai{clean}%20white%20background%204k?width=600&height=400&nologo=true`;
};

export async function POST(req) {
  let body = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  const { query, imageBase64, mimeType } = body;
  const term = (query || 'Trending Global Gadget').trim();
  let items = [];

  try {
    const key = process.env.GEMINI_API_KEY;
    if (key) {
      const gen = new GoogleGenerativeAI(key);
      const model = gen.getGenerativeModel({ model: 'gemini-2.5-flash' });
      const prompt = imageBase64
        ? 'Identify the exact product in this photo and return ONLY a JSON array of 3 matching dropshipping products in English with keys: title, description, category (must be one of: Fashion & Shirts, Tech Gadgets, Watches & Luxury, Home & Lifestyle, Software & AI), supplier_price (number 10-90). No markdown.'
        : `The user searched for "${term}" (translate if not in English). Find 3 best global dropshipping products matching this item. Return ONLY a JSON array in English with keys: title, description, category (must be one of: Fashion & Shirts, Tech Gadgets, Watches & Luxury, Home & Lifestyle, Software & AI), supplier_price (number 10-90). No markdown.`;
      const parts = imageBase64
        ? [prompt, { inlineData: { data: imageBase64, mimeType: mimeType || 'image/jpeg' } }]
        : [prompt];
      const res = await model.generateContent(parts);
      const clean = res.response.text().replace(/```json|```/g, '').trim();
      const parsed = JSON.parse(clean);
      items = parsed.map((p, i) => {
        const base = Number(p.supplier_price || 20);
        return {
          id: `live-${Date.now()}-${i}`,
          title: p.title,
          description: p.description,
          category: p.category || 'Tech Gadgets',
          supplier_price: base,
          selling_price: Number((base * 1.45).toFixed(2)),
          image_url: getDynamicProductPhoto(p.title)
        };
      });
    }
  } catch {}

  if (!items || items.length === 0) {
    const label = imageBase64 ? 'Visual Match Smart Product' : term;
    items = [
      {
        id: `live-${Date.now()}-1`,
        title: `${label} — Executive Global Edition`,
        description: `Premium quality ${label} sourced from verified international suppliers with fast delivery.`,
        category: 'Tech Gadgets',
        supplier_price: 18,
        selling_price: Number((18 * 1.45).toFixed(2)),
        image_url: getDynamicProductPhoto(label)
      },
      {
        id: `live-${Date.now()}-2`,
        title: `${label} — Pro Luxury Series`,
        description: `Bestselling international ${label} with worldwide tracked shipping included.`,
        category: 'Watches & Luxury',
        supplier_price: 26,
        selling_price: Number((26 * 1.45).toFixed(2)),
        image_url: getDynamicProductPhoto(`${label} luxury`)
      }
    ];
  }

  return NextResponse.json({ products: items });
      }
