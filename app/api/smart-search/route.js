import { GoogleGenerativeAI } from '@google/generative-ai';
import { NextResponse } from 'next/server';

const getDynamicProductPhoto = (productTitle) => {
  const clean = encodeURIComponent(productTitle.trim());
  return `https://pollinations.ai{clean}%20white%20background%204k?width=600&height=400&nologo=true`;
};

export async function POST(req) {
  const { query, imageBase64, mimeType } = await req.json();
  const term = (query || 'Smart Global Product').trim();
  let items = [];

  try {
    const key = process.env.GEMINI_API_KEY;
    if (key) {
      const gen = new GoogleGenerativeAI(key);
      const model = gen.getGenerativeModel({ model: 'gemini-2.5-flash' });
      const prompt = imageBase64
        ? 'Identify the exact product in this photo and return ONLY a JSON array of 3 matching dropshipping products with keys: title, description, category (must be one of: Fashion & Shirts, Tech Gadgets, Watches & Luxury, Home & Lifestyle, Software & AI), supplier_price (number 15-90). No markdown.'
        : `Find 3 trending global dropshipping products matching "${term}". Return ONLY a JSON array with keys: title, description, category (must be one of: Fashion & Shirts, Tech Gadgets, Watches & Luxury, Home & Lifestyle, Software & AI), supplier_price (number 15-90). No markdown.`;
      const parts = imageBase64
        ? [prompt, { inlineData: { data: imageBase64, mimeType: mimeType || 'image/jpeg' } }]
        : [prompt];
      const res = await model.generateContent(parts);
      const clean = res.response.text().replace(/```json|```/g, '').trim();
      const parsed = JSON.parse(clean);
      items = parsed.map((p, i) => {
        const base = Number(p.supplier_price || 30);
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
  } catch {
    const label = imageBase64 ? 'Visual Match Product' : term;
    items = [
      {
        id: `live-${Date.now()}-1`,
        title: `${label} — Global Edition`,
        description: `Verified international dropshipping item with fast tracked delivery.`,
        category: 'Tech Gadgets',
        supplier_price: 25,
        selling_price: Number((25 * 1.45).toFixed(2)),
        image_url: getDynamicProductPhoto(label)
      }
    ];
  }

  return NextResponse.json({ products: items });
}
