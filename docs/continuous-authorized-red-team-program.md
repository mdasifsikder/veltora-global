# Veltora Continuous Authorized Red-Team Program

Status: implementation specification; not an assertion that automated penetration testing is already operational.

## Objective

Operate a continuous, owner-authorized security engineering loop over Veltora-owned assets. The Security Agent behaves like an ethical red-team tester and security engineer: it finds weaknesses, creates reproducible evidence, hands remediation to Developer AI, then independently retests the exact finding and regression surface.

## Scope allowlist

Testing is limited to assets explicitly owned or administered by Veltora and configured in a server-side allowlist:

- Production and designated staging origins for `veltora-global.vercel.app` and Veltora-controlled custom domains.
- Veltora Next.js routes, middleware, admin/login pages, API endpoints and deployment configuration.
- Veltora Supabase project, schemas, RLS policies, grants, views, functions, storage buckets and auth/session configuration.
- Veltora GitHub repository, dependency lockfiles, CI workflows and release/deployment configuration.
- Veltora-owned secrets/configuration metadata, without returning secret values.

The agent must refuse any target not present in this allowlist. It must not follow redirects to an unrelated origin for testing. Third-party merchants, affiliate networks, visitors' devices, hosting-provider infrastructure and suspected attackers' systems are out of scope unless separately and explicitly authorized by their owner.

## Daily and event-driven operating cycle

1. **Asset and authorization check** — load the server-side target allowlist, environment, test profile, time/rate budget and emergency-stop state. Abort if ownership, scope, or authorization is ambiguous.
2. **Reconnaissance (passive first)** — inventory routes, methods, response headers, public assets, dependency advisories, exposed source maps, public configuration, DNS/TLS metadata for Veltora-controlled domains, and platform security events.
3. **Safe active tests** — use low-rate, non-destructive checks against Veltora staging first. Production checks are limited to harmless read-only requests and explicitly approved low-impact test cases. Never brute-force credentials, flood endpoints, upload executable payloads, corrupt data, create real users/orders, or run destructive exploit chains.
4. **Finding validation** — reproduce a suspected issue with the minimum harmless proof. Record asset, endpoint, timestamp, severity, confidence, sanitized request/response evidence, impact, and exact reproduction steps. Do not capture or expose visitor personal data, tokens, cookies, passwords, or secret values.
5. **Developer handoff** — create a scoped remediation task for Developer AI with the finding, affected code path, acceptance criteria, safe regression tests and rollback requirements. Developer AI must not broaden scope or weaken authentication, RLS, logging, rate limits, privacy, or affiliate publication controls.
6. **Change controls** — implement in a branch and pull request. Run unit tests, security regression tests, dependency checks and production build. No direct production edits. Require CI success and owner approval for high-impact auth, database, secret, firewall, or data migrations.
7. **Independent retest** — Security Agent retests the original proof and adjacent regression cases against the preview/staging deployment. Mark fixed only when the original test fails safely and expected legitimate behavior still passes. If retest fails, reopen the task with evidence.
8. **Release verification** — after approved deployment, run harmless smoke checks and verify monitoring. If the fix causes an outage or security regression, use the documented rollback path.
9. **Private report** — send the owner/admin a concise daily report: coverage, tests run, findings by severity, remediation status, retest evidence, incidents, blocked checks, and owner decisions. Never publish incident evidence or visitor data.

## Test families

- Authentication/session: missing/invalid/expired session handling, cookie flags, session fixation defenses, logout/session revocation, admin route access control.
- Authorization/IDOR: object-level access checks, role boundaries, server-side authorization on every private API, and cross-account access prevention using synthetic test identities only.
- Injection: harmless detection-oriented SQLi/XSS/template/command-injection probes on staging; never execute operating-system commands or destructive statements.
- Input and file handling: schema validation, path traversal normalization checks, upload type/size controls using inert fixtures, and safe output encoding.
- API abuse resistance: method allowlists, request-size limits, rate-limit behavior, replay/idempotency, CORS and CSRF checks.
- Privacy/data exposure: public API responses, error messages, logs, source maps, cache headers, search indexing, analytics consent, and accidental PII/secret exposure using synthetic canary values only.
- Database/storage: RLS enabled and effective, grants, policy coverage, SECURITY DEFINER review, public bucket exposure, signed URL expiry and least privilege.
- Supply chain/build: lockfile integrity, known vulnerable dependencies, unsafe workflow permissions, secret scanning and build artifact exposure.
- Infrastructure/recovery: TLS/security headers, deployment protection, firewall events/rules, backup health, restore drills, and unauthorized configuration-change alerts.

## Defensive incident response ("countermeasure", not retaliation)

When an attack is detected, the agent may act only on Veltora-controlled systems and only within a pre-approved action allowlist:

- Apply narrowly scoped Vercel edge deny/challenge/rate-limit rules for validated abusive traffic; preserve legitimate users and crawlers.
- Revoke compromised Veltora sessions and tokens; force re-authentication where justified.
- Disable or rotate a compromised Veltora credential through the approved secret manager, without printing it or sending it to chat/logs.
- Temporarily disable or isolate the affected Veltora route/component using a reversible feature flag or deployment rollback.
- Preserve sanitized forensic evidence and relevant audit logs.
- Restore from a verified clean deployment/database backup only through the recovery runbook and required approvals.
- Verify the attacker no longer has access, confirm data integrity, and monitor for recurrence.

The agent must never hack back, access an attacker's devices/accounts/sites, deploy malware, steal or destroy data, launch denial-of-service, or threaten/harass anyone. It must not attempt to identify a person behind an IP address.

## Automation and approval boundaries

- Daily recurring security review is appropriate; high-cost active tests run only on staging and within configured rate/time budgets.
- Emergency stop must halt scans, remediation automation and queued security actions.
- Automatic low-risk actions may include generating reports, opening remediation tasks, rerunning safe checks, and applying pre-approved reversible edge mitigations for high-confidence indicators.
- Owner approval is required before production exploit simulation, broad IP/ASN/country blocks, secret rotation that could disrupt services, account suspension, database/schema changes, destructive recovery, or production deployment.
- Developer AI may autonomously prepare a PR and tests, but must not merge or deploy a security-sensitive change without CI and the configured approval gate.
- Every action must be idempotent, auditable, reversible where possible, least-privilege and limited to the authorized asset.

## Required implementation gates before enabling the agent

1. A real scanner/test runner with a pinned, maintained toolchain and a documented license/security review; no unverified "hacking tool" downloads.
2. A server-side target allowlist and environment-separated staging target. No user-provided arbitrary URL may become a scan target.
3. A read-only security inventory covering all relevant Supabase schemas, grants, policies, storage, functions and auth settings.
4. A Vercel integration with project-scoped read access and a narrowly scoped defensive action allowlist.
5. Synthetic test accounts/data and safe fixtures; no real visitor records in tests.
6. A task bridge from findings to Developer AI, PR/CI checks, independent retest and rollback workflow.
7. Unit/integration tests proving scope enforcement, rate limits, emergency stop, PII/secret redaction, approval gates and no third-party targeting.
8. A staging attack simulation and recovery drill with evidence that the remediation loop works end to end.

Until every gate is met and verified, keep the Security Agent disabled. A scheduled task, scanner installation, or firewall being enabled is not evidence that the full ethical-hacking loop is operational.
