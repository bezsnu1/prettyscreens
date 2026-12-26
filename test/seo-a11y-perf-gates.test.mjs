import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { resolvePinterestChannelPath } from '../src/lib/pinterest-feeds.ts';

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

test('Base.astro uses semantic <nav> for footer link groups and emits fallback og:image:alt / twitter:image:alt', () => {
  const base = read('src/layouts/Base.astro');
  assert.doesNotMatch(base, /<p\s+class="footer-links/i, 'Footer link lists must not put aria-label on <p>');
  const navMatches = base.match(/<nav\s+class="footer-links[^"]*"\s+aria-label="[^"]+"/gi) ?? [];
  assert.equal(navMatches.length, 3, 'Expected 3 semantic <nav class="footer-links"> groups in footer');
  assert.match(base, /const resolvedImageAlt = imageAlt \|\| fullTitle;/);
  assert.match(base, /property="og:image:alt"\s+content=\{resolvedImageAlt\}/);
  assert.match(base, /name="twitter:image:alt"\s+content=\{resolvedImageAlt\}/);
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
  assert.match(toolsIndex, /<div class="tool-hub-txt"><h2>\{t\.short\}<\/h2>/);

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

  const robotsTxt = fs.readFileSync(path.join(DIST, 'robots.txt'), 'utf8');
  assert.ok(robotsTxt.includes('Disallow: /tools/*?*'));
  assert.ok(robotsTxt.includes('Disallow: /calendar/?*'));
  assert.ok(robotsTxt.includes('Disallow: /discover/?*'));
  assert.ok(robotsTxt.includes('Disallow: /search/?*'));
});
