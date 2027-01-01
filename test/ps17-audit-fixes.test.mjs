import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import {
  closestSearches,
  foldDiacritics,
  normalizeSearchQuery,
  prepareSearchIndex,
  relatedLink,
  runSearchQuery,
} from '../src/lib/search-match.mjs';
import { DYNAMIC_DEVICE_HUBS } from '../src/lib/seo-hubs.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const DIST = path.join(ROOT, 'dist');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function extractInlineAdsenseLoader(baseSource) {
  const m = baseSource.match(
    /<script is:inline define:vars=\{\{\s*adsSrc:[\s\S]*?\}\}>([\s\S]*?)<\/script>/,
  );
  assert.ok(m, 'Base.astro must contain the inline AdSense loader script');
  return m[1];
}

function runInlineAdsenseLoader(code, opts = {}) {
  const store = new Map(Object.entries(opts.storage ?? {}));
  const listeners = new Map();
  const appended = [];
  const localStorage = opts.throwStorage
    ? {
        getItem() {
          throw new Error('blocked');
        },
        setItem() {
          throw new Error('blocked');
        },
        removeItem() {
          throw new Error('blocked');
        },
      }
    : {
        getItem: (k) => (store.has(k) ? store.get(k) : null),
        setItem: (k, v) => store.set(k, String(v)),
        removeItem: (k) => store.delete(k),
      };

  const sandbox = {
    adsSrc: 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-7512960052175397',
    URLSearchParams,
    location: {
      search: opts.search ?? '',
      hostname: opts.hostname ?? 'prettyscreens.com',
    },
    localStorage,
    navigator: { webdriver: Boolean(opts.webdriver) },
    document: {
      readyState: 'complete',
      createElement: (tag) => ({ tag }),
      head: { appendChild: (el) => appended.push(el) },
    },
    window: {},
    addEventListener: (evt, fn) => {
      if (!listeners.has(evt)) listeners.set(evt, []);
      listeners.get(evt).push(fn);
    },
    removeEventListener: (evt, fn) => {
      const list = listeners.get(evt);
      if (!list) return;
      const idx = list.indexOf(fn);
      if (idx !== -1) list.splice(idx, 1);
    },
    setTimeout: (fn) => {
      if (opts.flushTimers) fn();
      return 1;
    },
  };
  sandbox.window = sandbox;
  vm.runInNewContext(code, sandbox);
  if (opts.triggerInteraction) {
    for (const fn of [...(listeners.get('pointerdown') ?? [])]) fn();
  }
  return { appended, store, listenerCount: [...listeners.values()].reduce((n, l) => n + l.length, 0) };
}

test('PS-17 P0: AdSense inline loader blocks ?qa=1, ps_no_track=1, navigator.webdriver, and localhost/127.0.0.1 while working on live production', () => {
  const base = read('src/layouts/Base.astro');
  const code = extractInlineAdsenseLoader(base);

  // 1. ?qa=1 sets ps_no_track=1 and injects 0 scripts even after timers & interaction
  const qaVisit = runInlineAdsenseLoader(code, { search: '?qa=1', flushTimers: true, triggerInteraction: true });
  assert.equal(qaVisit.appended.length, 0);
  assert.equal(qaVisit.listenerCount, 0);
  assert.equal(qaVisit.store.get('ps_no_track'), '1');

  // 2. Stored ps_no_track=1 without ?qa=1 stays blocked
  const persistedQa = runInlineAdsenseLoader(code, {
    storage: { ps_no_track: '1' },
    flushTimers: true,
    triggerInteraction: true,
  });
  assert.equal(persistedQa.appended.length, 0);
  assert.equal(persistedQa.listenerCount, 0);

  // 3. navigator.webdriver === true is blocked even when ?qa=0 is passed
  const webdriverVisit = runInlineAdsenseLoader(code, {
    search: '?qa=0',
    webdriver: true,
    flushTimers: true,
    triggerInteraction: true,
  });
  assert.equal(webdriverVisit.appended.length, 0);
  assert.equal(webdriverVisit.listenerCount, 0);

  // 4. Local hosts are blocked even for a human browser without ?qa=1
  for (const hostname of ['localhost', '127.0.0.1', '[::1]', 'preview.local']) {
    const local = runInlineAdsenseLoader(code, {
      hostname,
      webdriver: false,
      flushTimers: true,
      triggerInteraction: true,
    });
    assert.equal(local.appended.length, 0, `${hostname} must not load AdSense`);
    assert.equal(local.listenerCount, 0, `${hostname} must not attach AdSense listeners`);
  }

  // 5. Private mode (storage throws) still blocks ?qa=1 and webdriver
  assert.equal(
    runInlineAdsenseLoader(code, { throwStorage: true, search: '?qa=1', flushTimers: true, triggerInteraction: true }).appended.length,
    0,
  );
  assert.equal(
    runInlineAdsenseLoader(code, { throwStorage: true, webdriver: true, flushTimers: true, triggerInteraction: true }).appended.length,
    0,
  );

  // 6. Normal human production session loads adsbygoogle.js exactly once
  const prod = runInlineAdsenseLoader(code, {
    hostname: 'prettyscreens.com',
    webdriver: false,
    triggerInteraction: true,
  });
  assert.equal(prod.appended.length, 1);
  assert.match(prod.appended[0].src, /^https:\/\/pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js\?client=ca-pub-/);

  // 7. ?qa=0 clears ps_no_track and restores normal human production session
  const cleared = runInlineAdsenseLoader(code, {
    hostname: 'prettyscreens.com',
    search: '?qa=0',
    storage: { ps_no_track: '1' },
    webdriver: false,
    triggerInteraction: true,
  });
  assert.equal(cleared.store.has('ps_no_track'), false);
  assert.equal(cleared.appended.length, 1);

  // 8. Cloudflare Web Analytics block also guards localhost / 127.0.0.1
  const cfBlock = base.slice(base.indexOf('static.cloudflareinsights.com/beacon.min.js') - 600);
  assert.match(cfBlock, /h === 'localhost' \|\| h === '127\.0\.0\.1'/);
});

test('PS-17 P1: DevicePreview hides floating .wp-image-tools in device mockup modes', () => {
  const css = read('src/styles/wallpaper.css');
  assert.match(css, /\.wp-image:not\(\[data-mode=original\]\)\s+\.wp-image-tools\s*\{\s*display:\s*none\s*;?\s*\}/);
});

test('PS-17 P1: Search diacritic folding prevents splitting Polish and European words into fragments', () => {
  assert.equal(foldDiacritics('Zażółć gęślą jaźń'), 'zazolc gesla jazn');
  assert.equal(foldDiacritics('Łódź Café München Straße Øresund Æther Œuvre Đakovo'), 'lodz cafe munchen strasse oresund aether oeuvre dakovo');

  const catalog = prepareSearchIndex([
    {
      slug: 'amoled-4k-ultrawide',
      title: 'Dark AMOLED Space Horizon',
      description: 'Ultra-sharp 4K ultrawide AMOLED dark nebula.',
      category: 'space',
      tags: ['amoled', '4k', 'ultrawide', 'dark'],
      orientation: 'landscape',
      width: 3840,
      height: 2160,
      color: '#08080a',
      family: 'black',
      thumb: '/amoled-4k-ultrawide/thumb.webp',
      tier: '4K',
    },
    {
      slug: 'night-mountains-4k',
      title: 'Alpine Mountains Under Starry Night',
      description: 'Snowy peaks and pine forest under dark sky.',
      category: 'nature',
      tags: ['mountains', 'night', 'snow', 'forest', '4k'],
      orientation: 'landscape',
      width: 3840,
      height: 2160,
      color: '#101828',
      family: 'blue',
      thumb: '/night-mountains-4k/thumb.webp',
      tier: '4K',
    },
    {
      slug: 'yellow-sports-car-4k',
      title: 'Yellow Supercar on Mountain Pass',
      description: 'Crisp automotive photography.',
      category: 'cars',
      tags: ['car', 'cars', 'yellow', '4k'],
      orientation: 'landscape',
      width: 3840,
      height: 2160,
      color: '#eab308',
      family: 'yellow',
      thumb: '/yellow-sports-car-4k/thumb.webp',
      tier: '4K',
    },
  ]);

  // Exact audit phrase must not break into "za", "g", "l", "ja", "ce", "d", "ugie"
  const auditPhrase =
    'zażółć gęślą jaźń bardzo długie zapytanie testowe sprawdzające przepełnienie interfejsu wyszukiwarki 4k amoled ultrawide';
  const { options } = closestSearches(catalog, { query: auditPhrase });
  assert.ok(options.length > 0, 'Audit phrase should still recover known keywords (4k, amoled, ultrawide)');
  const forbiddenFragments = new Set(['za', 'g', 'l', 'ja', 'd', 'ugie', 'sprawdzaj', 'ce', 'przepe', 'nienie']);
  for (const opt of options) {
    const allTokens = [...opt.query.split(/\s+/), ...opt.used, ...opt.missing];
    for (const tok of allTokens) {
      assert.equal(forbiddenFragments.has(tok), false, `Unexpected split fragment "${tok}" in closestSearches output`);
    }
  }
  assert.ok(
    options.some((o) => o.used.includes('4k') || o.used.includes('amoled') || o.used.includes('ultrawide')),
    'closestSearches should keep known English/technical keywords from mixed-language query',
  );

  // Polish queries normalize cleanly without breaking words
  assert.equal(normalizeSearchQuery('góry nocą'), 'mountains noca');
  assert.equal(normalizeSearchQuery('śnieżny las'), 'sniezny forest');
  assert.equal(normalizeSearchQuery('żółty samochód'), 'zolty car');
  assert.ok(runSearchQuery(catalog, { query: 'góry noc' }).ranked.items.some((x) => x.slug === 'night-mountains-4k'));
  assert.ok(runSearchQuery(catalog, { query: 'las śnieg' }).ranked.items.some((x) => x.slug === 'night-mountains-4k'));
  assert.ok(runSearchQuery(catalog, { query: 'samochód' }).ranked.items.some((x) => x.slug === 'yellow-sports-car-4k'));

  // European diacritics stay intact
  assert.equal(normalizeSearchQuery('café münchen straße'), 'cafe munchen strasse');
  assert.equal(relatedLink('motywacja quotes')?.href, '/motivation/');
});

test('PS-17 P1: Local latin-ext WOFF2 subsets exist, are declared in Base.astro, and canvas renderers pass text to document.fonts.load', () => {
  for (const rel of ['public/fonts/instrument-serif-latin-ext.woff2', 'public/fonts/inter-latin-ext-var.woff2']) {
    const buf = fs.readFileSync(path.join(ROOT, rel));
    assert.ok(buf.length > 5000, `${rel} should be a valid WOFF2 font file`);
    assert.equal(buf.subarray(0, 4).toString('ascii'), 'wOF2', `${rel} must start with wOF2 signature`);
  }

  const base = read('src/layouts/Base.astro');
  assert.ok(base.includes('/fonts/instrument-serif-latin-ext.woff2'));
  assert.ok(base.includes('/fonts/inter-latin-ext-var.woff2'));
  assert.ok(base.includes('U+0100-02BA'));

  const renderer = read('src/scripts/maker-renderer.ts');
  assert.match(renderer, /document\.fonts\.load\([^,\n]+,\s*fontSample\)/);

  const studio = read('src/lib/studio.mjs');
  assert.match(studio, /document\.fonts\.load\(f,\s*text\)/);

  const vision = read('src/scripts/vision-board.ts');
  assert.match(vision, /document\.fonts\.load\([^,\n]+,\s*fontSample\)/);
});

test('PS-17 P1/P2: Header wraps cleanly at 200%, theme toggles omit aria-pressed, Steam Deck states 1280x800 (16:10), and 32:9/48:9 cards link Dual monitor guide', () => {
  const layoutCss = read('src/styles/partials/layout.css');
  assert.match(layoutCss, /\.header-inner\s*\{[^}]*flex-wrap:\s*wrap[^}]*min-height:\s*60px/s);
  assert.match(layoutCss, /\.header-actions\s*\{[^}]*flex-wrap:\s*wrap[^}]*min-width:\s*0/s);
  assert.match(layoutCss, /\.site-nav\s*\{[^}]*flex-wrap:\s*wrap[^}]*min-width:\s*0/s);

  const base = read('src/layouts/Base.astro');
  const headerThemeBtn = base.match(/<button[\s\S]*?id="theme-toggle"[\s\S]*?>/)?.[0] ?? '';
  const footerThemeBtn = base.match(/<button[\s\S]*?id="footer-theme-toggle"[\s\S]*?>/)?.[0] ?? '';
  assert.ok(headerThemeBtn && !headerThemeBtn.includes('aria-pressed'), '#theme-toggle must not set conflicting aria-pressed');
  assert.ok(footerThemeBtn && !footerThemeBtn.includes('aria-pressed'), '#footer-theme-toggle must not set conflicting aria-pressed');

  const chrome = read('src/scripts/site-chrome.ts');
  const syncBlock = chrome.slice(chrome.indexOf('const syncThemeButtons'), chrome.indexOf('const applyTheme'));
  assert.equal(syncBlock.includes('aria-pressed'), false, 'syncThemeButtons must not set aria-pressed');

  const steamDeck = DYNAMIC_DEVICE_HUBS.find((h) => h.slug === 'steam-deck');
  assert.ok(steamDeck, 'steam-deck hub must exist');
  assert.match(steamDeck.intro, /1280×800\s*\(16:10\)/);
  assert.match(steamDeck.intro, /3840×2160\s*\(16:9\)/);
  assert.match(steamDeck.intro, /5%/);
  assert.ok(steamDeck.intro.endsWith('They show in Desktop Mode.'));

  const slugAstro = read('src/pages/wallpaper/[slug].astro');
  assert.match(slugAstro, /d\.width \/ d\.height >= 2\.85/);
  assert.ok(slugAstro.includes('/guides/dual-monitor/'));

  if (fs.existsSync(path.join(DIST, 'wallpaper'))) {
    const dualHtml = fs.readFileSync(
      path.join(DIST, 'wallpaper/desert-concrete-pavilion-horizon-dual-32x9/index.html'),
      'utf8',
    );
    assert.ok(dualHtml.includes('href="/guides/dual-monitor/"'), '32:9 wallpaper page must include Dual monitor guide link');
    assert.ok(
      dualHtml.includes('href="/guides/macos-dual-monitor-span-wallpaper-fix/"'),
      '32:9 wallpaper page must include macOS span fix link',
    );

    const std4kHtml = fs.readFileSync(
      path.join(DIST, 'wallpaper/frozen-sea-coast-wooden-jetty-winter-sunset-4k/index.html'),
      'utf8',
    );
    assert.ok(std4kHtml.includes('href="/guides/windows-11/"'), '16:9 wallpaper page must keep Desktop guide link');
  }
});
