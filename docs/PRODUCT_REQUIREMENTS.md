# Product requirements: 231Cloud

> Status: **draft for owner approval** (2026-12-17). The source brief is `README.md`. Brand name 231Cloud decided 2026-12-17 (`BRAND_GUIDELINES.md` §2). Prices are hypotheses until the cost model and customer interviews confirm them (`RISKS_AND_COSTS.md` §4). Open questions are tracked in `DECISIONS.md`.

## 1. Problem

Liberian students, freelancers, small businesses, schools and NGOs need a website, but:

- international hosts and builders bill in USD by card, which most people don't have;
- hosting and DNS look technical, and most guides assume a laptop and fast internet;
- local web designers are costly, and a simple "menu + WhatsApp button" page shouldn't need one;
- buying a domain means an international card plus manual DNS setup.

## 2. Product

A Liberia-first platform to **create a website with AI or by pasting code, publish it in seconds on a free subdomain, connect or buy a domain, and pay in Liberian dollars with mobile money.**

Static sites only (HTML/CSS/JS). No server code from customers.

## 3. Target users (pilot order)

| Persona | Job to be done | Must have |
|---|---|---|
| **Student / learner** (Monrovia universities, coding schools) | Publish a portfolio or class project and share the link | Free tier, paste/ZIP publish, works on a phone |
| **Freelance developer** | Host client sites cheaply, hand over a domain | Multiple sites, custom domains, export, LRD invoices for clients |
| **Small business** (restaurant, salon, shop, transport) | Be findable; show menu/prices in LRD; take WhatsApp orders | AI builder, local templates, domain purchase, mobile money |
| **Institution** (school, church, NGO, hotel) | Credible site with own domain; several editors | Custom domain, organizations + members, invoices |
| **Platform admin** (us) | Keep the platform safe, solvent and supported | Admin console, abuse workflow, payment reconciliation, audit log |

## 4. Goals and non-goals

**Goals (MVP):**
1. A first-time user goes from landing page to live URL in **under 2 minutes** (paste) or **under 5 minutes** (AI), on a phone.
2. Every customer-facing amount is in **LRD**, and payment works **without an international card**.
3. A customer can **buy a domain and see it live with HTTPS** without touching DNS.
4. **No customer site can harm another customer, the dashboard, or the platform's domain reputation.**
5. Unit economics are known per plan before public launch.

**Non-goals (MVP):** server-side code, databases, email hosting, GitHub/framework builds, template marketplace, team collaboration beyond basic memberships, full analytics, multi-language UI, native apps, a general-purpose cloud.

## 5. Improvements over the reference (from `COMPETITOR_AUDIT.md`)

1. LRD-only customer pricing, prepaid passes, mobile money.
2. Domain search, purchase and renewal, with automatic DNS + TLS.
3. Built-in AI generation from a prompt, with Liberian context and honest placeholders.
4. One source of truth for plan limits, with every limit published.
5. Renaming keeps a 301 redirect for 30 days.
6. No reuse of customer sites without opt-in.
7. Low-bandwidth first: light dashboard, a lightweight editor on phones, resumable uploads.
8. WhatsApp/phone support in Monrovia hours.

## 6. Functional requirements

Priority: **P0** = private alpha, **P1** = public MVP, **P2** = after MVP. "AC" = acceptance criteria.

### 6.1 Accounts and organizations
| ID | Requirement | P | AC |
|---|---|---|---|
| ACC-1 | Register with email + password; verify email by link | P0 | Unverified users can draft but not publish; link expires in 24 h; single use |
| ACC-2 | Sign in / sign out; sessions list; sign out other sessions | P0 | HttpOnly Secure cookie; session rotates on sign-in; idle timeout 14 days |
| ACC-3 | Password reset by email | P0 | Token 1 h, single use; all sessions revoked after reset |
| ACC-4 | Profile: name, phone (+231 format), time zone default Africa/Monrovia | P0 | Phone validated as E.164 `+231…` |
| ACC-5 | Every user has a personal organization; can create more and invite members (owner, admin, editor, billing) | P1 | Every tenant query is scoped by organization; tests prove cross-tenant access fails |
| ACC-6 | Draft without an account (paste + preview), sign up on Publish | P1 | Draft kept in the browser (IndexedDB) and claimed after sign-up |
| ACC-7 | Phone OTP sign-in | P2 | Needs SMS provider + cost decision (`DECISIONS.md` D-12) |

### 6.2 Projects and direct publishing
| ID | Requirement | P | AC |
|---|---|---|---|
| PUB-1 | Create project; choose slug (3–40 chars, a–z 0–9 -, reserved list) | P0 | Availability checked live; normalized lowercase; reserved slugs refused |
| PUB-2 | Paste HTML; optional CSS and JS tabs; multi-file tree | P0 | Saved as project files; autosave every 5 s while editing |
| PUB-3 | ZIP upload with `index.html` at root (or single top folder) | P0 | Limits enforced (see §8 / `SECURITY.md` §5); clear error per rejected file |
| PUB-4 | Safe preview: desktop / tablet / phone widths | P0 | Served from the isolated preview origin in a sandboxed iframe; no dashboard cookies reachable |
| PUB-5 | Publish creates an **immutable deployment**; site at `https://<slug>.<sites-domain>` | P0 | States `queued → validating → uploading → ready → published` or `failed`; last good deployment stays live on failure |
| PUB-6 | Deployment history; roll back to any ready deployment | P0 | Rollback switches the pointer only, under 10 s, cache purged |
| PUB-7 | Unpublish (site returns 404/410); republish | P0 | Files kept; slug stays reserved for the project |
| PUB-8 | Export source as ZIP | P0 | Byte-identical to stored files |
| PUB-9 | Rename slug, with 301 from the old slug for 30 days | P1 | Old slug unavailable to others during that time |
| PUB-10 | Custom 404 page, `_redirects` (simple rules) | P1 | Max 100 rules; no external open redirects to blocked domains |
| PUB-11 | "Hide from search engines" toggle | P1 | Adds `X-Robots-Tag: noindex` at the edge |
| PUB-12 | Lightweight phone editor; Monaco on desktop | P1 | Phone editor bundle ≤ 150 KB gzip (D-07) |

### 6.3 AI website builder (core MVP)
| ID | Requirement | P | AC |
|---|---|---|---|
| AI-1 | Describe a site (prompt + optional business type, colours, sections, contact details) | P0 | Prompt ≤ 4,000 chars; guided form for non-writers |
| AI-2 | Generate a multi-file static site (HTML/CSS/JS only) | P0 | Output validated against a files schema; only allowed extensions; size limits; no external scripts except an allow-list (e.g. none by default) |
| AI-3 | Live progress while generating; cancel | P0 | Progress events streamed; cancel releases the credit reservation |
| AI-4 | Refine by chat ("make the menu prices bigger") and by direct file edits | P0 | Each accepted change = a new project version; diff view |
| AI-5 | Local context: LRD prices (`L$` or `LRD`), +231 numbers, WhatsApp click-to-chat, Liberian business types | P0 | Golden-prompt eval set passes (Phase 3 gate) |
| AI-6 | Honest placeholders: never invents real addresses, phone numbers, testimonials, awards or claims | P0 | Placeholders visibly marked `[Your phone number]`; eval checks for invented specifics |
| AI-7 | Credits: reserve before a job, settle actual usage, release on failure | P0 | Ledger entries per job; a user can't exceed plan allowance; per-request token and cost caps |
| AI-8 | Publish via the same deployment pipeline as manual projects | P0 | Same validation and states |
| AI-9 | Image handling: no generated photos in MVP; neutral SVG/CSS illustrations or user uploads | P1 | No hotlinked stock images without licence; uploads go through file validation |
| AI-10 | AI-assisted contact form | P2 | Needs a separate form service (README §10) |

### 6.4 Domains
| ID | Requirement | P | AC |
|---|---|---|---|
| DOM-1 | Connect an existing domain: TXT ownership check, then CNAME/A instructions per registrar | P1 | States `pending_verification → verified → provisioning_tls → active` / `failed`; plain-English instructions |
| DOM-2 | Search domain availability across a curated TLD list (.com, .net, .org, .info, .online, …) | P1 | Results with LRD price; quote valid 15 min |
| DOM-3 | Buy a domain: quote → order → payment → registration → DNS → TLS → active | P1 | Registration only after verified payment; paid-but-failed handled explicitly (§7) |
| DOM-4 | Renewal reminders (60/30/7/1 days) by email + in-app; manual renewal payment | P1 | No auto-debit unless the provider supports mandates |
| DOM-5 | Registrant details and consent captured and shown; transfer-out (auth code) on request | P1 | Customer is the registrant of record |
| DOM-6 | `.lr` / `.com.lr` | P2 | Only after registry route, eligibility rules and price are confirmed (D-09) |

### 6.5 Plans, payments and billing
| ID | Requirement | P | AC |
|---|---|---|---|
| PAY-1 | Plans and limits from the database (`plans`, `entitlements`) | P0 | Pricing page, dashboard and enforcement read the same records |
| PAY-2 | Prepaid passes: 1, 3, 6 or 12 months; no auto-renewal | P1 | Expiry: 7-day grace (sites live, publishing off), then paused; deleted after 60 days paused, with warnings |
| PAY-3 | Checkout via WinAggregator (Orange Money, MTN MoMo; confirm) in LRD | P1 | Server-priced immutable order; webhook verified; status re-queried; receipt issued |
| PAY-4 | Mock payment adapter for alpha, clearly labelled "TEST PAYMENT" | P0 | Impossible to enable in production config |
| PAY-5 | Invoices/receipts in LRD with sequential numbers; downloadable PDF | P1 | Immutable once issued; credit notes for corrections |
| PAY-6 | AI top-ups (credit packs) | P1 | Same order/payment flow |
| PAY-7 | Reconciliation report vs. provider settlements | P1 | Daily job; mismatches flagged in admin |

### 6.6 Dashboard
P0: projects list (status, URL, last deploy), project page (editor, preview, deployments, settings), usage meters (sites, storage, AI credits), billing page, support link (WhatsApp + email). P1: domains page, invoices, organization members.

### 6.7 Administration
| ID | Requirement | P |
|---|---|---|
| ADM-1 | Admin console behind separate role, MFA required | P0 |
| ADM-2 | Users and projects search; suspend user; take down site (with reason) | P0 |
| ADM-3 | Abuse reports inbox (public form + email), status workflow, takedown log | P0 |
| ADM-4 | Transactions, orders, payment events, reconciliation mismatches | P1 |
| ADM-5 | Provisioning failures queue (domains, TLS, deployments) with retry / refund / credit actions | P1 |
| ADM-6 | Audit log of every admin and billing action (who, what, when, before/after) | P0 |

### 6.8 Public pages
Landing, pricing (LRD), how it works, domains, help center (short articles with screenshots), status page, Terms, Privacy, Acceptable Use, Refund & cancellation, Domain registration agreement, abuse report form. No testimonials or trust badges until real and consented.

## 7. Key flows and edge cases

- **Paid but provisioning failed** (domain or plan): the order goes to `fulfillment_failed`. The customer sees "We received your payment; we're finishing setup" and gets a support ticket. Admin can retry, issue account credit, or refund manually by the documented policy. Never silently drop a payment.
- **Duplicate or late webhooks:** idempotent by provider transaction ID; amounts and currency must match the order.
- **Payment pending for hours** (mobile money approval not completed): the order expires after a set time (e.g. 30 min). A later success is still honoured: the money is credited or the order fulfilled.
- **Quote expired** during payment: domain price is re-checked; if the supplier price rose beyond the FX buffer, the customer is offered the new price or a credit.
- **Plan downgrade over limits:** extra sites are paused (owner chooses which), never deleted without notice.
- **Abuse takedown:** the site is replaced by a neutral notice. The owner is told why and how to appeal.

## 8. Non-functional requirements

| Area | Requirement |
|---|---|
| Performance (customer sites) | Served from CDN; no platform JS injected (free-tier badge is a small static element or CSS); TTFB p75 < 300 ms from Monrovia on cached assets (*to measure*) |
| Performance (dashboard) | Landing page ≤ 100 KB JS gzip; dashboard initial ≤ 250 KB JS gzip; Monaco lazy-loaded; usable on 3G (Lighthouse "Slow 4G" + Moto G class device) |
| Uploads | Resumable/chunked for ZIPs > 5 MB; progress shown |
| Availability | 99.5% monthly for customer sites at MVP (CDN + S3); dashboard 99% |
| Publish time | p95 paste-publish under 15 s; rollback under 10 s |
| Accessibility | WCAG 2.2 AA for dashboard and public pages; keyboard and screen-reader tested |
| Localization | English (Liberia); `Africa/Monrovia` times; `+231` phones; LRD amounts `L$1,500` |
| Data | Users can export all sites; account deletion within 30 days (financial records kept as legally required) |
| Security | See `SECURITY.md`; release gate for every phase |

## 9. Plans (hypotheses, not approved)

Monthly-equivalent prepaid prices from README §14. **Our cost model shows they lose money at full AI use with the current flagship model** (`RISKS_AND_COSTS.md` §4). Owner decision D-05 sets AI allowances, model and prices together.

| Plan | L$/month | Sites | Custom domains | AI credits | Storage | Bandwidth |
|---|---:|---:|---|---|---|---|
| Free | 0 | 1 | — | small monthly allowance | 100 MB | 5 GB |
| Starter | 500 | 3 | connect | TBD (D-05) | 1 GB | 50 GB |
| Pro | 1,500 | 10 | connect | TBD | 5 GB | 200 GB |
| Business | 4,500 | 25 | connect | TBD | 20 GB | 500 GB |

Storage/bandwidth are placeholders to benchmark. No "unlimited". Domains are billed separately.

## 10. Success metrics

Time to first publish, activation (published within 24 h of sign-up), AI generation success rate and cost per job, deployment success rate, checkout conversion, payment success rate by network, paid retention at 30/90 days, gross margin per plan, support first-response time, abuse reports and time to takedown. Baselines are set after the pilot (10–20 users).

## 11. Open product questions

See `DECISIONS.md`. The ones that block design: customer sites domain (D-02), AI model and allowances (D-05), WinAggregator capabilities (D-04), registrar choice (D-08), legal entity and terms (D-14).
