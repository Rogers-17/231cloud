# Technical architecture

> Status: **proposed, awaiting owner approval** (2026-12-17). Stack from `README.md` §5: Node.js LTS, Express, TypeScript, Drizzle ORM (no NestJS), Next.js, PostgreSQL, AWS. **Changed from the README (owner, 2026-12-17): no Redis/BullMQ; jobs run on PostgreSQL with pg-boss, and local development needs no Docker** (X-08, X-09). Items marked **SPIKE** must be proven in a prototype before we build on them. Open choices carry a `D-xx` id from `DECISIONS.md`.

## 1. Principles

1. **Control plane and content plane are separate.** Accounts, billing and projects run in our API. Customer sites are static files served by the CDN. They never touch the API.
2. **One domain, `231cloud.online` (bought 2026-12-17), split into zones** (D-02):
   - `231cloud.online` / `www.`: marketing. `app.231cloud.online`: dashboard and API (`/api/v1`, same origin).
   - `<slug>.site.231cloud.online`: **customer sites**. `<random>.preview.231cloud.online`: **unpublished previews** and AI output.
   - `site.231cloud.online` and `preview.231cloud.online` are submitted to the **Public Suffix List** (private section). Browsers then treat every customer site as its own site: it can't set cookies for another customer or for `231cloud.online`, and it is cross-site to the dashboard (so `SameSite` cookies protect it).
   - Until the PSL entry is live, and as defence in depth anyway: dashboard cookies are host-only `__Host-` cookies (a subdomain can't overwrite them), no platform cookie ever sets `Domain=231cloud.online`, every unsafe API request needs the CSRF token **and** an `Origin` equal to `https://app.231cloud.online`, and previews run with an opaque origin (CSP `sandbox`).
   - Customer HTML never runs on a host that holds dashboard cookies. A second registrable domain only for customer sites would also protect the brand domain's reputation if a site gets blocklisted (R3). It's an option to buy before public free sites, not a requirement.
3. **Immutable deployments and an atomic pointer.** Files of a deployment never change. Publishing or rolling back only moves `projects.active_deployment_id` and the edge routing entry.
4. **Everything money-related is server-priced, idempotent, and recorded in an append-only ledger.**
5. **Adapters for every outside provider** (AI, payments, registrar, DNS, storage, email), each with a mock that is labelled and blocked in production.
6. **Small, boring, testable.** A modular monolith API plus one worker process. No microservices.

## 2. System overview

```mermaid
flowchart TD
  subgraph Browser
    U[Customer]
    V[Site visitor]
  end
  U -->|app.231cloud.online| ALB[Load balancer + TLS]
  ALB -->|/api/v1/*| API[Express API]
  ALB -->|everything else| WEB[Next.js dashboard + marketing]
  WEB --> API
  API --> PG[(PostgreSQL / Drizzle)]
  API -->|jobs in the same transaction| PG
  PG -->|pg-boss| WK[Worker]
  WK --> PG
  WK --> AI[AI provider: Gemini API]
  WK --> S3[(S3 private: deployments, previews, uploads)]
  WK --> KVS[CloudFront KeyValueStore: host → deployment]
  WK --> REG[Registrar adapter]
  WK --> DNS[DNS adapter: Route 53]
  WK --> MAIL[Email: SES]
  API --> PAY[WinAggregator adapter]
  PAY -->|webhook| API
  V -->|slug.site.231cloud.online / custom domain| CF[CloudFront + CloudFront Function]
  CF --> KVS
  CF -->|OAC| S3
  U -->|preview iframe| CFP[CloudFront: preview.231cloud.online]
  CFP --> S3
```

## 3. Components

| Component | Tech | Responsibility |
|---|---|---|
| `apps/web` | Next.js (App Router), React, TypeScript, Tailwind, shadcn/ui | Marketing pages (static), dashboard, editor, admin console (separate route group, admin role + MFA) |
| `apps/api` | Express 5, TypeScript, Zod, `zod-to-openapi`, Pino | REST API `/api/v1`, auth/sessions, tenancy, validation, webhooks |
| `apps/worker` | Node.js, pg-boss | Deployments, AI jobs, domain provisioning, TLS checks, reconciliation, emails, cleanup |
| `packages/db` | Drizzle ORM + drizzle-kit, `postgres` driver | Schema, migrations, seed, tenant-scoped query helpers |
| `packages/contracts` | Zod | Request/response schemas and shared types (API ↔ web ↔ worker) |
| `packages/providers` | Interfaces + adapters | `AiProvider`, `PaymentProvider`, `DomainRegistrar`, `DnsProvider`, `ObjectStorage`, `EdgeRouter`, `Mailer` |
| `packages/ui` | React + Tailwind 4 + shadcn/ui (Base UI primitives) | Design tokens (app and brand looks, light and dark), shadcn/ui components, logo and status dot (1.7) |
| `packages/config` | — | ESLint, Prettier, tsconfig, Vitest presets |
| `infra/` | Terraform (D-15) | AWS resources, per environment |

**Where it runs (D-11):** ECS on Fargate (ARM): `web`, `api`, `worker` as separate services behind one ALB. That means no servers to patch and an IAM role per task. The alternative is one EC2 instance with Docker Compose: cheaper, but we'd patch and secure it ourselves. To avoid NAT gateway charges, tasks sit in public subnets, locked down by security groups, with an S3 gateway endpoint. RDS PostgreSQL sits in private subnets; it is the only stateful service (no Redis). Container images are built in GitHub Actions, so nobody installs Docker locally (D-11).

**Region (D-06):** proposed **eu-west-1** (Ireland). Mature services, and Europe is likely the lowest-latency AWS location from Monrovia over the submarine cable (*to measure*). Customer sites are served from CloudFront edges anyway.

## 4. Repository layout

```text
apps/web  apps/api  apps/worker
packages/db  packages/contracts  packages/ui  packages/providers  packages/config
infra/  docs/  tests/ (integration + Playwright E2E)
```

pnpm workspaces, TypeScript project references, one `pnpm test|lint|typecheck` at the root. Node LTS pinned in `.nvmrc` and `engines`. Lockfile committed.

## 5. API design

- Base path `/api/v1`, JSON, camelCase fields, plural resource paths (see README §9 list).
- Every request gets a `requestId` (header `X-Request-Id`, echoed, logged).
- **Envelope:** success `{ data, meta? }`; error `{ error: { code, message, details?, requestId } }`. List `meta: { page, pageSize, total }` (cursor pagination for large tables).
- **Validation:** Zod on input *and* output through one route helper (`api.route()`: strict bodies, responses stripped to their schema, `400 VALIDATION_FAILED` with field paths). The OpenAPI 3.1 document is generated from the same schemas, served at `/api/v1/openapi.json` outside production and committed as `docs/api/openapi.json`.
- **Bodies:** unsafe methods with a body must be `application/json` (`415` otherwise), which also stops cross-site form posts. No CORS headers: same origin only.
- **Auth:** session cookie `__Host-sid` (HttpOnly, Secure, SameSite=Lax, Path=/, no Domain). Sessions are stored server-side in Postgres (token hashed with SHA-256): 14 days idle (the expiry slides, written at most hourly), 30 days at most; signing in rotates the session, a password reset revokes all of them. Passwords hashed with **Argon2id** (m = 19 MiB, t = 2, p = 1; upgraded at sign-in if the parameters change). **CSRF:** two checks on unsafe methods: a foreign `Origin` or `Sec-Fetch-Site: cross-site` is refused everywhere, and signed-in requests need `X-CSRF-Token` = HMAC(`SESSION_SECRET`, session id), returned by `GET /me` and the sign-in response.
- **Account flows (1.5):** `POST /auth/register` always answers `202 check_email` (an existing address gets a "you already have an account" email instead); sign-in gives one message for unknown email and wrong password, checked against a dummy hash so timing matches. Account emails go through the `email.auth` queue enqueued in the same transaction; the job carries only the user id and the **worker creates the link token**, so raw tokens never sit in the job table. Links carry the token in the URL fragment (`/verify-email#token=…`), so it stays out of server logs and `Referer`.
- **Tenancy (1.6):** organization routes declare `org: { permission }` on `api.route()`. The helper finds the organization from the `:orgId` path parameter, or from a resource through a resolver (`/projects/:projectId`), and runs one membership query after the session and CSRF checks and **before** validation: a non-member, an unknown or a malformed id get the same `404 Organization not found.`; a member whose role lacks the permission gets `403`; a suspended organization refuses changes (`403`) but can still be read. The handler receives `org` with a **`TenantScope`**, and tenant repository functions take that scope as their first argument, so an unscoped query doesn't compile; only the membership check, the worker and tests may build one (ESLint rule). Roles and permissions are one matrix in `packages/contracts/src/organizations.ts` (X-19), shared with the web app. Memberships and roles are read from the database on every request, so a change takes effect at once.
- **Idempotency:** `Idempotency-Key` header required on `POST /checkout`, `POST /domains/orders`, `POST /projects/:id/deployments`, `POST /projects/:id/ai/jobs`; stored for 24 h.
- **Rate limits:** `rate-limiter-flexible` with its PostgreSQL store (UNLOGGED table `rate_limits`, migration 0003), shared by every API instance, with an in-memory limiter taking over if the database can't be reached. An API-wide ceiling of 600 requests/minute per IP (health exempt; generous because of carrier-grade NAT), plus strict per-account or per-email limits on auth, publish, AI, domain search, checkout and abuse reports as those routes arrive. Answers `429 RATE_LIMITED` with `Retry-After` and `RateLimit-*` headers. The client IP comes from `X-Forwarded-For` only for the `TRUST_PROXY_HOPS` proxies we run.
- **Web app ↔ API (1.8, X-21):** the browser calls `/api/v1` on its own origin (`app.231cloud.online`; locally Next.js rewrites `/api/v1/*` to the API at `API_ORIGIN`). Requests carry the session cookie and, when signed in, `X-CSRF-Token` (kept in memory, from `GET /me`). Server components never call the API, so every request reaches the API from the visitor's own IP and per-IP limits stay fair. `apps/web/src/proxy.ts` runs before each page: it redirects by the presence of the `__Host-sid` cookie only (the API decides whether a session is valid and clears a stale cookie on `401`, so there is no redirect loop) and sets a fresh CSP nonce per request (SECURITY §2.2). The API keeps idle connections open 65 s, longer than the proxy or load balancer in front of it, so a reused connection is never closed mid-request.
- **Webhooks:** `POST /api/v1/webhooks/winaggregator` takes the raw body, verifies its authenticity by whatever method the provider documents, stores the event, answers fast, and processes it in the worker.
- **Long jobs:** API returns `202` with a job id; progress via **Server-Sent Events** (`GET /ai/jobs/:id/events`, `GET /deployments/:id/events`), relayed from PostgreSQL `LISTEN/NOTIFY` (payload = job id; the API reads the state row). Polling fallback for weak connections.

## 6. Data model (Drizzle, PostgreSQL)

UUID v7 primary keys generated by PostgreSQL 18 (`default uuidv7()`), status and role columns as `text` + `CHECK` (no PostgreSQL enums), `timestamptz` in UTC, foreign keys, unique constraints, `created_at`/`updated_at` (kept by the `set_updated_at()` trigger). Money is `bigint` **minor units** + `currency char(3)`; LRD has 2 minor units (ISO 4217), and the UI shows whole dollars unless cents matter.

| Table | Key columns / rules |
|---|---|
| `users` | email (citext, unique, ≤ 254), password_hash, email_verified_at, name (1–100), phone_e164 (optional, not unique, `CHECK` E.164), time_zone (default Africa/Monrovia), platform_role (user/admin), status (active/suspended/pending_deletion), last_sign_in_at. Admin MFA columns arrive in Phase 5 *(built in 1.3)* |
| `sessions` | user_id (cascade), token_hash (SHA-256, 32 bytes, unique), ip, user_agent (≤ 512), last_seen_at, expires_at (idle), absolute_expires_at, revoked_at; CSRF token derived from the session id, not stored *(built in 1.3)* |
| `email_tokens` | user_id (cascade), purpose (verify_email/reset_password), email the link was sent to, token_hash (32 bytes, unique), expires_at, used_at *(built in 1.3)* |
| `organizations`, `memberships` | org: name, kind (personal/team), personal_owner_user_id (unique, on delete restrict), status. Membership (org_id, user_id) unique; roles owner/admin/editor/billing *(built in 1.3)*. **Rules checked at commit** by deferred constraint triggers (migration 0004, 1.6): every organization keeps at least one owner; a personal organization has exactly one member, its owner. So a user who is the only owner of a team organization can't be deleted until ownership moves |
| `projects` | org_id, slug (unique across the platform, rules in X-22), name (1–60), status (draft/published/unpublished/suspended), created_by_user_id; later: active_deployment_id, noindex |
| `slug_reservations` | slug, reason (`held`: a deleted project's address, kept 30 days for its organization; `takedown`: never reused), organization_id (kept as null if the organization is deleted), until. The fixed reserved list lives in code (`packages/contracts/src/slugs.ts`) |
| `project_versions` | project_id, number, source (editor/upload/ai), author, manifest (path → sha256, size) |
| `project_files` | content-addressed blobs: sha256 (unique per org), size, mime, storage_key |
| `deployments` | project_id, version_id, status (`queued→validating→uploading→ready→published` / `failed`), error, storage_prefix, file_count, total_bytes |
| `deployment_files` | deployment_id, path, object_key, sha256, size, content_type |
| `domains` | org_id, project_id, hostname (normalized, unique), kind (connected/purchased), verification_token, state (`pending_verification→verified→provisioning_tls→active` / `failed` / `removed`), tenant_ref, renewal_date |
| `domain_orders` | org_id, hostname, years, quote (supplier cost + currency, FX rate, buffer, LRD price), quote_expires_at, registrar_ref, state |
| `plans`, `plan_prices` | code, limits JSON; price per duration in LRD |
| `subscriptions` | org_id, plan, period_start/end, grace_until, state (active/grace/paused/cancelled) |
| `entitlements`, `usage_events` | computed limits per org; usage (storage, bandwidth, AI tokens) |
| `orders`, `order_items` | org_id, server-computed total_minor, currency, state (`pending→paid→fulfilled` / `expired` / `fulfillment_failed` / `refunded`), idempotency_key |
| `payments` | order_id, provider, provider_txn_id (unique), amount_minor, currency, network, state |
| `payment_events` | provider, provider_event_id (unique), raw payload (redacted), signature_ok, processed_at |
| `invoices` | sequential number per year (unique), org_id, order_id, totals, pdf_key; immutable; credit notes reference them |
| `ledger_entries` | double-entry: txn_id, account (customer_cash, revenue, ai_credits, domain_cost…), debit/credit minor, currency. Append-only (no UPDATE/DELETE grant) |
| `ai_conversations`, `ai_messages` | project_id, role, content, model, token counts |
| `ai_jobs` | kind (generate/edit), state, model_id, input/output/cached tokens, cost_usd_micros, credits_reserved/settled |
| `ai_credit_ledger` | org_id, delta, reason (grant/reserve/settle/release/topup), job_id |
| `audit_logs` | occurred_at, actor_type (user/admin/system/provider), actor_user_id, organization_id (no FKs), action (`area.verb`), target_type, target_id, before/after (redacted jsonb), ip, request_id. **Append-only** by trigger: UPDATE, DELETE and TRUNCATE refused; DELETE allowed only with `SET LOCAL app.audit_purge = 'on'` (retention, D-25) *(built in 1.3)* |
| `abuse_reports`, `takedowns` | url, category, reporter contact, state, decision, actor |
| `support_tickets` | org_id, subject, channel (whatsapp/email/web), state |

## 7. Publishing engine

**Validate (worker):** files must match an allow-list of extensions (html, css, js, json, txt, xml, svg, png, jpg, webp, gif, ico, woff2, pdf, mp4…), content sniffed vs extension, size and count limits, `index.html` present. Paths are normalized: no `..`, no absolute paths, no NUL bytes, no symlinks, case collisions refused. See `SECURITY.md` §5.

**Store:** each file is written once by content hash. A deployment copies keys under `d/<deploymentId>/<path>` in the private sites bucket (S3 copy is server-side; no re-upload). Content-Type is set from our MIME table. `Cache-Control: public, max-age=31536000, immutable` is safe because the path includes the deployment ID.

**Route (SPIKE):**
- Platform subdomains: one CloudFront distribution for `*.site.231cloud.online` with a wildcard ACM certificate. A **CloudFront Function** (viewer request) reads `Host` and looks it up in **CloudFront KeyValueStore** (`host → deploymentId` plus flags such as `noindex` and `suspended`). It then rewrites the URI to `/d/<deploymentId>/…`, resolving `/` → `index.html` and `/about` → `about/index.html` (we store `.html` pages in both forms at deploy time). Because the cache key contains the deployment ID, tenants and versions can't share cache entries, and **publish/rollback needs no cache purge**: only the KVS update, which propagates within seconds (*to measure*).
- Missing files and custom 404 pages: an origin-response function (Lambda@Edge) maps S3's 403/404 to the deployment's `404.html` (SPIKE: cost and latency).
- Custom domains (D-10): **CloudFront SaaS Manager** multi-tenant distribution, one distribution tenant per customer hostname with a CloudFront-managed certificate, and the same routing function. Unverified: per-tenant pricing, quotas, certificate validation flow. Fallback (AWS only, no other paid service): a small Caddy fleet with on-demand TLS on EC2 behind an NLB.
- Suspended or unpublished hosts map to a static notice page.

**Activate:** a single DB transaction sets `deployments.status = published` and moves the project pointer. It also writes an outbox row, which the worker relays to update the KVS. Publish is complete when the KVS write succeeds; if it fails, the worker retries with backoff, and the dashboard shows "publishing…" until it succeeds. The previous deployment is kept (retention per plan) for rollback.

**Jobs:** pg-boss queues `deploy`, `ai`, `domains`, `payments`, `email`, `maintenance`, stored in a separate `pgboss` schema of the same database. Jobs are enqueued **in the same transaction** as the business change, so a committed order or deployment always has its job (if pg-boss can't share our transaction, a small outbox table does it). Singleton keys make jobs idempotent (`deploy:<deploymentId>`), with bounded retries, exponential backoff and a dead-letter queue shown in admin. Scheduled jobs (reconciliation, renewals, cleanup) use pg-boss cron. A per-project lock prevents two deployments of the same project from racing.

## 8. Preview isolation

- Previews are uploaded to `previews/<previewId>/` (lifecycle: deleted after 24 h) and served at `https://p-<random 24 chars>.preview.231cloud.online`.
- Response headers: `Content-Security-Policy: sandbox allow-scripts allow-forms allow-popups allow-modals; frame-ancestors https://app.231cloud.online`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`.
- The dashboard embeds the preview in `<iframe sandbox="allow-scripts allow-forms allow-popups">` (**never** `allow-same-origin` together with scripts).
- The editor's live preview (before upload) uses `srcdoc` in the same sandbox for speed, with no network access to our API (CSP `connect-src` on the dashboard doesn't include it).
- Messages between the editor and the preview use `postMessage` with origin checks and a schema.

## 9. AI generation

```mermaid
sequenceDiagram
  participant W as Dashboard
  participant A as API
  participant Q as Worker
  participant M as Model (Gemini API)
  W->>A: POST /projects/:id/ai/jobs (prompt, Idempotency-Key)
  A->>A: check plan, reserve credits (ledger), create ai_job
  A-->>W: 202 {jobId}
  W->>A: GET /ai/jobs/:id/events (SSE)
  Q->>M: stream request (system prompt, project context, files schema)
  M-->>Q: streamed tokens / structured files
  Q-->>A: progress via Postgres NOTIFY → SSE
  Q->>Q: validate files (schema, extensions, size, HTML lint, no secrets/remote scripts)
  Q->>A: save as new project version (draft) + upload preview
  Q->>Q: settle credits from actual tokens, release the rest
```

- **Provider interface:** `AiProvider.generateSite(input, onProgress): { files, usage }`, with implementations `GeminiProvider` (Google's `@google/genai` SDK, structured JSON output with a schema, streaming) and `MockAiProvider` (deterministic fixtures for tests). **Gemini API instead of Bedrock: owner decision X-12.** The model ID comes from `GEMINI_MODEL`; default **`gemini-4-hydrogen`** (has a free tier). The Phase 3 eval compares it with `gemini-3.8-flash`, `gemini-4-carbon` and `gemini-3.5-flash-lite` before Rogers picks the model per route (D-05). Prices: `RISKS_AND_COSTS.md` §4.
- **Data use:** development and the alpha run on the **free tier** (owner already uses it; no spend). On the free tier Google uses prompts and responses to improve its products, so before real customers' content goes through it, the owner decides on the paid tier (D-05) and the privacy policy says which applies. The API key is a server secret (Secrets Manager in AWS).
- **Output contract:** structured output (JSON schema) `{ files: [{ path, content }], summary, placeholders[] }`. Prose and shell commands are rejected. Edits return whole changed files plus a list of unchanged paths; the worker applies them to the current version.
- **Prompt context:** Liberia locale pack (LRD formatting, +231, WhatsApp `wa.me` links, Africa/Monrovia, common business types), the brand-neutral starter CSS, accessibility rules, size budget, and the honesty rule (placeholders, no invented facts).
- **Safety:** the model has no tools that touch secrets, billing or deployment. User prompts are untrusted input. Output is treated like an upload: validated, and previewed in the sandbox only. Phishing/abuse classifiers run before publish (`SECURITY.md` §7).
- **Cost control:** per-job caps on input/output tokens and time, per-org concurrency (1 job at a time on Free and Starter), daily spend alarm, prompt caching for the fixed system prompt and the current files, and cost recorded per job (`ai_jobs.cost_usd_micros`).

## 10. Payments (WinAggregator)

```mermaid
stateDiagram-v2
  [*] --> pending: order created (server price, LRD)
  pending --> pending: payment initiated (provider ref)
  pending --> paid: verified webhook + status lookup match amount/currency/order
  pending --> expired: timeout (late success still honoured)
  paid --> fulfilled: entitlement / domain registered
  paid --> fulfillment_failed: provisioning error
  fulfillment_failed --> fulfilled: retry
  fulfillment_failed --> refunded: manual refund / credit per policy
```

- `PaymentProvider` interface: `initiate(attempt) → { providerRef, status }`, `verifyWebhook(rawBody, headers)`, `getStatus(providerRef)`. WinAggregator ("Winlib") API from its merchant docs: `docs/integrations/WINAGGREGATOR.md`. Mobile money collection `POST /{mtn|orange}/payments` (amount in minor units, `LRD`, phone, `external_id`, `Idempotency-Key`), status `GET /{provider}/payments/{id}`, webhooks signed with HMAC-SHA256 over `timestamp.rawBody` (5-minute window, retried up to 8 times, deduplicated on `X-Winlib-Delivery`). The customer picks MTN MoMo or Orange Money at checkout. **No payouts from the app** (refunds by an admin in the provider dashboard, D-23); no cards (USD only, D-24).
- Browser redirects are never proof of payment. Only a verified webhook confirmed by a status lookup marks a payment paid. A scheduled reconciliation job queries pending payments and compares settlement reports.
- One DB transaction marks the order paid, writes ledger entries and an outbox row for fulfillment. Unique `provider_txn_id` / `provider_event_id` stop double crediting.
- Separate sandbox and production credentials per environment; `PAYMENT_MODE=mock|sandbox|live`. Production refuses to start with `mock`.

## 11. Domains

- `DomainRegistrar` interface: `checkAvailability`, `getPrice`, `register`, `renew`, `getStatus`, `setNameservers`, `getAuthCode`. Mock adapter first, then the chosen reseller (D-08). `DnsProvider` interface over **Route 53** (one hosted zone per purchased domain, ~US$0.50/month each, passed into the price).
- **Purchase:** quote (supplier price × FX rate × (1 + buffer) + fees + margin, rounded to whole L$, valid 15 min) → order → payment → re-check availability and price → register → create zone + records (apex alias/CNAME to our edge, `www`) → create CloudFront tenant + certificate → state `active` → email.
- **Connect existing:** TXT `_231cloud-verify.<host>` token → once verified, CNAME (or A/ALIAS for apex) instructions → certificate → active. A domain is periodically re-checked; if DNS no longer points to us, it is flagged, and on removal the tenant binding is deleted (prevents takeover).

## 12. Environments and delivery

| Env | Purpose | Payments | AI | Registrar |
|---|---|---|---|---|
| local | **No Docker.** Portable PostgreSQL started by `pnpm db:start` (`embedded-postgres`, data in `.data/`); object storage = local folder driver; email = console/file driver | mock / WinAggregator test key | mock (optional real with a dev key) | mock |
| staging | AWS, separate account | WinAggregator sandbox | real, low caps | reseller sandbox/OT&E |
| production | AWS, separate account | live (after owner approval) | real | live |

GitHub Actions (built in 1.10, X-23; `.github/workflows/ci.yml`): format, lint, typecheck and dependency audit; unit + integration tests (portable PostgreSQL started by the test setup); a production build of the web app with Playwright E2E against the local stack (API, worker, `next start`, portable PostgreSQL) and JavaScript budget checks. Linux runners, read-only token, no secrets, actions pinned by commit SHA. Still to come (Phase 2, from 2.3): `terraform plan` on PRs, container images, GitHub OIDC to AWS. Deploys to staging on merge, and to production on a manual approval. Database migrations run as a separate step before the new version starts. Migrations are forward-only and backward-compatible with the running version.

## 13. Observability

Pino JSON logs with `requestId`, `userId`, `orgId` (no secrets, no full payment payloads) → CloudWatch Logs. Metrics: publish duration/success, AI job cost/latency/failures, payment state counts, queue depth, DLQ size. Error tracking: CloudWatch only (logs + metric filters + alarms; D-17, no extra paid service). Alarms: 5xx rate, DLQ non-empty, payments stuck in `paid` without fulfillment > 15 min, daily AI spend, AWS budget. Status page for customers.

## 14. Testing strategy

- **Unit (Vitest):** validators (ZIP, paths, MIME), pricing/FX/rounding, ledger, state machines, CloudFront Function routing logic.
- **Integration (Vitest + Supertest + portable PostgreSQL, a fresh database per test file):** every route, including authorization tests (*user A can't read/modify org B*), CSRF, rate limits, idempotency, webhook duplicates/mismatches.
- **E2E (Playwright, installed Edge, axe for WCAG 2.2 AA):** since 1.8: sign-up and email confirmation, sign-in errors, password reset, safe redirects, teams, roles in the UI, account, sessions, command menu, themes, no sideways scrolling at 360 px. Next: paste → publish → visit; ZIP upload; AI generate with mock provider; rollback; checkout with mock payment; domain connect with mock DNS.
- **Evals (Phase 3):** a golden set of Liberian business prompts scored for validity, accessibility, honesty (no invented facts) and cost.
- **Security tests:** ZIP bomb, traversal, symlink, polyglot files, preview escape attempts, SSRF probes (when import exists).

## 15. Architecture decisions to record (ADRs)

ADR-001 Modular monolith + worker · ADR-002 PostgreSQL + Drizzle · ADR-003 Three-domain isolation · ADR-004 Edge routing via CloudFront Function + KVS · ADR-005 Custom domains via CloudFront SaaS Manager (after spike) · ADR-006 Server-side sessions over JWT · ADR-007 Integer minor units + double-entry ledger · ADR-008 Transactional outbox for jobs · ADR-009 Prepaid passes, no auto-debit · ADR-010 AI provider abstraction with structured file output. Each ADR goes in `docs/adr/NNN-title.md` when the owner approves it.
