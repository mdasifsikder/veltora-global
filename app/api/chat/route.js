import { GoogleGenerativeAI } from '@google/generative-ai';
import { NextResponse } from 'next/server';
export async function POST(req) {
  try {
    const { message } = await req.json();
    const key = process.env.GEMINI_API_KEY;
    if (!key) return NextResponse.json({ reply: "Welcome to Veltora Global! How can I help?" });
    const model = new GoogleGenerativeAI(key).getGenerativeModel({ model: 'gemini-2.5-flash' });
    const r = await model.generateContent(`Reply in 2 short sentences for Veltora Global store: ${message}`);
    return NextResponse.json({ reply: r.response.text() });
  } catch {
    return NextResponse.json({ reply: "Ask me about any product or deal!" });
  }
}
