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

test('PS-13 P2-B: Live Setup Close button stays single-line without shrinking', () => {
  const css = readFileSync('src/styles/live-setup.css', 'utf8');
  assert.match(
    css,
    /dialog\[data-live-setup\]\s+header\s*>\s*button\s*\{[^}]*flex:\s*none;[^}]*white-space:\s*nowrap;/s,
  );
});

test('PS-13 P2-C: SetupEntry alert spacing, focus ring, empty status isolation, and Try again recovery', () => {
  const entry = readFileSync('src/components/SetupEntry.astro', 'utf8');
  assert.match(
    entry,
    /\[data-setup-entry\]\s*>\s*\[role="alert"\]:not\(:empty\)\s*\{[^}]*margin-block-start:\s*8px;[^}]*padding:\s*8px 10px 4px;/s,
  );
  assert.match(
    entry,
    /\[data-setup-entry\]\s*>\s*\[role="alert"\]\s*>\s*button\s*\{[^}]*display:\s*block;[^}]*margin:\s*4px auto 0;[^}]*white-space:\s*nowrap;/s,
  );
  assert.match(
    entry,
    /\[data-setup-entry\]\s*>\s*\[role="alert"\]\s*>\s*button:focus-visible\s*\{[^}]*outline:\s*3px solid #81baff;[^}]*outline-offset:\s*-3px;/s,
  );
  assert.doesNotMatch(entry, /\[role="status"\][^{]*\{[^}]*(margin|padding)/s);
  // Preview recovery via Try again. stays intact
  assert.match(entry, /msg\.setAttribute\('role','alert'\)/);
  assert.match(entry, /retry\.textContent='Try again\.'[\s\S]*retry\.onclick=\(\)=>button\.click\(\)/);
  assert.match(entry, /msg\.setAttribute\('role','status'\)/);
  assert.match(entry, /mod\.openSetup\(info,button,box\)/);
});

test('PS-13 P2-A: Organizer pickedSample unlocks Live Setup after sample click without changing URL or weakening isolation', () => {
  const org = readFileSync('src/pages/tools/desktop-icon-organizer.astro', 'utf8');
  const entry = readFileSync('src/components/SetupEntry.astro', 'utf8');

  assert.match(org, /const pickedImages = new WeakSet<HTMLImageElement>\(\);/);
  assert.match(
    org,
    /pickedSample:\s*!pendingImg && !!bgImg && pickedImages\.has\(bgImg\) && samples\.some\(\(s\) => s\.slug === activeSampleSlug\)/,
  );
  assert.match(org, /if \(picked && !isLocal\) pickedImages\.add\(im\);/);
  assert.match(org, /if \(s\) loadImage\(s\.full, s\.title, false, s\.slug, true\);/);
  // Initial URL load must not pass picked=true
  assert.match(
    org,
    /if \(initialSample\)\s*\{\s*loadImage\(initialSample\.full, initialSample\.title, false, initialSample\.slug\);/,
  );
  // Never rewrite location/history
  assert.doesNotMatch(org, /history\.(replaceState|pushState)|location\.(search|hash)\s*=/);
  assert.doesNotMatch(entry, /history\.(replaceState|pushState)|location\.(search|hash)\s*=/);

  // Verify exact slot.hidden predicate across all URL and state combinations
  assert.match(
    entry,
    /slot\.hidden=!box && !info\.localUpload && !\(info\.kind==='organizer' && info\.pickedSample\) && params\(\)\.some\(v=>!v\|\|!source\.allowed\(v\)\)/,
  );
  const allowed = new Set(['manhattan-skyline-aerial-golden-hour-35mm-4k']);
  const isHidden = (search, hash, info) => {
    const vals = [search, hash.slice(1)].flatMap((s) => new URLSearchParams(s).getAll('bg'));
    return (
      !info.localUpload &&
      !(info.kind === 'organizer' && info.pickedSample) &&
      vals.some((v) => !v || !allowed.has(v))
    );
  };
  const cases = [
    ['?qa=1&bg=aerial-beige-terracotta-dunes-long-shadows-4k', ''], // foreign
    ['?qa=1&bg=', ''], // empty
    ['?qa=1&bg=discipline-equals-freedom-minimal-quote', ''], // motivation
    ['?qa=1&bg=foreign-slug', '#bg=manhattan-skyline-aerial-golden-hour-35mm-4k'], // mixed
  ];
  for (const [search, hash] of cases) {
    assert.equal(isHidden(search, hash, { kind: 'organizer', localUpload: false, pickedSample: false }), true);
    assert.equal(isHidden(search, hash, { kind: 'organizer', localUpload: true, pickedSample: false }), false);
    assert.equal(isHidden(search, hash, { kind: 'organizer', localUpload: false, pickedSample: true }), false);
    // Solid theme resets both flags -> hidden again
    assert.equal(isHidden(search, hash, { kind: 'organizer', localUpload: false, pickedSample: false }), true);
  }
  // Non-organizer tools never get the pickedSample bypass
  assert.equal(
    isHidden('?bg=foreign', '', { kind: 'phone', localUpload: false, pickedSample: true }),
    true,
  );
});

test('PS-13 lightbox-bar: mobile <=480px rules live only in wallpaper/[slug].astro for non-motivation pages, keeping Base/wallpaper CSS untouched', () => {
  const wpPage = readFileSync('src/pages/wallpaper/[slug].astro', 'utf8');
  assert.match(
    wpPage,
    /!isMotivation\(wp\) && \(\s*<style is:inline>[\s\S]*@media\s*\(max-width:\s*480px\)\s*\{[\s\S]*#wp-lightbox \[data-setup-entry\] ~ \.lightbox-bar\s*\{[^}]*width:\s*max-content;[^}]*flex-wrap:\s*wrap;/,
  );
  assert.match(
    wpPage,
    /#wp-lightbox \[data-setup-entry\] ~ \.lightbox-bar\s*>\s*#wp-lightbox-meta\s*\{[^}]*flex:\s*1 1 9ch;[^}]*min-width:\s*0;/,
  );
  assert.match(
    wpPage,
    /#wp-lightbox \[data-setup-entry\] ~ \.lightbox-bar\s*>\s*#wp-lightbox-dl\s*\{[^}]*min-height:\s*44px;[^}]*max-width:\s*100%;[^}]*white-space:\s*normal;[^}]*overflow-wrap:\s*anywhere;/,
  );
  assert.doesNotMatch(
    readFileSync('src/styles/global.css', 'utf8') +
      readFileSync('src/styles/fold.css', 'utf8') +
      readFileSync('src/layouts/Base.astro', 'utf8'),
    /data-setup-entry|lightbox-bar/,
  );
  assert.doesNotMatch(readFileSync('src/styles/wallpaper.css', 'utf8'), /data-setup-entry/);
});
