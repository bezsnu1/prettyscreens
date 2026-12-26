import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { resolvePinterestChannelPath } from '../src/lib/pinterest-feeds.ts';
import { attachSitemapLastmod, loadSitemapLastmodMap } from '../src/lib/sitemap-dates.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const DIST = path.join(ROOT, 'dist');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('resolvePinterestChannelPath falls back to /collections/ when a niche collection is dormant', () => {
  const live = new Set(['amoled-dark', 'quiet-luxury-st-moritz']);
  assert.equal(
    resolvePinterestChannelPath({ channelPath: '/collections/monochrome-manga-ink/' }, live),
    '/collections/',
  );
  assert.equal(
    resolvePinterestChannelPath({ channelPath: '/collections/quiet-luxury-st-moritz/' }, live),
    '/collections/quiet-luxury-st-moritz/',
  );
  assert.equal(
    resolvePinterestChannelPath({ channelPath: '/amoled/' }, live),
    '/amoled/',
  );
  assert.equal(
    resolvePinterestChannelPath({ channelPath: '/4k/gaming/' }, live),
    '/4k/gaming/',
  );
});

test('Base.astro uses semantic <nav> for footer link groups and emits fallback og:image dimensions and alt', () => {
  const base = read('src/layouts/Base.astro');
  assert.doesNotMatch(base, /<p\s+class="footer-links/i, 'Footer link lists must not put aria-label on <p>');
  const navMatches = base.match(/<nav\s+class="footer-links[^"]*"\s+aria-label="[^"]+"/gi) ?? [];
  assert.equal(navMatches.length, 3, 'Expected 3 semantic <nav class="footer-links"> groups in footer');
  assert.match(base, /const resolvedImageAlt = imageAlt \|\| fullTitle;/);
  assert.match(base, /const resolvedImageWidth = imageWidth \?\? staticOgDims\?\.w;/);
  assert.match(base, /const resolvedImageHeight = imageHeight \?\? staticOgDims\?\.h;/);
  assert.match(base, /property="og:image:alt"\s+content=\{resolvedImageAlt\}/);
  assert.match(base, /name="twitter:image:alt"\s+content=\{resolvedImageAlt\}/);
  const dropdownBtns = base.match(/<button\b[\s\S]*?nav-drop-trigger[\s\S]*?aria-controls="[^"]+"/g) ?? [];
  assert.equal(dropdownBtns.length, 2, 'Expected 2 header dropdown triggers');
  for (const btn of dropdownBtns) {
    assert.match(btn, /aria-haspopup="true"/, 'Every header dropdown trigger should expose aria-haspopup="true"');
  }
});

test('LCP priority and preload crossorigin alignment in motivation, category, discover, and screen-resolution pages', () => {
  const motivation = read('src/pages/motivation/index.astro');
  assert.match(
    motivation,
    /<img\s+src=\{starters\[0\]\.thumb\}[^>]*crossorigin="anonymous"[^>]*fetchpriority="high"/,
    'Motivation LCP hero image must include crossorigin="anonymous" to match <link rel="preload">',
  );
  assert.match(motivation, /<Grid\s+items=\{items\}\s+filterable=\{true\}\s+eagerCount=\{0\}\s*\/>/);
  assert.match(motivation, /<nav\s+class="mot-tools"\s+aria-label="Motivation tools">/);

  const categoryIndex = read('src/pages/category/index.astro');
  assert.match(categoryIndex, /<CategoryCard\s+\{\.\.\.card\}\s+eager=\{i < 4\}\s+highPriority=\{i === 0\}\s*\/>/);
  assert.match(categoryIndex, /<Grid\s+items=\{preview\}\s+eagerCount=\{0\}\s*\/>/);

  const discover = read('src/pages/discover.astro');
  const feedBgMatch = discover.match(/<img\s+class="feed-bg"[\s\S]*?\/>/);
  assert.ok(feedBgMatch, 'Expected .feed-bg image in discover.astro');
  assert.doesNotMatch(feedBgMatch[0], /fetchpriority="high"/, 'Decorative .feed-bg must not compete with LCP .feed-img');

  const screenRes = read('src/pages/tools/screen-resolution.astro');
  const gridTags = screenRes.match(/<Grid\b[^\n]*\/>/g) ?? [];
  assert.equal(gridTags.length, 2);
  for (const tag of gridTags) {
    assert.match(tag, /eagerCount=\{0\}/, 'Below-the-fold grids on /tools/screen-resolution/ must not mark high-priority LCP images');
  }
});

test('Accessible tablists, heading hierarchy, and modal coordination across chrome, tools, and wallpaper pages', () => {
  const chrome = read('src/scripts/site-chrome.ts');
  assert.match(chrome, /closest<HTMLButtonElement>\('\[role="tab"\]'\)/, 'site-chrome must support keyboard navigation on [role="tablist"]');
  assert.match(chrome, /e\.key === 'ArrowRight'/, 'tablist handler must handle ArrowRight/ArrowLeft');
  const closeMobCalls = chrome.match(/closeMobMenu\(false\)/g) ?? [];
  assert.ok(closeMobCalls.length >= 3, 'Opening quick preview, command palette, or shortcuts must close mobile menu');

  const wpScript = read('src/scripts/wallpaper-page.ts');
  assert.match(
    wpScript,
    /document\.activeElement\?\.closest\('\[role="tablist"\]'\)/,
    'Wallpaper page arrow shortcuts must not hijack ArrowLeft/ArrowRight when focused on a tablist',
  );

  const toolsIndex = read('src/pages/tools/index.astro');
  assert.doesNotMatch(toolsIndex, /<h3\b/, '/tools/ must not skip from <h1> to <h3>');
  assert.doesNotMatch(toolsIndex, /id="tools-groups-heading"/, '/tools/ should not duplicate sr-only h2 when tool cards are h2');
  assert.match(toolsIndex, /<div class="tool-hub-txt"><h2>\{t\.short\}<\/h2>/);

  const discoverPage = read('src/pages/discover.astro');
  assert.match(discoverPage, /<div class="feed-lock" data-feed-lock aria-hidden="true">/);
  assert.match(discoverPage, /<div class="feed-desk-os" data-feed-desk-os hidden aria-hidden="true">/);

  for (const rel of [
    'src/components/DualSplitterApp.astro',
    'src/components/Maker.astro',
    'src/components/wallpaper/Palette.astro',
    'src/components/wallpaper/SimilarGrid.astro',
  ]) {
    const src = read(rel);
    const tabBtns = src.match(/<button\b[^>]*\brole="tab"[^>]*>/g) ?? [];
    assert.ok(tabBtns.length >= 2, `Expected role="tab" buttons in ${rel}`);
    for (const btn of tabBtns) {
      assert.match(btn, /\baria-controls="/, `Tab button missing aria-controls in ${rel}: ${btn}`);
    }
  }
});

test('Crawl budget hygiene: robots.txt disallows parameterized tool/filter URLs and internal query links use rel="nofollow"', () => {
  const robots = read('src/pages/robots.txt.ts');
  for (const rule of [
    'Disallow: /create/?*',
    'Disallow: /motivation/create/?*',
    'Disallow: /tools/*?*',
    'Disallow: /calendar/?*',
    'Disallow: /discover/?*',
    'Disallow: /search/?*',
  ]) {
    assert.ok(robots.includes(rule), `robots.txt.ts missing rule: ${rule}`);
  }
  assert.ok(robots.includes('Mediapartners-Google'));
  assert.ok(robots.includes('Google-Display-Ads-Bot'));

  assert.match(read('src/components/ToolsQuickDock.astro'), /rel=\{tool\.resolvedHref\.includes\('\?'\)\s*\?\s*'nofollow'\s*:\s*undefined\}/);
  assert.match(read('src/components/wallpaper/PreviewQuickBar.astro'), /rel=\{link\.href\.includes\('\?'\)\s*\?\s*'nofollow'\s*:\s*undefined\}/);
  assert.match(read('src/components/wallpaper/Palette.astro'), /href=\{`\/tools\/wallpaper-color-palette\/\?bg=\$\{slug\}`\}\s+rel="nofollow"/);
  assert.match(read('src/pages/wallpaper/[slug].astro'), /href=\{`\/tools\/amoled-black-checker\/\?bg=\$\{wp\.id\}`\}\s+rel="nofollow"/);
  assert.match(read('src/pages/collections/[slug].astro'), /href=\{`\/discover\/\?collection=\$\{col\.slug\}`\}\s+rel="nofollow"/);
  assert.match(read('src/pages/amoled.astro'), /href="\/discover\/\?collection=pure-black-amoled-essentials"\s+rel="nofollow"/);
  assert.match(read('src/pages/packs.astro'), /href=\{`\/search\/\?hex=\$\{accentHex\.slice\(1\)\}`\}\s+rel="nofollow"/);
  assert.match(read('src/pages/tools/monitor-resolution-finder.astro'), /rel=\{defaultMetrics\.cropperHref\.includes\('\?'\)\s*\?\s*'nofollow'\s*:\s*undefined\}/);

  const createPage = read('src/pages/create.astro');
  assert.match(createPage, /'@type':\s*'BreadcrumbList'/, '/create/ must emit BreadcrumbList JSON-LD');
});

test('Built dist/ passes LCP, A11y, BreadcrumbList, robots.txt, and Pinterest feed regressions', (t) => {
  if (!fs.existsSync(path.join(DIST, 'index.html'))) {
    t.skip('dist/ not built yet');
    return;
  }

  const monoFeed = fs.readFileSync(path.join(DIST, 'pinterest-monochrome-ink.xml'), 'utf8');
  assert.doesNotMatch(
    monoFeed,
    /<link>https:\/\/prettyscreens\.com\/collections\/monochrome-manga-ink\/<\/link>/,
    'Dormant monochrome-ink Pinterest feed must not link to unbuilt 404 collection URL',
  );
  assert.match(monoFeed, /<link>https:\/\/prettyscreens\.com\/collections\/<\/link>/);

  for (const rel of [
    'motivation/index.html',
    'category/index.html',
    'discover/index.html',
    'tools/screen-resolution/index.html',
  ]) {
    const html = fs.readFileSync(path.join(DIST, rel), 'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
    const highImgs = html.match(/<img\b[^>]*\bfetchpriority="high"[^>]*>/gi) ?? [];
    assert.ok(highImgs.length <= 1, `${rel} must have at most 1 fetchpriority="high" <img>, got ${highImgs.length}`);
  }

  const motHtml = fs.readFileSync(path.join(DIST, 'motivation/index.html'), 'utf8');
  assert.match(motHtml, /<link[^>]*rel="preload"[^>]*as="image"[^>]*crossorigin="anonymous"/i);
  assert.match(motHtml, /<img[^>]*crossorigin="anonymous"[^>]*fetchpriority="high"/i);

  const createHtml = fs.readFileSync(path.join(DIST, 'create/index.html'), 'utf8');
  assert.match(createHtml, /"@type":"BreadcrumbList"/);

  for (const rel of ['about/index.html', 'tools/index.html']) {
    const html = fs.readFileSync(path.join(DIST, rel), 'utf8');
    assert.match(html, /<meta property="og:image:width" content="1200"/i, `${rel} should expose static og:image:width=1200`);
    assert.match(html, /<meta property="og:image:height" content="630"/i, `${rel} should expose static og:image:height=630`);
  }

  for (const rel of ['discover/index.html', 'create/index.html', 'saved/index.html', 'tools/multi-monitor-cropper/index.html']) {
    const html = fs.readFileSync(path.join(DIST, rel), 'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
    const badSvgs = [...html.matchAll(/<svg\b([^>]*)>([\s\S]*?)<\/svg>/gi)].filter((m) => {
      const attrs = m[1];
      const inner = m[2];
      return !/\baria-hidden="true"/i.test(attrs) && !/\baria-label=/i.test(attrs) && !(/\brole="img"/i.test(attrs) && /<title>/i.test(inner));
    });
    assert.equal(badSvgs.length, 0, `${rel} has ${badSvgs.length} decorative SVG(s) missing aria-hidden="true"`);
  }

  const robotsTxt = fs.readFileSync(path.join(DIST, 'robots.txt'), 'utf8');
  assert.ok(robotsTxt.includes('Disallow: /tools/*?*'));
  assert.ok(robotsTxt.includes('Disallow: /calendar/?*'));
  assert.ok(robotsTxt.includes('Disallow: /discover/?*'));
  assert.ok(robotsTxt.includes('Disallow: /search/?*'));

  const lockGuideHtml = fs.readFileSync(path.join(DIST, 'guides/lock-vs-home-screen/index.html'), 'utf8');
  assert.match(lockGuideHtml, /<title>Lock Screen vs Home Screen: What(?:&#39;|')s the Difference\?<\/title>/);
  assert.match(lockGuideHtml, /<h1>Lock screen vs home screen: what is the difference\?<\/h1>/);
  assert.match(lockGuideHtml, /<meta property="article:published_time" content="2026-12-18"/);
  assert.match(lockGuideHtml, /<meta property="article:modified_time" content="2026-12-27"/);
  assert.match(lockGuideHtml, /<table class="res-table">[\s\S]*?<th scope="col">Wallpaper<\/th>/);
  const lockLds = [...lockGuideHtml.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi)].map((m) =>
    JSON.parse(m[1]),
  );
  const lockArticle = lockLds.find((x) => x['@type'] === 'Article');
  assert.equal(lockArticle?.dateModified, '2026-12-27');
  const lockFaq = lockLds.find((x) => x['@type'] === 'FAQPage');
  assert.equal(lockFaq?.mainEntity?.length, 4);
  assert.ok(
    lockFaq.mainEntity.some((q) => /wallpaper and a lock screen/i.test(q.name)),
    'FAQPage JSON-LD should cover wallpaper vs lock screen intent',
  );

  const sitemapXml = fs
    .readdirSync(DIST)
    .filter((f) => /^sitemap-\d+\.xml$/.test(f))
    .map((f) => fs.readFileSync(path.join(DIST, f), 'utf8'))
    .join('\n');
  assert.match(
    sitemapXml,
    /<url><loc>https:\/\/prettyscreens\.com\/guides\/lock-vs-home-screen\/<\/loc><lastmod>2026-12-27T00:00:00\.000Z<\/lastmod><\/url>/,
    'Built sitemap must emit deterministic lastmod for /guides/lock-vs-home-screen/',
  );
  assert.match(
    sitemapXml,
    /<url><loc>https:\/\/prettyscreens\.com\/tools\/<\/loc><\/url>/,
    'Built sitemap must omit synthetic lastmod on static hubs without a verified date',
  );
});

test('lock-vs-home-screen guide aligns title, H1, table, FAQ, and en-US spelling with GSC intent', () => {
  const raw = read('src/content/guides/lock-vs-home-screen.md');
  const title = raw.match(/^title:\s*"([^"]+)"/m)?.[1] ?? '';
  const desc = raw.match(/^description:\s*"([^"]+)"/m)?.[1] ?? '';
  const h1 = raw.match(/^h1:\s*"([^"]+)"/m)?.[1] ?? '';
  assert.equal(title, "Lock Screen vs Home Screen: What's the Difference?");
  assert.ok(title.length <= 54, `Mobile SERP title budget <= 54 chars, got ${title.length}`);
  assert.ok(desc.length >= 120 && desc.length <= 160, `Description must stay 120-160 chars, got ${desc.length}`);
  assert.equal(h1, 'Lock screen vs home screen: what is the difference?');
  assert.doesNotMatch(raw, /\b(favourite|favourites|colour|colours)\b/i, 'Guide copy must use en-US spelling');
  assert.match(raw, /<div class="res-table-wrap"[^>]*role="group"[^>]*aria-label="[^"]+">/);
  const thScopes = raw.match(/<th scope="col">/g) ?? [];
  assert.equal(thScopes.length, 4, 'Comparison table should mark all 4 column headers with scope="col"');
  assert.match(raw, /What is the difference between a wallpaper and a lock screen\?/);
});

test('sitemap-dates helper attaches deterministic lastmod only for verifiable guides and wallpapers', () => {
  const map = loadSitemapLastmodMap(ROOT);
  assert.equal(map.get('/guides/lock-vs-home-screen/'), '2026-12-27');
  assert.ok(map.size >= 1000, `Expected guide + wallpaper dates in sitemap map, got ${map.size}`);

  const guideItem = attachSitemapLastmod({ url: 'https://prettyscreens.com/guides/lock-vs-home-screen/' }, map);
  assert.equal(guideItem.lastmod, '2026-12-27');

  const hubItem = attachSitemapLastmod({ url: 'https://prettyscreens.com/tools/' }, map);
  assert.equal(hubItem.lastmod, undefined);

  const malformed = attachSitemapLastmod({ url: 'not-a-valid-url' }, map);
  assert.equal(malformed.lastmod, undefined);
});
