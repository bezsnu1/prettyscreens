import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { framing, displays, clockInk } from '../src/lib/setup-geometry.ts';
import { matching } from '../src/lib/split-matching.ts';
import { computeMultiSplitLayout } from '../src/lib/tools-math.ts';

test('one continuous dual crop, fit vs fill, exact selected ratios', () => {
  const fit = framing(5760, 1080, 3840, 1080, false);
  assert.deepEqual([fit.dw, fit.dh, fit.dy], [3840, 720, 180]);
  const fill = framing(5760, 1080, 3840, 1080, true);
  assert.equal(fill.dx, -960);
  for (const width of [5120, 5121]) {
    const r = framing(width, 1440, 5120, 1440, true);
    assert.equal(Math.floor(((2560 - r.dx) * width) / r.dw), 2560);
  }
  assert.equal(displays(3440, 1440).monitor, 43 / 18);
  assert.equal(displays(5120, 1440).scene, 'Dual');
  assert.equal(displays(5760, 1080).triple, true);
  assert.equal(displays(3840, 2160, 'phone', '1170 / 2535').ratio, 1170 / 2535);
  assert.equal(displays(3840, 2160, 'original').ratio, 16 / 9);
  assert.equal(framing(4000, 2000, 1000, 1000, true, 2, 1, 1).dx, -3000);
});
test('actual sRGB clock bounds including fallback, mixed pixels and snow', () => {
  const sample = (...values) => clockInk(Uint8ClampedArray.from(values.flatMap((v) => [v, v, v, 255])));
  assert.equal(sample(255).ink, 'black');
  assert.equal(sample(0).ink, 'white');
  assert.ok(sample(0, 255).ratio < 4.5);
  assert.ok(sample(0, Math.ceil(255 * 0.44)).ratio >= 4.5);
  assert.ok(sample(123, 255).ratio >= 4.5);
});
test('matching splitter geometry preserves exact source offsets including mirror and bezels', () => {
  const monitors = [0, 1].map((id) => ({ id: String(id), label: 'Panel', width: 2560, height: 1440 }));
  for (const bezelGap of [0, 40, 80])
    for (const flipH of [true, false]) {
      const l = computeMultiSplitLayout({
        imgW: 6000,
        imgH: 1440,
        monitors,
        bezelGap,
        flipH,
        dimPct: 25,
        arrangement: 'horizontal',
      });
      assert.ok(matching(l));
      const [a, b] = l.monitors;
      assert.ok(Math.abs(Math.abs(b.drawSx - a.drawSx) - a.src.sw - bezelGap) < 1e-6);
      assert.equal(a.drawSx > b.drawSx, flipH);
      assert.equal(l.dimPct, 25);
      assert.ok(!matching({ ...l, arrangement: 'stacked' }));
      assert.ok(!matching({ ...l, monitors: [a, b, b] }));
    }
});
test('isolated opt-in, no photo requests, storage, navigation or changes to host controls', () => {
  const read = (p) => readFileSync('src/' + p, 'utf8');
  const script = read('scripts/live-setup.ts');
  assert.doesNotMatch(
    script,
    /new Image|fetch\(|\.srcset|\.src\s*=|localStorage|history\.|toDataURL|wp-dl-size|trackHit/,
  );
  assert.match(script, /live-setup\.css\?inline/);
  assert.match(script, /button.focus\(\{ preventScroll: true \}\)/);
  assert.match(read('pages/wallpaper/[slug].astro'), /!isMotivation\(wp\) && <SetupEntry box/);
  assert.match(
    read('components/DualSplitterApp.astro'),
    /=== "\/tools\/dual-monitor-splitter" && <SetupEntry/,
  );
  assert.match(read('components/SetupEntry.astro'), /!source.allowed\(v\)/);
  assert.doesNotMatch(read('layouts/Base.astro') + read('styles/fold.css'), /live-setup|SetupEntry/);
});

test('each Live slider has an explicit label independent of its output', () => {
  const script = readFileSync('src/scripts/live-setup.ts', 'utf8');
  assert.ok(script.includes(`'<label for="ls-range-' + k + '">' + label + '</label>'`));
  assert.ok(script.includes("input.id = 'ls-range-' + k"));
  for (const [key, name] of Object.entries({
    dim: 'Dim clock area', zoom: 'Zoom', x: 'Position X', y: 'Position Y',
  })) assert.ok(script.includes(`'${key}', '${name}'`));
});

test('both pending and open Live intercept page shortcuts without swallowing Tab or Enter', () => {
  for (const path of ['components/SetupEntry.astro', 'scripts/live-setup.ts']) {
    const script = readFileSync('src/' + path, 'utf8');
    assert.match(script, /window\.addEventListener\('keydown',\s*keys,\s*true\)/);
    assert.match(script, /window\.removeEventListener\('keydown',\s*keys,\s*true\)/);
    const [, pattern] = script.match(/\/(\^.+?\$)\/i\.test\(e.key\)\)\s*e.stopImmediatePropagation/);
    const guard = new RegExp(pattern, 'i');
    for (const key of ['f', 'S', 'D', 'r', '/', '?', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'ArrowDown'])
      assert.ok(guard.test(key), path + ' ' + key);
    for (const key of ['Tab', 'Enter', ' ']) assert.ok(!guard.test(key));
  }
});
