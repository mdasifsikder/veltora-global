import { NextResponse } from 'next/server';
import {
  adminCookieName,
  adminDb,
  adminLoginKeyHash,
  createAdminSession,
  verifyAdminSession,
  safeEqual
} from '../../../lib/server-admin';

export const runtime = 'nodejs';
const noStore = { 'Cache-Control': 'no-store, private, max-age=0' };

function sameOrigin(req) {
  const origin = req.headers.get('origin');
  if (!origin) return true;
  try {
    return new URL(origin).origin === new URL(req.url).origin;
  } catch {
    return false;
  }
}

function clientAddress(req) {
  return req.headers.get('x-real-ip') ||
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'unknown';
}

function rateLimited(retryAfter = 900) {
  return NextResponse.json(
    { error: 'অনেকবার ভুল চেষ্টা হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।' },
    { status: 429, headers: { ...noStore, 'Retry-After': String(Math.max(1, retryAfter)) } }
  );
}

export async function GET(req) {
  return NextResponse.json(
    { authenticated: await verifyAdminSession(req.cookies.get(adminCookieName())?.value) },
    { headers: noStore }
  );
}

export async function POST(req) {
  let stage = 'origin_check';
  if (!sameOrigin(req)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403, headers: noStore });
  }

  try {
    stage = 'parse_request';
    const body = await req.json();
    const password = body?.password;
    const configured = process.env.ADMIN_SECRET_PASSWORD;
    if (typeof password !== 'string' || password.length < 1 || password.length > 512) {
      return NextResponse.json({ error: 'Invalid credentials.' }, { status: 401, headers: noStore });
    }
    if (!configured) {
      return NextResponse.json({ error: 'Admin password is not configured.' }, { status: 503, headers: noStore });
    }

    stage = 'rate_limit_key';
    const keyHash = adminLoginKeyHash(clientAddress(req));
    stage = 'database_initialization';
    const db = adminDb();
    stage = 'rate_limit_check';
    const gate = await db.rpc('admin_login_gate', { p_key_hash: keyHash, p_action: 'check' });
    if (gate.error) throw new Error('Admin sign-in protection is temporarily unavailable.');
    if (gate.data?.allowed !== true) return rateLimited(gate.data?.retry_after_seconds || 900);

    if (!safeEqual(password, configured)) {
      stage = 'record_failed_attempt';
      const failed = await db.rpc('admin_login_gate', { p_key_hash: keyHash, p_action: 'failure' });
      if (failed.error) throw new Error('Admin sign-in protection is temporarily unavailable.');
      return NextResponse.json({ error: 'Invalid credentials.' }, { status: 401, headers: noStore });
    }

    stage = 'reset_rate_limit';
    const reset = await db.rpc('admin_login_gate', { p_key_hash: keyHash, p_action: 'reset' });
    if (reset.error) throw new Error('Admin sign-in protection is temporarily unavailable.');

    stage = 'create_session';
    const session = await createAdminSession(db);
    const response = NextResponse.json({ ok: true }, { headers: noStore });
    response.cookies.set(adminCookieName(), session.value, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/',
      maxAge: session.maxAge
    });
    return response;
  } catch (error) {
    console.error('[admin-auth] sign-in failed', {
      stage,
      errorName: typeof error?.name === 'string' ? error.name : 'Error'
    });
    return NextResponse.json(
      { error: error.message || 'Authentication unavailable.' },
      { status: 503, headers: noStore }
    );
  }
}

export async function DELETE(req) {
  if (!sameOrigin(req)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403, headers: noStore });
  }
  let db;
  try {
    db = adminDb();
    const activeAdmin = await verifyAdminSession(req.cookies.get(adminCookieName())?.value, db);
    if (!activeAdmin) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: noStore });
    }
    const { error } = await db.from('admin_sessions').update({ revoked_at: new Date().toISOString() }).is('revoked_at', null);
    if (error) throw new Error('Admin session revocation failed.');
  } catch {
    return NextResponse.json({ error: 'Logout could not revoke the server session. Please retry.' }, { status: 503, headers: noStore });
  }
  const response = NextResponse.json({ ok: true }, { headers: noStore });
  response.cookies.set(adminCookieName(), '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: 0
  });
  return response;
}
