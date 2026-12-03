import { GoogleGenerativeAI } from '@google/generative-ai';
import { NextResponse } from 'next/server';
import { supabase } from '../../../lib/supabase';
import { getActivePartners, productWithPartner } from '../../../lib/partners';

const SEED_PHOTO = 'https://images.pexels.com/photos/3921817/pexels-photo-3921817.jpeg?auto=compress&cs=tinysrgb&h=650&w=940';

const CATEGORY_PHOTOS = {
  'fashion & shirts': 'https://images.pexels.com/photos/16390576/pexels-photo-16390576.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
  'tech gadgets': 'https://images.pexels.com/photos/3921817/pexels-photo-3921817.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
  'watches & luxury': 'https://images.pexels.com/photos/190819/pexels-photo-190819.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
  'home & lifestyle': 'https://images.pexels.com/photos/8359466/pexels-photo-8359466.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
  'software & ai': 'https://images.pexels.com/photos/34804011/pexels-photo-34804011.jpeg?auto=compress&cs=tinysrgb&h=650&w=940'
};

const photoFor = (category) => CATEGORY_PHOTOS[(category || '').toLowerCase()] || SEED_PHOTO;

export async function POST(req) {
  let body = {};
  try { body = await req.json(); } catch {}

  const { query, imageBase64, mimeType } = body;
  const term = (query || 'Trending Global Gadget').trim();
  let items = [];

  try {
    const key = process.env.GEMINI_API_KEY;
    if (key) {
      const gen = new GoogleGenerativeAI(key);
      const model = gen.getGenerativeModel({ model: 'gemini-2.5-flash' });
      const prompt = imageBase64
        ? 'Identify the exact product in this photo and return ONLY a JSON array of 3 matching global dropshipping or affiliate products in English with keys: title, description, category (must be one of: Fashion & Shirts, Tech Gadgets, Watches & Luxury, Home & Lifestyle, Software & AI), supplier_price (number 10-90), affiliate_url (empty string "" if direct dropshipping; otherwise a real partner product URL). No markdown.'
        : `The user searched for "${term}" (translate if not in English). Find 3 best global dropshipping or affiliate products matching this item. Return ONLY a JSON array in English with keys: title, description, category (must be one of: Fashion & Shirts, Tech Gadgets, Watches & Luxury, Home & Lifestyle, Software & AI), supplier_price (number 10-90), affiliate_url (empty string "" if direct dropshipping; otherwise a real partner product URL). No markdown.`;
      const parts = imageBase64
        ? [prompt, { inlineData: { data: imageBase64, mimeType: mimeType || 'image/jpeg' } }]
        : [prompt];
      const res = await model.generateContent(parts);
      const clean = res.response.text().replace(/\`\`\`json|\`\`\`/g, '').trim();
      const parsed = JSON.parse(clean);
      const partners = await getActivePartners();
      items = parsed.map((p, i) => {
        const base = Number(p.supplier_price || 20);
        const raw = {
          id: `live-${Date.now()}-${i}`,
          title: p.title,
          description: p.description,
          category: p.category || 'Tech Gadgets',
          supplier_price: base,
          selling_price: Number((base * 1.45).toFixed(2)),
          rating: Number((4.5 + Math.random() * 0.5).toFixed(1)),
          review_count: Math.floor(120 + Math.random() * 800),
          image_url: photoFor(p.category)
        };
        return productWithPartner(raw, partners);
      });
    }
  } catch {}

  if (!items || items.length === 0) {
    const { data: dbMatches } = await supabase
      .from('products')
      .select('*')
      .ilike('title', `%${term}%`)
      .limit(6);
    if (dbMatches && dbMatches.length > 0) {
      return NextResponse.json({ products: dbMatches });
    }
    const label = imageBase64 ? 'Visual Match Smart Product' : term;
    items = [
      {
        id: `live-${Date.now()}-1`,
        title: `${label} — Executive Global Edition`,
        description: `Premium quality ${label} sourced from verified international suppliers with fast delivery.`,
        category: 'Tech Gadgets',
        supplier_price: 18,
        selling_price: Number((18 * 1.45).toFixed(2)),
        affiliate_url: '',
        rating: 4.8,
        review_count: 412,
        image_url: SEED_PHOTO
      },
      {
        id: `live-${Date.now()}-2`,
        title: `${label} — Pro Luxury Series`,
        description: `Bestselling international ${label} with worldwide tracked shipping included.`,
        category: 'Watches & Luxury',
        supplier_price: 26,
        selling_price: Number((26 * 1.45).toFixed(2)),
        affiliate_url: '',
        rating: 4.9,
        review_count: 588,
        image_url: CATEGORY_PHOTOS['watches & luxury']
      }
    ];
  }

  return NextResponse.json({ products: items });
}