import test from 'node:test';
import assert from 'node:assert/strict';
import { slugify } from '../scripts/lib.mjs';

// Pure helper mirrors matching src/lib/utils.ts
const titleCase = (s) => s.replace(/(^|[-\s])\w/g, (m) => m.toUpperCase()).replace(/-/g, ' ');
const getResolutionTier = (width, height) => {
  const longEdge = Math.max(width, height);
  if (longEdge >= 3840) return '4K';
  if (longEdge >= 2560) return '2K';
  if (longEdge >= 1920) return 'HD';
  return null;
};

test('slugify normalizes diacritics, spaces, and punctuation', () => {
  assert.equal(slugify('Misty Nordic Alpine Lake!'), 'misty-nordic-alpine-lake');
  assert.equal(slugify('Café Résumé Naïve 4K'), 'cafe-resume-naive-4k');
  assert.equal(slugify('  --Hello___World--  '), 'hello-world');
});

test('titleCase formats slugs and lowercase phrases', () => {
  assert.equal(titleCase('dark-minimal'), 'Dark Minimal');
  assert.equal(titleCase('nature'), 'Nature');
  assert.equal(titleCase('deep space'), 'Deep Space');
});

test('getResolutionTier classifies landscape and portrait dimensions accurately', () => {
  assert.equal(getResolutionTier(3840, 2160), '4K');
  assert.equal(getResolutionTier(2560, 1440), '2K');
  assert.equal(getResolutionTier(1440, 2560), '2K');
  assert.equal(getResolutionTier(1920, 1080), 'HD');
  assert.equal(getResolutionTier(1080, 1920), 'HD');
  assert.equal(getResolutionTier(1408, 768), null);
});

test('studio-engine escapes XSS payloads, allowlists blend modes, caps layers, and clamps dimensions', async () => {
  const { renderStudioSvg, createLayer } = await import('../src/lib/studio-engine.ts');
  const evilText = createLayer('text', {
    text: '<script>alert(1)</script>"&',
    // @ts-expect-error testing untrusted runtime input
    blend: 'normal;background:url(javascript:alert(1))',
  });
  const manyLayers = Array.from({ length: 35 }, (_, i) =>
    i === 0 ? evilText : createLayer('stars', { id: `s-${i}` }),
  );

  const svg = renderStudioSvg({
    width: 999999,
    height: -50,
    bg: 'red;expression(alert(1))',
    layers: manyLayers,
  });

  // Escaped XSS payload in text layer
  assert.ok(!svg.includes('<script>alert(1)</script>'), 'raw <script> must not appear in SVG');
  assert.ok(svg.includes('&lt;script&gt;alert(1)&lt;/script&gt;'), 'text payload must be XML-escaped');

  // Malicious blend mode rejected
  assert.ok(!svg.includes('javascript:alert'), 'malicious blend value must be stripped');

  // Dimensions clamped to 120..5120
  assert.ok(svg.includes('width="5120"'), 'width must be clamped to max 5120');
  assert.ok(svg.includes('height="120"'), 'height must be clamped to min 120');

  // Layer count capped at 20
  const layerMatches = svg.match(/id="layer-\d+"/g) || [];
  assert.equal(layerMatches.length, 20, 'rendered layers must be capped at 20');
});

test('studio-engine symmetry modes, harmony palettes, and Surprise Me generator work safely', async () => {
  const { renderStudioSvg, createLayer, generateHarmonyPalette, buildSurpriseProject } = await import(
    '../src/lib/studio-engine.ts'
  );

  const symLayer = createLayer('rings', { symmetry: 'kaleidoscope' });
  const svg = renderStudioSvg({ width: 1440, height: 2560, layers: [symLayer] });
  assert.ok(svg.includes('scale(-1 -1)'), 'kaleidoscope symmetry must render 4th mirrored quadrant');

  const comp = generateHarmonyPalette('#3a6ea5', 'complementary');
  const mono = generateHarmonyPalette('#3a6ea5', 'monochromatic');
  const analog = generateHarmonyPalette('#3a6ea5', 'analogous');
  for (const p of [comp, mono, analog]) {
    assert.match(p.bg, /^#[0-9a-f]{6}$/);
    assert.match(p.accent, /^#[0-9a-f]{6}$/);
    assert.match(p.deep, /^#[0-9a-f]{6}$/);
    assert.match(p.glow, /^#[0-9a-f]{6}$/);
  }

  const surprise = buildSurpriseProject(3840, 2160);
  assert.equal(surprise.width, 3840);
  assert.equal(surprise.height, 2160);
  assert.ok(surprise.layers.length >= 3 && surprise.layers.length <= 5);
});

test('studio-engine gradient mesh generator is deterministic per seed and supports blur + film grain', async () => {
  const { renderStudioSvg, createLayer, STUDIO_TEMPLATES } = await import('../src/lib/studio-engine.ts');
  const meshTpl = STUDIO_TEMPLATES.find((t) => t.id === 'gradient-mesh');
  assert.ok(meshTpl, 'gradient-mesh starter template must exist');

  const layerA1 = createLayer('mesh', { id: 'm1', seed: 77, count: 6, blur: 18 });
  const layerA2 = createLayer('mesh', { id: 'm1', seed: 77, count: 6, blur: 18 });
  const layerB = createLayer('mesh', { id: 'm1', seed: 78, count: 6, blur: 18 });

  const svgA1 = renderStudioSvg({ width: 3840, height: 2160, texture: 'grain', textureStrength: 10, layers: [layerA1] });
  const svgA2 = renderStudioSvg({ width: 3840, height: 2160, texture: 'grain', textureStrength: 10, layers: [layerA2] });
  const svgB = renderStudioSvg({ width: 3840, height: 2160, texture: 'grain', textureStrength: 10, layers: [layerB] });

  assert.equal(svgA1, svgA2, 'same seed must produce identical mesh SVG');
  assert.notEqual(svgA1, svgB, 'different seed must change mesh node layout');
  assert.ok(svgA1.includes('feGaussianBlur'), 'blur filter must be rendered for mesh layer');
  assert.ok(svgA1.includes('filter="url(#st-grain)"'), 'film grain overlay must be rendered');
  assert.ok(svgA1.includes('width="3840" height="2160"'), 'export resolution must match requested 4K size');
});

test('studio-engine waves, dunes, and rolling hills render sine/noise silhouettes with depth fog', async () => {
  const { renderStudioSvg, createLayer } = await import('../src/lib/studio-engine.ts');
  for (const kind of ['waves', 'dunes', 'hills']) {
    const withFog1 = renderStudioSvg({ width: 1920, height: 1080, layers: [createLayer(kind, { id: 'l1', seed: 33, count: 5, mist: 45 })] });
    const withFog2 = renderStudioSvg({ width: 1920, height: 1080, layers: [createLayer(kind, { id: 'l1', seed: 33, count: 5, mist: 45 })] });
    const noFog = renderStudioSvg({ width: 1920, height: 1080, layers: [createLayer(kind, { id: 'l1', seed: 33, count: 5, mist: 0 })] });
    assert.equal(withFog1, withFog2, `${kind} must be deterministic per seed`);
    assert.ok(withFog1.includes('fill="url(#st-mist)"'), `${kind} with mist>0 must render depth fog`);
    assert.ok(!noFog.includes('fill="url(#st-mist)"'), `${kind} with mist=0 must omit depth fog`);
  }
});

test('studio-engine Bauhaus generator produces seeded circles, arcs, bars, and grid lines', async () => {
  const { renderStudioSvg, createLayer, STUDIO_TEMPLATES } = await import('../src/lib/studio-engine.ts');
  assert.ok(STUDIO_TEMPLATES.some((t) => t.id === 'bauhaus-grid'), 'bauhaus-grid template must exist');
  const s1 = renderStudioSvg({ width: 2560, height: 1440, layers: [createLayer('bauhaus', { id: 'b1', seed: 28, count: 4 })] });
  const s2 = renderStudioSvg({ width: 2560, height: 1440, layers: [createLayer('bauhaus', { id: 'b1', seed: 28, count: 4 })] });
  const s3 = renderStudioSvg({ width: 2560, height: 1440, layers: [createLayer('bauhaus', { id: 'b1', seed: 29, count: 4 })] });
  assert.equal(s1, s2, 'same seed must yield identical Bauhaus composition');
  assert.notEqual(s1, s3, 'different seed must yield a different Bauhaus composition');
  assert.ok(s1.includes('<line '), 'must include structural grid lines');
  assert.ok(s1.includes('<circle '), 'must include circles');
  assert.ok(s1.includes(' A '), 'must include geometric arcs');
  assert.ok(s1.includes('<rect '), 'must include geometric bars');
});

test('studio-engine Night Sky generator supports lunar phases, starfield, aurora, and horizons', async () => {
  const { renderStudioSvg, createLayer, STUDIO_TEMPLATES } = await import('../src/lib/studio-engine.ts');
  const nightTpl = STUDIO_TEMPLATES.find((t) => t.id === 'night-sky');
  assert.ok(nightTpl, 'night-sky template must exist');
  const kinds = nightTpl.project.layers.map((l) => l.kind);
  assert.ok(kinds.includes('stars') && kinds.includes('crescent') && kinds.includes('aurora'));

  const crescentSvg = renderStudioSvg({ width: 1440, height: 2560, layers: [createLayer('crescent', { id: 'm1', count: 2 })] });
  const fullMoonSvg = renderStudioSvg({ width: 1440, height: 2560, layers: [createLayer('crescent', { id: 'm1', count: 5 })] });
  const waningSvg = renderStudioSvg({ width: 1440, height: 2560, layers: [createLayer('crescent', { id: 'm1', count: 8 })] });
  assert.ok(crescentSvg.includes('<mask '), 'crescent phase must apply shadow mask');
  assert.ok(!fullMoonSvg.includes('<mask '), 'full moon phase 5 must render without shadow mask');
  assert.notEqual(crescentSvg, waningSvg, 'waxing and waning crescents must differ');
});

test('studio-engine Shuffle re-seeds in place and client-side photo palette extractor picks distinct tones', async () => {
  const { DEFAULT_PROJECT, shuffleProjectSeeds, extractPaletteFromPixels } = await import(
    '../src/lib/studio-engine.ts'
  );
  const shuffled = shuffleProjectSeeds(DEFAULT_PROJECT, () => 0.42);
  assert.equal(shuffled.bg, DEFAULT_PROJECT.bg, 'Shuffle must preserve palette');
  assert.deepEqual(
    shuffled.layers.map((l) => l.kind),
    DEFAULT_PROJECT.layers.map((l) => l.kind),
    'Shuffle must keep the same generator layer types',
  );
  for (let i = 0; i < shuffled.layers.length; i++) {
    assert.notEqual(shuffled.layers[i].seed, DEFAULT_PROJECT.layers[i].seed, 'each layer must get a new seed');
  }

  // Synthetic 4-pixel RGBA sample: dark navy, muted slate, vivid coral, bright off-white
  const pixels = new Uint8ClampedArray([
    10, 14, 24, 255,
    45, 58, 78, 255,
    220, 88, 52, 255,
    244, 240, 234, 255,
  ]);
  const pal = extractPaletteFromPixels(pixels);
  assert.equal(pal.deep, '#0a0e18');
  assert.equal(pal.accent, '#dc5834');
  assert.equal(pal.glow, '#f4f0ea');
  assert.match(pal.bg, /^#[0-9a-f]{6}$/);
});

test('getColorFamily classifies black, blue, purple, red, green, orange, gray, and white accurately', () => {
  const getColorFamily = (hex) => {
    const clean = String(hex || '').replace('#', '');
    if (clean.length !== 6) return 'gray';
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
    if (l < 0.14) return 'black';
    if (max - min < 0.1) return l > 0.85 ? 'white' : 'gray';
    const d = max - min;
    let h = 0;
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
    else if (max === g) h = ((b - r) / d + 2) * 60;
    else h = ((r - g) / d + 4) * 60;
    if (h < 18 || h >= 340) return 'red';
    if (h < 52) return 'orange';
    if (h < 168) return 'green';
    if (h < 252) return 'blue';
    return 'purple';
  };
  assert.equal(getColorFamily('#050508'), 'black');
  assert.equal(getColorFamily('#1e40af'), 'blue');
  assert.equal(getColorFamily('#7c3aed'), 'purple');
  assert.equal(getColorFamily('#dc2626'), 'red');
  assert.equal(getColorFamily('#16a34a'), 'green');
  assert.equal(getColorFamily('#ea580c'), 'orange');
  assert.equal(getColorFamily('#f5f5f5'), 'white');
});

test('parseSharedSlugs sanitizes untrusted hash payloads against XSS and oversized lists', () => {
  const parseSharedSlugs = (hash) => {
    if (!hash.startsWith('#s=')) return [];
    const out = [];
    const seen = new Set();
    for (const part of hash.slice(3).split(',')) {
      let slug = '';
      try { slug = decodeURIComponent(part).trim(); } catch { continue; }
      if (!slug || seen.has(slug) || !/^[a-z0-9-]+$/i.test(slug)) continue;
      seen.add(slug);
      out.push(slug);
      if (out.length >= 100) break;
    }
    return out;
  };
  assert.deepEqual(
    parseSharedSlugs('#s=valid-slug,<script>alert(1)</script>,valid-slug,another-one,../etc/passwd'),
    ['valid-slug', 'another-one'],
  );
  const huge = '#s=' + Array.from({ length: 200 }, (_, i) => `wp-${i}`).join(',');
  assert.equal(parseSharedSlugs(huge).length, 100);
});

test('AMOLED luminance helper identifies pitch-black vs bright colors accurately', () => {
  const getLuma = (hex) => {
    const c = String(hex || '').replace('#', '');
    if (c.length !== 6) return 128;
    return Math.round(
      0.299 * parseInt(c.slice(0, 2), 16) +
        0.587 * parseInt(c.slice(2, 4), 16) +
        0.114 * parseInt(c.slice(4, 6), 16),
    );
  };
  assert.ok(getLuma('#000000') === 0);
  assert.ok(getLuma('#0b0c10') < 25, 'AMOLED dark should have luma < 25');
  assert.ok(getLuma('#f5f3ee') > 230, 'Light porcelain should have luma > 230');
});

test('storage helpers toggle saved slugs and track daily streak cleanly', async () => {
  const mem = new Map();
  globalThis.localStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
    removeItem: (k) => mem.delete(k),
    clear: () => mem.clear(),
  };
  const { toggleSaved, readSaved, touchDailyStreak } = await import('../src/lib/storage.ts');
  assert.deepEqual(readSaved(), []);
  assert.equal(toggleSaved('alpha-4k').saved, true);
  assert.deepEqual(readSaved(), ['alpha-4k']);
  assert.equal(toggleSaved('alpha-4k').saved, false);
  assert.deepEqual(readSaved(), []);

  const day1 = touchDailyStreak(new Date('2026-12-01T10:00:00Z'));
  assert.equal(day1.count, 1);
  const day2 = touchDailyStreak(new Date('2026-12-02T10:00:00Z'));
  assert.equal(day2.count, 2);
  const day5 = touchDailyStreak(new Date('2026-12-05T10:00:00Z'));
  assert.equal(day5.count, 1);
});
