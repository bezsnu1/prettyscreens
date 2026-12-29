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
  assert.equal(a3Fit.cropLossPct, 0, 'White Mat Fit preserves 100% of image with 0% crop');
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
  assert.match(sum4kFit.tierSummary, /White Mat Fit/);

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
