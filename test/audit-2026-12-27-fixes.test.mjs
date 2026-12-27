import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  MAX_FOLDER_ITEMS,
  MAX_SHARED_SLUGS,
  buildSavedShareLink,
  isValidFolderName,
  mergeImportedFolders,
} from '../src/lib/saved-utils.ts';
import { createSatteriMarkdownProcessor } from '@astrojs/markdown-satteri';
import { addScopeToRawTableHtml, satteriTableScopePlugin } from '../src/lib/table-scope-plugin.mjs';
import { describeSplitterEnlargement } from '../src/lib/splitter-pool.ts';
import { computeMultiSplitLayout, resolveSplitterPreset } from '../src/lib/tools-math.ts';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function walkHtml(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walkHtml(p, out);
    else if (p.endsWith('.html')) out.push(p);
  }
  return out;
}

test('saved-utils: mergeImportedFolders merges existing folders without overwriting, deduplicates, caps at 100, and blocks reserved names', () => {
  const existing = {
    Work: ['wp-existing-1', 'wp-shared'],
    KeepMe: ['wp-keep'],
  };
  const incoming = {
    Work: ['wp-new-1', 'wp-shared', 'bad slug!', 'wp-new-2'],
    NewFolder: ['wp-fresh'],
    all: ['wp-hack'],
    __proto__: ['wp-proto'],
    constructor: ['wp-ctor'],
  };
  const merged = mergeImportedFolders(existing, incoming);
  assert.deepEqual(merged.Work, ['wp-new-1', 'wp-shared', 'wp-new-2', 'wp-existing-1']);
  assert.deepEqual(merged.KeepMe, ['wp-keep']);
  assert.deepEqual(merged.NewFolder, ['wp-fresh']);
  assert.equal(Object.prototype.hasOwnProperty.call(merged, 'all'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(merged, 'constructor'), false);
  assert.equal(isValidFolderName('prototype'), false);

  const manyIncoming = Array.from({ length: 70 }, (_, i) => `in-${i}`);
  const manyExisting = Array.from({ length: 60 }, (_, i) => `ex-${i}`);
  const capped = mergeImportedFolders({ Big: manyExisting }, { Big: manyIncoming });
  assert.equal(capped.Big.length, MAX_FOLDER_ITEMS);
  assert.equal(capped.Big[0], 'in-0');
  assert.equal(capped.Big[99], 'ex-29');
});

test('saved-utils: buildSavedShareLink caps #s= to 100 unique valid slugs and flags truncation', () => {
  const short = buildSavedShareLink('https://prettyscreens.com/', ['alpha-1', 'beta-2', 'alpha-1', 'bad slug']);
  assert.equal(short.url, 'https://prettyscreens.com/saved/#s=alpha-1,beta-2');
  assert.equal(short.includedCount, 2);
  assert.equal(short.totalCount, 2);
  assert.equal(short.truncated, false);

  const over = Array.from({ length: 125 }, (_, i) => `slug-${i}`);
  const res = buildSavedShareLink('https://prettyscreens.com', over);
  assert.equal(res.includedCount, MAX_SHARED_SLUGS);
  assert.equal(res.totalCount, 125);
  assert.equal(res.truncated, true);
  assert.equal(res.url.split('#s=')[1].split(',').length, 100);
});

test('saved.ts and compare.ts implement renderSeq guard, safe Blob downloads, pagehide cleanup, and null-safe linkHash', () => {
  const savedSrc = read('src/scripts/saved.ts');
  assert.match(savedSrc, /let renderSeq = 0;/);
  assert.match(savedSrc, /const seq = \+\+renderSeq;/);
  assert.match(savedSrc, /if \(seq !== renderSeq\) return;/);
  assert.match(savedSrc, /mergeImportedFolders\(/);
  assert.match(savedSrc, /buildSavedShareLink\(/);
  assert.match(savedSrc, /triggerSafeBlobDownload\(blob, 'prettyscreens-saved\.json'\)/);
  assert.match(savedSrc, /triggerSafeBlobDownload\(blob, 'prettyscreens-taste-card\.png'\)/);
  assert.match(savedSrc, /window\.addEventListener\('pagehide', \(\) => revokePendingDownloadUrls\(\)\)/);
  assert.doesNotMatch(savedSrc, /URL\.createObjectURL/, 'saved.ts must use shared triggerSafeBlobDownload instead of raw ObjectURL');
  assert.match(savedSrc, /includes the first \$\{includedCount\}/);

  const compareSrc = read('src/scripts/compare.ts');
  assert.doesNotMatch(compareSrc, /photos\.get\([^)]+\)!/, 'compare.ts must not use non-null assertion on photos.get(...)');
  assert.match(compareSrc, /const a = photos\.get\(sides\[0\]\.select\.value\);/);
  assert.match(compareSrc, /const b = photos\.get\(sides\[1\]\.select\.value\);/);
  assert.match(compareSrc, /if \(!a \|\| !b\) return '';/);
  assert.match(compareSrc, /if \(!hash\) \{/);
  assert.match(compareSrc, /linkHash\(\) \|\| location\.hash/);

  const searchSrc = read('src/scripts/search.ts');
  assert.match(searchSrc, /itemFilter:\s*hexFilter/, 'search.ts must pass active HEX filter into runSearchQuery so categoryCounts stay accurate');
});

test('describeSplitterEnlargement reports exact scale, level, and cause (none, smaller source, bezel gap, zoom)', () => {
  const presetMonitors = (id) =>
    resolveSplitterPreset(id).monitors.map((m, i) => ({ id: `m${i + 1}`, ...m }));

  // 1. Native Triple 1080p (5760x1080, bezel 0, zoom 100) -> no enlargement, hidden dialog note
  const t1080Mons = presetMonitors('triple-1080p');
  const nativeLayout = computeMultiSplitLayout({ imgW: 5760, imgH: 1080, monitors: t1080Mons, bezelGap: 0, zoom: 100 });
  const nativeInfo = describeSplitterEnlargement({ imgW: 5760, imgH: 1080, layout: nativeLayout, monitors: t1080Mons });
  assert.equal(nativeInfo.enlarged, false);
  assert.equal(nativeInfo.level, 'sharp');
  assert.equal(nativeInfo.stageText, 'No enlargement');
  assert.equal(nativeInfo.dialogText, '');

  // 2. Triple 4K with 5120x1440 -> soft enlargement due to smaller source
  const t4kMons = presetMonitors('triple-4k');
  const softLayout = computeMultiSplitLayout({ imgW: 5120, imgH: 1440, monitors: t4kMons, bezelGap: 0, zoom: 100 });
  const softInfo = describeSplitterEnlargement({ imgW: 5120, imgH: 1440, layout: softLayout, monitors: t4kMons });
  assert.equal(softInfo.enlarged, true);
  assert.equal(softInfo.level, 'soft');
  assert.equal(softInfo.reason, 'smaller source');
  assert.match(softInfo.stageText, /^Enlarged \d+% \(smaller source\)$/);
  assert.match(softInfo.dialogText, /^Source 5120×1440 · Enlarged \d+% \(smaller source\) — detail may look softer$/);

  // 3. Triple 1440p with 5760x1080 -> 33% good enlargement due to smaller source
  const t1440Mons = presetMonitors('triple-1440p');
  const goodLayout = computeMultiSplitLayout({ imgW: 5760, imgH: 1080, monitors: t1440Mons, bezelGap: 0, zoom: 100 });
  const goodInfo = describeSplitterEnlargement({ imgW: 5760, imgH: 1080, layout: goodLayout, monitors: t1440Mons });
  assert.equal(goodInfo.enlarged, true);
  assert.equal(goodInfo.level, 'good');
  assert.equal(goodInfo.stageText, 'Enlarged 33% (smaller source)');
  assert.equal(goodInfo.dialogText, 'Source 5760×1080 · Enlarged 33% (smaller source)');

  // 4. Dual 1440p with 5120x1440 + 40px bezel gap -> enlarged due to bezel gap
  const d1440Mons = presetMonitors('dual-1440p');
  const bezelLayout = computeMultiSplitLayout({ imgW: 5120, imgH: 1440, monitors: d1440Mons, bezelGap: 40, zoom: 100 });
  const bezelInfo = describeSplitterEnlargement({ imgW: 5120, imgH: 1440, layout: bezelLayout, monitors: d1440Mons });
  assert.equal(bezelInfo.enlarged, true);
  assert.equal(bezelInfo.level, 'good');
  assert.equal(bezelInfo.reason, 'bezel gap');
  assert.match(bezelInfo.stageText, /\(bezel gap\)/);

  // 5. Dual 1440p with 5120x1440 + 0 bezel + 150% zoom -> soft due to 150% zoom
  const zoomLayout = computeMultiSplitLayout({ imgW: 5120, imgH: 1440, monitors: d1440Mons, bezelGap: 0, zoom: 150 });
  const zoomInfo = describeSplitterEnlargement({ imgW: 5120, imgH: 1440, layout: zoomLayout, monitors: d1440Mons });
  assert.equal(zoomInfo.enlarged, true);
  assert.equal(zoomInfo.level, 'soft');
  assert.equal(zoomInfo.reason, '150% zoom');
  assert.match(zoomInfo.dialogText, /150% zoom.*detail may look softer/);
});

test('Splitter UI, Cropper 48:9 filter, and Homepage mobile placeholder regressions', () => {
  const splitterAstro = read('src/components/DualSplitterApp.astro');
  assert.match(splitterAstro, /getSplitterFormatBadge\(/);
  assert.match(splitterAstro, /class="split-pick-badge"/);
  assert.match(splitterAstro, /id="split-output-enlarge"/);

  const splitterTs = read('src/scripts/dual-splitter.ts');
  assert.match(splitterTs, /getSplitterFormatBadge\(/);
  assert.match(splitterTs, /describeSplitterEnlargement\(/);
  assert.match(splitterTs, /class="split-pick-badge"/);

  const splitterCss = read('src/components/split-classic.css');
  assert.match(splitterCss, /#split-export-open\s*\{[^}]*justify-content:center/);
  assert.match(splitterCss, /#split-sharpness\[data-level=good\]/);
  assert.match(splitterCss, /#split-sharpness\[data-level=soft\]/);
  assert.match(splitterCss, /html\[data-theme=light\] #split-sharpness\[data-level=soft\]/);
  assert.match(splitterCss, /#split-output-enlarge\[data-level=soft\]/);
  assert.doesNotMatch(splitterCss, /#split-picker-count\s*\{\s*display:\s*none\s*\}/);

  const cropperAstro = read('src/pages/tools/multi-monitor-cropper.astro');
  assert.match(cropperAstro, /<option value="triple">Triple 48:9<\/option>/);
  const cropperTs = read('src/scripts/custom-cropper.ts');
  assert.match(cropperTs, /filter === 'triple' && ratio < 4\.5/);
  assert.match(cropperTs, /fitCanvasScreenLabel\(/);

  const homeAstro = read('src/pages/index.astro');
  const ph = homeAstro.match(/id="hero-search-input"[\s\S]*?placeholder="([^"]+)"/)?.[1] ?? '';
  assert.ok(ph.length > 0 && ph.length <= 20, `Hero search placeholder should fit 360px cleanly (<=20 chars), got "${ph}" (${ph.length})`);
});

test('satteriTableScopePlugin adds scope="col" / scope="row" to both GFM pipe tables and raw HTML tables', async () => {
  // 1. Raw HTML table block (as authored in guides & tool-copy markdown)
  const rawHtml =
    '<table class="res-table"><thead><tr><th>Screen</th><th class="num">Size</th><th scope="col">Keep</th></tr></thead>' +
    '<tbody><tr><th>Row</th><td>1920x1080</td><td>OK</td></tr></tbody></table>';
  const transformedRaw = addScopeToRawTableHtml(rawHtml);
  assert.match(transformedRaw, /<th scope="col">Screen<\/th>/);
  assert.match(transformedRaw, /<th scope="col" class="num">Size<\/th>/);
  assert.match(transformedRaw, /<th scope="col">Keep<\/th>/);
  assert.match(transformedRaw, /<tbody><tr><th scope="row">Row<\/th>/);

  // 2. End-to-end Sätteri render covering both GFM pipe tables and raw HTML tables
  const proc = await createSatteriMarkdownProcessor({
    hastPlugins: [satteriTableScopePlugin],
  });
  const md = [
    '| Col A | Col B |',
    '| --- | --- |',
    '| Val 1 | Val 2 |',
    '',
    '<div class="res-table-wrap"><table class="res-table"><thead><tr><th>Raw Col</th></tr></thead><tbody><tr><th>Row Head</th></tr></tbody></table></div>',
  ].join('\n');
  const rendered = await proc.render(md);
  assert.match(rendered.code, /<th scope="col">Col A<\/th>/);
  assert.match(rendered.code, /<th scope="col">Col B<\/th>/);
  assert.match(rendered.code, /<th scope="col">Raw Col<\/th>/);
  assert.match(rendered.code, /<tbody><tr><th scope="row">Row Head<\/th>/);
});

test('Built dist/ has ZERO tables missing th[scope] across every HTML page', (t) => {
  if (!fs.existsSync(path.join(DIST, 'index.html'))) {
    t.skip('dist/ not built yet');
    return;
  }
  const htmlFiles = walkHtml(DIST);
  const offenders = [];
  let totalTables = 0;
  for (const file of htmlFiles) {
    const html = fs.readFileSync(file, 'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
    const tables = html.match(/<table\b[\s\S]*?<\/table>/gi) ?? [];
    for (const tbl of tables) {
      totalTables++;
      const ths = [...tbl.matchAll(/<th\b([^>]*)>/gi)];
      if (ths.some((m) => !/\bscope="(?:col|row|colgroup|rowgroup)"/i.test(m[1]))) {
        offenders.push(path.relative(DIST, file));
        break;
      }
    }
  }
  assert.ok(totalTables >= 70, `Expected at least 70 tables in dist/, found ${totalTables}`);
  assert.deepEqual(offenders, [], `Found tables without th[scope] in: ${offenders.slice(0, 10).join(', ')}`);

  for (const sample of [
    'guides/dual-monitor/index.html',
    'calendar/january-2027-wallpaper/index.html',
    'tools/screen-resolution/index.html',
    'create/index.html',
  ]) {
    const html = fs.readFileSync(path.join(DIST, sample), 'utf8');
    assert.match(html, /<th\s+scope="col"/i, `Expected <th scope="col"> in dist/${sample}`);
  }
});
