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

export async function GET() {
  try {
    let items = [];
    const key = process.env.GEMINI_API_KEY;
    if (key) {
      const gen = new GoogleGenerativeAI(key);
      const model = gen.getGenerativeModel({ model: 'gemini-2.5-flash' });
      const p = 'Return ONLY a JSON array of 4 unique trending global dropshipping or affiliate products with keys: title, description, category (must be one of: Fashion & Shirts, Tech Gadgets, Watches & Luxury, Home & Lifestyle, Software & AI), supplier_price (number 15-70), affiliate_url (empty string "" if this is a direct dropshipping product; otherwise a real partner product URL). No markdown.';
      const res = await model.generateContent(p);
      const clean = res.response.text().replace(/\`\`\`json|\`\`\`/g, '').trim();
      const parsed = JSON.parse(clean);
      const partners = await getActivePartners();
      items = parsed.map((x) => {
        const base = Number(x.supplier_price || 25);
        const raw = {
          title: x.title,
          description: x.description,
          category: x.category || 'Tech Gadgets',
          supplier_price: base,
          selling_price: Number((base * 1.45).toFixed(2)),
          rating: Number((4.5 + Math.random() * 0.5).toFixed(1)),
          review_count: Math.floor(120 + Math.random() * 800),
          image_url: photoFor(x.category)
        };
        return productWithPartner(raw, partners);
      });
    }

    if (items.length > 0) {
      await supabase.from('products').insert(items);
      await supabase.from('agent_logs').insert([{
        agent_name: 'product-discovery',
        products_added: items.length,
        note: `gemini-2.5-flash discovery across ${(await getActivePartners()).length} active partners`
      }]);
    }

    return NextResponse.json({ success: true, added: items.length });
  } catch (e) {
    return NextResponse.json({ success: false, error: e.message }, { status: 500 });
  }
}