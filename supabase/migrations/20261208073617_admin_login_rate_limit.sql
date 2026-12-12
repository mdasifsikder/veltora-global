-- Durable, IP-keyed rate limiting for the single-owner Admin sign-in endpoint.
-- Raw IP addresses are never stored; the application sends an HMAC-SHA256 key.
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA private TO service_role;

CREATE TABLE IF NOT EXISTS private.admin_login_limits (
  key_hash text PRIMARY KEY CHECK (key_hash ~ '^[a-f0-9]{64}$'),
  attempt_count integer NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  window_started_at timestamptz NOT NULL DEFAULT now(),
  blocked_until timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE private.admin_login_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.admin_login_limits FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE private.admin_login_limits TO service_role;

CREATE OR REPLACE FUNCTION private.admin_login_gate(p_key_hash text, p_action text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, private
AS $$
DECLARE
  v_row private.admin_login_limits%ROWTYPE;
  v_now timestamptz := clock_timestamp();
BEGIN
  IF p_key_hash !~ '^[a-f0-9]{64}$' OR p_action NOT IN ('check', 'failure', 'reset') THEN
    RAISE EXCEPTION 'Invalid login gate input';
  END IF;

  IF p_action = 'reset' THEN
    DELETE FROM private.admin_login_limits WHERE key_hash = p_key_hash;
    RETURN jsonb_build_object('allowed', true, 'attempts', 0, 'retry_after_seconds', 0);
  END IF;

  INSERT INTO private.admin_login_limits(key_hash) VALUES (p_key_hash)
  ON CONFLICT (key_hash) DO NOTHING;

  SELECT * INTO v_row
  FROM private.admin_login_limits
  WHERE key_hash = p_key_hash
  FOR UPDATE;

  IF v_row.blocked_until IS NOT NULL AND v_row.blocked_until > v_now THEN
    RETURN jsonb_build_object(
      'allowed', false,
      'attempts', v_row.attempt_count,
      'retry_after_seconds', GREATEST(1, CEIL(EXTRACT(EPOCH FROM (v_row.blocked_until - v_now)))::integer)
    );
  END IF;

  IF v_row.window_started_at < v_now - interval '15 minutes' THEN
    UPDATE private.admin_login_limits
    SET attempt_count = 0, window_started_at = v_now, blocked_until = NULL, updated_at = v_now
    WHERE key_hash = p_key_hash;
    v_row.attempt_count := 0;
  END IF;

  IF p_action = 'failure' THEN
    UPDATE private.admin_login_limits
    SET attempt_count = attempt_count + 1,
        blocked_until = CASE WHEN attempt_count + 1 >= 5 THEN v_now + interval '15 minutes' ELSE NULL END,
        updated_at = v_now
    WHERE key_hash = p_key_hash
    RETURNING * INTO v_row;
    RETURN jsonb_build_object(
      'allowed', false,
      'attempts', v_row.attempt_count,
      'retry_after_seconds', CASE WHEN v_row.blocked_until IS NULL THEN 0 ELSE 900 END
    );
  END IF;

  RETURN jsonb_build_object('allowed', true, 'attempts', v_row.attempt_count, 'retry_after_seconds', 0);
END;
$$;

REVOKE ALL ON FUNCTION private.admin_login_gate(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.admin_login_gate(text, text) TO service_role;
