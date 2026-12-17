# 231Cloud — Liberia-first website publishing platform

> Working name only. Build with AI. Publish in seconds. Pay in LRD.

## 1. Product brief and instructions for Claude Code

Build a production-oriented, multi-tenant SaaS that lets Liberian students, developers, businesses and institutions create and publish static websites without international cards or hosting expertise. Take HTMLHost (https://htmlhost.co/) as a reference for frictionless HTML publishing, not as a design to copy. Its current features have not been independently audited; validate the reference before making competitive claims. Our differentiation is AI creation and editing, local payments, automated domains, local support and low-bandwidth usability.

Use Node.js with Express, TypeScript and Drizzle ORM, **not NestJS**. Start by inspecting the repository, documenting assumptions, and proposing a phased implementation plan. Do not overwrite existing work. Create `docs/BRAND_GUIDELINES.md`, `docs/ARCHITECTURE.md`, `docs/PRODUCT_REQUIREMENTS.md`, `docs/ROADMAP.md`, and `docs/SECURITY.md`. Implement in small tested increments. Do not claim integrations work until verified. Never deploy paid infrastructure or perform live financial transactions without owner approval.

## 2. Product principles

- Liberia first: English, +231 phone numbers, Africa/Monrovia time zone, LRD throughout customer-facing pricing, checkout, invoices, credits and analytics.
- Publish from pasted HTML in as few steps as possible; CSS and JavaScript optional.
- AI website builder is a core MVP feature, not a later add-on.
- Users own their content and can export source files; domain ownership and transfer rights must be clear.
- Mobile-first, accessible, lightweight on slow connections; no international card required for customers.
- Static sites only initially; no arbitrary server-side code execution.
- WinAggregator is the selected payment gateway. Confirm its actual API, LRD denomination, supported networks, merchant approval, fees, settlement and refund process before live launch.

## 3. MVP scope

| Capability | Acceptance criteria |
|---|---|
| Accounts | Register, sign in, verify email, reset password, manage profile |
| Code publishing | Paste HTML/CSS/JS, preview safely, save and publish |
| AI builder | Generate a static site from a prompt, refine via chat, inspect/edit/export source |
| Upload | Upload ZIP containing index.html and supported assets; validate and enforce quotas |
| Hosting | Unique platform subdomain, HTTPS, immutable deployments, rollback and unpublish |
| Dashboard | Projects, deployment status, usage, domains, billing, support |
| Domains | Connect existing domains; search, purchase and renew through verified reseller integration |
| Payments | WinAggregator LRD checkout, verified payment status, receipts, entitlements and reconciliation |
| Administration | Users, projects, abuse reports, transactions, provisioning failures and audit logs |

GitHub imports, advanced analytics, collaboration and template marketplace can follow the first public MVP. Do not block the private alpha on payment or registrar credentials; use explicitly labeled mocks and provider adapters.

## 4. User journeys

### Direct publishing
1. Create project and choose an available slug.
2. Paste HTML; optionally add CSS and JS or upload assets.
3. Preview on desktop/mobile in an isolated sandbox.
4. Click Publish; backend validates files and creates an immutable deployment.
5. Receive `https://my-project.<customer-sites-domain>`; copy/share URL.
6. Edit and republish, roll back or export files.

### AI builder
1. Describe a website (e.g. a Monrovia restaurant with LRD menu and WhatsApp contact).
2. AI generates structured static files; validate output and display preview.
3. Ask for changes or edit files directly; maintain version history.
4. Publish through the same deployment pipeline as manual projects.

### Domains and payments
Search domain -> obtain time-limited price quote -> create order -> initiate WinAggregator checkout -> verify payment server-side -> register domain through reseller -> configure DNS and TLS -> activate and notify. Existing domains use ownership verification and DNS instructions. Handle paid-but-failed provisioning explicitly; never silently discard payment.

## 5. Technology stack

| Layer | Choice |
|---|---|
| Frontend | Next.js App Router, React, TypeScript, Tailwind CSS, shadcn/ui |
| API | Node.js LTS, Express, TypeScript, Zod, OpenAPI |
| Database | PostgreSQL + Drizzle ORM + drizzle-kit migrations (proposed default; confirm with owner if MySQL preferred) |
| Authentication | Secure server-side sessions, HttpOnly/Secure cookies, Argon2id passwords, CSRF protection |
| Editor | Monaco Editor, file tree, responsive preview |
| Jobs | Redis + BullMQ, separate Node.js worker |
| AI | Amazon Bedrock via AWS SDK v3, provider abstraction; model configurable |
| Storage | AWS S3 private buckets, immutable deployment prefixes |
| Delivery | CloudFront + tenant-aware routing, ACM TLS; evaluate CloudFront SaaS Manager for custom domains |
| DNS | Route 53 or Cloudflare API behind adapter; choose one authoritative provider |
| Domains | Registrar/reseller adapter; evaluate API access, pricing, renewal and transfer policies |
| Payments | WinAggregator adapter, sandbox and production separated |
| Email | SES or transactional provider |
| Observability | Pino structured logs, CloudWatch, error tracking |
| Testing | Vitest, Supertest, Playwright |
| Tooling | pnpm workspaces, ESLint, Prettier, Docker Compose, GitHub Actions |
| Infrastructure | AWS EC2 or managed containers for API/workers; infrastructure as code (Terraform or CDK) |

Use current stable compatible versions and lock dependencies. AWS credits are temporary; verify eligibility and expiry. Do not assume Bedrock or registrar costs are covered.

## 6. Repository structure

```text
apps/
  web/                 # Next.js dashboard and marketing site
  api/                 # Express API, routes, middleware, services
  worker/              # BullMQ provisioning and AI jobs
packages/
  db/                  # Drizzle schema, migrations, seed
  contracts/           # Zod schemas and shared types
  ui/                  # shared UI components and design tokens
  providers/           # AI, payments, DNS, registrar, storage adapters
  config/              # shared tooling configuration
infra/                 # infrastructure as code
docs/                 # product, brand, architecture, security, runbooks
tests/                # integration and E2E tests
```

## 7. Architecture and publishing engine

```mermaid
flowchart TD
  U[Customer] --> W[Next.js dashboard]
  W --> A[Express API]
  A --> D[(PostgreSQL / Drizzle)]
  A --> Q[Redis / BullMQ]
  Q --> J[Node.js workers]
  J --> B[Bedrock]
  J --> S[Private S3 deployments]
  J --> R[Registrar / DNS APIs]
  A --> P[WinAggregator]
  P --> H[Verified webhook endpoint]
  H --> D
  H --> Q
  V[Website visitor] --> C[CDN / TLS]
  C --> T[Tenant-aware routing]
  T --> S
```

Separate control plane (accounts, billing, project management) from public content delivery. Use a separate registrable domain for customer sites, not the dashboard's cookie domain. Reserve platform slugs and normalize hostnames. Configure wildcard DNS/TLS for platform subdomains. Resolve validated hostnames to active deployment IDs; ensure cache keys isolate tenants and versions. Keep S3 private with authorized CDN access. Use immutable assets and atomically switch the active deployment pointer only after validation succeeds. Purge/update routing caches on publish and rollback. Custom domains require ownership verification, certificate issuance and explicit lifecycle states. Prototype routing and TLS before scaling; do not assume a wildcard certificate covers arbitrary customer domains.

Deployment states: `queued -> validating -> uploading -> ready -> published` or `failed`; separate active pointer from job status. Use idempotent jobs, bounded retries, dead-letter handling and per-project concurrency locks. Preserve last known good deployment on failure.

## 8. Database model

Use UUIDs, UTC timestamps, foreign keys, unique constraints and transactional updates. Every tenant-owned query must enforce ownership or membership.

- `users`, `sessions`, `organizations`, `memberships`
- `projects` (owner, slug, status, activeDeploymentId)
- `project_files`, `deployments`, `deployment_files` (object keys, checksums, size)
- `domains` (normalized hostname, ownership verification, DNS/TLS state, renewal date)
- `domain_orders` (quote, registrar reference, status, expiry)
- `plans`, `subscriptions`, `entitlements`, `usage_events`
- `orders`, `payments`, `payment_events`, `invoices`, `ledger_entries`
- `ai_conversations`, `ai_messages`, `ai_jobs`, `ai_credit_ledger`
- `audit_logs`, `abuse_reports`, `support_tickets`

Store LRD monetary amounts as integer minor units internally, never floating point. Verify gateway-specific amount representation at the adapter boundary. Store provider currency, FX quote and supplier cost separately for internal accounting. Unique provider event/transaction IDs prevent double crediting. Maintain immutable financial records and reconcile against settlements.

## 9. API outline

Version all endpoints under `/api/v1`. Validate input/output, paginate lists, enforce rate limits and authorization. Use consistent error envelopes and request IDs.

```text
POST /auth/register | /auth/login | /auth/logout
GET  /me
GET/POST /projects
GET/PATCH/DELETE /projects/:id
PUT  /projects/:id/files
POST /projects/:id/uploads
POST /projects/:id/deployments
GET  /projects/:id/deployments
POST /projects/:id/deployments/:deploymentId/activate
POST /projects/:id/unpublish
POST /projects/:id/ai/jobs
GET  /ai/jobs/:id
GET  /domains/search
POST /domains/connect
POST /domains/orders
GET  /domains/:id/status
POST /domains/:id/renew
GET  /plans
POST /checkout
GET  /payments/:id
POST /webhooks/winaggregator
GET  /billing/invoices
GET  /usage
POST /abuse/reports
```

## 10. AI generation design

Use a provider-neutral interface. Prompt the model to return validated structured files (path, content), not prose or executable server commands. Generate HTML/CSS/JS only. Supply local context: LRD, +231, Liberian business types and lightweight responsive designs. Never invent real addresses, phone numbers, testimonials or business claims; use labeled placeholders. No model access to secrets, billing actions or deployment credentials. Preview on isolated origin with sandboxed iframe and restrictive CSP; do not combine same-origin and script privileges on the control-plane origin. Treat AI output and uploaded code as untrusted. Limit tokens, file sizes, generation concurrency and cost per request. Reserve credits before generation, settle actual usage and release reservation on failure. Track model costs, retries and user-approved revisions. Contact forms require a separately implemented secure service; static HTML alone cannot process submissions.

## 11. Payments and domain provisioning

Implement `PaymentProvider` and `DomainRegistrar` interfaces with mock and real adapters. Obtain official WinAggregator merchant documentation and sandbox credentials. Confirm Orange Money/MTN support, currency units, signature verification, status lookup, settlement timing, fees and refunds. Never invent endpoints or webhook signatures.

Payment flow: create immutable server-priced order -> initiate payment -> pending -> verify webhook authenticity and provider transaction status/amount/currency/order -> transactionally mark paid and enqueue fulfillment -> issue receipt. Handle duplicates, delayed events, mismatches, failed payments and reconciliation. Do not trust browser redirects as proof. No automatic recurring debit unless provider explicitly supports consent and mandates; otherwise send renewal reminders and offer manual payment.

Domain flow: recheck availability and price before purchase, verify registrant details and consent, register only after verified payment, track renewal/expiration and transfer rights. If registration fails after payment, record fulfillment failure and use documented refund/credit/manual resolution policy. Investigate .lr registry requirements separately; do not promise .lr availability until supported.

## 12. Security and reliability

- Tenant authorization on every resource; admin RBAC, MFA and audit logs.
- Validate ZIP paths, reject traversal/symlinks/zip bombs, enforce file count and decompressed size limits, scan uploads and serve correct MIME types.
- Prevent SSRF in imports, restrict external fetches, block private network destinations and redirects to them.
- Isolate untrusted HTML/JS from dashboard cookies, credentials and APIs; implement CSP and safe preview messaging.
- Rate limit auth, publishing, AI, domain search and checkout; prevent spam, phishing, malware and resource abuse; provide reporting and takedown workflow.
- Secrets in environment/Secrets Manager, least-privilege IAM, encrypted transport/storage, dependency scanning and no sensitive logs.
- Backups, tested restore, monitoring, incident runbooks, spending alarms and hard application quotas (AWS budget alerts alone do not cap spending).
- Verify DNS ownership before routing; remove stale bindings safely to prevent subdomain takeover.
- Publish terms, privacy, acceptable use, cancellation and renewal policies; obtain local legal/accounting review.

## 13. Brand guidelines — Claude deliverable

Create a complete brand system in `docs/BRAND_GUIDELINES.md` and implement tokens in the frontend. Treat 231Cloud as a placeholder; propose 3–5 distinctive names with rationale, check availability/trademarks before adoption. The brand should feel modern, trustworthy, approachable and proudly Liberian without relying on flag clichés or copying competitors.

Propose logo/wordmark concepts, favicon, light/dark palettes with HEX values, accessible contrast, typography, spacing, radii, shadows, iconography, imagery, voice, button/form styles, responsive grid, loading/empty/error states and example applications. Use a restrained palette, strong readability, clear hierarchy and lightweight assets. Provide SVG logo concepts only if original and suitable. Build a reusable component library and a brand preview page. Use LRD labels consistently (`L$1,500` or `LRD 1,500`), local examples and plain English. Do not invent customer testimonials or trust badges. Obtain owner approval before finalizing brand.

## 14. Business model (hypotheses, not approved prices)

| Plan | Monthly price | Proposed limits |
|---|---:|---|
| Free | L$0 | 1 site, platform subdomain, 3 AI requests, limited storage/bandwidth |
| Starter | L$500 | 3 sites, custom domain connection, 15 AI requests |
| Pro | L$1,500 | 10 sites, 50 AI requests, deployment history |
| Business | L$4,500 | 25 sites, 150 AI requests, priority support |

Domain registration and renewal billed separately in LRD; price from supplier cost, FX buffer, fees and margin. AI top-ups, premium templates, managed migration and maintenance are additional revenue. Avoid unlimited plans. Define storage, bandwidth, AI token ceilings and support limits after benchmarking. Do not advertise features not yet shipped.

Monthly subscription revenue example: 100 customers at average L$1,000 = L$100,000 gross; 500 = L$500,000 gross. Not profit or a demand forecast. Calculate contribution margin per plan = revenue minus payment fees, AI, hosting, bandwidth, support and other variable costs. Track FX exposure since suppliers may bill in foreign currencies. Model conservative/base/high scenarios and post-credit costs before setting prices.

## 15. Go-to-market and operations

Start with Monrovia students, freelance developers, small businesses, schools, hotels and NGOs. Interview at least 20 prospective customers, validate willingness to pay in LRD, test payment onboarding and observe real publishing sessions. Recruit 10–20 pilot users, then target 20 paying customers before scaling. Offer demos, campus workshops, WhatsApp support, referral incentives with abuse controls, and partnerships with local developers and institutions. Avoid unsupported claims of being Liberia's first or cheapest provider.

Team: product/technical lead, backend/infrastructure developer, frontend developer, UX designer, branding/growth lead; roles may overlap. Assign ownership for payments, security, support and finance. Establish founder agreements, IP ownership, decision rights and loan terms before accepting funding. Track weekly milestones and customer feedback.

Metrics: time to first publish, activation rate, AI generation success/cost, deployment success, payment conversion, paid retention, churn, gross margin, support response time and abuse incidents. Define baseline targets after pilot.

## 16. Delivery roadmap (indicative 12–16 weeks; adjust to team capacity)

| Phase | Deliverables | Exit gate |
|---|---|---|
| 0: Discovery (week 1) | Interviews, competitor audit, brand concepts, payment/registrar feasibility, cost model | Owner approves scope and architecture |
| 1: Foundation (weeks 2–3) | Monorepo, auth, Drizzle migrations, dashboard, CI, local Docker | Auth and tenant isolation tests pass |
| 2: Publishing (weeks 4–5) | Editor, ZIP upload, preview, S3, subdomains, TLS, rollback | Real static site publishes and rolls back safely |
| 3: AI (weeks 6–7) | Bedrock adapter, generation/editing, versioning, usage limits | AI-generated site publishes; cost limits verified |
| 4: Commerce (weeks 8–10) | WinAggregator sandbox, ledger, plans, domain adapter, DNS/TLS | Duplicate webhooks and fulfillment failures tested |
| 5: Private beta (weeks 11–12) | Admin, support, security, backups, pilot feedback | 10–20 pilot users; critical defects resolved |
| 6: Public MVP (weeks 13–16) | Merchant approval, live integration, monitoring, policies, onboarding | Approved production readiness and live payment test |

Future: GitHub deploys and static framework builds (isolated build workers), template marketplace, team collaboration, analytics, managed business email, application hosting, databases, VPS, object storage and optional integration with the existing tunneling project. Each requires its own business case and security review. Do not build a general-purpose cloud platform before validating static hosting.

## 17. Local development and configuration

Target commands to implement (not yet guaranteed to exist):

```bash
corepack enable
pnpm install
cp .env.example .env
docker compose up -d postgres redis
pnpm db:migrate
pnpm dev
pnpm test
pnpm lint
pnpm typecheck
```

Provide `.env.example` with placeholders only: `DATABASE_URL`, `REDIS_URL`, `SESSION_SECRET`, `APP_URL`, `CUSTOMER_SITES_DOMAIN`, `AWS_REGION`, `S3_BUCKET`, `BEDROCK_MODEL_ID`, `PAYMENT_MODE`, `WINAGGREGATOR_API_KEY`, `WINAGGREGATOR_WEBHOOK_SECRET` (if supported), registrar and DNS credentials. Use IAM roles in production rather than long-lived AWS keys. Never commit `.env`.

## 18. Definition of done and first sprint

- [ ] Inspect repository and document assumptions, ADRs and owner decisions.
- [ ] Audit HTMLHost reference and comparable publishing/AI workflows.
- [ ] Create brand guidelines and design tokens; request approval.
- [ ] Scaffold pnpm monorepo, Express API, Next.js UI, worker and Drizzle schema.
- [ ] Add Docker Compose, migrations, seed, CI and test harness.
- [ ] Implement authentication, project CRUD and tenant isolation tests.
- [ ] Build editor and safe preview, then real publishing vertical slice.
- [ ] Add AI provider mock and verified Bedrock integration.
- [ ] Add payment and registrar mocks, then official sandbox integrations.
- [ ] Run end-to-end tests, security review, backup restore and cost review.

A feature is done only when it has working implementation, validation, authorization, error handling, tests and documentation. Production launch requires explicit owner approval. Prioritize the complete paste-code-to-live-URL journey first, then AI generation, then commerce. Maintain a decision log for unresolved items rather than guessing.
