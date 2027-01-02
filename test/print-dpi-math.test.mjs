import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  cmToInches,
  computeMaxPrintSummary,
  evaluateAllPrintSizes,
  evaluateCustomPrintSize,
  evaluatePrintSize,
  inchesToCm,
  isPrintPixelDimension,
  resolvePrintOrientation,
} from '../src/lib/print-dpi-math.ts';

test('Manual print dimensions reject missing, negative, fractional or out-of-range pixels without clamping', () => {
  for (const n of [NaN, Infinity, -1, 0, 63, 64.5, 32769]) assert.equal(isPrintPixelDimension(n), false);
  for (const n of [64, 2160, 3840, 32768]) assert.equal(isPrintPixelDimension(n), true);
  const src = fs.readFileSync('src/scripts/print-dpi-checker.ts', 'utf8');
  assert.match(src, /setPixelValidity\(!isPrintPixelDimension\(w\), !isPrintPixelDimension\(h\)\)/);
  assert.match(src, /const renderAll = [^{]+\{\s*if \(invalidPixels\) return;/);
});

test('inchesToCm and cmToInches round-trip accurately', () => {
  assert.equal(inchesToCm(10), 25.4);
  assert.equal(cmToInches(25.4), 10);
  assert.equal(inchesToCm(24), 61);
});

test('evaluatePrintSize computes exact DPI, crop loss, viewing distance, and pixel targets for 4K vs 8K', () => {
  // Exact 16:9 4K on a 12.8x7.2" sheet -> exact 300 DPI, 0% crop
  const exact4k = evaluatePrintSize(3840, 2160, {
    id: 'test-4k',
    label: 'Exact 4K',
    group: 'custom',
    widthIn: 12.8,
    heightIn: 7.2,
  });
  assert.equal(exact4k.effectiveDpi, 300);
  assert.equal(exact4k.passes300, true);
  assert.equal(exact4k.grade, 'gallery-300');
  assert.equal(exact4k.cropLossPct, 0);
  assert.equal(exact4k.upscaleTo300, 1);

  // 4K 16:9 on A3 Landscape (16.54x11.69"): borderless cover crops horizontal sides -> ~185 DPI (poster-150)
  const a3Cover = evaluatePrintSize(
    3840,
    2160,
    { id: 'a3', label: 'A3', group: 'art', widthIn: 16.54, heightIn: 11.69 },
    { fitMode: 'cover' },
  );
  const a3Fit = evaluatePrintSize(
    3840,
    2160,
    { id: 'a3', label: 'A3', group: 'art', widthIn: 16.54, heightIn: 11.69 },
    { fitMode: 'fit' },
  );
  assert.equal(a3Cover.passes150, true);
  assert.equal(a3Cover.passes300, false);
  assert.ok(a3Cover.cropLossPct > 15, '16:9 borderless on ISO A3 must report side crop loss');
  assert.equal(a3Cover.heavyCrop, true);
  assert.equal(a3Fit.cropLossPct, 0, 'White border preserves 100% of image with 0% crop');
  assert.ok(a3Fit.effectiveDpi > a3Cover.effectiveDpi, 'Fit mode preserves higher effective DPI on mismatched ratio');

  // 4K on giant 36x24" poster -> below 150 DPI (~90 DPI), while 8K (7680x4320) hits ~180 DPI (passes 150!)
  const poster4k = evaluatePrintSize(3840, 2160, {
    id: '24x36',
    label: '24×36″',
    group: 'poster',
    widthIn: 36,
    heightIn: 24,
  });
  const poster8k = evaluatePrintSize(7680, 4320, {
    id: '24x36',
    label: '24×36″',
    group: 'poster',
    widthIn: 36,
    heightIn: 24,
  });
  assert.equal(poster4k.passes150, false);
  assert.equal(poster4k.grade, 'pixelated');
  assert.ok(poster4k.upscaleTo150 > 1.5);
  assert.equal(poster8k.passes150, true);
  assert.equal(poster8k.grade, 'poster-150');
  assert.ok(poster8k.minViewingDistanceIn < poster4k.minViewingDistanceIn);
});

test('computeMaxPrintSummary and evaluateAllPrintSizes handle 4K, 8K, 32:9 Panorama, and Portrait Phone', () => {
  const sum4k = computeMaxPrintSummary(3840, 2160);
  assert.equal(sum4k.resolutionTier, '4k');
  assert.equal(sum4k.maxAt300.widthIn, 12.8);
  assert.equal(sum4k.maxAt300.heightIn, 7.2);
  assert.equal(sum4k.maxAt150.widthIn, 25.6);
  assert.equal(sum4k.maxAt150.heightIn, 14.4);
  assert.ok(sum4k.best150Preset, '4K should pass at least one standard preset at 150 DPI');
  // FIX-09 (D5): Fill-page 4K summary must not overpromise A4/8x10 at 300 DPI or A2 at 150 DPI
  assert.doesNotMatch(sum4k.tierSummary, /\bA4\b.*300 DPI|8×10.*300 DPI|\bA2\b.*150\+ DPI/);
  assert.match(sum4k.tierSummary, /Fill page/);
  const sum4kFit = computeMaxPrintSummary(3840, 2160, { fitMode: 'fit' });
  assert.match(sum4kFit.tierSummary, /White border/);
  assert.match(sum4k.tierSummary, /Switch to White border/, 'the tip names the button as it is labelled');

  const sum8k = computeMaxPrintSummary(7680, 4320);
  assert.equal(sum8k.resolutionTier, '8k-plus');
  assert.equal(sum8k.maxAt300.widthIn, 25.6);
  assert.equal(sum8k.maxAt300.heightIn, 14.4);

  // Portrait phone auto-orients A3 vertically (11.69x16.54")
  const phoneList = evaluateAllPrintSizes(1440, 3120, { orientationPref: 'auto' });
  const a3Phone = phoneList.find((e) => e.id === 'a3');
  assert.ok(a3Phone);
  assert.ok(a3Phone.heightIn > a3Phone.widthIn, 'Portrait image should auto-orient print vertically');

  // Explicit orientation override
  const forcedLand = resolvePrintOrientation(1440, 3120, 12, 18, 'landscape');
  assert.deepEqual(forcedLand, { widthIn: 18, heightIn: 12 });

  // Custom cm evaluation
  const customCm = evaluateCustomPrintSize(3840, 2160, 50, 30, 'cm');
  assert.equal(customCm.id, 'custom');
  assert.match(customCm.label, /50×30 cm/);
  assert.ok(customCm.effectiveDpi >= 170 && customCm.effectiveDpi <= 210);
});

test('Print copy quotes the DPI the checker shows for each paper size (B-07, B-20)', () => {
  const read = (rel) => fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
  const FILES = { '4K': [3840, 2160], '5K': [5120, 2880], '8K': [7680, 4320], '5120×1440': [5120, 1440] };
  const at = (file, id, fitMode = 'cover') =>
    evaluateAllPrintSizes(...FILES[file], { fitMode }).find((e) => e.id === id);
  const dpi = (...args) => `${at(...args).effectiveDpi} DPI`;

  const astro = read('src/pages/tools/print-dpi-checker.astro');
  // "Fill page" has to stay the default mode, because every number below is quoted for it.
  assert.match(astro, /data-pdc-fit="cover" aria-pressed="true">Fill page</);
  assert.match(astro, /data-pdc-fit="fit" aria-pressed="false">White border</);

  const quick = astro.match(/<GuideQuickAnswer text="([^"]+)"/)[1];
  assert.ok(quick.includes(`${dpi('4K', 'a4')} on A4 and ${dpi('4K', '8x10')} on 8×10″`), quick);
  assert.ok(quick.includes(`above 150 DPI on A3 (${dpi('4K', 'a3')}), but drops to ${dpi('4K', 'a2')} on A2`), quick);
  assert.ok(quick.includes(`24×36″ poster, use an 8K file (${dpi('8K', '24x36')})`), quick);

  const md = read('src/content/tool-copy/tools-print-dpi-checker.md');
  const answer = (q) => {
    const start = md.indexOf(`q: "${q}`);
    assert.ok(start >= 0, `FAQ missing: ${q}`);
    return md.slice(start).match(/\n\s*a: "([^"]+)"/)[1];
  };
  const big = answer('How big can you print a 4K wallpaper');
  for (const part of [
    `${dpi('4K', '8x10')} on 8×10 inches, ${dpi('4K', 'a4')} on A4, ${dpi('4K', 'a3')} on A3 and ${dpi('4K', 'a2')} on A2`,
    `${dpi('4K', 'a4', 'fit')} on A4 and ${dpi('4K', 'a2', 'fit')} on A2`,
  ]) assert.ok(big.includes(part), `Expected "${part}" in: ${big}`);
  const largest = evaluateAllPrintSizes(3840, 2160).filter((e) => e.passes150).sort((a, b) => b.widthIn * b.heightIn - a.widthIn * a.heightIn);
  assert.deepEqual(largest.slice(0, 2).map((e) => e.id), ['12x18', 'a3']);
  assert.match(big, /A3 and 12×18 inches the largest standard sizes that stay above the 150 DPI/);

  const poster = answer('What resolution do I need for a crisp 24×36 inch poster');
  const need = at('4K', '24x36');
  const mp = (w, h) => Math.round((w * h) / 1e6);
  for (const part of [
    `about ${mp(need.required300W, need.required300H)} megapixels`,
    `An 8K file has ${mp(...FILES['8K'])} megapixels and prints at ${dpi('8K', '24x36')} with Fill page`,
    `only ${dpi('4K', '24x36')} with Fill page or ${dpi('4K', '24x36', 'fit')} with White border`,
  ]) assert.ok(poster.includes(part), `Expected "${part}" in: ${poster}`);

  const crop = ['24x36', 'a3'].map((id) => Math.round(at('4K', id).cropLossPct));
  assert.ok(answer('Why does borderless printing').includes(`about ${crop[0]}–${crop[1]}% of the width`));

  // Every number in the last table column, row by row.
  const ids = { '8×10″': '8x10', A4: 'a4', A3: 'a3', A2: 'a2', '18×24″': '18x24', '24×36″': '24x36', '12×36″': '12x36-pano' };
  const rows = [...md.matchAll(/<tr>\s*<td><strong>(\S+)[\s\S]*?<td>([^<]*)<\/td>\s*<\/tr>/g)];
  assert.equal(rows.length, 7);
  for (const [, size, cell] of rows) {
    const claims = cell.split(', ').map((c) => c.split(': '));
    assert.ok(claims.length >= 2, `${size}: no DPI figures in "${cell}"`);
    for (const [file, value] of claims) {
      assert.ok(FILES[file], `${size}: unknown file "${file}"`);
      assert.equal(Number(value), at(file, ids[size]).effectiveDpi, `${size} from ${file}`);
    }
  }
});

test('Print & Poster DPI Checker page is wired to navigation, Multi-Monitor Studio, and 4K/8K-wide hubs', () => {
  const root = process.cwd();
  const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
  const astro = read('src/pages/tools/print-dpi-checker.astro');

  assert.ok(read('src/lib/tool-list.ts').includes('/tools/print-dpi-checker/'));
  assert.ok(read('src/components/ToolsSwitcher.astro').includes('/tools/print-dpi-checker/'));
  assert.ok(astro.includes('/tools/multi-monitor-cropper/'));
  assert.ok(astro.includes('/4k/'));
  assert.ok(astro.includes('/resolution/5120x1440/'));
  assert.ok(astro.includes('WebApplication'));
});
