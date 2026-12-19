# Implementation roadmap

> Status: **proposed** (2026-12-17). Indicative 14–18 weeks for a small team (README §16), longer if one person builds it. Order of value: **paste → live URL first, then AI, then commerce** (README §18). Every phase ends at an **exit gate** that includes the `SECURITY.md` §10 gate. Work is done in small increments: each one is planned, built, tested, documented and reviewed before the next starts.

Size: S ≤ 1 day · M 2–4 days · L 1–2 weeks. Priority: P0 must-have for the phase, P1 should-have.

## Phase 0: Discovery and decisions (week 1–2)

| # | Task | Owner | P | Status |
|---|---|---|---|---|
| 0.1 | Inspect repo, write PRD, architecture, security, brand, roadmap, risks, decisions | Claude | P0 | ✅ drafts done |
| 0.2 | Owner review and approval of architecture + brand direction | Owner | P0 | ⏳ |
| 0.3 | WinAggregator merchant docs + test key | Owner | P0 | ✅ docs received 2026-12-17; send the open questions (`docs/integrations/WINAGGREGATOR.md` §9) |
| 0.4 | Registrar: Route 53 Domains (D-08); check TLDs, prices, credit coverage | Owner | P1 | ⏳ |
| 0.5 | Domain `231cloud.online`; free trademark searches (LIPO/ARIPO/WIPO) and social handles | Owner | P0 | ✅ domain bought 2026-12-17; searches ⏳ |
| 0.6 | AWS accounts (Organization: staging, production), budgets; Gemini API key from AI Studio | Owner | P0 | ⏳ |
| 0.7 | 20 customer interviews; willingness to pay in LRD; observe 5 people publishing on a phone | Owner/team | P0 | ⏳ |
| 0.8 | Hands-on HTMLHost test (`COMPETITOR_AUDIT.md` §6) | Claude/team | P1 | ⏳ |
| 0.9 | Business registration and tax rules from official sources (no paid review) | Owner | P1 | ⏳ |

**Exit gate:** owner approves scope, architecture (ADRs 001–010), brand direction; D-02…D-06 decided or explicitly deferred (D-01 name: decided, 231Cloud).

## Phase 1: Foundation (weeks 2–4) ← **we are here**

**Status (17 Dec 2026):** 1.1 + 1.2 ✅ done (plan `prompts/1.1-monorepo-and-local-stack.md`). Also delivered early from 1.3/1.4: Drizzle client and migrator, first migration (extensions), request IDs, Pino, error envelope, health check, security headers. 1.3 ✅ done 17 Dec 2026: tables users, sessions, email_tokens, organizations, memberships, audit_logs (append-only), sample seed. 1.4 ✅ done 17 Dec 2026: route helper with Zod validation of requests and responses, OpenAPI 3.1 document, JSON-only bodies, PostgreSQL-backed rate limiter (600/minute per IP), `TRUST_PROXY_HOPS`. 1.5 ✅ done 17 Dec 2026: register, verify email, sign in/out, password reset, sessions list, profile; Argon2id, `__Host-` sessions, CSRF, strict per-email limits, no enumeration. 1.6 ✅ done 17 Dec 2026: organization routes (list, create team, read, rename, members), membership check with 404 for outsiders and 403 by role, `TenantScope` for tenant queries, permission matrix (X-19), ownership rules in PostgreSQL, cross-tenant suite and route/table coverage guards. 1.7 ✅ done 17 Dec 2026: shadcn/ui (Base UI) set up in `packages/ui`, app and brand looks in light and dark, 20 components plus logo, status dot and theme switch, contrast test for every colour pair, `/design` preview page. Found: the Next.js runtime alone exceeds the 100 KB landing budget (D-26). 1.8 ✅ done 18 Dec 2026: sign-up, sign-in, email confirmation, forgot/reset password; dashboard frame in the Vercel-dashboard style (top bar, organization switcher, tabs, `Ctrl K` command menu, light/dark); organization settings and members; account settings and sessions; CSP with per-request nonces, security headers, safe sign-in redirects (X-21); browser tests on Edge with axe (24 tests). Also fixed: the API and worker restarted whenever Next.js read a shared file on Windows (`scripts/dev-watch.ts`), and idle API connections now stay open 65 s. Open: the dashboard loads 361 KB of JavaScript against a 250 KB budget (D-27). 1.9 ✅ done 18 Dec 2026: projects (create, list, open, rename, delete) in the API and dashboard; address rules, reserved list, live availability check, 10 projects per organization, deleted addresses held 30 days (X-22); `projects` and `slug_reservations` tables; `Ctrl K` lists projects; 7 new browser tests. 1.10 ✅ done 19 Dec 2026 (waiting for the first green run on GitHub): GitHub Actions CI on Linux with three jobs (format/lint/types/audit; Vitest unit + integration with portable PostgreSQL; the full Playwright suite on Chromium against a production build), no secrets, actions pinned by SHA, Dependabot; `pnpm test:e2e:run` runs the browser tests against a production build locally too; JavaScript ceilings in CI (sign-in 222 KB, dashboard 345 KB; X-23). **Next: 1.11** invitations.

| # | Increment | Size | P | Depends on |
|---|---|---|---|---|
| 1.1 | pnpm monorepo, TypeScript, ESLint/Prettier, Vitest, `packages/config`, Node LTS pin, `.env.example` | M | P0 | 0.2 |
| 1.2 | Local stack without Docker: portable PostgreSQL (`pnpm db:start`), pg-boss, local storage + console mail drivers; `pnpm dev` runs web + api + worker | M | P0 | 1.1 |
| 1.3 | `packages/db`: Drizzle setup, migrations, seed; tables users, sessions, email_tokens, organizations, memberships, audit_logs | M | P0 | 1.2 |
| 1.4 | Express API skeleton: request IDs, Pino, error envelope, Zod validation, OpenAPI, health check, rate limiter, security headers | M | P0 | 1.3 |
| 1.5 | Auth: register, verify email, sign in/out, reset, sessions list; Argon2id; CSRF | L | P0 | 1.4 |
| 1.6 | Tenancy: personal org on sign-up, membership middleware, scoped repositories, **cross-tenant test suite** | M | P0 | 1.5 |
| 1.7 | `packages/ui`: tokens + base components (Button, Field, Card, Badge, Toast, Dialog) + brand preview route | M | P0 | 0.2 brand |
| 1.8 | Next.js app: shadcn/ui set-up (tokens mapped, light/dark), marketing shell, sign-up/in pages, dashboard shell in the Vercel-dashboard style (X-17), projects list (empty state) | M | P0 | 1.5, 1.7 |
| 1.9 | Project CRUD (API + UI), slug rules + reserved list | M | P0 | 1.6 |
| 1.10 | GitHub Actions: lint, typecheck, unit, integration (portable PostgreSQL), Playwright smoke | M | P0 | 1.1 |
| 1.11 | Organization invitations and members: invite by email (role chosen by owner/admin), accept, change role, remove, leave, transfer ownership, delete a team organization (ACC-5). Before the private beta at the latest | M | P1 | 1.6, 1.8 |

**Exit gate:** auth and tenant-isolation tests pass in CI; a user signs up, verifies email and creates a project locally. _Status 19 Dec 2026:_ the auth, CSRF, rate-limit and cross-tenant suites are part of the CI test job, and the browser tests cover sign-up, email confirmation and project creation; the gate is met once the first CI run on GitHub is green. 1.11 (invitations, P1) can follow before the private beta.

## Phase 2: Publishing (weeks 4–7)

| # | Increment | Size | P |
|---|---|---|---|
| 2.1 | **SPIKE:** CloudFront + Function + KeyValueStore routing for `*.sites-domain` from private S3; measure pointer-switch time; 404 handling | M | P0 |
| 2.2 | **SPIKE:** custom domain via CloudFront SaaS Manager tenant (cert, DNS, pricing, quotas). Write ADR-005 with the result | M | P0 |
| 2.3 | Terraform: staging VPC, RDS, ECS, ALB, S3 buckets, CloudFront (sites + previews), Route 53 (zone for `231cloud.online`), ACM, IAM, GitHub OIDC | L | P0 |
| 2.4 | Project files + versions; editor (Monaco desktop, light editor on phones), autosave | L | P0 |
| 2.5 | Isolated preview (`preview.231cloud.online`, CSP sandbox) + device widths | M | P0 |
| 2.6 | ZIP upload with full validation suite (bombs, traversal, symlinks, MIME) | M | P0 |
| 2.7 | Deployment pipeline: worker, states, immutable keys, KVS update via outbox, per-project lock, SSE progress | L | P0 |
| 2.8 | Rollback, unpublish, export ZIP, deployment history | M | P0 |
| 2.9 | Publish-success panel (copy / WhatsApp share), free-site badge | S | P1 |
| 2.10 | Submit `site.231cloud.online` and `preview.231cloud.online` to the Public Suffix List; Search Console + Safe Browsing monitoring | S | P0 |

**Exit gate:** on staging, a real static site published by paste and by ZIP is live on HTTPS at its subdomain; rollback works within 10 s; preview isolation tests pass.

## Phase 3: AI builder (weeks 7–9)

| # | Increment | Size | P |
|---|---|---|---|
| 3.1 | `AiProvider` interface + mock provider + fixtures | S | P0 |
| 3.2 | Gemini adapter (`@google/genai`), streaming, structured file output (JSON schema), usage capture | M | P0 |
| 3.3 | Credits: plan allowance, reserve/settle/release ledger, per-job caps, kill switch, spend alarm | M | P0 |
| 3.4 | Generate flow UI: guided prompt form, live progress, cancel, preview, publish | L | P0 |
| 3.5 | Refine by chat + file edits; versions + diff view | L | P0 |
| 3.6 | Liberia context pack + honesty rules; **eval set** (≥ 30 prompts) scored for validity, accessibility, honesty, cost | M | P0 |
| 3.7 | Model/effort comparison on the eval → owner decision D-05 (model per route, allowances, prices) | S | P0 |

**Exit gate:** an AI-generated site publishes on staging; cost per job measured; caps and kill switch verified; eval pass rate agreed with owner.

## Phase 4: Commerce (weeks 9–12)

| # | Increment | Size | P |
|---|---|---|---|
| 4.1 | Plans/prices/entitlements tables; pricing page from DB; usage metering + enforcement | M | P0 |
| 4.2 | Orders, payments, payment_events, ledger, invoices/receipts (LRD), outbox | L | P0 |
| 4.3 | Mock payment adapter (blocked in production) + checkout UI | M | P0 |
| 4.4 | WinAggregator adapter (test key) per `docs/integrations/WINAGGREGATOR.md`: collect (MTN, Orange), status polling, HMAC webhooks, delivery dedupe, reconciliation job | L | P0 |
| 4.5 | Prepaid passes: expiry, grace, pause, reminders | M | P0 |
| 4.6 | Domain connect (TXT verify, CNAME, cert, states) | M | P0 |
| 4.7 | Registrar adapter (mock → Route 53 Domains): search, quote (FX buffer), purchase after payment, Route 53 zone, cert, renewals | L | P0 |
| 4.8 | Paid-but-failed handling: `fulfillment_failed` queue, retry/credit/refund actions | M | P0 |
| 4.9 | Tests: duplicate/late/forged webhooks, amount mismatch, expired quote, provider outage | M | P0 |

**Exit gate:** sandbox payments and domain orders work end to end; duplicate webhooks and fulfillment failures are tested; ledger invariants hold.

## Phase 5: Private beta (weeks 12–14)

Admin console (users, projects, takedown, abuse inbox, transactions, provisioning failures, audit log, MFA) · abuse heuristics at publish · support (free WhatsApp Business app, help articles) · backups + **restore test** · runbooks · production Terraform · internal review of auth + payments · 10–20 pilot users, weekly feedback.

**Exit gate:** pilot users active, critical defects closed, restore tested, runbooks written.

## Phase 6: Public MVP (weeks 14–18)

WinAggregator merchant approval + **live payment test (owner approval)** · registrar live · policies published (Terms, Privacy, AUP, Refunds, Domain agreement) · monitoring/alarms/status page · onboarding polish · self-run OWASP ZAP scan · launch checklist.

**Exit gate:** owner signs off production readiness; first live payment verified and reconciled.

## After MVP (each needs its own business case)

Phone OTP sign-in, form submissions service, import from URL, GitHub deploys and static framework builds (isolated build workers), templates, collaboration, analytics, `.lr` domains, business email, CLI/API/MCP for developers.

## Next increment

**1.11** invitations. Done so far: 1.1 + 1.2 (monorepo, local stack, pg-boss, health check), 1.3 (accounts schema), 1.4 (API skeleton), 1.5 (auth), 1.6 (tenancy), 1.7 (UI foundation), all 17 Dec 2026; 1.8 (web app shell) and 1.9 (projects), 18 Dec 2026; 1.10 (CI), 19 Dec 2026.
