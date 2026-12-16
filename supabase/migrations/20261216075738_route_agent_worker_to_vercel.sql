-- Keep exactly one recurring scheduler for the Veltora agent worker.
-- Supabase Cron is the source of truth; Vercel Cron is intentionally disabled.
DO $$
DECLARE
  worker_job_id bigint;
BEGIN
  SELECT jobid INTO worker_job_id
  FROM cron.job
  WHERE jobname = 'veltora-agent-worker-backup'
  ORDER BY jobid
  LIMIT 1;

  IF worker_job_id IS NULL THEN
    RAISE EXCEPTION 'Expected Supabase Cron job veltora-agent-worker-backup was not found';
  END IF;

  PERFORM cron.alter_job(
    job_id := worker_job_id,
    schedule := '*/15 * * * *',
    command := $worker$
      SELECT net.http_post(
        url := 'https://veltora-global.vercel.app/api/agent-run',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', 'Bearer ' || (
            SELECT decrypted_secret
            FROM vault.decrypted_secrets
            WHERE name = 'veltora_agent_worker_cron_secret'
          )
        ),
        body := jsonb_build_object('source', 'supabase-cron'),
        timeout_milliseconds := 240000
      );
    $worker$
  );
END
$$;
