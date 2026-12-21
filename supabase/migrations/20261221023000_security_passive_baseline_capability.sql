-- Advertise only the implemented passive public-route baseline.
-- The Security Agent remains disabled until database, auth, staging, retest and incident-response gates are verified.
UPDATE public.agent_settings
SET description = 'Paused pending full security-agent readiness. A gated read-only passive baseline runner now checks four fixed Veltora public routes and baseline HTTP security headers without reading response bodies. Daily scheduling runs only when the agent is explicitly enabled and integration_status is ready. Authentication/session, database RLS, storage, source-code scanning, active staging tests, Developer remediation handoff, independent retest and incident response are not yet implemented.',
    capabilities = '["allowlisted_passive_public_route_checks","http_security_header_baseline","daily_read_only_security_report"]'::jsonb,
    enabled = false,
    integration_status = 'approval_required'
WHERE id = 'security-auditor';
