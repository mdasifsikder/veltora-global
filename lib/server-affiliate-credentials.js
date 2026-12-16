import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

async function encryptionKey(db) {
  if (!db || typeof db.rpc !== 'function') throw new Error('Supabase Vault is unavailable for affiliate credential encryption.');
  const { data, error } = await db.rpc('get_affiliate_credentials_encryption_key');
  if (error || typeof data !== 'string') throw new Error('Affiliate credential encryption key is unavailable from Supabase Vault.');
  const key = Buffer.from(data, 'base64');
  if (key.length !== 32) throw new Error('Supabase Vault returned an invalid affiliate credential encryption key.');
  return key;
}

export async function encryptAffiliateCredentials(value, db) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', await encryptionKey(db), iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(value), 'utf8'), cipher.final()]);
  return ['v1', iv.toString('base64'), cipher.getAuthTag().toString('base64'), encrypted.toString('base64')].join('.');
}

export async function decryptAffiliateCredentials(value, db) {
  const [version, iv, tag, data] = String(value || '').split('.');
  if (version !== 'v1' || !iv || !tag || !data) throw new Error('Stored affiliate credentials have an unsupported format.');
  const decipher = createDecipheriv('aes-256-gcm', await encryptionKey(db), Buffer.from(iv, 'base64'));
  decipher.setAuthTag(Buffer.from(tag, 'base64'));
  return JSON.parse(Buffer.concat([decipher.update(Buffer.from(data, 'base64')), decipher.final()]).toString('utf8'));
}
