import test from 'node:test';
import assert from 'node:assert/strict';
import { curateOrderPure, extractThemeClusters, qualityScore } from '../src/lib/curate.ts';

const mkWp = (id, category, tags, extra = {}) => ({
  id,
  data: {
    title: extra.title || id.replace(/-/g, ' '),
    category,
    tags,
    width: extra.width ?? 1440,
    height: extra.height ?? 3120,
    orientation: extra.orientation ?? 'portrait',
    color: extra.color ?? '#080808',
    family: extra.family ?? 'black',
    added: new Date(extra.added ?? '2026-12-18T12:00:00Z'),
  },
});

test('qualityScore does not artificially privilege space over dark, architecture, or minimal photos', () => {
  const space = mkWp('lunar-crescent-amoled-phone', 'space', ['amoled', 'oled', 'moon', 'lunar', 'space', 'phone']);
  const dark = mkWp('obsidian-wave-amoled-phone', 'dark', ['amoled', 'oled', 'ocean', 'wave', 'dark', 'phone']);
  const arch = mkWp('brutalist-arch-amoled-phone', 'architecture', ['amoled', 'oled', 'concrete', 'arch', 'dark', 'phone']);
  const min = mkWp('matte-silk-amoled-phone', 'minimal', ['amoled', 'oled', 'silk', 'folds', 'minimal', 'phone']);

  assert.equal(qualityScore(space), qualityScore(dark));
  assert.equal(qualityScore(dark), qualityScore(arch));
  assert.equal(qualityScore(arch), qualityScore(min));
});

test('curateOrderPure breaks space/moon clusters on monochrome AMOLED Phone listings and keeps quality tiers strict', () => {
  // 13 newest items are space moons/planets, all #080808 black (reproducing the old /phone/amoled/ bug),
  // followed by diverse dark / architecture / minimal / nature AMOLED photos, plus 2 CODE_ART and 2 QUEUED items.
  const spaceItems = [
    'crescent-moon-void-amoled-phone',
    'saturn-rings-eclipse-amoled-phone',
    'enceladus-ice-moon-amoled-phone',
    'jupiter-storm-band-amoled-phone',
    'mars-red-rim-amoled-phone',
    'mercury-crater-shadow-amoled-phone',
    'lunar-eclipse-silver-amoled-phone',
    'deep-nebula-core-amoled-phone',
    'spiral-galaxy-rim-amoled-phone',
    'titan-haze-crescent-amoled-phone',
    'europa-ice-crust-amoled-phone',
    'solar-corona-eclipse-amoled-phone',
    'orbital-horizon-earth-amoled-phone',
  ].map((id, i) =>
    mkWp(id, 'space', ['amoled', 'oled', 'black', 'space', 'moon', 'planet', 'phone'], {
      added: new Date(Date.UTC(2026, 11, 18, 12, 0 - i)).toISOString(),
    }),
  );

  const diverseItems = [
    mkWp('amoled-silver-rim-ocean-swell-phone', 'dark', ['amoled', 'oled', 'black', 'ocean', 'wave', 'phone'], { added: '2026-12-17T12:00:00Z' }),
    mkWp('amoled-obsidian-ridge-silver-horizon-phone', 'nature', ['amoled', 'oled', 'black', 'mountain', 'ridge', 'phone'], { added: '2026-12-17T11:00:00Z' }),
    mkWp('amoled-brutalist-concrete-arch-phone', 'architecture', ['amoled', 'oled', 'black', 'concrete', 'arch', 'phone'], { added: '2026-12-17T10:00:00Z' }),
    mkWp('amoled-matte-silk-ribbon-phone', 'minimal', ['amoled', 'oled', 'black', 'silk', 'ribbon', 'phone'], { added: '2026-12-17T09:00:00Z' }),
    mkWp('amoled-midnight-coupe-taillight-phone', 'dark', ['amoled', 'oled', 'black', 'cars', 'coupe', 'phone'], { added: '2026-12-17T08:00:00Z' }),
    mkWp('amoled-desert-dune-crest-phone', 'nature', ['amoled', 'oled', 'black', 'desert', 'dunes', 'phone'], { added: '2026-12-17T07:00:00Z' }),
    mkWp('amoled-monolith-staircase-shadow-phone', 'architecture', ['amoled', 'oled', 'black', 'staircase', 'concrete', 'phone'], { added: '2026-12-17T06:00:00Z' }),
    mkWp('amoled-obsidian-fluted-glass-phone', 'abstract', ['amoled', 'oled', 'black', 'glass', 'fluted', 'phone'], { added: '2026-12-17T05:00:00Z' }),
  ];

  const codeArtItems = [
    mkWp('code-art-rings-phone', 'abstract', ['amoled', 'oled', 'rings', 'minimal', 'dark', 'phone'], { added: '2026-12-18T23:00:00Z' }),
    mkWp('code-art-waves-phone', 'minimal', ['amoled', 'oled', 'waves', 'minimal', 'dark', 'phone'], { added: '2026-12-18T22:00:00Z' }),
  ];
  const queuedItems = [
    mkWp('queued-flat-lines-phone', 'minimal', ['amoled', 'oled', 'lines', 'dark', 'phone', 'flat'], { added: '2026-12-18T23:59:00Z' }),
    mkWp('queued-flat-grid-phone', 'abstract', ['amoled', 'oled', 'grid', 'dark', 'phone', 'flat'], { added: '2026-12-18T23:58:00Z' }),
  ];

  const codeArt = new Set(codeArtItems.map((w) => w.id));
  const queued = new Set(queuedItems.map((w) => w.id));
  const ordered = curateOrderPure([...spaceItems, ...diverseItems, ...codeArtItems, ...queuedItems], { codeArt, queued });

  const top4 = ordered.slice(0, 4);
  const top4SpaceCount = top4.filter((w) => extractThemeClusters(w).has('space')).length;
  const top4Categories = new Set(top4.map((w) => w.data.category));

  assert.equal(top4SpaceCount, 1, `Expected at most 1 space wallpaper in top 4, got ${top4SpaceCount}: ${top4.map((w) => w.id).join(', ')}`);
  assert.equal(top4Categories.size, 4, `Expected 4 distinct categories in top 4, got: ${top4.map((w) => `${w.id}(${w.data.category})`).join(', ')}`);

  // No back-to-back space items in the first 8 slots while other themes remain available
  const top8 = ordered.slice(0, 8);
  for (let i = 1; i < top8.length; i++) {
    const bothSpace = extractThemeClusters(top8[i - 1]).has('space') && extractThemeClusters(top8[i]).has('space');
    assert.equal(bothSpace, false, `Found adjacent space wallpapers at positions ${i - 1} and ${i}: ${top8[i - 1].id}, ${top8[i].id}`);
  }

  // Strict tier boundary: all real photos < all CODE_ART < all QUEUED
  const photoCount = spaceItems.length + diverseItems.length;
  for (let i = 0; i < photoCount; i++) {
    assert.equal(codeArt.has(ordered[i].id), false, `CODE_ART leaked into photo tier at index ${i}`);
    assert.equal(queued.has(ordered[i].id), false, `QUEUED leaked into photo tier at index ${i}`);
  }
  for (let i = photoCount; i < photoCount + codeArtItems.length; i++) {
    assert.equal(codeArt.has(ordered[i].id), true, `Expected CODE_ART at index ${i}`);
  }
  for (let i = photoCount + codeArtItems.length; i < ordered.length; i++) {
    assert.equal(queued.has(ordered[i].id), true, `Expected QUEUED at index ${i}`);
  }
});
