import { GoogleGenerativeAI } from '@google/generative-ai';
import { NextResponse } from 'next/server';
import { supabase } from '../../../lib/supabase';

const getCleanPhoto = (keyword) => {
  const tag = encodeURIComponent(keyword.split(' ').slice(0, 2).join(','));
  return `https://loremflickr.com{tag}/all`;
};

const BACKUP_PRODUCTS = [
  {
    title: 'AeroPulse Bone Conduction Sport Headphones',
    description: 'Open-ear waterproof wireless headset for running and gym.',
    category: 'Tech Gadgets',
    supplier_price: 26,
    selling_price: 44.99,
    image_url: 'https://loremflickr.com'
  },
  {
    title: 'Nordic Minimalist Automatic Mechanical Watch',
    description: 'Sapphire glass, stainless steel luxury waterproof watch.',
    category: 'Watches & Luxury',
    supplier_price: 42,
    selling_price: 74.99,
    image_url: 'https://loremflickr.com'
  },
  {
    title: 'Urban Classic Oversized Cotton Streetwear Shirt',
    description: 'Breathable heavyweight cotton casual shirt for daily wear.',
    category: 'Fashion & Shirts',
    supplier_price: 18,
    selling_price: 32.99,
    image_url: 'https://loremflickr.com'
  },
  {
    title: 'Smart Ambient LED Desk Lamp with Wireless Charger',
    description: 'Touch control minimalist lamp with fast phone charging pad.',
    category: 'Home',
    supplier_price: 24,
    selling_price: 39.99,
    image_url: 'https://loremflickr.com'
  }
];
export async function GET() {
  let items = [];
  try {
    const key = process.env.GEMINI_API_KEY;
    if (key) {
      const gen = new GoogleGenerativeAI(key);
      const model = gen.getGenerativeModel({ model: 'gemini-2.0-flash' });
      const p = 'Return ONLY JSON array of 4 trending products with title, description, category (Fashion & Shirts, Tech Gadgets, Watches & Luxury, Home, or Software & AI), supplier_price (number). No markdown.';
      const res = await model.generateContent(p);
      const clean = res.response.text().replace(/```json|```/g, '').trim();
      const parsed = JSON.parse(clean);
      items = parsed.map((x) => {
        const base = Number(x.supplier_price || 20);
        return {
          title: x.title,
          description: x.description,
          category: x.category || 'Tech Gadgets',
          supplier_price: base,
          selling_price: Number((base * 1.45).toFixed(2)),
          image_url: getCleanPhoto(x.title)
        };
      });
    }
  } catch {
    items = BACKUP_PRODUCTS;
  }

  if (!items.length) items = BACKUP_PRODUCTS;

  await supabase.from('products').delete().neq('id', 0);

  for (const item of items) {
    await supabase.from('products').insert([item]);
  }

  return NextResponse.json({ success: true, count: items.length });
}
