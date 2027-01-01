import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  SPLITTER_BG_MESSAGES,
  createSplitterBgGuard,
  executeSplitterBgLookup,
  extractSplitterBgRequest,
  isMotivationCatalogEntry,
  resolveSplitterBgFromIndex,
  shouldAutoLoadDefaultPanorama,
} from '../src/lib/splitter-bg.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const DIST = path.join(ROOT, 'dist');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const SAMPLE_INDEX = [
  {
    slug: 'dolomites-alpine-spire-twilight-mist-4k',
    title: 'Dolomites Alpine Spire in Copper Twilight Mist',
    category: 'nature',
    tags: ['mountains', '4k'],
    orientation: 'landscape',
    thumb: 'https://img.prettyscreens.com/wallpapers/dolomites-alpine-spire-twilight-mist-4k/thumb.webp',
    dl: '3840x2160.jpg',
    width: 3840,
    height: 2160,
  },
  {
    slug: 'desert-concrete-pavilion-horizon-dual-32x9',
    title: 'Desert Concrete Pavilion Horizon',
    category: 'architecture',
    tags: ['dual-monitor', '32-9'],
    orientation: 'landscape',
    thumb: 'https://img.prettyscreens.com/wallpapers/desert-concrete-pavilion-horizon-dual-32x9/thumb.webp',
    dl: '5120x1440.jpg',
    dlSize: [5120, 1440],
    width: 5120,
    height: 1440,
  },
  {
    slug: 'calm-attention-energy-sage-eucalyptus-quote-4k',
    title: 'Calm Attention Energy Quote',
    category: 'motivation',
    tags: ['motivation', 'quote', 'minimal'],
    orientation: 'landscape',
    thumb: 'https://img.prettyscreens.com/wallpapers/calm-attention-energy-sage-eucalyptus-quote-4k/thumb.webp',
    dl: '3840x2160.jpg',
    width: 3840,
    height: 2160,
  },
  {
    slug: 'stealth-motivation-tag-only-4k',
    title: 'Stealth Motivation Tag Only',
    category: 'minimal',
    tags: ['minimal', 'motivation'],
    orientation: 'landscape',
    thumb: 'https://img.prettyscreens.com/wallpapers/stealth-motivation-tag-only-4k/thumb.webp',
    dl: '3840x2160.jpg',
    width: 3840,
    height: 2160,
  },
  {
    slug: 'red-fox-walking-snowy-birch-forest-sunrise-phone',
    title: 'Red Fox Portrait Phone Wallpaper',
    category: 'nature',
    tags: ['phone', 'portrait'],
    orientation: 'portrait',
    thumb: 'https://img.prettyscreens.com/wallpapers/red-fox-walking-snowy-birch-forest-sunrise-phone/thumb.webp',
    dl: '1440x3120.jpg',
    width: 1440,
    height: 3120,
  },
  {
    slug: 'legacy-code-art-4k',
    title: 'Legacy Procedural Art',
    category: 'abstract',
    tags: ['abstract'],
    orientation: 'landscape',
    thumb: 'https://img.prettyscreens.com/wallpapers/legacy-code-art-4k/thumb.webp',
    dl: '3840x2160.jpg',
    width: 3840,
    height: 2160,
    code: true,
  },
];

// ---- 1. #bg and ?bg extraction + auto-default invariant ---------------------------------------

test('FIX-12B: extractSplitterBgRequest handles both #bg and ?bg formats and blocks silent default on invalid bg', () => {
  // No bg -> default panorama allowed
  const none = extractSplitterBgRequest('?preset=dual-1440p', '');
  assert.deepEqual(none, { kind: 'none' });
  assert.equal(shouldAutoLoadDefaultPanorama(none), true);

  // Valid #bg
  const fromHash = extractSplitterBgRequest('', '#bg=dolomites-alpine-spire-twilight-mist-4k');
  assert.equal(fromHash.kind, 'slug');
  if (fromHash.kind === 'slug') {
    assert.equal(fromHash.slug, 'dolomites-alpine-spire-twilight-mist-4k');
    assert.equal(fromHash.source, 'hash');
  }
  assert.equal(shouldAutoLoadDefaultPanorama(fromHash), false);

  // Valid ?bg
  const fromSearch = extractSplitterBgRequest('?qa=1&bg=Desert-Concrete-Pavilion-Horizon-Dual-32x9', '');
  assert.equal(fromSearch.kind, 'slug');
  if (fromSearch.kind === 'slug') {
    assert.equal(fromSearch.slug, 'desert-concrete-pavilion-horizon-dual-32x9');
    assert.equal(fromSearch.source, 'search');
  }
  assert.equal(shouldAutoLoadDefaultPanorama(fromSearch), false);

  // #bg takes precedence over ?bg (even when #bg is invalid — must NOT fall back to ?bg or default!)
  const hashOverrides = extractSplitterBgRequest('?bg=old-slug-4k', '#bg=new-slug-4k');
  assert.equal(hashOverrides.kind, 'slug');
  if (hashOverrides.kind === 'slug') {
    assert.equal(hashOverrides.slug, 'new-slug-4k');
    assert.equal(hashOverrides.source, 'hash');
  }
  const invalidHashOverrides = extractSplitterBgRequest('?bg=dolomites-alpine-spire-twilight-mist-4k', '#bg=https://evil.com/x.jpg');
  assert.equal(invalidHashOverrides.kind, 'invalid');
  assert.equal(shouldAutoLoadDefaultPanorama(invalidHashOverrides), false);

  // Invalid / unsupported / empty / XSS / path traversal / external URL forms
  for (const [search, hash] of [
    ['?bg=', ''],
    ['', '#bg='],
    ['', '#bg'],
    ['?bg=../etc/passwd', ''],
    ['', '#bg=<script>alert(1)</script>'],
    ['?bg=https://example.com/photo.jpg', ''],
    ['', '#bg=a'],
    ['?bg=bad slug with spaces', ''],
  ]) {
    const req = extractSplitterBgRequest(search, hash);
    assert.equal(req.kind, 'invalid', `Expected invalid for search=${search} hash=${hash}`);
    assert.equal(shouldAutoLoadDefaultPanorama(req), false, 'Invalid bg must never auto-load default panorama');
  }
});

// ---- 2. /motivation/ isolation & unsupported slug rejection -----------------------------------

test('FIX-12B: resolveSplitterBgFromIndex strictly rejects /motivation/, portrait, code-art, and missing slugs without returning image URLs', () => {
  // Valid landscape wallpaper resolves cleanly
  const ok = resolveSplitterBgFromIndex('dolomites-alpine-spire-twilight-mist-4k', SAMPLE_INDEX);
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.width, 3840);
    assert.equal(ok.height, 2160);
    assert.match(ok.fullUrl, /\/3840x2160\.jpg$/);
    assert.match(ok.previewUrl, /\/preview\.avif$/);
  }

  // /motivation/ by category
  const motCat = resolveSplitterBgFromIndex('calm-attention-energy-sage-eucalyptus-quote-4k', SAMPLE_INDEX);
  assert.equal(motCat.ok, false);
  if (!motCat.ok) {
    assert.equal(motCat.code, 'motivation');
    assert.equal(motCat.retryable, false);
    assert.equal(motCat.reason, SPLITTER_BG_MESSAGES.motivation);
  }
  assert.equal(isMotivationCatalogEntry(SAMPLE_INDEX[2]), true);

  // /motivation/ by tag only
  const motTag = resolveSplitterBgFromIndex('stealth-motivation-tag-only-4k', SAMPLE_INDEX);
  assert.equal(motTag.ok, false);
  if (!motTag.ok) {
    assert.equal(motTag.code, 'motivation');
    assert.equal(motTag.retryable, false);
  }
  assert.equal(isMotivationCatalogEntry(SAMPLE_INDEX[3]), true);

  // Portrait phone wallpaper rejected as unsupported in multi-monitor splitter
  const portrait = resolveSplitterBgFromIndex('red-fox-walking-snowy-birch-forest-sunrise-phone', SAMPLE_INDEX);
  assert.equal(portrait.ok, false);
  if (!portrait.ok) {
    assert.equal(portrait.code, 'unsupported');
    assert.equal(portrait.retryable, false);
  }

  // Legacy code-art rejected as unsupported
  const codeArt = resolveSplitterBgFromIndex('legacy-code-art-4k', SAMPLE_INDEX);
  assert.equal(codeArt.ok, false);
  if (!codeArt.ok) {
    assert.equal(codeArt.code, 'unsupported');
    assert.equal(codeArt.retryable, false);
  }

  // Missing / nonexistent / omitted motivation slug rejected as not_found
  const missing = resolveSplitterBgFromIndex('does-not-exist-anywhere-4k', SAMPLE_INDEX);
  assert.equal(missing.ok, false);
  if (!missing.ok) {
    assert.equal(missing.code, 'not_found');
    assert.equal(missing.retryable, false);
  }
});

// ---- 3. Index fetch error, retry recovery, and race conditions --------------------------------

test('FIX-12B: index fetch failure returns retryable error without fallback, and retry succeeds when index recovers', async () => {
  const guard = createSplitterBgGuard();
  const req = extractSplitterBgRequest('?bg=dolomites-alpine-spire-twilight-mist-4k', '');

  // Attempt 1: index network failure (503)
  let attempts = 0;
  const first = await executeSplitterBgLookup(req, guard, async () => {
    attempts++;
    throw new Error('HTTP 503');
  });
  assert.equal(attempts, 1);
  assert.equal(first.stale, false);
  if (!first.stale) {
    assert.equal(first.ok, false);
    if (!first.ok) {
      assert.equal(first.code, 'index_error');
      assert.equal(first.retryable, true);
      assert.equal(first.reason, SPLITTER_BG_MESSAGES.indexError);
    }
  }

  // Attempt 2 (Retry): index recovers -> resolves exact requested wallpaper
  const second = await executeSplitterBgLookup(req, guard, async () => {
    attempts++;
    return SAMPLE_INDEX;
  });
  assert.equal(attempts, 2);
  assert.equal(second.stale, false);
  if (!second.stale) {
    assert.equal(second.ok, true);
    if (second.ok) {
      assert.equal(second.slug, 'dolomites-alpine-spire-twilight-mist-4k');
    }
  }
});

test('FIX-12B: race condition — late response (success or failure) from older request is aborted and never overwrites newer state or error state', async () => {
  const guard = createSplitterBgGuard();
  const reqOld = extractSplitterBgRequest('', '#bg=dolomites-alpine-spire-twilight-mist-4k');
  const reqNewInvalid = extractSplitterBgRequest('', '#bg=https://evil.com/nope');
  const reqNewSlug = extractSplitterBgRequest('?bg=desert-concrete-pavilion-horizon-dual-32x9', '');

  let resolveOld;
  let oldSignal;
  const pOld = executeSplitterBgLookup(reqOld, guard, (signal) => {
    oldSignal = signal;
    return new Promise((resolve) => {
      resolveOld = resolve;
    });
  });

  // Case A: Newer request fails immediately (invalid link) -> aborts older request; late old success MUST be marked stale!
  const resInvalid = await executeSplitterBgLookup(reqNewInvalid, guard, async () => SAMPLE_INDEX);
  assert.equal(oldSignal.aborted, true, 'Superseded request AbortSignal must be aborted');
  assert.equal(resInvalid.stale, false);
  if (!resInvalid.stale) assert.equal(resInvalid.ok, false);

  resolveOld(SAMPLE_INDEX);
  const resOldLate = await pOld;
  assert.deepEqual(resOldLate, { stale: true }, 'Late success from older request must not overwrite newer error state');

  // Case B: Slow failing request #1 vs fast succeeding request #2 -> late failure #1 MUST be ignored!
  let rejectSlow;
  let slowSignal;
  const pSlowFail = executeSplitterBgLookup(reqOld, guard, (signal) => {
    slowSignal = signal;
    return new Promise((_, reject) => {
      rejectSlow = reject;
    });
  });

  const resFastOk = await executeSplitterBgLookup(reqNewSlug, guard, async () => SAMPLE_INDEX);
  assert.equal(slowSignal.aborted, true, 'Slow failing request must be aborted when superseded');
  assert.equal(resFastOk.stale, false);
  if (!resFastOk.stale) {
    assert.equal(resFastOk.ok, true);
    if (resFastOk.ok) assert.equal(resFastOk.slug, 'desert-concrete-pavilion-horizon-dual-32x9');
  }

  rejectSlow(new Error('Late network timeout'));
  const resSlowLate = await pSlowFail;
  assert.deepEqual(resSlowLate, { stale: true }, 'Late error from older request must not overwrite newer ready state');

  // Case C: User selects a local photo / gallery pick (`guard.abort()`) while #bg lookup is in flight
  let resolveInFlight;
  let inFlightSignal;
  const pInFlight = executeSplitterBgLookup(reqOld, guard, (signal) => {
    inFlightSignal = signal;
    return new Promise((resolve) => {
      resolveInFlight = resolve;
    });
  });
  guard.abort();
  assert.equal(inFlightSignal.aborted, true);
  resolveInFlight(SAMPLE_INDEX);
  assert.deepEqual(await pInFlight, { stale: true });
});

// ---- 4. Integration invariants: Dual & Triple splitter UI, blocked exports, 0 trackHit on error --

test('FIX-12B: dual-splitter.ts and DualSplitterApp.astro enforce alert UI, Retry/Upload/Default actions, blocked exports, and zero trackHit on error', () => {
  const astro = read('src/components/DualSplitterApp.astro');
  assert.match(astro, /id="split-bg-alert"[^>]*role="alert"[^>]*hidden/);
  assert.match(astro, /id="split-bg-retry"/);
  assert.match(astro, /id="split-bg-upload"/);
  assert.match(astro, /id="split-bg-default"/);

  const ts = read('src/scripts/dual-splitter.ts');
  // Uses splitter-bg guard & extractor
  assert.ok(ts.includes('extractSplitterBgRequest('));
  assert.ok(ts.includes('shouldAutoLoadDefaultPanorama('));
  assert.ok(ts.includes('executeSplitterBgLookup('));
  assert.ok(ts.includes('createSplitterBgGuard()'));
  assert.ok(ts.includes("window.addEventListener('hashchange'"));

  // Never falls back to default panorama when bg param is present
  assert.match(ts, /if \(hasExplicitBgParam\(search, hash\)\)[\s\S]*?await loadRequestedBgFromUrl\(search, hash\);\s*return;/);

  // Error state clears currentImg, closes export dialog, disables exports, and never calls trackHit
  const showBgErrorBlock = ts.slice(ts.indexOf('const clearLoadedSource ='), ts.indexOf('const setStageMode ='));
  assert.ok(showBgErrorBlock.includes('currentImg = null;'));
  assert.ok(showBgErrorBlock.includes('clearLoadedSource();'));
  assert.ok(showBgErrorBlock.includes("loadState = 'error';"));
  assert.ok(showBgErrorBlock.includes('setToolWallpaper(undefined);'));
  assert.ok(showBgErrorBlock.includes('if (exportDialog.open) exportDialog.close();'));
  assert.ok(showBgErrorBlock.includes('syncExportButtons();'));
  assert.equal(showBgErrorBlock.includes('trackHit'), false, 'Error state must never trigger trackHit');

  // Export opener and all 3 download handlers require loadState === 'ready' and valid currentImg; trackHit only after triggerSafeBlobDownload
  assert.match(ts, /exportOpen\.onclick\s*=\s*\(\)\s*=>\s*\{\s*if \(exporting \|\| loadState !== 'ready' \|\| !currentImg\?\.naturalWidth\) return;/);
  assert.equal(ts.match(/trackHit\(/g)?.length, 3, 'trackHit must only appear in the 3 verified download handlers');
  assert.equal(ts.match(/triggerSafeBlobDownload\([^;]+;\s*trackHit\(/g)?.length, 3, 'Every trackHit must immediately follow triggerSafeBlobDownload');

  // Both Dual and Triple splitter built pages include the alert UI
  for (const route of ['tools/dual-monitor-splitter/index.html', 'tools/triple-monitor-splitter/index.html']) {
    const built = path.join(DIST, route);
    if (!fs.existsSync(built)) continue;
    const html = fs.readFileSync(built, 'utf8');
    assert.ok(html.includes('id="split-bg-alert"') && html.includes('role="alert"'), `${route} missing split-bg-alert`);
    assert.ok(html.includes('id="split-bg-retry"'), `${route} missing split-bg-retry`);
    assert.ok(html.includes('id="split-bg-upload"'), `${route} missing split-bg-upload`);
    assert.ok(html.includes('id="split-bg-default"'), `${route} missing split-bg-default`);
  }
});

// ---- 5. PS-18 Part A companion guards: ToolsSwitcher in tools.css & willReadFrequently ----------

test('PS-18 Part A: ToolsSwitcher wrap fix lives exclusively in src/styles/tools.css and wallpaper-resizer-render uses willReadFrequently', () => {
  const toolsCss = read('src/styles/tools.css');
  assert.match(toolsCss, /main \.tool-nav\.tool-nav\s*\{[\s\S]*?display:\s*flex;[\s\S]*?flex-wrap:\s*wrap;/);
  assert.match(toolsCss, /main \.tool-nav\.tool-nav\s*>\s*details:last-child\s*>\s*summary[\s\S]*?position:\s*static;/);

  const renderTs = read('src/scripts/wallpaper-resizer-render.ts');
  const getCtxMatches = [...renderTs.matchAll(/\.getContext\(\s*'2d'(?:,\s*(\{[^}]*\}))?\s*\)/g)];
  assert.ok(getCtxMatches.length >= 10, `Expected >= 10 Canvas 2D contexts in wallpaper-resizer-render.ts, got ${getCtxMatches.length}`);
  for (const m of getCtxMatches) {
    assert.match(m[0], /willReadFrequently:\s*true/, `Canvas 2D context missing willReadFrequently: true -> ${m[0]}`);
  }
});

test('PS-18 Part A: built DualSplitterApp chunk stays strictly under 45 KB with zero circular ESM imports', (t) => {
  const astroDir = path.join(DIST, '_astro');
  if (!fs.existsSync(astroDir)) return t.skip('dist/_astro not built yet');

  const allJs = fs.readdirSync(astroDir).filter((f) => f.endsWith('.js'));
  const entryChunk = allJs.find((f) => f.startsWith('DualSplitterApp.astro_'));
  assert.ok(entryChunk, 'Expected DualSplitterApp entry chunk in dist/_astro');
  const entrySize = fs.statSync(path.join(astroDir, entryChunk)).size;
  assert.ok(entrySize < 45 * 1024, `DualSplitterApp chunk ${entryChunk} (${entrySize} B) exceeds 45 KB budget`);

  const parseEdges = (fileName) => {
    const full = path.join(astroDir, fileName);
    if (!fs.existsSync(full)) return [];
    const code = fs.readFileSync(full, 'utf8');
    const deps = new Set();
    for (const m of code.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s*)(?:['"`])\.\/([^'"`]+\.js)(?:['"`])/g)) {
      deps.add(m[1]);
    }
    return [...deps];
  };

  const state = new Map();
  const stack = [];
  const cycles = [];
  const dfs = (node) => {
    state.set(node, 1);
    stack.push(node);
    for (const dep of parseEdges(node)) {
      const st = state.get(dep) ?? 0;
      if (st === 1) {
        const idx = stack.indexOf(dep);
        cycles.push([...stack.slice(idx), dep].join(' -> '));
      } else if (st === 0) {
        dfs(dep);
      }
    }
    stack.pop();
    state.set(node, 2);
  };
  dfs(entryChunk);
  assert.deepEqual(cycles, [], `Circular ESM import cycle detected from DualSplitterApp: ${cycles.join('; ')}`);
});
