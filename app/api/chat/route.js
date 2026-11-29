import { GoogleGenerativeAI } from '@google/generative-ai';
import { NextResponse } from 'next/server';
export async function POST(req) {
  try {
    const { message } = await req.json();
    const key = process.env.GEMINI_API_KEY;
    if (!key) return NextResponse.json({ reply: "Hi! Ask me anything." });
    const model = new GoogleGenerativeAI(key).getGenerativeModel({ model: 'gemini-2.5-flash' });
    const r = await model.generateContent(`Short 2-sentence reply: ${message}`);
    return NextResponse.json({ reply: r.response.text() });
  } catch { return NextResponse.json({ reply: "Search any item above!" }); }
}
