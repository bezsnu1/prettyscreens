import test from 'node:test';
import assert from 'node:assert/strict';
import {
  drawFromShuffleDeck,
  evaluateCandidateSharpness,
  filterSplitterPool,
  getSplitterFormatBadge,
  isSharpFitForSetup,
  resolveSplitterPool,
  shuffleList,
  stepInPool,
} from '../src/lib/splitter-pool.ts';
import { resolveSplitterPreset } from '../src/lib/tools-math.ts';

const SAMPLE_ITEMS = [
  {
    slug: 'alpine-hypercar-st-moritz-4k',
    title: 'Alpine Hypercar in St Moritz Snow',
    category: 'luxury',
    tags: ['hypercar', 'st-moritz', '4k', 'winter'],
    orientation: 'landscape',
    width: 3840,
    height: 2160,
  },
  {
    slug: 'patagonia-fjord-superyacht-21x9',
    title: 'Patagonia Fjord Dark Superyacht',
    category: 'nature',
    tags: ['superyacht', 'fjord', 'ultrawide'],
    orientation: 'landscape',
    width: 3840,
    height: 1600,
  },
  {
    slug: 'obsidian-basalt-dual-32x9',
    title: 'Obsidian Basalt Columns OLED',
    category: 'dark',
    tags: ['amoled', 'oled', '32-9', 'basalt'],
    orientation: 'landscape',
    width: 5120,
    height: 1440,
  },
  {
    slug: 'alpine-glacier-panorama-32x9',
    title: 'Alpine Glacier Panorama Dawn',
    category: 'nature',
    tags: ['32-9', 'mountains', 'snow'],
    orientation: 'landscape',
    width: 5120,
    height: 1440,
  },
  {
    slug: 'quiet-luxury-private-jet-tarmac-4k',
    title: 'Private Jet on Rainy Tarmac',
    category: 'architecture',
    tags: ['quiet-luxury', 'jet', '4k'],
    orientation: 'landscape',
    width: 3840,
    height: 2160,
  },
  {
    slug: 'nebula-dust-pillars-4k',
    title: 'Emerald Nebula Dust Pillars',
    category: 'space',
    tags: ['space', 'nebula', '4k'],
    orientation: 'landscape',
    width: 3840,
    height: 2160,
  },
  {
    slug: 'legacy-code-art-32x9',
    title: 'Legacy Procedural Stripes',
    category: 'abstract',
    tags: ['32-9'],
    orientation: 'landscape',
    width: 5120,
    height: 1440,
    code: true,
  },
  {
    slug: 'vertical-phone-amoled',
    title: 'Portrait Phone Wallpaper',
    category: 'dark',
    tags: ['amoled', 'phone'],
    orientation: 'portrait',
    width: 1440,
    height: 3120,
  },
  {
    slug: 'motivation-discipline-4k',
    title: 'Discipline Quote 4K',
    category: 'motivation',
    tags: ['motivation', 'quote', '4k'],
    orientation: 'landscape',
    width: 3840,
    height: 2160,
  },
];

const setupFromPreset = (id) => {
  const p = resolveSplitterPreset(id);
  return {
    monitors: p.monitors.map((m, idx) => ({
      id: `m${idx + 1}`,
      label: m.label,
      width: m.width,
      height: m.height,
      diagonalIn: m.diagonalIn,
      offsetY: m.offsetY ?? 0,
    })),
    arrangement: p.arrangement,
    bezelGap: p.bezelGap ?? 40,
    usePhysicalScale: p.usePhysicalScale,
    align: 'center',
  };
};

test('filterSplitterPool excludes portrait, /motivation/, and code art, and sorts smartly by layout', () => {
  const wideHorizontal = filterSplitterPool(SAMPLE_ITEMS, { category: 'all', preferTall: false });
  assert.equal(wideHorizontal.length, 6);
  assert.equal(wideHorizontal.some((w) => w.orientation !== 'landscape'), false);
  assert.equal(wideHorizontal.some((w) => w.category === 'motivation'), false);
  assert.equal(wideHorizontal.some((w) => w.code), false);
  // Side-by-side: 32:9 first, then 21:9, then 4K 16:9
  assert.equal(wideHorizontal[0].slug, 'obsidian-basalt-dual-32x9');
  assert.equal(wideHorizontal[2].slug, 'patagonia-fjord-superyacht-21x9');
  assert.equal(wideHorizontal[3].slug, 'alpine-hypercar-st-moritz-4k');

  // Stacked / Vertical+Horizontal: 4K 16:9 first, then 21:9, then 32:9
  const wideTall = filterSplitterPool(SAMPLE_ITEMS, { category: 'all', preferTall: true });
  assert.equal(wideTall[0].slug, 'alpine-hypercar-st-moritz-4k');
  assert.equal(wideTall[3].slug, 'patagonia-fjord-superyacht-21x9');
  assert.equal(wideTall[4].slug, 'obsidian-basalt-dual-32x9');
});

test('100% Sharp Only on Dual 1440p returns exclusively native 5120x1440+ 32:9 Sharp 1:1 panoramas (zero 74% Good)', () => {
  const dual1440 = setupFromPreset('dual-1440p');
  const res = resolveSplitterPool(SAMPLE_ITEMS, { category: 'all', sharpOnly: true, setup: dual1440 });
  assert.equal(res.fallbackNotice, null);
  assert.deepEqual(
    res.items.map((w) => w.slug),
    ['obsidian-basalt-dual-32x9', 'alpine-glacier-panorama-32x9'],
  );
  for (const item of res.items) {
    const sh = evaluateCandidateSharpness(item, dual1440);
    assert.equal(sh.level, 'sharp', `${item.slug} must be Sharp 1:1 on Dual 1440p`);
  }
  // 16:9 4K and 21:9 must NOT pass 100% Sharp Only on Dual 1440p
  assert.equal(isSharpFitForSetup({ width: 3840, height: 2160 }, dual1440), false);
  assert.equal(isSharpFitForSetup({ width: 3840, height: 1600 }, dual1440), false);
});

test('100% Sharp Only on Dual 1080p includes both 32:9 and 21:9 Sharp 1:1 panoramas without narrow 16:9 crops', () => {
  const dual1080 = setupFromPreset('dual-1080p');
  const res = resolveSplitterPool(SAMPLE_ITEMS, { category: 'all', sharpOnly: true, setup: dual1080 });
  assert.equal(res.fallbackNotice, null);
  assert.deepEqual(
    res.items.map((w) => w.slug),
    ['obsidian-basalt-dual-32x9', 'alpine-glacier-panorama-32x9', 'patagonia-fjord-superyacht-21x9'],
  );
  for (const item of res.items) {
    assert.equal(evaluateCandidateSharpness(item, dual1080).level, 'sharp');
  }
});

test('Extreme setups (Dual 4K 7680px, Triple 1440p, Stacked 1440p) safely fall back instead of returning empty or soft 16:9 on wide', () => {
  const dual4k = setupFromPreset('dual-4k');
  const res4k = resolveSplitterPool(SAMPLE_ITEMS, { category: 'all', sharpOnly: true, setup: dual4k });
  assert.ok(res4k.fallbackNotice && res4k.fallbackNotice.includes('5120×1440'));
  assert.deepEqual(
    res4k.items.map((w) => w.slug),
    ['obsidian-basalt-dual-32x9', 'alpine-glacier-panorama-32x9'],
  );

  const stacked = setupFromPreset('stacked-dual-1440p');
  const resStacked = resolveSplitterPool(SAMPLE_ITEMS, { category: 'all', preferTall: true, sharpOnly: true, setup: stacked });
  assert.ok(resStacked.fallbackNotice && resStacked.fallbackNotice.includes('4K'));
  assert.equal(resStacked.items.length, 3);
  assert.equal(resStacked.items.every((w) => w.width >= 3840 && w.height >= 2160), true);
});

test('filterSplitterPool Cars & Luxury matches hypercars, superyachts, jets, and St Moritz plus live search', () => {
  const carsLuxury = filterSplitterPool(SAMPLE_ITEMS, { category: 'cars' });
  const slugs = carsLuxury.map((w) => w.slug);
  assert.ok(slugs.includes('alpine-hypercar-st-moritz-4k'));
  assert.ok(slugs.includes('patagonia-fjord-superyacht-21x9'));
  assert.ok(slugs.includes('quiet-luxury-private-jet-tarmac-4k'));
  assert.equal(slugs.includes('nebula-dust-pillars-4k'), false);
  // 21:9 superyacht sorts above 16:9 items
  assert.equal(carsLuxury[0].slug, 'patagonia-fjord-superyacht-21x9');

  // Live query search across title/slug/tags
  const searchJet = filterSplitterPool(SAMPLE_ITEMS, { category: 'all', query: 'jet tarmac' });
  assert.deepEqual(
    searchJet.map((w) => w.slug),
    ['quiet-luxury-private-jet-tarmac-4k'],
  );

  // Format badges
  assert.equal(getSplitterFormatBadge(5120, 1440), '32:9');
  assert.equal(getSplitterFormatBadge(3840, 1600), '21:9');
  assert.equal(getSplitterFormatBadge(3840, 2160), '4K');
});

test('drawFromShuffleDeck never repeats until full pool is exhausted and avoids currentSlug', () => {
  const pool = ['a', 'b', 'c', 'd'];
  let current = 'a';
  let queue = [];
  const seen = new Set();

  let seed = 42;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  for (let i = 0; i < 3; i++) {
    const res = drawFromShuffleDeck(pool, current, queue, rng);
    assert.ok(res.slug !== null);
    assert.notEqual(res.slug, current, 'random draw must never return currentSlug');
    assert.equal(seen.has(res.slug), false, `must not repeat ${res.slug} before deck finishes`);
    seen.add(res.slug);
    current = res.slug;
    queue = res.queue;
  }
  assert.equal(seen.size, 3);

  const nextCycle = drawFromShuffleDeck(pool, current, queue, rng);
  assert.notEqual(nextCycle.slug, current);

  assert.equal(stepInPool(pool, 'a', 1), 'b');
  assert.equal(stepInPool(pool, 'a', -1), 'd');
  assert.equal(stepInPool(pool, 'd', 1), 'a');

  assert.deepEqual(shuffleList(pool, rng).sort(), [...pool].sort());
});
