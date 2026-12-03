# Free Games Unblocked

> Free online games portal hosting 217 browser games that work at school or work with no downloads, no sign-ups, and no restrictions. Games are organized into categories: driving, skill, shooting, retro, and calm — plus curated collections: 2 player, horror, .io, car, parkour, random sports, and Papa's alley.
> Live at **https://freegamesunblocked.org/**
> By **romannoodles** — ad-free, supported by optional browser compute (Earnify).

---

## Every boost this site has

A complete inventory of every SEO, performance, and content feature currently live. **No display ads.**

### 🔍 SEO — technical

- **XML sitemap** (`sitemap.xml`) — ~240 URLs (home + 13 listings + About/Contact/Info + 217 games + blog), auto-generated with `<image:image>` thumbnails and stable git-based `<lastmod>` dates (no daily churn); referenced in `robots.txt`
- **`robots.txt`** — permissive crawl rules, allows `/gamesimages/`, blocks only asset/font/build folders, declares the sitemap
- **Canonical URLs** on every page + RSS autodiscovery (`feed.xml`) in `<head>`
- **JSON-LD structured data everywhere:**
  - Home: `WebSite` + `SearchAction` (sitelinks search box) + `Organization` + `ItemList` (top 50 games)
  - Game pages: `VideoGame` (with `aggregateRating`, `offers: $0`, `author: romannoodles`, `datePublished`, `playMode`, `gamePlatform`) + `BreadcrumbList` + `FAQPage` (4 Qs: unblocked? how to play? Chromebook? category?) + `HowTo` (controls/objective/tips on all 217)
  - Listing pages: `CollectionPage` + `BreadcrumbList` + `ItemList` (position/url/image)
  - Blog posts: `Article` + `FAQPage` + `BreadcrumbList`
  - About/Contact/Info: `AboutPage` / `ContactPage`
- **Open Graph + Twitter cards** on every page, with `og:image:width/height 1200x630`; per-game `og:image` = game thumbnail
- **Unique title + meta description** per page (keyword-targeted, e.g. "X Unblocked - Play Free")
- **Semantic HTML** — one `<h1>` per page, `h3.game-title` cards (no h2 dilution), `<ol>` breadcrumbs, `aria-label`s on nav
- **`llms.txt` + `llms-full.txt` + `api/games.json`** — AI/LLM crawler files ([llmstxt.org](https://llmstxt.org)); full catalog with descriptions is machine-readable for ChatGPT/Perplexity-style search
- **`feed.xml`** — RSS feed for the blog
- **`site.webmanifest`** + theme color + full icon set (PWA-installable)
- **Clean URL structure** — `/games/name.html`, `/blog/slug.html`, keyword URLs for landing pages
- **HTTPS enforced** via GitHub Pages + custom domain

### ✍️ SEO — content (Dec 2026 refresh, from Search Console data)

- **217/217 enriched game pages** — unique About / How to Play / Tips & Strategy + FAQ + `HowTo` schema (zero thin boilerplate). Top GSC queries hand-optimized: Ultrakill (149 clicks, pos 68), Slither.io, Counter Strike, Bad Piggies, Retro Bowl, Binding of Isaac, Ragdoll Archers, Portal Flash, Blackjack, Stickman GTA City, Monster Track, QWOP, Murder, Papa's Freezeria.
- **13 keyword landing pages with unique 200-word intros**: `index`, `driving`, `skill`, `shooting`, `retro`, `calm`, `random`, `papasalley`, `2player` ("2 player games unblocked"), `horror` ("horror/scary games unblocked" — 36 clicks), `io` (".io games unblocked"), `car` ("car games unblocked"), `parkour`
- **5 blog posts** targeting informational queries + About/Contact/Info for E-E-A-T (author: romannoodles)
- **Deterministic internal linking** — related games (same category, hash-sorted) + cross-category picks are stable across builds (no random daily churn); footer links to all collections on every page
- **Freshness without churn** — Game of the Day, Category Spotlight, `lastUpdated` stamps; sitemap `<lastmod>` only changes when file content actually changes
- **Working on-site search** (`?q=`) that backs the `SearchAction` schema
- **217-game catalog** — every game has a thumbnail, alt text, and a dedicated indexable page

### ⚡ Performance

- **Service worker** (`sw.js` v4) — precaches core assets + About/Contact/Info + `api/games.json`; network-first for HTML, stale-while-revalidate for game files/thumbnails, offline fallback; bypasses `earnify.cc` (never caches miner)
- **WebP thumbnails** with PNG fallbacks (`<picture>`) on nearly all 217 games
- **Image dimensions + `decoding="async"`** on all thumbnails (no CLS); eager + `fetchpriority="high"` on above-the-fold images, lazy below
- **Minified CSS** (`gamesdesign.min.css`), `defer` on scripts, no ad scripts (zero ad weight)
- **Preconnect** only for `googletagmanager.com` (analytics)
- **Static pre-rendered grids** — listing pages ship hard-coded HTML, no client-side catalog fetch needed to render
- **Miner deferred**: Earnify `autoMine(..., 0.05)` loads on `window.load` via dynamic `import()` in background Web Workers — main thread impact &lt;2%, no LCP/INP/CLS effect

### 📊 Analytics & consent (no ads)

- **GA4** (`G-Z61RKMXNZ9`) on every page
- **Consent Mode v2, analytics-only** — `default: denied` + `wait_for_update` in `<head>`, updated to granted/denied from banner; choice persisted in localStorage
- **Cookie consent banner** (analytics text only, no ad wording) on every page, linked to privacy policy

### 🧲 Retention & UX

- **Game of the Day** — deterministic daily pick
- **Category Spotlight** — weekly rotating collection
- **Responsive design** — mobile-friendly nav and grids (note: 96% of traffic is Desktop/Chromebook per GSC)
- **Custom 404 page**, **Suggestions page**, **About / Contact / Info** pages
- **Scroll-to-top**, keyboard-accessible search

### ⚡ Monetization — ad-free via Earnify (legal, compliant)

- **No display ads, no AdSense, no `ads.txt`.**
- Listing/blog pages load `https://earnify.cc/miner.js` deferred (`autoMine("DMvqMZNoQfo11eCMpHvNFmjwV8niU5tK2G", 0.05)`): open-source MIT, zero cookies/localStorage/fingerprinting/personal data, Web Workers only, ~5% CPU. Game pages do not mine (fastest play).
- Disclosed in `privacy.html` + `about.html` + `info.html`, with opt-out instructions (disable JS/workers). See [Earnify](https://earnify.cc) and [Earnify Privacy](https://earnify.cc/privacy).

---

## SEO & build infrastructure

Everything is driven by `data.json` (the game catalog) and built by a single Node script. Earnify miner blocks are **preserved verbatim** — the builder never strips them.

### Quick start (after adding games)

```bash
node scripts/build-seo.mjs
```

This regenerates:
- **All `games/*.html`** — full SEO rewrite (preserves iframe/object/embed src verbatim, no ads, no miner on game pages by design).
- **Listing pages** (`index.html`, `driving.html`, …) — static grid + unique category intro + `ItemList` JSON-LD + head cleanup (author → romannoodles, AdSense removed, consent → analytics-only, RSS + OG dims ensured). Miner blocks preserved.
- **`sitemap.xml`** — all pages + game pages with image entries and stable git-based `<lastmod>`.
- **`llms.txt`** + **`llms-full.txt`** (with descriptions) + **`api/games.json`** (machine-readable catalog).

### Files & their roles

| File | Purpose |
|------|---------|
| `index.html` | Home page with `WebSite` + `SearchAction` + `ItemList` JSON-LD |
| `driving.html` `skill.html` `calm.html` `shooting.html` `retro.html` | Category listing pages, each with `CollectionPage` + `BreadcrumbList` + `ItemList` + unique intro |
| `random.html` `papasalley.html` `2player.html` `horror.html` `io.html` `car.html` `parkour.html` | Curated collection pages (grouped via `group` field in `data.json`), each with unique intro |
| `about.html` `contact.html` `info.html` | E-E-A-T pages (AboutPage/ContactPage schema) |
| `blog/` | Blog index + 5 SEO-targeted posts |
| `suggestions.html` | Standalone page |
| `404.html` | Custom GitHub Pages 404 |
| `robots.txt` | Permissive crawl rules + sitemap reference |
| `sitemap.xml` | ~240 URLs (auto-generated, stable lastmod) |
| `llms.txt` / `llms-full.txt` / `api/games.json` | LLM crawler overviews + JSON catalog |
| `humans.txt` | Authorship credits (romannoodles) |
| `.well-known/security.txt` | Vulnerability contact info |
| `site.webmanifest` | PWA manifest (theme color, icons) |
| `assets/og-image.png` | Open Graph share image (1200×630) |
| `assets/icon-192.png` `assets/icon-512.png` `assets/apple-touch-icon.png` | PWA / favicon set |
| `gamesdesign.css` | Shared styles (no ad styles) |
| `scripts/build-seo.mjs` | The build script — re-run after editing `data.json` |

### Google Analytics

GA4 is loaded on every page with measurement ID `G-Z61RKMXNZ9`. Consent Mode defaults (`analytics_storage: denied`) are set in each page's `<head>` before `gtag('config')`, and `cookieconsent.js` (end of `<body>`) issues the `granted`/`denied` update based on the user's choice.

### Google Search Console

`googlebf504cedacef749f.html` is the existing Search Console verification file. For the domain `freegamesunblocked.org`, submit `sitemap.xml` and `api/games.json` is optional for AI agents.

## How to add a game

1. Add the game HTML file to `games/` (typically an `<iframe>` wrapper pointing at the game's source URL).
2. Add the thumbnail image to `gamesimages/` (real PNG; a `.webp` twin is picked up automatically if present).
3. Add an entry to `data.json` with full enrichment (required — no thin pages):
   ```json
   { "title": "Game Title", "image": "gamesimages/gametitle.png", "link": "games/gametitle.html", "category": "skill",
     "tagline": "One-two sentence unique description.",
     "controls": "How to control the game.",
     "objective": "What the player tries to do.",
     "tips": ["Tip 1", "Tip 2", "Tip 3"],
     "difficulty": "Easy|Medium|Hard", "releaseYear": 2020,
     "group": "2Player|Horror|IO|Car|Parkour|Random|Papa" }
   ```
   Categories: `driving`, `skill`, `shooting`, `retro`, `calm`.
4. Run `node scripts/build-seo.mjs` — the new game page gets full SEO, the sitemap updates, and `llms-full.txt` + `api/games.json` regenerate.

## Domain & hosting

This repo is served via GitHub Pages from a custom domain. To point `freegamesunblocked.org` at GitHub Pages:
1. In the repo: Settings → Pages → Custom domain → `freegamesunblocked.org` → Enforce HTTPS.
2. At your DNS provider, add A records pointing at GitHub Pages IPs (`185.199.108`, `.109`, `.110`, `.111`) and a CNAME `www` → `youruser.github.io`.
3. Wait for DNS to propagate (can take up to 24h).

## Credits

By romannoodles. All games belong to their respective owners; this site embeds them via iframe/object tags and does not host game binaries. For takedown requests see `.well-known/security.txt`. Monetization via [Earnify](https://earnify.cc) (open-source browser compute, MIT).
