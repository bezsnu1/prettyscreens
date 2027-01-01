import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildDownloadSpec,
  DISCOVERY_COPY,
  isAllowedMediaUrl,
  isSafeDiscoveryItem,
  resolveSafeDownloadUrl,
  resolveSafePreviewUrl,
  resolveSearchDownloadUrl,
  selectDiscoveryTool,
  shouldBlockDialogKey,
} from '../src/scripts/discovery-setup.ts';
import { CANONICAL_TOOL_NAMES } from '../src/lib/tool-list.ts';

test('selectDiscoveryTool maps aspect ratio r = width / height including exact boundaries 1, 3, and 4.4 to canonical tools', () => {
  const cases = [
    // Portrait: r < 1 -> Lock Screen Preview
    [1290, 2796, '/tools/lock-screen-preview/', 'Lock Screen Preview'],
    [1440, 2560, '/tools/lock-screen-preview/', 'Lock Screen Preview'],
    [999, 1000, '/tools/lock-screen-preview/', 'Lock Screen Preview'],
    // Square, 16:9, 21:9, up to < 3 -> Wallpaper Maker
    [2000, 2000, '/create/', 'Wallpaper Maker'], // boundary r = 1
    [3840, 2160, '/create/', 'Wallpaper Maker'], // 16:9
    [3440, 1440, '/create/', 'Wallpaper Maker'], // 21:9 (2.389)
    [2999, 1000, '/create/', 'Wallpaper Maker'], // just below 3
    // Dual: 3 <= r < 4.4 -> Dual-Monitor Splitter
    [3000, 1000, '/tools/dual-monitor-splitter/', 'Dual-Monitor Splitter'], // boundary r = 3
    [5120, 1440, '/tools/dual-monitor-splitter/', 'Dual-Monitor Splitter'], // 32:9 (3.556)
    [4399, 1000, '/tools/dual-monitor-splitter/', 'Dual-Monitor Splitter'], // just below 4.4
    // Triple: r >= 4.4 -> Triple-Monitor Splitter
    [4400, 1000, '/tools/triple-monitor-splitter/', 'Triple-Monitor Splitter'], // boundary r = 4.4
    [5760, 1080, '/tools/triple-monitor-splitter/', 'Triple-Monitor Splitter'], // 48:9 (5.333)
    [7680, 1440, '/tools/triple-monitor-splitter/', 'Triple-Monitor Splitter'],
  ];

  for (const [w, h, route, expectedName] of cases) {
    const slug = 'sample-slug/with space';
    const picked = selectDiscoveryTool(w, h, slug);
    assert.equal(picked.route, route, `${w}x${h} (r=${w / h})`);
    assert.equal(picked.name, expectedName);
    assert.equal(picked.name, CANONICAL_TOOL_NAMES[route]);
    assert.equal(picked.label, `Open in ${expectedName}`);
    assert.equal(picked.href, `${route}#bg=${encodeURIComponent(slug)}`);
  }
});

test('URL validation allows trusted media sources and never permits thumb/preview or unsafe schemes as downloads', () => {
  const base = 'https://prettyscreens.com/search/';
  assert.equal(isAllowedMediaUrl('https://img.prettyscreens.com/wallpapers/a/preview.webp', base), true);
  assert.equal(isAllowedMediaUrl('/wallpapers/a/preview.webp', base), true);
  assert.equal(isAllowedMediaUrl('https://evil.example/a.jpg', base), false);
  assert.equal(isAllowedMediaUrl('javascript:alert(1)', base), false);
  assert.equal(isAllowedMediaUrl('data:image/png;base64,AAA', base), false);
  assert.equal(isAllowedMediaUrl('//evil.example/a.jpg', base), false);

  assert.equal(
    resolveSafePreviewUrl('https://img.prettyscreens.com/wallpapers/a/preview.webp', base),
    'https://img.prettyscreens.com/wallpapers/a/preview.webp',
  );
  assert.equal(resolveSafePreviewUrl('https://evil.example/preview.webp', base), '');

  // Downloads reject thumb/preview/hero/detail variants
  assert.equal(resolveSafeDownloadUrl('https://img.prettyscreens.com/wallpapers/a/thumb.webp', base), '');
  assert.equal(resolveSafeDownloadUrl('https://img.prettyscreens.com/wallpapers/a/preview.webp', base), '');
  assert.equal(resolveSafeDownloadUrl('https://img.prettyscreens.com/wallpapers/a/preview.avif', base), '');
  assert.equal(resolveSafeDownloadUrl('https://img.prettyscreens.com/wallpapers/a/hero-900.avif', base), '');
  assert.equal(resolveSafeDownloadUrl('https://img.prettyscreens.com/wallpapers/a/detail-2400.avif', base), '');
  assert.equal(
    resolveSafeDownloadUrl('https://img.prettyscreens.com/wallpapers/a/a-3840x2160.jpg', base),
    'https://img.prettyscreens.com/wallpapers/a/a-3840x2160.jpg',
  );

  // resolveSearchDownloadUrl resolves item.dl against item.thumb and never falls back to preview/thumb
  assert.equal(
    resolveSearchDownloadUrl(
      'https://img.prettyscreens.com/wallpapers/alpine-4k/thumb.webp',
      'alpine-4k-3840x2160.jpg',
      base,
    ),
    'https://img.prettyscreens.com/wallpapers/alpine-4k/alpine-4k-3840x2160.jpg',
  );
  assert.equal(
    resolveSearchDownloadUrl('/wallpapers/alpine-4k/thumb.webp', 'alpine-4k-3840x2160.jpg', base),
    '/wallpapers/alpine-4k/alpine-4k-3840x2160.jpg',
  );
  assert.equal(resolveSearchDownloadUrl('https://img.prettyscreens.com/wallpapers/alpine-4k/thumb.webp', '', base), '');
  assert.equal(resolveSearchDownloadUrl('https://img.prettyscreens.com/wallpapers/alpine-4k/thumb.webp', undefined, base), '');
  assert.equal(
    resolveSearchDownloadUrl('https://img.prettyscreens.com/wallpapers/alpine-4k/thumb.webp', 'preview.webp', base),
    '',
  );
  assert.equal(
    resolveSearchDownloadUrl('https://img.prettyscreens.com/wallpapers/alpine-4k/thumb.webp', '../other/a.jpg', base),
    '',
  );
  assert.equal(
    resolveSearchDownloadUrl('https://img.prettyscreens.com/wallpapers/alpine-4k/thumb.webp', 'https://evil.example/a.jpg', base),
    '',
  );
});

test('buildDownloadSpec builds exact labels, hit variants, and View wallpaper details fallback', () => {
  const base = 'https://prettyscreens.com/search/';
  const withDims = buildDownloadSpec({
    slug: 'fjord-4k',
    url: 'https://img.prettyscreens.com/wallpapers/fjord-4k/fjord-4k-3840x2160.jpg',
    width: 3840,
    height: 2160,
    baseHref: base,
  });
  assert.equal(withDims.kind, 'download');
  assert.equal(withDims.label, 'Download 3840×2160 px');
  assert.equal(withDims.variant, '3840x2160');
  assert.equal(withDims.filename, 'fjord-4k-3840x2160.jpg');

  // When dlSize differs from original dimensions, label and hit variant reflect dlSize
  const cropped = buildDownloadSpec({
    slug: 'fox-phone',
    url: 'https://img.prettyscreens.com/wallpapers/fox-phone/fox-phone-1290x2796.jpg',
    width: 1290,
    height: 2796,
    baseHref: base,
  });
  assert.equal(cropped.kind, 'download');
  assert.equal(cropped.label, 'Download 1290×2796 px');
  assert.equal(cropped.variant, '1290x2796');

  // Unknown dimensions omit numbers and use 'original' variant
  const noDims = buildDownloadSpec({
    slug: 'mystery-4k',
    url: 'https://img.prettyscreens.com/wallpapers/mystery-4k/mystery-4k-original.jpg',
    baseHref: base,
  });
  assert.equal(noDims.kind, 'download');
  assert.equal(noDims.label, 'Download wallpaper');
  assert.equal(noDims.variant, 'original');

  // Missing or invalid URL falls back to View wallpaper details
  for (const badUrl of ['', null, undefined, 'javascript:alert(1)', 'https://img.prettyscreens.com/wallpapers/x/preview.webp']) {
    const fb = buildDownloadSpec({ slug: 'fox-phone', url: badUrl, width: 1290, height: 2796, baseHref: base });
    assert.equal(fb.kind, 'details');
    assert.equal(fb.url, '/wallpaper/fox-phone/');
    assert.equal(fb.label, 'View wallpaper details');
  }
});

test('isSafeDiscoveryItem strictly rejects motivation items and copy matches en-US specification', () => {
  assert.equal(isSafeDiscoveryItem({ category: 'nature', tags: ['alpine', '4k'] }), true);
  assert.equal(isSafeDiscoveryItem({ category: 'motivation', tags: ['stoic'] }), false);
  assert.equal(isSafeDiscoveryItem({ category: 'dark', tags: ['Motivation', 'minimal'] }), false);
  assert.equal(isSafeDiscoveryItem(null), false);

  assert.equal(DISCOVERY_COPY.loading, 'Loading screen preview…');
  assert.equal(DISCOVERY_COPY.previewError, 'Couldn’t load the preview.');
  assert.equal(DISCOVERY_COPY.downloadError, 'Couldn’t download the wallpaper.');
  assert.equal(DISCOVERY_COPY.retry, 'Try again.');
  assert.equal(DISCOVERY_COPY.note, 'Preview adjustments won’t change the download.');
  assert.equal(DISCOVERY_COPY.fallbackDownload, 'Download wallpaper');
  assert.equal(DISCOVERY_COPY.detailsFallback, 'View wallpaper details');
});

test('shouldBlockDialogKey blocks Ctrl/Cmd+K and feed/page shortcuts while keeping Escape and Enter working', () => {
  assert.equal(shouldBlockDialogKey({ key: 'Escape' }), 'pass');
  assert.equal(shouldBlockDialogKey({ key: 'Enter' }), 'pass');
  assert.equal(shouldBlockDialogKey({ key: 'k', ctrlKey: true }), 'stop-and-prevent');
  assert.equal(shouldBlockDialogKey({ key: 'K', metaKey: true }), 'stop-and-prevent');
  for (const k of ['p', 'P', 'i', 's', 'd', 'j', 'k', 'f', 'r', '?', '/']) {
    assert.equal(shouldBlockDialogKey({ key: k }), 'stop-and-prevent', k);
  }
  for (const k of [' ', 'PageUp', 'PageDown', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) {
    assert.equal(shouldBlockDialogKey({ key: k }), 'stop', k);
  }
  // Slider/radio arrows stop propagation to background without preventDefault
  assert.equal(shouldBlockDialogKey({ key: 'ArrowRight' }, 'INPUT', 'range'), 'stop');
  assert.equal(shouldBlockDialogKey({ key: 'ArrowLeft' }, 'INPUT', 'radio'), 'stop');
});

test('PS-14 isolation: adapter uses addEventListener(close), lazy live-setup, no location.assign, and removes old Discover preview overlay', () => {
  const adapter = fs.readFileSync(path.resolve('src/scripts/discovery-setup.ts'), 'utf8');
  const discoverAstro = fs.readFileSync(path.resolve('src/pages/discover.astro'), 'utf8');
  const discoverTs = fs.readFileSync(path.resolve('src/scripts/discover.ts'), 'utf8');
  const discoverCss = fs.readFileSync(path.resolve('src/styles/discover.css'), 'utf8');
  const searchTs = fs.readFileSync(path.resolve('src/scripts/search.ts'), 'utf8');

  assert.match(adapter, /import\('\.\/live-setup'\)/);
  assert.match(adapter, /discovery-setup\.css\?inline/);
  assert.match(adapter, /dlg\.addEventListener\(\s*'close'/);
  assert.doesNotMatch(adapter, /dlg\.onclose\s*=/, 'must never overwrite live-setup.ts dlg.onclose');
  assert.doesNotMatch(adapter, /location\.assign|handleCrossOriginDownload/, 'dialog download must keep dialog open on error');

  // Old Discover preview overlay removed completely
  assert.doesNotMatch(discoverAstro, /feed-preview-layer|data-feed-preview|feed-lock|feed-desk-os/);
  assert.doesNotMatch(discoverTs, /setPreview|is-preview|data-feed-preview|feed-preview-layer|clockTimer/);
  assert.doesNotMatch(discoverCss, /feed-preview-layer|\.is-preview|feed-lock|feed-desk-os/);

  // Updated sheet labels & Screen preview entry present
  assert.match(discoverTs, /View wallpaper details/);
  assert.match(discoverTs, /Add text in Wallpaper Maker/);
  assert.doesNotMatch(discoverTs, /Full page|Add text in Maker/);
  assert.match(discoverTs, /data-screen-setup/);
  assert.match(discoverTs, /Screen preview for /);

  // Search card has Screen preview without data-quick-preview or card-preview-btn
  assert.match(searchTs, /data-screen-setup/);
  assert.match(searchTs, /Screen preview for /);
  assert.match(searchTs, /aria-description="Live Setup Preview"/);
});

test('PS-14 QA R1 CSS regressions: Discover rail does not compress items, reserves scaling top space, and Search hides eye <= 640px', () => {
  const discoverCss = fs.readFileSync(path.resolve('src/styles/discover.css'), 'utf8');
  const searchCss = fs.readFileSync(path.resolve('src/styles/search.css'), 'utf8');

  // P1: .feed-act must never shrink inside scrollable .feed-rail
  const feedActBlock = discoverCss.match(/\.feed-act\s*\{([^}]*)\}/);
  assert.ok(feedActBlock, 'expected .feed-act rule in discover.css');
  assert.match(feedActBlock[1], /\bflex\s*:\s*0\s+0\s+auto\b|\bflex-shrink\s*:\s*0\b/);

  // P1: scaling top reserve for both .feed-rail and .feed-meta so 200% text never collides with .feed-top
  assert.match(discoverCss, /--feed-top-reserve\s*:\s*max\(76px,\s*3\.5rem\)/);
  const feedRailBlock = discoverCss.match(/\.feed-rail\s*\{([^}]*)\}/);
  assert.ok(feedRailBlock, 'expected .feed-rail rule in discover.css');
  assert.match(feedRailBlock[1], /max-height\s*:\s*calc\(100%\s*-\s*var\(--feed-top-reserve\)/);
  const feedMetaBlock = discoverCss.match(/\.feed-meta\s*\{([^}]*)\}/);
  assert.ok(feedMetaBlock, 'expected .feed-meta rule in discover.css');
  assert.match(feedMetaBlock[1], /max-height\s*:\s*calc\(100%\s*-\s*var\(--feed-top-reserve\)/);

  // P2: narrow /search/ cards (<= 640px) hide desktop eye button even on fine-pointer emulation
  assert.match(
    searchCss,
    /@media\s*\(hover:\s*none\)\s*,\s*\(max-width:\s*640px\)\s*\{\s*\.search-stage\s+\.card\.search-card\s*>\s*\.card-preview-btn\s*\{\s*display:\s*none;\s*\}\s*\}/,
  );
});
