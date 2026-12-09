import { NextResponse } from 'next/server';
import { adminDb } from '../../../lib/server-admin';

export const runtime = 'nodejs';

function response(body, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: {
      'Cache-Control': 'no-store, private, max-age=0',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

export async function POST(req) {
  const origin = req.headers.get('origin');
  try {
    if (!origin || new URL(origin).origin !== new URL(req.url).origin) {
      return response({ error: 'Invalid request origin.' }, 403);
    }
  } catch {
    return response({ error: 'Invalid request origin.' }, 403);
  }
  const contentLength = Number(req.headers.get('content-length') || 0);
  if (contentLength > 2048) return response({ error: 'Request too large.' }, 413);

  try {
    const body = await req.json();
    if (typeof body?.website === 'string' && body.website.trim()) {
      return response({ ok: true, message: 'Thanks. Your request is saved; email updates are not active yet.' });
    }
    const email = typeof body?.email === 'string' ? body.email.trim() : '';
    const consent = body?.consent === true;

    if (!consent) return response({ error: 'Please confirm that you want product updates.' }, 400);
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return response({ error: 'Enter a valid email address.' }, 400);
    }

    const normalized = email.toLowerCase();
    const db = adminDb();
    const { error } = await db.from('marketing_subscribers').upsert({
      email,
      email_normalized: normalized,
      status: 'pending_confirmation',
      consent_given: true,
      consent_at: new Date().toISOString(),
      consent_source: 'product_updates_page',
      consent_version: '2026-12-08',
      updated_at: new Date().toISOString(),
    }, { onConflict: 'email_normalized' });

    if (error) throw new Error('Unable to save signup.');

    // No marketing email is sent here. The row remains pending until a
    // verified double-opt-in email and unsubscribe workflow are configured.
    return response({
      ok: true,
      message: 'Thanks. Your request is saved; email updates are not active yet.',
    });
  } catch {
    return response({ error: 'We could not save your request right now. Please try again later.' }, 503);
  }
}
