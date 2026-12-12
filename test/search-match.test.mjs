import test from 'node:test';
import assert from 'node:assert/strict';
import {
  containsTerm,
  correctWord,
  filterAndRank,
  isGeneralSearchItem,
  matchAutocomplete,
  matchesGroup,
  prepareSearchIndex,
  scoreItem,
  termGroups,
  wordCounts,
} from '../src/lib/search-match.mjs';

const finds = (query, text) => termGroups(query).every((g) => matchesGroup(text, g));

test('plurals find the singular word', () => {
  assert.ok(finds('cats', 'a cat asleep on a sill'));
  assert.ok(finds('leaves', 'one leaf with water beads'));
  assert.ok(finds('mountains', 'a mountain at dawn'));
});

test('short singulars only match whole words', () => {
  assert.equal(finds('cars', 'a carved pumpkin'), false);
  assert.equal(finds('cats', 'a gothic cathedral'), false);
  assert.equal(containsTerm('thin slice of lemon', 'ice'), false);
});

test('synonyms count as the same subject across expanded dictionary', () => {
  assert.ok(finds('xmas', 'christmas lights'));
  assert.ok(finds('ocean', 'calm sea at night'));
  assert.ok(finds('ultrawide', '21:9 mountain ridge'));
  assert.ok(finds('21:9', 'ultrawide alpine lake'));
  assert.ok(finds('3440', 'ultrawide desert monolith'));
  assert.ok(finds('uhd', '4k dark forest'));
  assert.ok(finds('oled', 'amoled lunar crescent'));
  assert.ok(finds('minimalist', 'clean architectural shadow'));
  assert.ok(finds('japanese', 'rainy kyoto lantern alley'));
  assert.ok(finds('japanese', 'tokyo neon rain'));
  assert.ok(finds('cars', 'classic automotive coupe'));
  assert.ok(finds('brutalist', 'sunlit concrete gallery'));
  assert.ok(finds('cozy', 'warm autumn cabin glow'));
  assert.ok(finds('botanical', 'floral macro petals'));
  assert.ok(finds('glass', 'matte ceramic vessel'));
});

test('typos are corrected to the most common catalog word', () => {
  const counts = wordCounts(['mountain lake', 'mountain forest', 'aurora sky', 'star anise bundle']);
  assert.equal(correctWord('mountian', counts), 'mountain');
  assert.equal(correctWord('forrest', counts), 'forest');
  assert.equal(correctWord('aurura', counts), 'aurora');
  assert.equal(correctWord('anime', counts), null);
  assert.equal(correctWord('lake', counts), null);
});

const SAMPLE_CATALOG = [
  {
    slug: 'kyoto-rain-ultrawide',
    title: 'Rainy Kyoto Lantern Alley',
    description: 'Wet cobblestones reflecting warm lanterns at night.',
    category: 'architecture',
    tags: ['kyoto', 'rain', 'ultrawide', 'night'],
    orientation: 'landscape',
    width: 3840,
    height: 1600,
    color: '#1b1d24',
    family: 'blue',
    thumb: '/wallpapers/kyoto-rain-ultrawide/thumb.webp',
    tier: '4K',
    date: '2026-12-11',
  },
  {
    slug: 'minimal-concrete-arch',
    title: 'Sunlit Concrete Colonnade',
    description: 'Clean brutalist geometry in afternoon light.',
    category: 'architecture',
    tags: ['minimal', 'brutalist', 'concrete'],
    orientation: 'landscape',
    width: 3840,
    height: 2160,
    color: '#d4cfc7',
    family: 'gray',
    thumb: '/wallpapers/minimal-concrete-arch/thumb.webp',
    tier: '4K',
    date: '2026-12-10',
  },
  {
    slug: 'alpine-lake-desc-minimal',
    title: 'Alpine Lake Twilight',
    description: 'A quiet minimal shoreline under pastel dusk.',
    category: 'nature',
    tags: ['lake', 'mountain', 'dusk'],
    orientation: 'landscape',
    width: 2560,
    height: 1440,
    color: '#2a3c55',
    family: 'blue',
    thumb: '/wallpapers/alpine-lake-desc-minimal/thumb.webp',
    tier: '2K',
    date: '2026-12-12',
  },
  {
    slug: 'minimal-dune-title',
    title: 'Minimal White Sand Dunes',
    description: 'Soft wind ripples across ivory sand.',
    category: 'minimal',
    tags: ['minimal', 'dunes', 'white'],
    orientation: 'portrait',
    width: 1440,
    height: 3120,
    color: '#ecebe6',
    family: 'white',
    thumb: '/wallpapers/minimal-dune-title/thumb.webp',
    tier: '2K',
    date: '2026-12-08',
  },
  {
    slug: 'amoled-lunar-phone',
    title: 'Lunar Crescent in Pure Black',
    description: 'Sharp craters on pitch black space.',
    category: 'space',
    tags: ['amoled', 'moon', 'minimal'],
    orientation: 'portrait',
    width: 1440,
    height: 3120,
    color: '#080808',
    family: 'black',
    thumb: '/wallpapers/amoled-lunar-phone/thumb.webp',
    tier: '2K',
    date: '2026-12-11',
  },
  {
    slug: 'motivation-keep-going-quote',
    title: 'Minimal Keep Going Quote',
    description: 'Daily typography quote.',
    category: 'motivation',
    tags: ['motivation', 'minimal', 'quote'],
    orientation: 'portrait',
    width: 1440,
    height: 3120,
    color: '#111111',
    family: 'black',
    thumb: '/wallpapers/motivation-keep-going-quote/thumb.webp',
    tier: '2K',
    date: '2026-12-12',
  },
];

test('prepareSearchIndex strictly isolates /motivation/ wallpapers', () => {
  assert.equal(isGeneralSearchItem(SAMPLE_CATALOG[5]), false);
  const bundle = prepareSearchIndex(SAMPLE_CATALOG);
  assert.equal(bundle.items.length, 5);
  assert.equal(
    bundle.items.some((p) => p.item.slug === 'motivation-keep-going-quote'),
    false,
  );
  assert.equal(
    bundle.vocab.some((v) => v.term === 'motivation'),
    false,
  );
});

test('multi-level scoring ranks title match > tag match > description match with curateOrder tie-breaker', () => {
  const bundle = prepareSearchIndex(SAMPLE_CATALOG);
  const { items } = filterAndRank(bundle.items, { query: 'minimal', sort: 'best' });
  const slugs = items.map((w) => w.slug);

  // 'minimal-dune-title' has exact "minimal" in title + tag + category
  assert.equal(slugs[0], 'minimal-dune-title');
  // 'minimal-concrete-arch' and 'amoled-lunar-phone' have "minimal" in tags, before 'alpine-lake-desc-minimal' (description only)
  assert.equal(slugs[1], 'minimal-concrete-arch');
  assert.equal(slugs[2], 'amoled-lunar-phone');
  assert.equal(slugs[3], 'alpine-lake-desc-minimal');

  const groups = termGroups('minimal');
  const titleScore = scoreItem(bundle.items[3], groups, 'minimal');
  const tagScore = scoreItem(bundle.items[1], groups, 'minimal');
  const descScore = scoreItem(bundle.items[2], groups, 'minimal');
  assert.ok(titleScore > tagScore && tagScore > descScore);
});

test('faceted filters, dynamic category counts, and sort modes work together', () => {
  const bundle = prepareSearchIndex(SAMPLE_CATALOG);

  // Ultrawide vs Desktop vs Phone
  const uw = filterAndRank(bundle.items, { device: 'ultrawide' });
  assert.deepEqual(
    uw.items.map((w) => w.slug),
    ['kyoto-rain-ultrawide'],
  );

  const desk = filterAndRank(bundle.items, { device: 'desktop' });
  assert.deepEqual(
    desk.items.map((w) => w.slug),
    ['minimal-concrete-arch', 'alpine-lake-desc-minimal'],
  );

  const phone = filterAndRank(bundle.items, { device: 'phone' });
  assert.deepEqual(
    phone.items.map((w) => w.slug),
    ['minimal-dune-title', 'amoled-lunar-phone'],
  );

  // 4K+ and AMOLED toggles
  const only4k = filterAndRank(bundle.items, { res: '4k' });
  assert.deepEqual(
    only4k.items.map((w) => w.slug),
    ['kyoto-rain-ultrawide', 'minimal-concrete-arch'],
  );

  const onlyAmoled = filterAndRank(bundle.items, { amoled: true });
  assert.deepEqual(
    onlyAmoled.items.map((w) => w.slug),
    ['amoled-lunar-phone'],
  );

  // Dynamic category counts reflect all other filters (query: minimal), even when category='architecture' is selected
  const catFiltered = filterAndRank(bundle.items, { query: 'minimal', category: 'architecture' });
  assert.deepEqual(
    catFiltered.items.map((w) => w.slug),
    ['minimal-concrete-arch'],
  );
  assert.equal(catFiltered.totalBeforeCategory, 4);
  assert.equal(catFiltered.categoryCounts.get('architecture'), 1);
  assert.equal(catFiltered.categoryCounts.get('minimal'), 1);
  assert.equal(catFiltered.categoryCounts.get('nature'), 1);
  assert.equal(catFiltered.categoryCounts.get('space'), 1);

  // Sort: newest
  const newest = filterAndRank(bundle.items, { sort: 'newest' });
  assert.equal(newest.items[0].slug, 'alpine-lake-desc-minimal');
  assert.equal(newest.items[newest.items.length - 1].slug, 'minimal-dune-title');

  // Sort: highest resolution (3840x2160 = 8.29M > 3840x1600 = 6.14M > 1440x3120 = 4.49M > 2560x1440 = 3.69M)
  const hiRes = filterAndRank(bundle.items, { sort: 'resolution' });
  assert.deepEqual(
    hiRes.items.map((w) => w.slug),
    ['minimal-concrete-arch', 'kyoto-rain-ultrawide', 'minimal-dune-title', 'amoled-lunar-phone', 'alpine-lake-desc-minimal'],
  );
});

test('matchAutocomplete returns prefix matches with wallpaper counts', () => {
  const bundle = prepareSearchIndex(SAMPLE_CATALOG);
  const matches = matchAutocomplete(bundle.vocab, 'min');
  assert.equal(matches[0].term, 'minimal');
  assert.equal(matches[0].count, 3);
});
