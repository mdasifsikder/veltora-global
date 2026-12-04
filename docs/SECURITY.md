# Security dependency notes

- Next.js is pinned to 15.5.29, which includes the November 2026 security fixes.
- PostCSS is pinned to the patched 8.5.34 line and enforced through npm overrides for transitive dependencies.
- The security-upgrade workflow regenerates package-lock.json, runs npm ci, builds the production app, and audits the dependency tree.
- Admin APIs remain session-protected; the agent worker additionally requires CRON_SECRET for scheduled invocations.
- Public orders and payment collection remain disabled; affiliate conversion records are network-reported and require owner verification.
