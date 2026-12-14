import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { adminDb } from './server-admin';

async function encryptionKey() {
  const configured = String(process.env.AFFILIATE_CREDENTIALS_ENCRYPTION_KEY || '').trim();
  if (configured) {
    const key = Buffer.from(configured, 'base64');
    if (key.length !== 32) throw new Error('AFFILIATE_CREDENTIALS_ENCRYPTION_KEY must be a base64-encoded 32-byte key.');
    return key;
  }

  const { data, error } = await adminDb().rpc('get_affiliate_credentials_encryption_key');
  if (error) throw new Error('Affiliate credential encryption key is unavailable from Supabase Vault.');
  const key = Buffer.from(String(data || ''), 'base64');
  if (key.length !== 32) throw new Error('Supabase Vault returned an invalid affiliate credential encryption key.');
  return key;
}

export async function encryptAffiliateCredentials(value) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', await encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(value), 'utf8'), cipher.final()]);
  return ['v1', iv.toString('base64'), cipher.getAuthTag().toString('base64'), encrypted.toString('base64')].join('.');
}

export async function decryptAffiliateCredentials(value) {
  const [version, iv, tag, data] = String(value || '').split('.');
  if (version !== 'v1' || !iv || !tag || !data) throw new Error('Stored affiliate credentials have an unsupported format.');
  const decipher = createDecipheriv('aes-256-gcm', await encryptionKey(), Buffer.from(iv, 'base64'));
  decipher.setAuthTag(Buffer.from(tag, 'base64'));
  return JSON.parse(Buffer.concat([decipher.update(Buffer.from(data, 'base64')), decipher.final()]).toString('utf8'));
}
