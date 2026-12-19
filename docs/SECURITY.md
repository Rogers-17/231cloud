# Security and reliability

> Status: **draft** (2026-12-17). This document is the security baseline and a **release gate** for every phase: a phase can't exit until its items below are implemented and tested. Report vulnerabilities to `security@231cloud.online` (to be set up). **Budget rule (owner, 2026-12-17): no paid security services or consultants; we use AWS features and free tools only.**

## 1. What we protect

| Asset | Why it matters |
|---|---|
| Customer money and payment state | Losing or double-crediting money destroys trust and is a legal problem |
| Accounts, sessions, organizations | Account takeover → site defacement, domain theft |
| Customer sites and domains | Customers' businesses depend on them |
| The customer-sites domain's **reputation** | If browsers or Google Safe Browsing block it, **every** free site breaks |
| Provider credentials (AWS, WinAggregator, registrar, AI) | Theft = spending, domain hijack, data loss |
| AI budget | Abuse can burn cash quickly |

## 2. Threats and controls

### 2.1 Tenant isolation
- Every tenant-owned query goes through repository functions that require a `TenantScope`, which only the membership check creates (ESLint blocks building one elsewhere, except the worker and tests); the route helper checks membership and role before validating the request.
- Outsiders get `404` for a foreign, unknown or malformed organization id, the same answer in every case; members without the permission get `403`.
- An automated test suite (`apps/api/test/cross-tenant.test.ts`) walks the route catalog and calls every organization route as an outsider, with unknown ids, signed out, without the CSRF token, as each role (expectations derived from the permission matrix) and on a suspended organization. Two guard tests fail when a new parameterized route or a new table doesn't declare how it is scoped.
- PostgreSQL enforces the ownership rules (at least one owner; personal organizations have only their owner) even for code that bypasses the API.
- Object keys are never built from user input without normalization; deployments use server-generated IDs.

### 2.2 Untrusted HTML/JS (customer sites, uploads, AI output)
- Customer sites run under `site.231cloud.online`, listed on the **Public Suffix List**, so cookies can't cross between `a.site.231cloud.online` and `b.site.231cloud.online` or reach the dashboard. Before the PSL entry is live: `__Host-` cookies, no `Domain=` cookies, CSRF token + strict `Origin` check (ARCHITECTURE §1).
- Previews run on a third domain, on random hostnames, with CSP `sandbox` and iframe `sandbox` **without** `allow-same-origin`.
- The dashboard sets a strict CSP (nonces, `frame-src` limited to the preview domain, `connect-src 'self'`), plus `X-Frame-Options: DENY` / `frame-ancestors 'none'`, HSTS (preload after launch), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`.
- **Values in use (1.8, `apps/web/src/lib/csp.ts`, `apps/web/src/proxy.ts`, `apps/web/next.config.ts`):** a new nonce per request; `script-src 'self' 'nonce-…' 'strict-dynamic'` (no `unsafe-inline`; `unsafe-eval` only under `next dev`); `style-src 'self' 'unsafe-inline'` (Base UI and Sonner set inline `style` attributes for popup and toast positions, which nonces can't cover; inline styles can't run code); `default-src`, `connect-src`, `font-src`, `form-action`, `manifest-src`, `worker-src` `'self'`; `img-src 'self' data: blob:`; `frame-src`, `frame-ancestors`, `object-src`, `base-uri` `'none'`; `upgrade-insecure-requests` and HSTS (`max-age=63072000; includeSubDomains`) only over HTTPS. Every response also gets `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (camera, microphone, geolocation, payment, USB, interest cohorts, topics off) and `Cross-Origin-Opener-Policy: same-origin`; signed-in pages are `Cache-Control: no-store`. The browser tests fail on any CSP violation. Sign-in redirects accept only same-site paths (`next=//evil`, backslashes, other origins and `javascript:` are refused, tested). Auth forms are `method="post"`, so a submit before the script loads never puts a password in the URL.
- Customer sites get `X-Content-Type-Options: nosniff` and correct `Content-Type` from our MIME table; we never serve user files as `text/html` unless the extension is `.html`.

### 2.3 Authentication and sessions
- Argon2id (memory ≥ 19 MiB, t=2, p=1 minimum; tune on the target hardware). Passwords 10–128 characters; common-password list check (local list, no outside call).
- Server-side sessions, `__Host-` cookie, rotated on sign-in and privilege change; reset revokes all sessions.
- CSRF synchronizer token + Origin check on unsafe methods.
- Rate limits and progressive delays on sign-in, registration, reset and verification; generic error messages (no account enumeration).
- **Values in use (1.5):** failed sign-ins block an email + IP after 5 in 15 minutes (for 15 minutes), an email after 20 in 24 hours (for 1 hour; a password reset clears it), an IP after 300 an hour; registrations 5 an hour per email and 50 an hour per IP (a campus workshop behind one IP); reset requests 3 an hour per email (silently, still `202`) and 30 per IP; verification resends 5 an hour per account; bad email links 30 per 15 minutes per IP. Passwords are refused when on the local list of common passwords (NCSC list from SecLists, 10+ characters, MIT) or equal to the email. Logs redact passwords, tokens, cookies, `Set-Cookie`, CSRF tokens and password hashes (tested).
- **Shared IPs:** many Liberian mobile customers reach us through carrier-grade NAT, so hundreds of people can share one IP. Per-IP limits stay generous (API-wide 600/minute) and only stop floods; strict limits key on the account or email address. Trust `X-Forwarded-For` only for our own proxies (`TRUST_PROXY_HOPS`), never by default.
- **Admins:** separate role, MFA required (TOTP; WebAuthn later), shorter sessions, IP-logged actions, every action in `audit_logs`.

### 2.4 Payments
- Server-priced, immutable orders. The client never sends an amount that we trust.
- Webhooks: verified by the provider's documented method, replay-protected (event ID uniqueness, timestamp window if offered), then **confirmed by a status lookup** before money state changes.
- Amount, currency and order reference must match, or the payment goes to `mismatch` for manual review.
- Unique provider transaction/event IDs; ledger is append-only (no UPDATE/DELETE grant for the app role on `ledger_entries`, `invoices`, `payment_events`).
- No card data handled (mobile money via provider). Payment payloads are stored with personal data redacted.
- Live payments only after owner approval (README §1).

### 2.5 Domains
- Registration only after verified payment; the registrant is the customer.
- Custom domains are routed only after TXT ownership verification. On removal or expiry, the CDN binding is deleted. A periodic re-check flags domains that no longer point to us (prevents subdomain takeover). Dangling records in our own zones are audited.
- Registrar account: MFA, registrar lock on purchased domains, API keys IP-restricted if the reseller supports it.

## 3. AI-specific controls
- The model has **no tools** that can reach secrets, billing, deployments or the network. It returns files only.
- Prompts and outputs are treated as untrusted. Output is validated like an upload, with an extra check for external scripts, inline credentials and phishing patterns.
- Per-request token/time caps, per-org concurrency, credit reservation, daily spend alarm and a global kill switch (`AI_ENABLED=false`).
- Prompt injection inside uploaded HTML can only influence that project's own output. It can't reach other tenants or tools.
- Logged prompts are retained for a limited time (30 days proposed) for abuse investigation; this is stated in the privacy policy.

## 4. Abuse prevention (phishing, malware, spam)
Free hosting attracts phishing. One bad week can get the whole customer-sites domain blocklisted.
- **Addresses (1.9, X-22):** lookalike and official-sounding site addresses are refused (231cloud, official, gov, bank, wallet, verify and our technical names). A deleted project's address is held 30 days so nobody can pick up its old links at once; a takedown address is never reused. The availability check is rate-limited (120 a minute) and says only "taken", never who has it.
- **At publish:** heuristics for credential forms (password inputs posting off-site), brand impersonation keywords (banks, mobile money, Google/Microsoft/Facebook sign-in), obfuscated JS and known malware hashes. Hits are held for review instead of publishing.
- **Reputation checks:** hostnames and outbound links checked against a free URL reputation source (Google Safe Browsing / Web Risk free tier: confirm terms and limits); no paid feed.
- **New-account limits:** an unverified email can't publish. New accounts get lower publish and AI rates, and outbound form posts to unknown domains are held for review.
- **Reporting:** public abuse form + `abuse@` address on every free site's footer badge. Target: first response < 24 h; phishing takedown < 2 h during staffed hours.
- **Takedown:** one admin action replaces the site with a notice, preserves evidence, notifies the owner and records the action in the audit log. Owners have an appeal path.
- Register the customer-sites domain with Google Search Console and monitor Safe Browsing status daily.

## 5. Uploads and ZIP handling
- Streaming ZIP reader (e.g. `yauzl`) with limits checked **before and while** extracting: compressed size, **decompressed total (e.g. 100 MB)**, file count (e.g. 1,000), per-file size (e.g. 25 MB), compression ratio (reject > 100:1), directory depth (e.g. 10).
- Reject: absolute paths, `..`, backslashes, NUL bytes, symlinks and other special entries, duplicate or case-colliding paths, encrypted entries.
- Allow-listed extensions; content sniffing must agree with the extension; SVG served with the site's CSP (scripts in SVG are the site's own risk, the same as HTML).
- Uploads go straight to a quarantine prefix; the worker validates before anything is promoted. Malware scanning (e.g. ClamAV in the worker, or a managed scanner) before publish: D-18.
- Exact numbers are per plan and published.

## 6. SSRF (future import-from-URL, link checks, webhooks we call)
Outbound fetches go through one HTTP client that resolves DNS first and refuses private, loopback, link-local and metadata ranges (IPv4 and IPv6), re-checks after each redirect (max 3), enforces timeouts and size caps, and allows only http/https on ports 80/443. Import-from-URL is P2.

## 7. Infrastructure and secrets
- Separate AWS accounts for staging and production (AWS Organizations), root accounts locked with MFA, no long-lived keys in production (IAM roles for tasks; GitHub OIDC for CI).
- Secrets in AWS Secrets Manager / SSM Parameter Store, never in the repo or logs; `.env` git-ignored; `.env.example` has placeholders only.
- Least-privilege IAM per service (the worker may write `d/*`; the API may write `uploads/quarantine/*` only).
- S3 buckets private, Block Public Access on, CloudFront Origin Access Control, versioning on, encryption on, lifecycle rules for previews and quarantine.
- RDS encrypted, private subnets, TLS required, automated backups + point-in-time recovery (7–35 days).
- Dependency scanning (`pnpm audit`, Dependabot/Renovate), lockfile committed, CI pinned actions, container image scanning. **As built (1.10, X-23):** CI fails on high or critical advisories in production dependencies (`pnpm audit --prod --audit-level high`); `pnpm install --frozen-lockfile`; pnpm runs only the install scripts listed in `allowBuilds` (each reviewed); every action pinned to a full commit SHA, only GitHub's own actions plus `pnpm/action-setup`; workflow token `contents: read` only, checkout without stored credentials, no `pull_request_target`, **no repository secrets** (each run generates its own database password and session secret); Dependabot for actions (weekly) and npm (monthly, 3-day cool-down). Container image scanning comes with the images (2.3).
- Logs: no passwords, tokens, cookies, full payment payloads or prompts containing personal data at info level.

## 8. Reliability
- Backups: daily RDS snapshots + PITR. S3 versioning for deployment objects. **Restore is tested before private beta, then quarterly**, with written results.
- Runbooks in `docs/runbooks/`: payment stuck, domain provisioning failed, site takedown, AI spend spike, CDN routing broken, database restore, credential leak.
- Hard application quotas per plan (sites, storage, bandwidth, AI). AWS Budgets alerts **don't cap spending**, so we also cap usage in the app and keep an AI kill switch.
- Graceful degradation: if AI is down, publishing still works; if payments are down, existing sites stay live; if the API is down, customer sites stay live (CDN + S3).

## 9. Privacy and legal (owner-drafted; no paid legal review planned)
- Collect only what's needed: name, email, phone (optional), billing details for invoices, registrant details for domains (required by registries).
- Publish Terms, Privacy Policy, Acceptable Use, Refund & Cancellation, Domain Registration Agreement, cookie notice. The registrar's terms pass through to customers where required.
- Data subject requests: export and deletion within 30 days; financial records kept for the legally required period (to confirm under Liberian law, D-14).
- Liberia-specific data protection and e-commerce rules: Rogers checks the official sources (Liberia Business Registry, Liberia Revenue Authority, Central Bank of Liberia) before public launch; policies are drafted by us from those.

## 10. Phase security gates

| Phase | Gate |
|---|---|
| 1 Foundation | Auth tests (enumeration, rate limits, reset), CSRF, cross-tenant suite green, secrets management in place |
| 2 Publishing | ZIP/MIME test suite, preview isolation test (iframe can't read the parent, cookies or API), PSL submission filed, CDN headers verified |
| 3 AI | Spend caps and kill switch tested, output validator tests, prompt-injection tests |
| 4 Commerce | Webhook forgery/duplicate/mismatch tests, ledger invariants (sum of debits = credits), reconciliation job, admin MFA |
| 5 Private beta | Abuse workflow live, backup restore tested, runbooks written, internal review of auth + payments against this document |
| 6 Public MVP | Self-run security test (OWASP ZAP baseline + authenticated scan, our own review against this document), policies published, incident contacts set, owner sign-off |
