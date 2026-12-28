import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import test from 'node:test';
import { parseLocUrlsFromXml } from '../scripts/submit-indexnow.mjs';
import * as cropperMath from '../src/lib/custom-cropper-math.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const DIST = path.join(ROOT, 'dist');
const ASTRO_ASSETS = path.join(DIST, '_astro');

/** Hard Core Web Vitals & 5,000+ wallpaper scale budgets. */
const BUDGETS = Object.freeze({
  globalCssMaxBytes: 38 * 1024, // 38.0 KB hard ceiling (current ~36.2 KB)
  maxJsChunkBytes: 45 * 1024, // 45.0 KB hard ceiling per JS chunk (strict < 45 KB; current ~43.4 KB)
  maxHtmlPageBytes: 275 * 1024, // 275.0 KB hard ceiling for full HTML pages (current ~251.6 KB)
  maxFragmentBrotliBytes: 96 * 1024, // 96.0 KB compressed cap for on-demand fragments (/cards-all/, /home-more/)
  sitemapMaxEntriesPerShard: 5000, // Keeps current catalog in sitemap-0.xml while sharding cleanly past 5,000 URLs
  maxDistFiles: 18_000, // Cloudflare Workers static assets hard limit is 20,000
});

const EXTERNAL_FONT_OR_CSS_RE =
  /<link[^>]+(?:fonts\.googleapis\.com|fonts\.gstatic\.com|use\.typekit\.net|use\.fontawesome\.com|cdn\.jsdelivr\.net|unpkg\.com)[^>]*>/i;

const EXTERNAL_STYLESHEET_RE =
  /<link[^>]+rel=["']stylesheet["'][^>]+href=["']https?:\/\//i;

const SECRET_LEAK_RE =
  /(?:\bsk-(?:proj-|live-|test-|ant-)?[A-Za-z0-9_-]{20,}(?![A-Za-z0-9_-])|\bAIza[0-9A-Za-z_-]{35}(?![A-Za-z0-9_-])|\bghp_[A-Za-z0-9]{36}\b|\bAKIA[0-9A-Z]{16}\b|BEGIN(?: [A-Z]+)? PRIVATE KEY)/;

const TEXT_SOURCE_EXT_RE =
  /\.(?:ts|js|mjs|cjs|astro|json|css|md|sh|html|txt|yml|yaml|svg)$/i;

const TABLET_PRESET_RE = /\b(tablet|ipad|galaxy\s*tab|surface\s*pro)\b/i;

function walkFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, out);
    else out.push(full);
  }
  return out;
}

test('Source config enforces sitemap sharding (<= 5,000 URLs/shard), zero external fonts, and Cloudflare edge cache headers', () => {
  const astroCfg = fs.readFileSync(path.join(ROOT, 'astro.config.mjs'), 'utf8');
  const limitMatch = /entryLimit:\s*(\d+)/.exec(astroCfg);
  assert.ok(limitMatch, 'astro.config.mjs must explicitly set sitemap entryLimit for 5,000+ wallpaper sharding');
  const entryLimit = Number(limitMatch[1]);
  assert.ok(
    entryLimit >= 500 && entryLimit <= 5000,
    `Sitemap entryLimit (${entryLimit}) should stay between 500 and 5000 for optimal sharding`,
  );
  assert.ok(astroCfg.includes('retiredUrls.has(page)'), 'Sitemap filter must exclude retired noindex wallpapers');

  // Zero render-blocking external fonts in Base layout
  const baseAstro = fs.readFileSync(path.join(ROOT, 'src', 'layouts', 'Base.astro'), 'utf8');
  assert.equal(EXTERNAL_FONT_OR_CSS_RE.test(baseAstro), false, 'Base.astro must not load external font CDNs');
  assert.equal(EXTERNAL_STYLESHEET_RE.test(baseAstro), false, 'Base.astro must not include external render-blocking stylesheets');
  assert.ok(baseAstro.includes('font-display:swap'), 'Self-hosted fonts must declare font-display:swap');
  assert.ok(baseAstro.includes('rel="preconnect"'), 'Base.astro must preconnect to R2 IMAGE_BASE');

  // Cloudflare Pages + R2 edge cache headers
  const headers = fs.readFileSync(path.join(ROOT, 'public', '_headers'), 'utf8');
  assert.ok(headers.includes("font-src 'self'"), 'CSP must lock font-src to self');
  assert.ok(headers.includes('CDN-Cache-Control: public, max-age=3600, stale-while-revalidate=86400'));
  assert.ok(headers.includes('/_astro/*'));
  assert.ok(headers.includes('/wallpapers/*'));
  assert.ok(headers.includes('/sitemap-*.xml'), 'public/_headers must cache all sharded /sitemap-*.xml files');
  assert.ok(headers.includes('/pinterest-*.xml'), 'public/_headers must cache all /pinterest-*.xml RSS feeds');
  assert.ok(headers.includes('CDN-Cache-Control: no-store'), '/sw.js must bypass Cloudflare edge cache');
});

test('Built dist/ respects hard CWV budgets (Global CSS, max JS, max HTML, 0 render-blocking external fonts)', (t) => {
  if (!fs.existsSync(ASTRO_ASSETS)) {
    t.skip('dist/ not built yet — run npm run build to verify dist CWV budgets');
    return;
  }

  // 1. Global CSS hard budget
  const cssFiles = fs.readdirSync(ASTRO_ASSETS).filter((f) => f.endsWith('.css'));
  const baseCss = cssFiles.find((f) => /^Base\./.test(f));
  assert.ok(baseCss, 'Expected compiled dist/_astro/Base.*.css');
  const globalCssBytes = fs.statSync(path.join(ASTRO_ASSETS, baseCss)).size;
  assert.ok(
    globalCssBytes <= BUDGETS.globalCssMaxBytes,
    `Global CSS (${(globalCssBytes / 1024).toFixed(1)} KB) exceeded ${BUDGETS.globalCssMaxBytes / 1024} KB budget`,
  );

  // 2. Max single JS bundle budget
  const jsFiles = fs.readdirSync(ASTRO_ASSETS).filter((f) => f.endsWith('.js'));
  assert.ok(jsFiles.length > 0, 'Expected compiled JS chunks in dist/_astro/');
  let heaviestJs = { file: '', bytes: 0 };
  for (const f of jsFiles) {
    const bytes = fs.statSync(path.join(ASTRO_ASSETS, f)).size;
    if (bytes > heaviestJs.bytes) heaviestJs = { file: f, bytes };
  }
  assert.ok(
    heaviestJs.bytes < BUDGETS.maxJsChunkBytes,
    `Heaviest JS chunk ${heaviestJs.file} (${(heaviestJs.bytes / 1024).toFixed(1)} KB) must stay strictly under ${BUDGETS.maxJsChunkBytes / 1024} KB budget`,
  );

  // 3. Max HTML size + 0 render-blocking external fonts across built pages
  const allDistFiles = walkFiles(DIST);
  assert.ok(
    allDistFiles.length < BUDGETS.maxDistFiles,
    `dist/ file count (${allDistFiles.length}) exceeded ${BUDGETS.maxDistFiles} safety margin`,
  );

  const htmlFiles = allDistFiles.filter((f) => f.endsWith('.html'));
  assert.ok(htmlFiles.length >= 1000, `Expected built site HTML pages, got ${htmlFiles.length}`);

  let heaviestHtml = { rel: '', bytes: 0 };
  for (const file of htmlFiles) {
    const rel = path.relative(DIST, file).split(path.sep).join('/');
    const bytes = fs.statSync(file).size;
    if (rel === 'cards-all/index.html' || rel === 'home-more/index.html') {
      const br = zlib.brotliCompressSync(fs.readFileSync(file)).length;
      assert.ok(
        br <= BUDGETS.maxFragmentBrotliBytes,
        `Fragment ${rel} Brotli size (${(br / 1024).toFixed(1)} KB) exceeded ${BUDGETS.maxFragmentBrotliBytes / 1024} KB cap`,
      );
      continue;
    }
    if (bytes > heaviestHtml.bytes) heaviestHtml = { rel, bytes };
  }
  assert.ok(
    heaviestHtml.bytes <= BUDGETS.maxHtmlPageBytes,
    `Heaviest HTML page ${heaviestHtml.rel} (${(heaviestHtml.bytes / 1024).toFixed(1)} KB) exceeded ${BUDGETS.maxHtmlPageBytes / 1024} KB budget`,
  );

  // 4. Verify zero render-blocking external fonts or external CSS on key landing & tool templates
  const keyPages = [
    'index.html',
    '4k/index.html',
    'amoled/index.html',
    'phone/index.html',
    'tools/multi-monitor-cropper/index.html',
    'tools/desk-rgb-theme-matcher/index.html',
    'tools/monitor-resolution-finder/index.html',
    'tools/print-dpi-checker/index.html',
  ];
  for (const rel of keyPages) {
    const full = path.join(DIST, rel);
    assert.ok(fs.existsSync(full), `Missing key built page dist/${rel}`);
    const html = fs.readFileSync(full, 'utf8');
    assert.equal(EXTERNAL_FONT_OR_CSS_RE.test(html), false, `dist/${rel} contains external font CDN link`);
    assert.equal(EXTERNAL_STYLESHEET_RE.test(html), false, `dist/${rel} contains render-blocking external stylesheet`);
    assert.ok(html.includes('font-display:swap'), `dist/${rel} missing font-display:swap`);
  }
});

test('Mixed gallery loads one priority image and sizes panorama cards by column', (t) => {
  const file = path.join(DIST, 'category/architecture/index.html');
  if (!fs.existsSync(file)) return t.skip('Build first to check rendered card hints');
  const html = fs.readFileSync(file, 'utf8');
  const cards = html.match(/<img\b[^>]*class="card-img"[^>]*>/g) ?? [];
  const priority = cards.filter(card => card.includes('fetchpriority="high"'));
  assert.equal(priority.length, 1);
  assert.match(priority[0], /loading="eager"/);
  assert.ok(cards.indexOf(priority[0]) < 6);
  for (const card of cards.filter(card => card.includes('loading="eager"'))) {
    assert.match(card, /sizes="\(max-width: 920px\) 50vw,/);
  }
  assert.ok(cards.some(card => card.includes('loading="lazy"') && card.includes('sizes="auto, ')));
});

test('Built dist/sitemap-index.xml is valid, sharded for 5,000+ wallpapers, and excludes retired/utility URLs', (t) => {
  const indexPath = path.join(DIST, 'sitemap-index.xml');
  if (!fs.existsSync(indexPath)) {
    t.skip('dist/sitemap-index.xml not built yet — run npm run build first');
    return;
  }

  const indexXml = fs.readFileSync(indexPath, 'utf8');
  assert.match(indexXml, /<sitemapindex\b[^>]*xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9"/);
  const shardLocs = parseLocUrlsFromXml(indexXml);
  assert.ok(
    shardLocs.length >= 1,
    `Expected sitemap-index.xml to list at least 1 shard at entryLimit=5000, got ${shardLocs.length}: ${shardLocs.join(', ')}`,
  );

  const retired = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'data', 'retired.json'), 'utf8')));
  const excludedPaths = new Set(['/saved/', '/search/', '/offline/', '/home-more/', '/cards-all/']);
  const seenUrls = new Set();

  for (const shardUrl of shardLocs) {
    const u = new URL(shardUrl);
    assert.equal(u.protocol, 'https:');
    assert.equal(u.hostname, 'prettyscreens.com');
    const shardName = u.pathname.replace(/^\/+/, '');
    const shardPath = path.join(DIST, shardName);
    assert.ok(fs.existsSync(shardPath), `Missing sitemap shard referenced by sitemap-index.xml: dist/${shardName}`);

    const shardXml = fs.readFileSync(shardPath, 'utf8');
    assert.match(shardXml, /<urlset\b/);
    const urls = parseLocUrlsFromXml(shardXml);
    assert.ok(urls.length > 0, `Sitemap shard ${shardName} is empty`);
    assert.ok(
      urls.length <= BUDGETS.sitemapMaxEntriesPerShard,
      `Sitemap shard ${shardName} has ${urls.length} URLs (exceeds shard cap ${BUDGETS.sitemapMaxEntriesPerShard})`,
    );

    for (const loc of urls) {
      const parsed = new URL(loc);
      assert.equal(parsed.protocol, 'https:');
      assert.equal(parsed.hostname, 'prettyscreens.com');
      assert.equal(excludedPaths.has(parsed.pathname), false, `Utility URL leaked into sitemap: ${parsed.pathname}`);
      const wpMatch = /^\/wallpaper\/([^/]+)\/$/.exec(parsed.pathname);
      if (wpMatch) {
        assert.equal(retired.has(wpMatch[1]), false, `Retired wallpaper leaked into sitemap: ${wpMatch[1]}`);
      }
      assert.equal(seenUrls.has(loc), false, `Duplicate URL across sitemap shards: ${loc}`);
      seenUrls.add(loc);
    }
  }

  assert.ok(seenUrls.size >= 1000, `Expected >= 1,000 indexed URLs across shards, got ${seenUrls.size}`);

  // Image sitemap verification
  const imgSitemapPath = path.join(DIST, 'sitemap-images.xml');
  assert.ok(fs.existsSync(imgSitemapPath), 'Missing dist/sitemap-images.xml');
  const imgXml = fs.readFileSync(imgSitemapPath, 'utf8');
  assert.match(imgXml, /xmlns:image="http:\/\/www\.google\.com\/schemas\/sitemap-image\/1\.1"/);
  const imgPageUrls = parseLocUrlsFromXml(imgXml);
  const expectedActive = fs
    .readdirSync(path.join(ROOT, 'src', 'content', 'wallpapers'))
    .filter((f) => f.endsWith('.json') && !retired.has(f.replace(/\.json$/, ''))).length;
  assert.ok(expectedActive >= 786, `Expected >= 786 active wallpapers, got ${expectedActive}`);
  assert.equal(
    imgPageUrls.length,
    expectedActive,
    `Expected ${expectedActive} active wallpapers in sitemap-images.xml, got ${imgPageUrls.length}`,
  );
});

test('Security & scope guard: zero hardcoded secrets in src/ & scripts/, no tracked .env, zero tablet presets', () => {
  // 0. Sanity-check secret detector against synthetic patterns so regex cannot silently rot
  const syntheticSecrets = [
    `${'sk'}-${'a1B2'.repeat(6)}`,
    `${'AIza'}${'X9_y-'.repeat(7)}`,
    `${'ghp_'}${'9aBc'.repeat(9)}`,
    `${'AKIA'}${'ABCD'.repeat(4)}`,
    `-----${'BEGIN'} ${'PRIVATE KEY'}-----`,
  ];
  for (const sample of syntheticSecrets) {
    assert.equal(SECRET_LEAK_RE.test(sample), true, 'SECRET_LEAK_RE failed to match synthetic secret pattern');
  }

  // 1. Zero hardcoded API keys / private keys across src/ and scripts/ (plus .env.example)
  const scanDirs = [path.join(ROOT, 'src'), path.join(ROOT, 'scripts')];
  const candidateFiles = scanDirs
    .filter((d) => fs.existsSync(d))
    .flatMap((d) => walkFiles(d))
    .filter((f) => TEXT_SOURCE_EXT_RE.test(f));
  const envExample = path.join(ROOT, '.env.example');
  if (fs.existsSync(envExample)) candidateFiles.push(envExample);

  assert.ok(candidateFiles.length > 50, `Expected >50 source files to scan, got ${candidateFiles.length}`);
  const secretHits = [];
  for (const file of candidateFiles) {
    const text = fs.readFileSync(file, 'utf8');
    if (SECRET_LEAK_RE.test(text)) {
      secretHits.push(path.relative(ROOT, file));
    }
  }
  assert.deepEqual(
    secretHits,
    [],
    `Potential hardcoded API key or private key detected in: ${secretHits.join(', ')}`,
  );

  // 2. No .env file tracked in git (example/sample/template templates only) + .gitignore protects .env
  const trackedFiles = execFileSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8' })
    .split(/\r?\n/)
    .filter(Boolean);
  const trackedEnvFiles = trackedFiles.filter((rel) => {
    const base = path.posix.basename(rel);
    return /^\.env(?:\.(?!example$|sample$|template$).*)?$/i.test(base);
  });
  assert.deepEqual(
    trackedEnvFiles,
    [],
    `Sensitive .env file(s) must never be tracked in git: ${trackedEnvFiles.join(', ')}`,
  );
  const gitignore = fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8');
  assert.match(gitignore, /(?:^|\r?\n)\.env(?:\r?\n|$)/, '.gitignore must explicitly exclude .env');

  // 3. Zero tablet presets in src/lib/custom-cropper-math.ts (desktop + phone scope only)
  assert.ok(Array.isArray(cropperMath.CROPPER_PRESETS) && cropperMath.CROPPER_PRESETS.length > 0);
  for (const preset of cropperMath.CROPPER_PRESETS) {
    const presetText = [
      preset.id,
      preset.name,
      preset.shortLabel,
      preset.summary,
      ...preset.screens.map((s) => `${s.label} ${s.kind ?? ''}`),
    ].join(' ');
    assert.equal(
      TABLET_PRESET_RE.test(presetText),
      false,
      `Tablet preset is out of scope in CROPPER_PRESETS: ${preset.id} (${preset.name})`,
    );
    for (const screen of preset.screens) {
      assert.ok(
        screen.kind === undefined || screen.kind === 'desktop' || screen.kind === 'phone',
        `Unsupported screen kind "${String(screen.kind)}" in preset ${preset.id} (only desktop/phone allowed)`,
      );
    }
  }

  for (const [exportName, exportVal] of Object.entries(cropperMath)) {
    if (!/(preset|screen)/i.test(exportName) || !exportVal || typeof exportVal !== 'object') continue;
    assert.equal(
      TABLET_PRESET_RE.test(JSON.stringify(exportVal)),
      false,
      `Tablet preset/entry detected in custom-cropper-math.ts export "${exportName}"`,
    );
  }

  const cropperMathSrc = fs.readFileSync(path.join(ROOT, 'src', 'lib', 'custom-cropper-math.ts'), 'utf8');
  const screenKindMatch = /export\s+type\s+ScreenKind\s*=\s*([^;]+);/.exec(cropperMathSrc);
  assert.ok(screenKindMatch, 'custom-cropper-math.ts must export ScreenKind');
  assert.equal(
    /['"]tablet['"]/i.test(screenKindMatch[1]),
    false,
    `ScreenKind must exclude tablet (found: ${screenKindMatch[1].trim()})`,
  );
});
