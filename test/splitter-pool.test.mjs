import test from 'node:test';
import assert from 'node:assert/strict';
import {
  drawFromShuffleDeck,
  filterSplitterPool,
  getSplitterFormatBadge,
  shuffleList,
  stepInPool,
} from '../src/lib/splitter-pool.ts';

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

test('filterSplitterPool excludes portrait and /motivation/, covers all wide formats, and sorts smartly by layout', () => {
  const wideHorizontal = filterSplitterPool(SAMPLE_ITEMS, { category: 'all', preferTall: false });
  assert.equal(wideHorizontal.length, 5);
  assert.equal(wideHorizontal.some((w) => w.orientation !== 'landscape'), false);
  assert.equal(wideHorizontal.some((w) => w.category === 'motivation'), false);
  // Side-by-side: 32:9 first, then 21:9, then 4K 16:9
  assert.equal(wideHorizontal[0].slug, 'obsidian-basalt-dual-32x9');
  assert.equal(wideHorizontal[1].slug, 'patagonia-fjord-superyacht-21x9');
  assert.equal(wideHorizontal[2].slug, 'alpine-hypercar-st-moritz-4k');

  // Stacked / Vertical+Horizontal: 4K 16:9 first, then 21:9, then 32:9
  const wideTall = filterSplitterPool(SAMPLE_ITEMS, { category: 'all', preferTall: true });
  assert.equal(wideTall[0].slug, 'alpine-hypercar-st-moritz-4k');
  assert.equal(wideTall[3].slug, 'patagonia-fjord-superyacht-21x9');
  assert.equal(wideTall[4].slug, 'obsidian-basalt-dual-32x9');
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

  // Deterministic RNG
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

  // Next draw reshuffles and still never returns current
  const nextCycle = drawFromShuffleDeck(pool, current, queue, rng);
  assert.notEqual(nextCycle.slug, current);

  // Prev / Next wrap around cleanly
  assert.equal(stepInPool(pool, 'a', 1), 'b');
  assert.equal(stepInPool(pool, 'a', -1), 'd');
  assert.equal(stepInPool(pool, 'd', 1), 'a');

  // shuffleList preserves all elements
  assert.deepEqual(shuffleList(pool, rng).sort(), [...pool].sort());
});
