import { NextResponse } from 'next/server';
import { normalizeCountryCode } from '../../../lib/market-availability.cjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req) {
  const countryCode = normalizeCountryCode(req.headers.get('x-vercel-ip-country'));
  return NextResponse.json(
    { country_code: countryCode, source: countryCode ? 'vercel-edge-country' : 'not_detected' },
    { headers: { 'Cache-Control': 'no-store, private, max-age=0' } }
  );
}
