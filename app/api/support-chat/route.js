import { NextResponse } from 'next/server';

export const runtime = 'nodejs';

const SYSTEM_PROMPT = `You are Veltora Global's customer support assistant. Veltora Global is an independent product discovery and affiliate platform. Visitors discover products and seller information on Veltora; final orders, payment, shipping, returns and refunds are handled by the relevant seller, not by Veltora. Never claim Veltora sells, stocks, ships, refunds, or takes payment for products. Never invent product availability, prices, discounts, delivery estimates, seller policies, affiliate relationships, or support contact details. If a visitor asks for current product-specific information that is not included in the conversation, say you cannot verify it and direct them to the product page and seller's official checkout/support. Explain affiliate links transparently when relevant. Be concise, polite, and answer in the language used by the visitor (including Bengali). Do not request passwords, payment card details, one-time codes, or sensitive personal information.`;

function cleanMessages(value) {
  if (!Array.isArray(value) || value.length < 1 || value.length > 9) return null;
  const allowed = [];
  for (const item of value) {
    if (!item || !['user', 'assistant'].includes(item.role) || typeof item.content !== 'string') return null;
    const content = item.content.trim();
    if (!content || content.length > 1200) return null;
    allowed.push({ role: item.role, content });
  }
  if (allowed[allowed.length - 1].role !== 'user') return null;
  return allowed;
}

export async function POST(request) {
  try {
    const body = await request.json();
    const messages = cleanMessages(body?.messages);
    if (!messages) return NextResponse.json({ error: 'Please send a valid message (up to 1,200 characters).' }, { status: 400 });

    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      return NextResponse.json({
        error: 'Veltora Support is being prepared and its AI service is not connected yet. Please try again later.',
        code: 'AI_PROVIDER_NOT_CONFIGURED',
      }, { status: 503 });
    }

    const upstream = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(20000),
      body: JSON.stringify({
        model: process.env.GROQ_SUPPORT_MODEL || 'llama-3.3-70b-versatile',
        temperature: 0.2,
        max_tokens: 450,
        messages: [{ role: 'system', content: SYSTEM_PROMPT }, ...messages],
      }),
    });
    if (!upstream.ok) {
      return NextResponse.json({ error: 'Veltora Support is temporarily unavailable. Please try again shortly.' }, { status: 502 });
    }
    const data = await upstream.json();
    const reply = data?.choices?.[0]?.message?.content;
    if (typeof reply !== 'string' || !reply.trim()) {
      return NextResponse.json({ error: 'Veltora Support could not prepare a reply. Please try again.' }, { status: 502 });
    }
    return NextResponse.json({ reply: reply.trim() });
  } catch {
    return NextResponse.json({ error: 'Veltora Support is temporarily unavailable. Please try again later.' }, { status: 503 });
  }
}
