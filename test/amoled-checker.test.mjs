import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeRgbaBlackMetrics,
  applyTrueBlackThreshold,
  buildOffPixelsMask,
  clampBlackThreshold,
} from '../src/lib/amoled-checker.ts';

test('analyzeRgbaBlackMetrics accurately counts #000000 true black and <=16 near-black pixels', () => {
  // 4 pixels: 2 pure black, 1 near-black (10,10,10), 1 bright (200,150,100)
  const rgba = new Uint8ClampedArray([
    0, 0, 0, 255,
    0, 0, 0, 255,
    10, 10, 10, 255,
    200, 150, 100, 255,
  ]);
  const m = analyzeRgbaBlackMetrics(rgba);
  assert.equal(m.totalPixels, 4);
  assert.equal(m.trueBlackPixels, 2);
  assert.equal(m.nearBlackPixels, 3);
  assert.equal(m.trueBlackPct, 50);
  assert.equal(m.nearBlackPct, 75);
  assert.equal(m.amoledReady, true);
  assert.equal(m.grade, 'True AMOLED');
});

test('applyTrueBlackThreshold crushes near-black noise to #000000 and preserves bright highlights', () => {
  const rgba = new Uint8ClampedArray([
    8, 10, 12, 255,
    20, 20, 20, 255,
    220, 180, 90, 255,
  ]);
  const { outRgba, metrics } = applyTrueBlackThreshold(rgba, 12, false);
  assert.deepEqual(Array.from(outRgba.slice(0, 4)), [0, 0, 0, 255]);
  assert.deepEqual(Array.from(outRgba.slice(4, 8)), [20, 20, 20, 255]);
  assert.deepEqual(Array.from(outRgba.slice(8, 12)), [220, 180, 90, 255]);
  assert.equal(metrics.trueBlackPixels, 1);

  const soft = applyTrueBlackThreshold(rgba, 12, true);
  assert.deepEqual(Array.from(soft.outRgba.slice(0, 4)), [0, 0, 0, 255]);
  assert.ok(soft.outRgba[4] > 0 && soft.outRgba[4] < 20, 'Soft feather smoothly tapers shadow band');
  assert.deepEqual(Array.from(soft.outRgba.slice(8, 12)), [220, 180, 90, 255]);
});

test('buildOffPixelsMask highlights pure #000000 pixels in emerald and dims active pixels', () => {
  const rgba = new Uint8ClampedArray([
    0, 0, 0, 255,
    100, 100, 100, 255,
  ]);
  const mask = buildOffPixelsMask(rgba);
  assert.deepEqual(Array.from(mask.slice(0, 4)), [16, 185, 129, 255]);
  assert.deepEqual(Array.from(mask.slice(4, 8)), [72, 72, 72, 255]);
  assert.equal(clampBlackThreshold(-3), 0);
  assert.equal(clampBlackThreshold(42), 24);
});
