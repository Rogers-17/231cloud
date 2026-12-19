# Risks, dependencies and costs

> Status: **draft** (2026-12-17). **Budget rule (owner): the only purchases are AWS (from credits) and domains; `231cloud.online` is bought.** Everything else uses free tiers or free tools. All USD figures are estimates from public list prices and third-party listings, **not quotes**. Check them in the AWS Pricing Calculator and with each provider before committing. Exchange rate used: **L$182.6 per US$1** (Trading Economics, 3 Jun 2026; the most recent figure found). Check the Central Bank of Liberia rate before setting prices.

## 1. Top risks

| # | Risk | Likelihood | Impact | Mitigation | Owner |
|---|---|---|---|---|---|
| R1 | **WinAggregator gaps:** merchant API docs received 17 Dec 2026 (LRD, MTN + Orange, test keys, signed webhooks; `docs/integrations/WINAGGREGATOR.md`). Still unknown: fees, settlement, refund API, key scopes, limits, Orange path | Medium | High | Send the open questions now (D-04); test every status in test mode; no app payouts (D-23) | Owner |
| R2 | **AI costs exceed plan prices** (§4: fine on Gemini Flash/Hydrogen, loses money on Gemini 4 Carbon; Flash prices double on 1 Jan 2027) | Medium | High | Credits sized in tokens, prompt caching, per-route model choice after eval (D-05), allowances set from measured cost, top-ups, spend caps + kill switch | Owner + Claude |
| R3 | **Phishing/abuse gets the customer-sites domain blocklisted** | Medium–High | **Critical**: every free site breaks | Separate domain + PSL; publish-time heuristics; reputation checks; fast takedown; new-account limits (`SECURITY.md` §4) | Team |
| R4 | Custom-domain TLS at scale on AWS (SaaS Manager pricing/quotas unverified) | Medium | High | Phase 2 spike before committing; fallback Cloudflare for SaaS or Caddy on-demand TLS (D-10) | Claude |
| R5 | FX moves between quote and supplier payment (domains, AI, AWS all billed in USD) | Medium | Medium | FX buffer in quotes, 15-min quote expiry, monthly price review, prices stored per order | Owner |
| R6 | Domain registration via Route 53 Domains: TLD list, prices and whether AWS credits apply (usually not for registrations) | Medium | Medium | Customer pays before we register; connect-existing-domain ships first; mock adapter | Owner |
| R7 | Paid-but-failed fulfillment loses trust | Medium | High | Explicit `fulfillment_failed` state, alerts, documented refund/credit policy, admin tools | Team |
| R8 | Low-bandwidth users find the editor too heavy | Medium | Medium | Light phone editor, lazy Monaco, budgets in CI (Lighthouse CI) | Claude |
| R9 | Gemini API: rate limits, model renames/shutdowns (several happened in 2026), price changes; free tier uses prompts to improve Google products | Medium | Medium | Model ID in config; mock provider; paid tier for customer content (D-05); re-check pricing monthly | Owner |
| R10 | Legal/tax unknowns (entity, data protection, consumer law, tax on digital services, invoice rules); no paid legal review planned | Medium | Medium | Rogers checks official sources; conservative policies drafted by us (D-14) | Owner |
| R11 | AWS credits expire or exclude some services (often Route 53 domain registrations). Gemini API is billed by Google, not covered by AWS credits | Certain | Medium | Check the credit terms; budget alarms; lean architecture; post-credit costs modelled in §3 | Owner |
| R15 | One domain for brand and customer sites: a phishing site could get `231cloud.online` blocklisted, taking the dashboard and email with it | Medium | High | PSL entry for `site.` and `preview.`; abuse controls (`SECURITY.md` §4); option to move customer sites to a second domain before public launch (D-02) | Team |
| R12 | Single developer / key-person risk | Medium | High | Documentation, ADRs, runbooks, IaC, tests | Owner |
| R13 | Account takeover → site defacement or domain theft | Low–Medium | High | Strong auth, rate limits, registrar lock, MFA for admins (customer MFA later) | Team |
| R14 | Demand lower than hoped / willingness to pay in LRD unproven | Medium | High | 20 interviews + pilot before scaling spend (README §15) | Owner |

## 2. External dependencies

| Dependency | Needed for | Status | Lead time |
|---|---|---|---|
| WinAggregator merchant account, docs, test keys | Phase 4 payments | ✅ account + docs; ❓ open questions; live key needs approved business documents | days–weeks (documents) |
| Route 53 Domains: TLD list and prices | Phase 4 domains | not started | 1 day |
| AWS Organization, accounts, budgets | Phase 2 | not started | days |
| Gemini API key (AI Studio); paid tier before real customers | Phase 3 | not started | 1 day |
| `231cloud.online` | Phase 2 | ✅ bought 2026-12-17 (keep ≥ 2 years registered for the PSL request) | — |
| Public Suffix List inclusion | Before public free sites | after domain purchase | weeks (manual review) |
| SES production access (out of sandbox) | Email verification at scale | not started | 1–2 days |
| URL reputation (Google Safe Browsing / Web Risk free tier) terms | Abuse checks | not started | days |
| WhatsApp Business app (free) on an existing number | Support | not started | 1 day |
| GitHub Actions minutes (free plan, private repository: 2,000 Linux minutes a month; spending limit kept at $0 so runs stop rather than bill, X-23) | CI | ✅ in use from 1.10; about 15 minutes per push (estimate, measure on the first runs) | — |
| Legal entity, business registration, tax registration | Live payments, invoices | unknown | weeks |
| `.lr` registry route (Liberian incorporation or local trademark + local admin contact required per registrars; ~US$105–258/yr via resellers) | P2 only | research | unknown |

## 3. Infrastructure cost estimate (monthly, before AI and domains)

Region eu-west-1; ARM; low traffic; 730 h/month. No Redis (X-08).

| Item | Lean (alpha/staging) | Production MVP |
|---|---:|---:|
| Compute: ECS Fargate (web, api, worker) | ~$30 (1 small task each) | ~$70 (2 api, 2 web, 1–2 worker) |
| Load balancer (ALB) | ~$22 | ~$25 |
| PostgreSQL (RDS) | ~$15 (t4g.micro, 20 GB, single-AZ) | ~$70 (t4g.small Multi-AZ, 50 GB, backups) |
| Public IPv4 addresses | ~$18 (5 × $3.65) | ~$25 |
| S3 + CloudFront + Functions/KVS | < $5 (free tier covers early traffic) | $10–40 (traffic dependent) |
| Route 53 (platform zones) | ~$2 | ~$3 + $0.50 per purchased domain (passed through) |
| CloudWatch logs/metrics/alarms | ~$8 | ~$20 |
| Secrets Manager, SES, misc | ~$5 | ~$10 |
| WAF (optional, dashboard/API) | — | ~$10 |
| **Total** | **≈ $100–115** | **≈ $245–305** |
| Alternative: single EC2 (t4g.small, Node run directly) + RDS micro | **≈ $45–60** | not recommended |

**One-off and yearly:** `231cloud.online` renewal only. Not planned (X-11): designer, legal review, penetration test (replaced by a self-run OWASP ZAP scan), Sentry, registrar deposit (Route 53 Domains is billed per registration, after the customer pays). Variable costs that come with sales: WinAggregator fees, domain registrations, AI usage.

## 4. AI cost per action and plan margins

**Provider: Gemini API (X-12).** Paid-tier standard prices per 1M tokens from Google's pricing page (read 17 Dec 2026), using the **2027 rates** because we launch after 1 Jan 2027 (several Flash prices double then): `gemini-4-carbon` $4.00 in / $20.00 out (cache $0.20) · `gemini-4-hydrogen` $1.50 / $7.50 (cache $0.075) · `gemini-3.8-flash` $1.50 / $7.50 (cache $0.15; $0.75 / $3.75 until 31 Dec 2026) · `gemini-3.5-flash-lite` $0.30 / $2.50 (cache $0.03).

**Assumptions (to measure in Phase 3):** a new-site generation = 10K input tokens (6K cached) + 16K output tokens (including thinking). An edit = 30K input (24K cached) + 6K output. Usage mix: 30% generations, 70% edits.

| Model | Generate | Edit | Blended per request |
|---|---:|---:|---:|
| `gemini-4-carbon` | $0.34 | $0.15 | $0.21 ≈ L$38 |
| `gemini-4-hydrogen` (config default; free tier) | $0.13 | $0.06 | **$0.077 ≈ L$14** |
| `gemini-3.8-flash` | $0.13 | $0.06 | $0.078 ≈ L$14 |
| `gemini-3.5-flash-lite` | $0.04 | $0.02 | $0.025 ≈ L$4.5 |

**Plans at full AI use** (price after ~3% payment fee, minus AI only; hosting, support and other costs not yet deducted):

| Plan (README hypothesis) | L$ | ≈ US$ | AI requests | `3.8-flash` / `4-hydrogen` left | `4-carbon` left |
|---|---:|---:|---:|---:|---:|
| Free | 0 | 0 | 3 | −$0.24 per user | −$0.62 |
| Starter | 500 | 2.74 | 15 | +$1.48 | **−$0.42** |
| Pro | 1,500 | 8.21 | 50 | +$4.05 | **−$2.30** |
| Business | 4,500 | 24.64 | 150 | +$12.15 | **−$6.89** |

**What this means:**
- On Gemini Flash or Hydrogen, every paid plan keeps a margin even at full AI use, before hosting and support. On Gemini 4 Carbon, every paid plan loses money at full use.
- 1,000 free users each using 3 requests would cost ≈ $240/month in AI (Flash).
- The **free tier** of the Gemini API costs nothing, but Google may use the prompts to improve its products, so it's used for development and the alpha only (D-05). The paid tier is a Google bill, not covered by AWS credits.
- Models, allowances (counted in tokens) and prices are decided together after the Phase 3 eval (D-05). Pricing is published only after that.

**Domains:** a `.com` costs roughly US$11–14/yr wholesale (to quote) ≈ L$2,000–2,600. A retail price around L$3,000–3,500 covers FX buffer (5–8%), payment fees, Route 53 zone and margin. Every TLD price is computed per quote.

**Payment fees:** mobile money / aggregator fees in Liberia are reported around 1.5–3% (third-party source; confirm with WinAggregator).

## 5. Break-even sketch (illustrative only)

With the lean production setup (~$300/month) and an average paid plan of L$1,000 (≈ $5.48) leaving perhaps $2–3 after AI and fees, the platform needs roughly **100–150 paying customers** to cover infrastructure alone, before salaries, support and marketing. This is a reason to validate demand in the pilot before scaling spend, not a forecast.

## 6. Sources

- HTMLHost pages read 17 Dec 2026 (see `COMPETITOR_AUDIT.md`).
- LRD rate: tradingeconomics.com/liberia/currency (182.59 on 3 Jun 2026); theglobaleconomy.com monthly series.
- `.lr`: gandi.net/en-US/domain/tld/lr; 101domain.com/com_lr-information-help.htm.
- CloudFront pricing page (flat-rate plans; no SaaS Manager per-tenant price found); AWS SaaS Manager blog posts.
- Gemini API prices and data-use terms: aistudio.google.com/docs/pricing (redirected from ai.google.dev/gemini-api/docs/pricing), read 17 Dec 2026.
- Liberia payments landscape: payatlas.com/countries/liberia-lr; momo.mtn.com/api; pawapay.io/markets.
