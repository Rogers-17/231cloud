# Decision log

> Every unresolved item lives here instead of being guessed (README §18). Status: **Proposed** (recommendation waiting for the owner), **Decided** (date + who), **Deferred**. When a decision is made, update this file and, for architecture, add an ADR in `docs/adr/`.

## Decided

| ID | Decision | Date | By |
|---|---|---|---|
| X-01 | Node.js + Express + TypeScript + Drizzle; **no NestJS** | 2026-12-17 | Owner (brief) |
| X-02 | All customer-facing prices, invoices and transactions in **LRD** | 2026-12-17 | Owner |
| X-03 | **WinAggregator** is the designated payment provider | 2026-12-17 | Owner |
| X-04 | Core MVP: AI builder, direct HTML publishing, free subdomains, static hosting, domain management | 2026-12-17 | Owner |
| X-05 | Static sites only at first; no customer server code | 2026-12-17 | Owner (brief) |
| X-06 | Brand name **231Cloud** (Pepperbird dropped: not available); Bricolage Grotesque kept as display/wordmark font. Trademark and domain checks still to do (`BRAND_GUIDELINES.md` §2.1) | 2026-12-17 | Owner |
| X-07 | Logo: **concept A, cloud at sunrise** (we finalize the clean vectors ourselves; no designer purchase) | 2026-12-17 | Owner |
| X-08 | **No Redis/BullMQ:** background jobs on PostgreSQL with **pg-boss**; rate limits and live progress on Postgres too (README §5 changed) | 2026-12-17 | Owner |
| X-09 | **No Docker for local development:** portable PostgreSQL via a pnpm script, local folder for object storage, console email | 2026-12-17 | Owner |
| X-10 | WinAggregator merchant API docs received (signed-in docs, summarized in `docs/integrations/WINAGGREGATOR.md`) | 2026-12-17 | Owner |
| X-11 | Domain **231cloud.online** bought; the only planned purchases are AWS (paid from credits) and domains. No other paid services, tools or consultants | 2026-12-17 | Owner |
| X-12 | **AI provider: Google Gemini API** (`@google/genai`), not Amazon Bedrock | 2026-12-17 | Owner |
| X-13 | Customer site addresses: **`<slug>.site.231cloud.online`** (`site.` and `preview.` on the Public Suffix List) | 2026-12-17 | Owner |
| X-14 | Increment 1.1 tooling: the API, worker and scripts run TypeScript directly on Node (no build step); pnpm 12's one-day release-age policy kept (Next.js pinned to 16.5.2); pg-boss's own `fromDrizzle` adapter for transactional enqueue; Markdown left out of Prettier | 2026-12-17 | Agent (for owner review) |
| X-15 | Increment 1.3 schema choices: UUID v7 keys from PostgreSQL 18 (`uuidv7()`), statuses as `text` + `CHECK`, token hashes only, append-only `audit_logs` by trigger, one personal org per user (`ON DELETE RESTRICT`), phone optional and not unique, sessions idle 14 days / absolute 30 days (proposed) | 2026-12-17 | Owner approved the 1.3 plan |
| X-16 | Increment 1.4 API choices: one route helper (`api.route()`) for validation, response stripping and OpenAPI 3.1; strict request bodies; JSON-only unsafe requests (415); no CORS; rate limits in an UNLOGGED PostgreSQL table with an in-memory fallback; API-wide 600 requests/minute per IP because of carrier-grade NAT; `TRUST_PROXY_HOPS` default 0; OpenAPI served only outside production | 2026-12-17 | Owner approved the 1.4 plan |
| X-18 | Increment 1.5 auth choices: Argon2id via `@node-rs/argon2` (m = 19 MiB, t = 2, p = 1); passwords 10–128 characters, not common, not the email; `__Host-sid` sessions (14 days idle, 30 days at most, rotated at sign-in, all revoked by a reset); CSRF = Origin/Sec-Fetch-Site check + HMAC token per session; no enumeration on register, sign-in and reset; email links in the URL fragment, tokens created by the worker; strict limits keyed by email/account; `SESSION_SECRET` required everywhere, filled locally by `db:start`; phone numbers in any country (local `0…` numbers become `+231…`; owner to confirm) | 2026-12-17 | Owner approved the 1.5 plan |
| X-17 | **Dashboard and admin look like the Vercel dashboard** (layout, navigation, density, neutral monochrome surfaces, interactions), built entirely from **shadcn/ui** components and blocks, themed with `packages/ui` tokens. 231Cloud keeps its own logo, name, accent colour and copy; nothing of Vercel's brand or files is copied. The landing page keeps the brand guide's look | 2026-12-17 | Owner |
| X-19 | Increment 1.6 tenancy choices: outsiders get the same `404` for foreign, unknown and malformed organization ids, members without the permission `403`, checked before validation; organization from the `:orgId` path or a resource resolver; `TenantScope` required by tenant repositories (ESLint-restricted constructor); **permission matrix**: owner everything; admin rename, members, projects (incl. delete), domains, view billing; editor build and publish projects; billing view and pay; everyone sees the organization, its members (name, email, role) and projects; personal organizations hold only their owner; **a user owns at most 5 team organizations** (verified email, 10 creations/hour); suspended organizations are read-only; ownership rules enforced by PostgreSQL at commit; invitations and member management moved to increment 1.11 | 2026-12-17 | Owner approved the 1.6 plan |
| X-20 | Increment 1.7 UI choices: shadcn/ui in the monorepo layout (components in `packages/ui`, `components.json` in `packages/ui` and `apps/web`), **Base UI** primitives (`base-nova`), shadcn's `cn` package; dark mode by the `.dark` class (next-themes, default system); **app look** = neutral greys with a faint ink tint, near-black/near-white primary buttons, laterite only as accent (logo, links, focus ring, selected marks, first chart colour); **brand look** = `.brand` wrapper for the landing page; system font stack in the app, Bricolage Grotesque for the wordmark and landing only (not Geist, Vercel's typeface); hex tokens, contrast-tested in all four looks; written by us: logo, status dot, theme switch; tooltips and toasts only in the layouts that use them | 2026-12-17 | Owner approved the 1.7 plan (accent use: proposal, confirm on `/design`) |

## Open: need the owner

| ID | Question | Options | Recommendation | Blocks |
|---|---|---|---|---|
| D-02 | Second domain only for customer sites (reputation isolation, R15) | Buy before public free sites / stay on `site.231cloud.online` | Decide before Phase 6; `site.231cloud.online` is decided for now (X-13) | Phase 6 |
| D-03 | Database | PostgreSQL / MySQL | **PostgreSQL** (README default; citext, partial indexes, strong constraints, RDS) | Phase 1 |
| **D-04** | WinAggregator: answers to the open questions (Orange path, fees, settlement, refunds API, key scopes, limits) | Ask their support | Send the 10 questions in `docs/integrations/WINAGGREGATOR.md` §9 now | Phase 4 |
| **D-05** | Gemini model per route, allowances, plan prices, and **paying for the Gemini paid tier** (a Google bill outside AWS credits, so an exception to X-11) | `gemini-4-hydrogen` (config default, free tier), `gemini-3.8-flash`, `gemini-4-carbon`, `gemini-3.5-flash-lite`; token-based credits | Free tier for development and alpha (owner already uses it); before real customers, switch to the paid tier (customer content must not train Google's models). Pick models after the Phase 3 eval (`RISKS_AND_COSTS.md` §4) | Phase 3–4 |
| D-06 | AWS region | eu-west-1 (Ireland), eu-west-2 (London), eu-west-3 (Paris), af-south-1 (Cape Town) | **eu-west-1** (mature services, lowest expected latency), after a latency test from Monrovia | Phase 2 |
| D-07 | Editor on phones | Monaco everywhere (README); CodeMirror 6 on phones + Monaco on desktop | **Light editor on phones**: Monaco is several MB, too heavy for mobile data | Phase 2 |
| D-08 | Registrar for customer domains | **Route 53 Domains** (AWS API, no extra account or deposit; registration fees are billed to the AWS account and usually not covered by credits: check); a reseller (Openprovider, OpenSRS, Namecheap) | **Route 53 Domains**: stays within AWS; the customer pays us before we register, so no money is spent up front. Check its TLD list and prices | Phase 4 |
| D-09 | `.lr` domains | Offer at launch / later | **Later (P2)**: eligibility needs Liberian incorporation or trademark and a local admin contact; route to registry unclear | — |
| D-10 | Custom-domain TLS | CloudFront SaaS Manager; Cloudflare for SaaS; Caddy on-demand TLS | **SaaS Manager**, if the Phase 2 spike confirms price and quotas | Phase 2 |
| D-11 | Compute | ECS Fargate (images built in GitHub Actions, no local Docker); single EC2 running Node directly | **Fargate** for production; single EC2 acceptable for alpha if cost matters more | Phase 2 |
| D-12 | Phone sign-in (OTP) | Now / later | **Later**: email first. WinAggregator offers SMS (160 chars, 5/min live), a candidate once its price is known | — |
| D-13 | Transactional email | SES; Postmark/Resend | **SES** (same cloud, cheap); request production access early | Phase 1 |
| **D-14** | Legal entity, terms, refund policy, invoice/tax rules | — | Rogers checks official sources; we draft policies ourselves (no paid review, X-11). WinAggregator live keys need approved business documents | Live payments |
| D-15 | Infrastructure as code | Terraform; AWS CDK | **Terraform** (provider-neutral; covers Cloudflare if D-10 changes) | Phase 2 |
| D-16 | Next.js hosting | Container on Fargate; static export + API | **Container** (standalone output); marketing pages statically generated | Phase 1 |
| D-17 | Error tracking | Sentry; CloudWatch only | **Decided: CloudWatch only** (X-11 budget rule) | — |
| D-18 | Malware scanning of uploads | ClamAV in worker; managed scanner | **ClamAV** in the worker for beta; revisit at scale | Phase 5 |
| D-19 | Free-tier limits and abuse controls (e.g. email verification only, or also phone) | — | Email verification + new-account rate limits at launch; phone verification if abuse appears | Phase 5 |
| D-20 | Prepaid pass durations and discounts (1/3/6/12 months) | — | Offer 1 and 12 months first; discount for 12 months after margin model | Phase 4 |
| D-21 | Customer data location statement (AWS EU region) | — | State clearly in the privacy policy; confirm Liberian requirements (D-14) | Phase 6 |
| D-23 | Refunds and payouts | App calls WinAggregator payouts; admin refunds in the provider dashboard | **Dashboard only at MVP**: API payouts leave immediately with no approval, so a leaked key could drain the balance | Phase 4 |
| D-24 | Card payments (WinAggregator cards are **USD only**) | Skip; offer USD cards | **Skip at MVP**: conflicts with LRD-only pricing (X-02) | Phase 4 |
| **D-25** | Retention of session records (IP address, browser) and audit logs | — | Delete expired or revoked sessions after **30 days**; keep audit logs **2 years**, billing-related entries as long as financial records (D-14). Purge jobs come later; the schema already allows them (1.3) | Before public beta (Phase 5) |
| **D-26** | Landing page JavaScript budget (PRD: ≤ 100 KB gzip). Measured 17 Dec 2026: a Next.js 16 + React 19 page loads about 174 KB gzip before any of our code | (a) raise the landing budget to about 180 KB and keep Next.js; (b) build the marketing pages as plain static HTML + CSS (no React), served from the apex `231cloud.online` on the same S3 + CloudFront set-up as customer sites, with the app on `app.231cloud.online` | **(b)**: the apex is already separate from the app (ARCHITECTURE §1), it meets the budget on slow mobile data, and it reuses our own publishing pipeline | Marketing increment (before Phase 6) |

## Assumptions made in the drafts (correct me if wrong)

1. The team is small (possibly one developer plus the owner); timelines are indicative.
2. "Liberia-first" means English UI only at launch.
3. Customers pay per pass (prepaid), not by automatic debit.
4. HTMLHost is a UX reference only; we copy no name, design or copy.
5. The README's prices are starting hypotheses, open to change after the cost model.
6. AWS credits exist but their amount and expiry are unknown.
