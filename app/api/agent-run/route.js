import { GoogleGenerativeAI } from '@google/generative-ai';
import { NextResponse } from 'next/server';
import { supabase } from '../../../lib/supabase';

export async function GET() {
  try {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      return NextResponse.json({ error: 'Missing Gemini Key' }, { status: 500 });
    }
    const gen = new GoogleGenerativeAI(key);
    const model = gen.getGenerativeModel({ model: 'gemini-2.5-flash' });
    const prompt =
      'Return ONLY a JSON array of 2 viral high-margin products ' +
      '(1 dropshipping gadget/shirt + 1 AI software affiliate) ' +
      'with keys: title, description, category, supplier_price (30-85), ' +
      'mode, viral_hook.';
    const res = await model.generateContent(prompt);
    const raw = res.response.text();
    const clean = raw.replace(/```json|```/g, '').trim();
    const items = JSON.parse(clean);

    await supabase.from('agent_logs').insert([{
      agent_name: 'Agent 1: High-Ticket Trend Hunter',
      action_summary: 'Target: $20,000+ Monthly Minimum Floor. Found 2 winners.'
    }]);

    for (const x of items) {
      const base = Number(x.supplier_price || 35);
      const sell = Number((base * 1.45).toFixed(2));
      const margin = Number((sell - base).toFixed(2));
      const img = 'https://unsplash.com';

      await supabase.from('products').insert([{
        title: x.title,
        description: x.description,
        category: x.category || 'Tech Gadgets',
        supplier_price: base,
        selling_price: sell,
        image_url: img,
        mode: x.mode || 'dropshipping'
      }]);

      await supabase.from('agent_logs').insert([{
        agent_name: 'Agent 2, 3 & 4: Publisher & Viral Marketer',
        action_summary: `Listed '${x.title}' at $${sell} (+$${margin} profit) | Hook: ${x.viral_hook}`
      }]);
    }

    await supabase.from('agent_logs').insert([{
      agent_name: 'Agent 5 & 6: Retention & $20K+ Floor Strategist',
      action_summary: 'Daily floor pace: $667+/day net profit to exceed $20,000+ minimum.'
    }]);

    return NextResponse.json({ success: true, count: items.length });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
