-- Server-backed admin sessions permit immediate revocation on logout.
-- Only the server service role can create, inspect, or revoke session records.
CREATE TABLE IF NOT EXISTS public.admin_sessions (
  id uuid PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz NULL,
  CONSTRAINT admin_sessions_expiry_after_creation CHECK (expires_at > created_at)
);

ALTER TABLE public.admin_sessions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.admin_sessions FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.admin_sessions TO service_role;

CREATE INDEX IF NOT EXISTS admin_sessions_active_expiry_idx
  ON public.admin_sessions (expires_at)
  WHERE revoked_at IS NULL;
