import test from 'node:test';
import assert from 'node:assert/strict';
import { applyColorOps, gaussianBlur, parseCanvasFilter } from '../src/lib/canvas-filter.ts';

const run = (filter, rgb) => {
  const px = new Uint8ClampedArray([...rgb, 255]);
  applyColorOps(px, parseCanvasFilter(filter).ops);
  return [...px];
};

test('parses the filter strings used by the maker, in order', () => {
  const plan = parseCanvasFilter('saturate(0.92) contrast(1.05) hue-rotate(-6deg) blur(12.5px)');
  assert.deepEqual(plan.ops.map((o) => o.type), ['matrix', 'linear', 'matrix']);
  assert.equal(plan.blur, 12.5);
  assert.deepEqual(parseCanvasFilter(''), { ops: [], blur: 0 });
});

test('color filters match the CSS definitions', () => {
  assert.deepEqual(run('grayscale(1)', [255, 0, 0]), [54, 54, 54, 255]);
  assert.deepEqual(run('brightness(0.5)', [200, 100, 50]), [100, 50, 25, 255]);
  assert.deepEqual(run('contrast(2)', [128, 200, 20]), [128, 255, 0, 255]);
  assert.deepEqual(run('sepia(1)', [100, 100, 100]), [135, 120, 94, 255]);
  assert.deepEqual(run('saturate(1) hue-rotate(0deg) contrast(1) brightness(1)', [12, 130, 240]), [12, 130, 240, 255]);
});

test('white stays white under every color matrix', () => {
  for (const f of ['grayscale(1)', 'saturate(0.4)', 'saturate(1.6)', 'hue-rotate(-6deg)']) {
    for (const v of run(f, [255, 255, 255])) assert.ok(v >= 254, f);
  }
});

test('blur keeps flat areas flat and spreads a hard edge evenly', () => {
  const w = 60;
  const h = 8;
  const flat = new Uint8ClampedArray(w * h * 4).fill(77);
  gaussianBlur(flat, w, h, 3);
  assert.ok(flat.every((v) => v === 77));

  const edge = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) edge.fill(i % w < w / 2 ? 0 : 255, i * 4, i * 4 + 4);
  gaussianBlur(edge, w, h, 3);
  const row = Array.from({ length: w }, (_, x) => edge[(3 * w + x) * 4]);
  assert.equal(row[0], 0);
  assert.equal(row[w - 1], 255);
  for (let x = 1; x < w; x++) assert.ok(row[x] >= row[x - 1]);
  // One standard deviation from the edge a Gaussian step sits near 16% and 84%.
  assert.ok(Math.abs(row[w / 2 - 4] / 255 - 0.14) < 0.05, String(row[w / 2 - 4]));
  assert.ok(Math.abs(row[w / 2 + 3] / 255 - 0.86) < 0.05, String(row[w / 2 + 3]));
});
