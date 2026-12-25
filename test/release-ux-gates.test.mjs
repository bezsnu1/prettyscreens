import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { ASPECT_RATIO_CHIPS } from '../src/lib/similar-pack.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const SELF_REL = path.posix.join('test', 'release-ux-gates.test.mjs');

const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

/** Strip JS, CSS, Astro JSX, and HTML comments so intentional "no tablet" comments never false-trigger. */
function stripComments(src) {
  return src
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:\\])\/\/[^\r\n]*/g, '$1');
}

/** Parse Cloudflare Pages/Workers `_headers` into an ordered Map<pattern, headerLines[]>. */
function parseHeadersFile(raw) {
  const blocks = new Map();
  let current = null;
  for (const line of raw.split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    if (/^\s/.test(line)) {
      if (current !== null) blocks.get(current).push(line.trim());
    } else {
      current = line.trim();
      if (!blocks.has(current)) blocks.set(current, []);
    }
  }
  return blocks;
}

const TEXT_EXTENSIONS = new Set([
  '.astro',
  '.cjs',
  '.css',
  '.example',
  '.html',
  '.js',
  '.json',
  '.jsonc',
  '.md',
  '.mjs',
  '.mts',
  '.sh',
  '.svg',
  '.ts',
  '.txt',
  '.xml',
  '.yaml',
  '.yml',
]);

const SCAN_DIRS = [
  '.github',
  'docs',
  'scripts',
  'src/components',
  'src/layouts',
  'src/lib',
  'src/pages',
  'src/scripts',
  'src/styles',
  'tasks',
  'test',
  'worker',
];

const EXTRA_FILES = [
  '.env.example',
  '.gitignore',
  'public/_headers',
  'public/_redirects',
  'src/content.config.ts',
  'src/site.config.mjs',
];

function collectScanFiles() {
  const out = new Set();

  for (const entry of fs.readdirSync(ROOT, { withFileTypes: true })) {
    if (!entry.isFile()) continue;
    // Never read developer-local gitignored `.env` files on disk (`.env.example` is scanned via EXTRA_FILES).
    if (/^\.env(?!\.example$)/i.test(entry.name)) continue;
    if (TEXT_EXTENSIONS.has(path.extname(entry.name))) {
      out.add(path.join(ROOT, entry.name));
    }
  }

  for (const rel of EXTRA_FILES) {
    const abs = path.join(ROOT, rel);
    if (fs.existsSync(abs)) out.add(abs);
  }

  const walk = (dir) => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const abs = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(abs);
      else if (TEXT_EXTENSIONS.has(path.extname(entry.name))) out.add(abs);
    }
  };

  for (const relDir of SCAN_DIRS) {
    walk(path.join(ROOT, relDir));
  }

  return [...out];
}

test('Public-repo secret & privacy gate: no leaked tokens, private local paths, or tracked .env files', () => {
  const gitignore = read('.gitignore');
  assert.match(gitignore, /^\.env$/m, '.gitignore must explicitly ignore .env');

  if (fs.existsSync(path.join(ROOT, '.git'))) {
    const trackedEnv = execFileSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8' })
      .split(/\r?\n/)
      .filter((f) => /(?:^|\/)\.env(?:$|\.)/.test(f) && !/(?:^|\/)\.env\.example$/.test(f));
    const privateAssets = execFileSync('git', ['ls-files', '--', 'inbox-tapety/', 'ag-pilot-wallpapers/', 'scripts/wallpaper-factory/manifest.jsonl'], { cwd: ROOT, encoding: 'utf8' });
    assert.equal(privateAssets.trim(), '', 'Private artwork and local production manifests must stay outside the release');
    assert.deepEqual(trackedEnv, [], `Sensitive .env file(s) tracked in git: ${trackedEnv.join(', ')}`);
  }

  // Build patterns without embedding literal forbidden paths/tokens in this test file.
  const winUserRe = new RegExp(['C:', '[\\\\/]', 'Users', '[\\\\/]'].join(''), 'i');
  const antigravityPathRe = new RegExp(['/', 'home/', 'antigravity', '(?:/|\\b)'].join(''), 'i');
  const macPrivateUserRe = new RegExp(['/', 'Users/', 'opalu', '(?:/|\\b)'].join(''), 'i');
  const awsKeyRe = new RegExp('\\b(?:' + 'AKIA' + '|' + 'ASIA' + ')[0-9A-Z]{16}\\b');
  const ghTokenRe = new RegExp('\\b(?:' + 'ghp' + '|' + 'gho' + '|' + 'ghu' + '|' + 'ghs' + ')_[A-Za-z0-9]{20,}\\b');
  const ghPatRe = new RegExp('\\b' + 'github_pat' + '_[A-Za-z0-9_]{20,}\\b');
  const skTokenRe = new RegExp('\\b' + 'sk' + '-(?:proj-|live-|test-)?[A-Za-z0-9]{20,}\\b');
  const googleKeyRe = new RegExp('\\b' + 'AIza' + '[0-9A-Za-z\\-_]{35}\\b');
  const pemKeyRe = new RegExp('-----BEGIN (?:RSA |EC |OPENSSH )?' + 'PRIVATE KEY-----');

  const rules = [
    ['windows-user-path', winUserRe],
    ['antigravity-home-path', antigravityPathRe],
    ['macos-private-user-path', macPrivateUserRe],
    ['aws-access-key', awsKeyRe],
    ['github-token', ghTokenRe],
    ['github-fine-grained-pat', ghPatRe],
    ['sk-api-token', skTokenRe],
    ['google-api-key', googleKeyRe],
    ['pem-private-key', pemKeyRe],
  ];

  const violations = [];
  for (const abs of collectScanFiles()) {
    const rel = path.relative(ROOT, abs).replace(/\\/g, '/');
    if (rel === SELF_REL) continue;
    const text = fs.readFileSync(abs, 'utf8');
    for (const [ruleName, re] of rules) {
      const m = text.match(re);
      if (m) violations.push(`${rel} [${ruleName}]: ${m[0]}`);
    }
  }

  assert.deepEqual(violations, [], `Privacy/secret gate violations found:\n${violations.join('\n')}`);
});

test('Cloudflare _headers gate: /premium/* HTML stays fresh while static assets remain immutable', () => {
  const blocks = parseHeadersFile(read('public/_headers'));

  // `/premium/*` must NOT apply `immutable` globally (HTML routes `/premium/` and `/premium/<slug>/` live under `/premium/`).
  const premiumWildcard = blocks.get('/premium/*') ?? [];
  assert.ok(
    !premiumWildcard.some((line) => /\bimmutable\b/i.test(line)),
    'public/_headers must not cache `/premium/*` globally with `immutable` (breaks HTML freshness for /premium/ and /premium/<slug>/)',
  );

  // Explicit HTML routes must not be immutable either.
  for (const htmlRoute of ['/*', '/premium/']) {
    const lines = blocks.get(htmlRoute) ?? [];
    assert.ok(
      !lines.some((line) => /\bimmutable\b/i.test(line)),
      `public/_headers route "${htmlRoute}" must not set immutable cache headers on HTML`,
    );
  }

  // Static media & hashed build bundles must retain 1-year immutable caching + CDN-Cache-Control.
  for (const staticRoute of ['/*.webp', '/*.avif', '/wallpapers/*', '/_astro/*']) {
    const lines = blocks.get(staticRoute);
    assert.ok(lines && lines.length > 0, `public/_headers missing static asset block "${staticRoute}"`);
    assert.ok(
      lines.some((line) => /^Cache-Control:\s*public,\s*max-age=31536000,\s*immutable$/i.test(line)),
      `public/_headers "${staticRoute}" must set Cache-Control: public, max-age=31536000, immutable`,
    );
    assert.ok(
      lines.some((line) => /^CDN-Cache-Control:\s*public,\s*max-age=31536000,\s*immutable$/i.test(line)),
      `public/_headers "${staticRoute}" must set CDN-Cache-Control: public, max-age=31536000, immutable`,
    );
  }
});

test('llms.txt.ts completeness gate: references all 14 flagship browser tools', () => {
  const src = read('src/pages/llms.txt.ts');
  const requiredTools = [
    '/tools/triple-monitor-splitter/',
    '/tools/dual-monitor-splitter/',
    '/tools/multi-monitor-cropper/',
    '/tools/desk-rgb-theme-matcher/',
    '/tools/monitor-resolution-finder/',
    '/tools/print-dpi-checker/',
    '/tools/lock-screen-preview/',
    '/tools/amoled-black-checker/',
    '/tools/wallpaper-color-palette/',
    '/tools/vision-board-2027/',
    '/tools/desktop-icon-organizer/',
    '/tools/depth-effect-crop-checker/',
    '/create/',
    '/calendar/',
  ];

  const missing = requiredTools.filter((route) => !src.includes(route));
  assert.deepEqual(missing, [], `src/pages/llms.txt.ts missing flagship tool route(s): ${missing.join(', ')}`);
});

test('No-tablet aspect filter gate: LiveFilterBar and similar-pack.ts expose exactly the 5 target ratios with zero tablet chips', () => {
  const expectedRatios = ['9:16', '16:9', '21:9', '32:9', '48:9'];

  assert.equal(
    ASPECT_RATIO_CHIPS.length,
    5,
    `ASPECT_RATIO_CHIPS must define exactly 5 aspect chips, got ${ASPECT_RATIO_CHIPS.length}`,
  );
  assert.deepEqual(
    ASPECT_RATIO_CHIPS.map((c) => c.ratio),
    expectedRatios,
    'ASPECT_RATIO_CHIPS must expose the exact 5 target ratios: 9:16, 16:9, 21:9, 32:9, 48:9',
  );

  for (const chip of ASPECT_RATIO_CHIPS) {
    const combined = `${chip.id} ${chip.label} ${chip.ratio} ${chip.screen} ${chip.fallbackHref}`;
    assert.doesNotMatch(
      combined,
      /\b(?:tablet|ipad)\b|(?:\b4:3\b|\b3:4\b)/i,
      `ASPECT_RATIO_CHIPS must not include tablet/iPad chip: ${combined}`,
    );
  }

  const similarPackClean = stripComments(read('src/lib/similar-pack.ts'));
  for (const ratio of expectedRatios) {
    assert.ok(similarPackClean.includes(ratio), `src/lib/similar-pack.ts missing target ratio "${ratio}"`);
  }
  assert.doesNotMatch(
    similarPackClean,
    /\b(?:tablet|ipad)\b/i,
    'src/lib/similar-pack.ts must not contain tablet/iPad filter chips',
  );

  const liveFilterPath = path.join(ROOT, 'src/components/LiveFilterBar.astro');
  assert.ok(fs.existsSync(liveFilterPath), 'Missing src/components/LiveFilterBar.astro');
  const liveFilterClean = stripComments(read('src/components/LiveFilterBar.astro'));

  // LiveFilterBar may either render ASPECT_RATIO_CHIPS from similar-pack or list the 5 ratios inline.
  const usesAspectChipsConst = liveFilterClean.includes('ASPECT_RATIO_CHIPS');
  const listsAllRatiosInline = expectedRatios.every((ratio) => liveFilterClean.includes(ratio));
  assert.ok(
    usesAspectChipsConst || listsAllRatiosInline,
    'src/components/LiveFilterBar.astro must render ASPECT_RATIO_CHIPS or all 5 ratios (9:16, 16:9, 21:9, 32:9, 48:9)',
  );
  assert.doesNotMatch(
    liveFilterClean,
    /\b(?:tablet|ipad)\b/i,
    'src/components/LiveFilterBar.astro must contain ZERO tablet/iPad chips',
  );
});

test('Visible UX wiring gate: index.astro and wallpaper/[slug].astro import and render all new UX components', () => {
  const requiredComponents = [
    'src/components/ToolsQuickDock.astro',
    'src/components/LiveFilterBar.astro',
    'src/components/wallpaper/PreviewQuickBar.astro',
    'src/components/wallpaper/SimilarVibePack.astro',
  ];
  for (const rel of requiredComponents) {
    assert.ok(fs.existsSync(path.join(ROOT, rel)), `Missing required UX component: ${rel}`);
  }

  const indexSrc = stripComments(read('src/pages/index.astro'));
  assert.match(indexSrc, /import\s+ToolsQuickDock\b/, 'src/pages/index.astro must import ToolsQuickDock');
  assert.match(indexSrc, /<ToolsQuickDock\b/, 'src/pages/index.astro must render <ToolsQuickDock />');
  assert.match(indexSrc, /import\s+LiveFilterBar\b/, 'src/pages/index.astro must import LiveFilterBar');
  assert.match(indexSrc, /<LiveFilterBar\b/, 'src/pages/index.astro must render <LiveFilterBar />');

  const deviceBarMatch = indexSrc.match(/<div[^>]*id="home-device-bar"[\s\S]*?<\/div>/i);
  if (deviceBarMatch) {
    assert.doesNotMatch(
      deviceBarMatch[0],
      /\b(?:tablet|ipad)\b/i,
      'Homepage #home-device-bar must contain ZERO tablet chips',
    );
  }

  const wpSrc = stripComments(read('src/pages/wallpaper/[slug].astro'));
  assert.match(wpSrc, /import\s+PreviewQuickBar\b/, 'src/pages/wallpaper/[slug].astro must import PreviewQuickBar');
  assert.match(wpSrc, /<PreviewQuickBar\b/, 'src/pages/wallpaper/[slug].astro must render <PreviewQuickBar />');
  assert.match(wpSrc, /import\s+SimilarVibePack\b/, 'src/pages/wallpaper/[slug].astro must import SimilarVibePack');
  assert.match(wpSrc, /<SimilarVibePack\b/, 'src/pages/wallpaper/[slug].astro must render <SimilarVibePack />');
  assert.match(wpSrc, /import\s+ToolsQuickDock\b/, 'src/pages/wallpaper/[slug].astro must import ToolsQuickDock');
  assert.match(wpSrc, /<ToolsQuickDock\b/, 'src/pages/wallpaper/[slug].astro must render <ToolsQuickDock />');
});

test('consumer preset lists stay consistent across the maker, feed, downloads and collages', () => {
  for (const file of [
    'src/components/Maker.astro', 'src/lib/maker-state.ts',
    'src/components/wallpaper/DownloadPanel.astro', 'src/scripts/discover.ts',
    'src/lib/vision-board.ts', 'src/pages/tools/vision-board-2027.astro',
  ]) {
    assert.doesNotMatch(stripComments(read(file)), /\b(?:iPad|tablet)s?\b|\b(?:2048x2732|2732x2048)\b/i, file);
  }
  for (const file of ['src/components/Maker.astro', 'src/components/wallpaper/DownloadPanel.astro']) {
    assert.match(read(file), /5760x1080/);
    assert.match(read(file), /7680x1440/);
  }
});
