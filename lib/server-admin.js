import { createClient } from '@supabase/supabase-js';
import { createHmac, timingSafeEqual, randomUUID } from 'node:crypto';

// Admin sessions expire after 30 minutes. The previous 12-hour tokens are
// rejected by the matching maximum-lifetime check in verifyAdminSession().
const SESSION_SECONDS = 30 * 60;

export function getAdminSessionSecurityMetadata() {
  return {
    mechanism: 'hmac_signed_cookie_with_server_side_session_store',
    max_lifetime_seconds: SESSION_SECONDS,
    server_side_session_store: true,
    server_side_revocation: true,
    logout_revokes_server_token: true,
    supabase_auth_sessions_used: false,
    cookie: {
      http_only: true,
      secure_in_production: true,
      same_site: 'strict',
      path: '/',
      host_only: true
    }
  };
}

export function adminCookieName() {
  // Use a host-only cookie without the __Host- prefix for compatibility with
  // Android embedded browsers. No Domain attribute is set by the auth route,
  // and Secure/HttpOnly/SameSite=Strict/Path=/ remain enforced there.
  return 'veltora_admin_session';
}

export async function createAdminSession(db) {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error('ADMIN_SESSION_SECRET must be at least 32 characters.');
  const client = db || adminDb();
  const now = Math.floor(Date.now() / 1000);
  const jti = randomUUID();
  const expiresAt = new Date((now + SESSION_SECONDS) * 1000).toISOString();
  const { error } = await client.from('admin_sessions').insert({ id: jti, expires_at: expiresAt });
  if (error) throw new Error('Could not create a secure admin session.');
  const payload = Buffer.from(JSON.stringify({
    role: 'admin',
    jti,
    iat: now,
    exp: now + SESSION_SECONDS
  })).toString('base64url');
  const signature = createHmac('sha256', secret).update(payload).digest('base64url');
  return { value: payload + '.' + signature, maxAge: SESSION_SECONDS };
}

export async function verifyAdminSession(value, db) {
  try {
    const secret = process.env.ADMIN_SESSION_SECRET;
    if (!secret || secret.length < 32 || typeof value !== 'string') return false;
    const parts = value.split('.');
    if (parts.length !== 2) return false;
    const [payload, signature] = parts;
    if (!payload || !/^[A-Za-z0-9_-]{43}$/.test(signature)) return false;
    const expected = createHmac('sha256', secret).update(payload).digest();
    const actual = Buffer.from(signature, 'base64url');
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return false;
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    const now = Math.floor(Date.now() / 1000);
    const structurallyValid = data.role === 'admin' &&
      typeof data.jti === 'string' && /^[0-9a-f-]{36}$/i.test(data.jti) &&
      Number.isInteger(data.iat) &&
      Number.isInteger(data.exp) &&
      data.iat <= now + 60 &&
      data.exp > now &&
      data.exp > data.iat &&
      data.exp - data.iat <= SESSION_SECONDS;
    if (!structurallyValid) return false;
    const client = db || adminDb();
    const { data: activeSession, error } = await client.from('admin_sessions')
      .select('id').eq('id', data.jti).is('revoked_at', null).gt('expires_at', new Date().toISOString()).maybeSingle();
    return !error && Boolean(activeSession);
  } catch {
    return false;
  }
}

export function adminLoginKeyHash(ipAddress) {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error('Admin session security is not configured.');
  return createHmac('sha256', secret)
    .update('veltora-admin-login-rate-limit:' + String(ipAddress || 'unknown'))
    .digest('hex');
}

export function adminDb() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('Missing SUPABASE_SERVICE_ROLE_KEY or Supabase URL.');
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export function safeEqual(a, b) {
  const x = Buffer.from(typeof a === 'string' ? a : '');
  const y = Buffer.from(typeof b === 'string' ? b : '');
  return x.length === y.length && timingSafeEqual(x, y);
}
