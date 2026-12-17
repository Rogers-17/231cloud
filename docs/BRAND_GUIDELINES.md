# Brand guidelines (proposal)

> Status: **name decided (231Cloud, 2026-12-17); logo, palette and fonts are proposals for owner approval.** The name still needs the trademark and domain checks in §2.1 before public use. Visual preview: open `docs/brand/preview.html` in a browser. Logo concept files: `docs/brand/logo/`.

## 1. Brand foundation

**What we are:** the easiest way for anyone in Liberia to put a website online. Build it with AI or paste your code, then publish in seconds and pay in Liberian dollars.

**Promise:** *Build with AI. Publish in seconds. Pay in LRD.*

**Personality:**

| We are | We are not |
|---|---|
| Warm and plain-spoken, like a helpful neighbour who knows tech | Corporate, jargon-heavy, "disruptive" |
| Confident and precise (exact prices, exact limits) | Hype ("Liberia's #1!", "unlimited everything") |
| Proudly Liberian through **use**: LRD, +231, WhatsApp, local businesses | Proudly Liberian through **clichés**: lone star, flag stripes, map outlines |
| Light and fast | Heavy, animated, decorative |

**Audience priority:** students, freelancers, small businesses, institutions (see PRD §3).

## 2. Name: 231Cloud

**Decided by the owner on 2026-12-17.** Pepperbird was dropped because it isn't available; the other candidates (Palmpage, Kola, Waterside) weren't chosen.

**Why it works:** +231 is Liberia's calling code, so every Liberian reads the name as "ours" without a flag. It is already in use internally, and it leaves room to grow (hosting today, more services later).

**How to write and say it:**

- Write **231Cloud**: one word, digits first, capital C. Not "231 Cloud", "231cloud" or "231-Cloud" in text; lowercase `231cloud` appears only in domains and handles.
- Say it "two-three-one cloud". Radio and video spots say it once, then spell the web address: "two-three-one cloud dot online".
- Short form in tight spaces: **231** with the mark (e.g. app icon label), never "2C" or "TC".

**Watch-outs and how we handle them:**

- "Cloud" is generic and promises more than static hosting: the tagline does the explaining (*Build with AI. Publish in seconds. Pay in LRD.*), and the copy never claims general cloud services we don't sell.
- Numbers are hard to hear on the phone and radio: always pair the name with the spelled-out address above.

**Considered and dropped:** Pepperbird (not available), Palmpage, Kola, Waterside, "Lonestar" (flag cliché, and the name of Lonestar Cell MTN), "Ducor" and "Mesurado" (landmark names already used by Liberian businesses), "Bluff" (means deception outside Liberian English).

### 2.1 Checks before public use (owner tasks)

1. Search the Liberia Intellectual Property Office (LIPO), ARIPO and WIPO Global Brand Database for "231Cloud" in classes 9, 35, 38 and 42.
2. Domain: **`231cloud.online` bought 2026-12-17.** Addresses: `231cloud.online` (marketing), `app.231cloud.online` (dashboard), `<slug>.site.231cloud.online` (customer sites, D-02). In print and speech: "231cloud.online". Claim the social handles (Facebook, Instagram, TikTok, WhatsApp Business, X, LinkedIn).
3. Register the business name with the Liberia Business Registry before public use (D-14).

## 3. Logo concepts

All three are original, geometric, built on a 64-unit grid, and legible at 16 px. The wordmark and display type use **Bricolage Grotesque** (kept from the first proposal).

| Concept | Idea | File |
|---|---|---|
| **A. Cloud at sunrise** *(chosen 2026-12-17)* | A cloud whose three bumps rise in heights 2, 3, 1 (a quiet nod to +231), with the sun coming up behind it and a laterite horizon. Sand cloud on an ink tile | `logo/concept-a-cloud-sunrise.svg` |
| **B. Sunrise page** | A page with a folded corner and a sun rising over the horizon: your site comes up with the day | `logo/concept-b-sunrise-page.svg` |
| **C. Wordmark** | "231" in laterite + "Cloud" in ink, Bricolage Grotesque 800, tight tracking. Pairs with A or B | `logo/concept-c-wordmark.svg` |

**Favicon / app icon:** concept A on an ink tile (`logo/favicon.svg`); PNG exports at 16, 32, 180 (Apple touch) and 512 px are made after approval.

**Usage rules (after approval):**

- Clear space around the mark = the sun's diameter on all sides. Minimum size 16 px (mark), 80 px wide (wordmark).
- In the wordmark, "231" stays laterite on light backgrounds; on ink use laterite-500 `#D9541E` for "231" at display sizes only, and white for "Cloud".
- Use on ink, white or sand backgrounds. On photos, put it on a solid tile.
- Never stretch, recolour outside the palette, add shadows or gradients, rotate, or put it on the flag colours.
- We finalize the logo ourselves as clean vector paths (no designer purchase); the wordmark is converted to outlines, not live text (increment 1.7).

## 4. Colour

Inspired by Liberian daylight: **laterite** (red-earth roads), **palm** green, **sunrise** yellow and evening **ink**. No red-white-blue flag palette.

### 4.1 Light theme

| Token | Hex | Use |
|---|---|---|
| `ink-900` | `#14182B` | Main text, dark surfaces, logo tile |
| `ink-700` | `#2B3048` | Secondary headings |
| `laterite-600` (**primary**) | `#B93E14` | Primary buttons, links, focus |
| `laterite-500` | `#D9541E` | Illustration, logo, large display only (4.0:1 on white: **not** for body text) |
| `laterite-700` | `#94310F` | Primary hover/pressed |
| `laterite-50` | `#FBEFE6` | Primary tint backgrounds |
| `palm-700` (**secondary**) | `#0E6B4F` | Success-adjacent actions, "live" status, secondary accents |
| `palm-50` | `#E6F2EC` | Palm tint backgrounds |
| `sunrise-400` (**accent**) | `#F2B705` | Highlights, logo beak, badges **with ink text only** (never text on white) |
| `sand-50` | `#FBF6EF` | Page background |
| `white` | `#FFFFFF` | Cards, inputs |
| `stone-200` | `#E8E2D8` | Dividers, card borders (decorative) |
| `stone-500` | `#8A8275` | Form field borders (3.8:1, meets the 3:1 UI rule) |
| `stone-600` | `#6B6459` | Muted text, captions |
| `success` | `#157F3D` | Success text/icons |
| `warning` | `#B45309` | Warning text/icons |
| `danger` | `#B42318` | Errors, destructive actions |
| `info` | `#1D5FBF` | Info text/icons |

### 4.2 Dark theme

| Token | Hex | Use |
|---|---|---|
| `bg` | `#0E1120` | Page background |
| `surface` | `#171B2E` | Cards |
| `surface-raised` | `#1F2439` | Menus, dialogs |
| `border` | `#2A2F45` | Dividers (decorative) |
| `border-strong` | `#6B6F86` | Form fields (3.4:1 on surface) |
| `text` | `#ECEAF4` | Main text |
| `text-muted` | `#A8AABD` | Captions |
| `primary` | `#F07A45` | Buttons (ink text on top), links |
| `secondary` | `#3CC59A` | Palm accents |
| `accent` | `#F5C84C` | Sunrise highlights |

### 4.3 Checked contrast (WCAG 2.2, computed)

| Pair | Ratio | Result |
|---|---:|---|
| Ink on white / on sand | 17.6 / 16.3 | AAA |
| White on laterite-600 (button) | 5.6 | AA |
| Laterite-600 link on sand | 5.2 | AA |
| White on palm-700 | 6.5 | AA |
| Ink on sunrise (badge) | 9.7 | AAA |
| Sunrise on white | 1.8 | **Fail: never use as text** |
| Stone-600 muted text on white | 5.9 | AA |
| Stone-500 field border on white | 3.8 | Passes 3:1 (non-text) |
| Dark: text on surface / muted on surface | 14.3 / 7.4 | AAA |
| Dark: ink text on primary button | 6.8 | AA |
| Success / warning / danger / info on white | 5.1 / 5.0 / 6.6 / 6.1 | AA |

### 4.4 App look (dashboard, admin, sign-in)

The product screens follow the Vercel dashboard's look (DECISIONS X-17): neutral, high-contrast surfaces with thin borders. Our identity stays: the logo, the name and **laterite as the accent** (links, focus ring, selected marks, first chart colour), never large areas. Primary buttons are near-black on light, near-white on dark.

| Token | Light | Dark | Use |
|---|---|---|---|
| `gray-50` / page | `#F9F9FB` | `#0C0D14` | Page behind cards, sidebar |
| `background`, `card` | `#FFFFFF` | `#0C0D14` / `#161824` | Surfaces |
| `gray-100` / muted | `#F2F3F6` | `#1D2030` | Hover, tabs track, secondary buttons |
| `gray-200` / border | `#E6E7EC` | `#2A2D3B` | Dividers, card borders (decorative) |
| `gray-500` / input | `#787C8E` | `#6B6F86` | Form field borders (≥ 3:1) |
| `gray-600` / muted text | `#5B5F71` | `#A6A9B9` | Captions, secondary text |
| `gray-950` / text, primary | `#0C0D14` | `#EDEEF3` | Text, primary buttons |
| accent (link, ring) | laterite-600 `#B93E14` | `#F07A45` | Links, focus, selected |
| status dots | palm `#0E6B4F`, warning `#B45309`, danger `#B42318`, gray-500 | `#3CC59A`, `#F5C84C`, `#F97066`, `#A6A9B9` | Live, building, failed, queued (always with a label) |

All pairs are checked automatically (`packages/ui/test/contrast.test.ts`); the live ratios are on the `/design` preview page.

**Proportion:** about 60% sand/white, 25% ink, 10% laterite, 5% sunrise and palm. Status colours are for status only. **Never** put laterite text on ink (3.2:1).

## 5. Typography

| Role | Font | Why |
|---|---|---|
| Display & headings | **Bricolage Grotesque** (SIL Open Font License), weights 600–800, Latin subset, variable woff2 | Distinctive and friendly with a little character; one file, loaded only for headings |
| Body & UI | **System stack**: `system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", Arial, sans-serif` | Zero download, which matters on slow data; native rendering on Android |
| Code | `ui-monospace, "Cascadia Code", "SFMono-Regular", Menlo, Consolas, monospace` | Zero download |

`font-display: swap`; preload the heading font on marketing pages only; total font budget ≤ 40 KB.

**Scale (rem, 1rem = 16 px):** 0.75 · 0.875 · 1 · 1.125 · 1.25 · 1.5 · 1.875 · 2.25 · 3 · 3.75. Body 16 px / 1.55, max line length ~70 characters. Headings in sentence case, tight tracking (−0.01em), line-height 1.15. Minimum text size 12 px (captions only).

## 6. Design tokens

Implemented in `packages/ui/src/tokens.css` (increment 1.7), which is the source of truth: the brand palette below, the app-look greys (§4.4) and shadcn/ui's variable names (`--background`, `--primary`, `--muted-foreground`, `--ring`, …) for the app look (default), the brand look (`.brand`) and dark mode (`.dark`). Original brand values:

```css
:root {
  --color-ink-900:#14182B; --color-ink-700:#2B3048;
  --color-laterite-50:#FBEFE6; --color-laterite-500:#D9541E; --color-laterite-600:#B93E14; --color-laterite-700:#94310F;
  --color-palm-50:#E6F2EC; --color-palm-700:#0E6B4F;
  --color-sunrise-400:#F2B705;
  --color-sand-50:#FBF6EF; --color-white:#FFFFFF;
  --color-stone-200:#E8E2D8; --color-stone-500:#8A8275; --color-stone-600:#6B6459;
  --color-success:#157F3D; --color-warning:#B45309; --color-danger:#B42318; --color-info:#1D5FBF;

  --bg:var(--color-sand-50); --surface:var(--color-white); --text:var(--color-ink-900);
  --text-muted:var(--color-stone-600); --border:var(--color-stone-200); --border-field:var(--color-stone-500);
  --primary:var(--color-laterite-600); --primary-hover:var(--color-laterite-700); --on-primary:#FFFFFF;
  --secondary:var(--color-palm-700); --accent:var(--color-sunrise-400); --focus:var(--color-laterite-600);

  --font-display:"Bricolage Grotesque", system-ui, sans-serif;
  --font-body:system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", Arial, sans-serif;
  --font-mono:ui-monospace, "Cascadia Code", Menlo, Consolas, monospace;

  --space-1:4px; --space-2:8px; --space-3:12px; --space-4:16px; --space-5:24px; --space-6:32px; --space-7:48px; --space-8:64px; --space-9:96px;
  --radius-sm:6px; --radius-md:10px; --radius-lg:16px; --radius-pill:999px;
  --shadow-1:0 1px 2px rgba(20,24,43,.08); --shadow-2:0 6px 20px rgba(20,24,43,.12);
  --ring:0 0 0 3px var(--bg), 0 0 0 5px var(--focus);
  --duration-fast:120ms; --duration-base:200ms; --ease:cubic-bezier(.2,.7,.2,1);
}
[data-theme="dark"] {
  --bg:#0E1120; --surface:#171B2E; --surface-raised:#1F2439; --text:#ECEAF4; --text-muted:#A8AABD;
  --border:#2A2F45; --border-field:#6B6F86; --primary:#F07A45; --primary-hover:#F59466; --on-primary:#0E1120;
  --secondary:#3CC59A; --accent:#F5C84C; --focus:#F07A45;
  --shadow-1:none; --shadow-2:0 6px 20px rgba(0,0,0,.4);
}
```

## 7. Layout

- **Spacing:** 4-px base, use the scale above only.
- **Radii:** 6 px controls, 10 px cards, 16 px dialogs, pills for status badges. Customer-site previews are shown in a 10 px frame.
- **Shadows:** two levels, light theme only; dark theme uses borders and raised surfaces.
- **Grid:** mobile-first. 4 columns / 16 px gutters / 16 px margins (< 640 px); 8 columns / 24 px (640–1023); 12 columns / 24 px / max width 1200 px (≥ 1024). Dashboard: left nav at ≥ 1024, bottom tab bar on phones.
- **Touch targets:** ≥ 44 × 44 px. Motion: 120–200 ms; respect `prefers-reduced-motion`.

## 8. Iconography, imagery, illustration

- **Icons:** Lucide (ISC licence), 1.75 px stroke, 20/24 px, currentColor; import individually (tree-shaken).
- **Photography:** real Liberian people, places and businesses, shot or licensed with signed releases. No stock "Africa" clichés, no flags, no poverty imagery. Until we have real photos, use illustration.
- **Illustration:** flat geometric shapes from the logo language (circles, chevrons, horizon lines) in palette colours. SVG only, each ≤ 8 KB.
- **Product screenshots** are the best imagery we have: real UI, real LRD prices, `+231` numbers.

## 9. Voice and writing

- **Plain English, short sentences, active voice.** Say "Your site is live", not "Deployment completed successfully".
- **Local and specific:** "Pay L$500 with Orange Money or MTN MoMo"; "WhatsApp us on +231 …"; examples feature Monrovia businesses (cookshop, tailor, barbershop, school, church).
- **Money:** `L$1,500` in UI and marketing; `LRD 1,500.00` on invoices and receipts; whole dollars unless cents matter; never show USD to customers. Always state the period: "L$500 for 1 month", "L$5,400 for 12 months".
- **Dates and times:** `17 Dec 2026`, `3:45 PM (Monrovia time)`. Phones: `+231 77 000 0000`.
- **Honesty:** no "first", "cheapest" or "#1" claims; no fake testimonials, counters or trust badges; don't advertise features before they ship; say "AI can make mistakes: check your site before publishing".
- **Errors:** what happened + what to do next. "That ZIP has no index.html. Add one at the top level and try again."
- **Liberian English:** fine in social and WhatsApp copy where it's natural ("Your site is ready, go check it!"). Product UI stays in standard plain English so screen readers and translation work.

| Instead of | Write |
|---|---|
| "Provisioning TLS certificate" | "Securing your domain (HTTPS). This usually takes a few minutes." |
| "Payment transaction failed (code 4012)" | "Your payment didn't go through. No money was taken. Try again or use another number." |
| "Unlimited bandwidth!" | "Up to 50 GB of visits a month. Enough for about 50,000 page views." *(after benchmarking)* |

## 10. Components

Components are **shadcn/ui** components (DECISIONS X-17) themed by the tokens; the specs below say how they should look in the brand look and guide their styling. The app look uses shadcn's denser sizes (32–36 px controls), as on the Vercel dashboard, while keeping touch targets usable on phones.

| Component | Spec |
|---|---|
| **Button** | 44 px high (36 px compact), radius 6, 16 px/600 body font, padding 0 16 px. *Primary:* laterite-600 bg, white text, hover laterite-700. *Secondary:* white bg, ink text, 1 px stone-500 border. *Ghost:* transparent, laterite text. *Danger:* danger bg, white text. One primary per view. Labels are verbs: "Publish site", "Pay L$500" |
| **Input / select / textarea** | 44 px, radius 6, 1 px stone-500 border, white bg; focus ring `--ring`; label above (always visible), hint below in stone-600, error below in danger with an icon; `+231` prefix adornment for phones; `L$` prefix for money |
| **Card** | white, 1 px stone-200 border, radius 10, padding 24 (16 on phones), shadow-1 on hover only if clickable |
| **Status badge** | pill, 12 px/600 caps-free text. Live = palm-50 bg + palm-700 text; Draft = stone; Building = sunrise bg + ink text; Failed = danger tint; Suspended = ink bg + white |
| **Price** | `L$1,500` in display font, period in muted text: "/ month, prepaid" |
| **Domain search** | input + "Search" button; result rows with availability icon, LRD price, "valid for 15 min" timer |
| **Code editor frame** | ink-900 background, mono font 14 px, tabs for files, preview toggle (Desktop / Tablet / Phone) |
| **Toast** | bottom on phones, top-right on desktop; auto-dismiss 5 s except errors; always has text, not just colour |
| **Table** | 48 px rows, sticky header, zebra none, row hover sand; on phones collapse into cards |
| **Free-site badge** | small static "Made with 231Cloud" pill, bottom corner, no JS, links to the landing page + abuse report |

## 11. States

- **Loading:** skeletons matching the final layout; spinners only inside buttons ("Publishing…"); show progress steps for deploys and AI ("Writing your pages 2/4").
- **Empty:** one sentence + one action: "No sites yet. Paste some HTML or describe a site to get started." + a small geometric illustration.
- **Error:** what happened, what to do, and a support link (WhatsApp). Keep the user's work (never clear a form on error).
- **Offline / weak connection:** banner "You're offline. We'll save your changes when you reconnect." Autosave drafts locally.
- **Success:** the live URL big, with **Copy**, **Share on WhatsApp**, **Open** buttons.

## 12. Example applications (in the preview page)

Landing hero, pricing cards in LRD, dashboard project card, publish-success panel, domain search row, receipt header, WhatsApp share message, social post tile, free-site badge.

## 13. Approval checklist (owner)

- [x] Name: **231Cloud** (owner, 2026-12-17); checks in §2.1 still to do
- [x] Logo: **concept A, cloud at sunrise** (owner, 2026-12-17); we finalize the vectors in increment 1.7
- [ ] Palette approved (light + dark)
- [x] Display font: Bricolage Grotesque (owner liked it, 2026-12-17); system font for body still to confirm
- [ ] Voice rules and LRD format approved (`L$` in UI, `LRD` on invoices)
