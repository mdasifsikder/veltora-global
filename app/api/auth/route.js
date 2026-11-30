import { NextResponse } from 'next/server';
export async function POST(req) {
  const { password } = await req.json();
  const secret = process.env.ADMIN_SECRET_PASSWORD || 'veltora2026';
  if (password === secret) return NextResponse.json({ ok: true });
  return NextResponse.json({ ok: false }, { status: 401 });
}
