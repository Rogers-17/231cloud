# Competitor audit: HTMLHost (htmlhost.co)

> Read on 2026-12-17 from public pages only: `/`, `/pricing`, `/docs` (first half), `/terms` (updated 13 Dec 2026), `/paste-html`. We did not sign up, pay, or test the editor. Anything marked *unverified* needs a hands-on test before we make claims about it. Do not publish comparisons with HTMLHost until a person has checked them (README §1, §15).

## 1. What HTMLHost is

A paste-or-drop HTML host with an AI visual editor. Positioning: "HTML hosting for files, folders and multi-page websites… publish a shareable HTTPS link. Free to start."

**Publishing flow (paste page):**
1. Paste HTML, or drop an `.html` file, a folder or a ZIP. No account needed to paste, preview or edit.
2. Preview at computer and phone sizes; click-to-edit text, edit code, or ask the AI.
3. Press Publish → sign in (Google, GitHub or email link).
4. Live at `https://<slug>.htmlhost.co` (slug from the page title, random if none). Copy / Share / Open.

**Also offered:** import from URL, WordPress-to-HTML, forms without a backend, CLI (`htmlhost-cli`), VS Code extension, REST API, MCP server for AI agents, media library, version history, `_redirects`, 404 page, password protection (Pro), collaborators (Pro), analytics, a large file-transfer tool.

**Custom domains:** A record / CNAME to Vercel targets (`76.76.21.21`, `cname.vercel-dns.com`), with visible states "Awaiting DNS → Provisioning TLS → DNS & TLS ready". This suggests HTMLHost runs on Vercel's multi-tenant domain platform. They do **not** sell domain registration (not seen).

## 2. Plans (as published, USD)

| | Free | Pro |
|---|---|---|
| Price | $0, "No credit card required" | "$12/mo" (FAQ: "one-time payment for the pass length you choose, with no automatic renewal") |
| Sites | 1 active | Unlimited |
| Storage | 500 MB | 10 GB |
| AI edits | 10 a day | 3,000 a month |
| Custom domains | $5/yr each | Unlimited, included |
| Form messages | 50/month | 5,000/month |
| Version history | none (docs: last 3, 14 days, locked) | last 100, up to 1 year |
| Analytics | 7 days | 90 days |
| Banner | shown | removed |
| Bandwidth | not published | not published |

Payments: "Stripe, Paystack, or Bachs" (Terms). AI: GPT, Claude or Gemini, plus bring-your-own-key.

## 3. What it does well (keep the bar at least this high)

- **No account until Publish.** People see value before any form.
- **Preview first.** "Nothing is public until you publish."
- **Same link on update.** Republishing keeps the address.
- **Visible domain states.** The DNS → TLS → ready status sequence lowers support load.
- **Clear free tier.** Site timers are off by default, and the free tier needs no card.
- **Prepaid passes with no auto-renewal.** This fits markets without recurring card billing, and it fits our LRD mobile-money model.
- **Full trust pages:** Terms, Privacy, AUP, DPA, cookie policy, security page, status page and abuse reporting.
- **Agent and developer surface:** CLI, API and MCP.

## 4. Weaknesses and gaps (our opportunities)

| # | Observation | Our opportunity |
|---|---|---|
| 1 | Prices in "$", currency code not stated; "$12/mo" card vs "one-time pass" FAQ vs "by the month or year" in Terms | One price language: **LRD everywhere**, and one model: **prepaid passes**, stated the same way on the card, the FAQ, the Terms and the receipt |
| 2 | Card-oriented processors (Stripe/Paystack/Bachs); no Liberian mobile money | **Orange Money / MTN MoMo via WinAggregator**, no international card required |
| 3 | No domain **registration**: only "connect a domain you already own" | **Search, buy and renew domains in LRD**, set up automatically (DNS + TLS) |
| 4 | Free plan's own card and comparison table disagree (banner, password protection) | One source of truth for plan limits (`plans` + `entitlements` tables render every pricing surface) |
| 5 | Bandwidth and per-site size limits not published | Publish every limit in plain numbers before launch |
| 6 | "Generate a site" on free means "use your own ChatGPT" and paste the brief back | **Built-in generation from a prompt**, with local context (LRD menus, +231 numbers, WhatsApp buttons) |
| 7 | Renaming a site breaks the old address | Keep the old slug as a 301 redirect for a grace period (e.g. 30 days), then release it |
| 8 | Free sites may be featured as templates by default (Terms) | No reuse of customer sites without opt-in consent |
| 9 | Free sites public and indexable by default | Same default, but offer a one-click "hide from search engines" in the publish dialog |
| 10 | Long, repetitive navigation; 11 "vs" pages | A short marketing site: under 6 nav items, fast on 3G |
| 11 | Governing law Delaware; support via chat/email | Local entity, local support: **WhatsApp + phone** in Monrovia hours (Africa/Monrovia) |
| 12 | Page weight / mobile / accessibility (*unverified*) | Hard budgets (see PRD §8) and WCAG 2.2 AA as a release gate |
| 13 | Import from URL publishes only with Pro or ownership proof (confusing gate) | Defer import from URL until after MVP (SSRF risk); when built, explain the gate in one sentence |

## 5. Not to copy

The name, look, wording or layout. We take the **frictionless paste-to-URL idea** (a common pattern also used by Netlify Drop, Tiiny Host and others) and make it Liberian: LRD, mobile money, domains, local AI context, WhatsApp support, low-bandwidth.

## 6. To verify hands-on (Phase 0)

Create a free account and time paste → live URL on a throttled 3G profile. Measure the editor's JS weight. Test the custom-domain flow and the AI edit quality, and see what happens at the free AI limit. Record findings here, with dates.
