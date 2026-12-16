-- Create a fresh 256-bit affiliate credential key inside Supabase Vault.
-- The key is generated inside Postgres and is never committed to the repository.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM vault.decrypted_secrets
    WHERE name = 'AFFILIATE_CREDENTIALS_ENCRYPTION_KEY'
  ) THEN
    PERFORM vault.create_secret(
      encode(extensions.gen_random_bytes(32), 'base64'),
      'AFFILIATE_CREDENTIALS_ENCRYPTION_KEY',
      'AES-256-GCM key for Veltora affiliate network credentials'
    );
  END IF;
END
$$;

-- Server-side service-role callers can retrieve the key without exposing the
-- Vault schema or granting ordinary authenticated users access to secrets.
CREATE OR REPLACE FUNCTION public.get_affiliate_credentials_encryption_key()
RETURNS text
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT decrypted_secret
  FROM vault.decrypted_secrets
  WHERE name = 'AFFILIATE_CREDENTIALS_ENCRYPTION_KEY'
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_affiliate_credentials_encryption_key() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_affiliate_credentials_encryption_key() TO service_role;

