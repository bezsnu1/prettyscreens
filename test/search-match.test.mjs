import test from 'node:test';
import { readFileSync } from 'node:fs';
import { quickDownloadSize } from '../src/scripts/shared.ts';
import { pickPrimaryImageDownload } from '../src/lib/image-seo.ts';
import assert from 'node:assert/strict';
import {
  closestSearches,
  containsTerm,
  containsWord,
  correctWord,
  filterAndRank,
  isGeneralSearchItem,
  limitSearchQuery,
  matchAutocomplete,
  matchesGroup,
  normalizeSearchQuery,
  prepareSearchIndex,
  relatedLink,
  runSearchQuery,
  scoreItem,
  termGroups,
  wordCounts,
} from '../src/lib/search-match.mjs';
import { isAmoledWallpaper, isTrue4kWallpaper } from '../src/lib/wallpaper-predicates.mjs';
import { bestPaletteDeltaE, DEFAULT_HEX_MAX_DELTA_E } from '../src/lib/color-match.ts';
import { selectDownloadPresets } from '../scripts/lib.mjs';

const finds = (query, text) => termGroups(query).every((g) => matchesGroup(text, g));

test('Search caps URL and history terms without splitting a UTF-16 pair', () => {
  for (const length of [59, 120, 160, 320]) {
    const term = 'x'.repeat(length);
    assert.equal(limitSearchQuery(term), 'x'.repeat(Math.min(length, 120)));
  }
  assert.equal(limitSearchQuery('x'.repeat(119) + '🌙'), 'x'.repeat(119));
  assert.equal(limitSearchQuery('x'.repeat(118) + '🌙').length, 120);
});

test('Search keeps placeholders and the empty state in the same results area during loading', () => {
  const page = readFileSync('dist/search/index.html', 'utf8');
  const stage = page.slice(page.indexOf('class="grid-box search-stage"'), page.indexOf('id="search-more-wrap"'));
  assert.ok(stage.includes('id="search-results"') && stage.includes('id="search-empty"'));
  assert.match(page, /<input[^>]*id="search-page-input"[^>]*maxlength="120"/);
  const css = readFileSync('src/styles/filter-pills.css', 'utf8');
  assert.match(css, /\.wh-skel\s*\{[^}]*width:\s*100%/);
});

test('Quick Download matches the primary file and its dimensions for every indexed wallpaper', () => {
  const index = JSON.parse(readFileSync('dist/search-index.json', 'utf8'));
  assert.ok(index.length);
  for (const item of index) {
    const data = JSON.parse(readFileSync('src/content/wallpapers/' + item.slug + '.json', 'utf8'));
    const primary = pickPrimaryImageDownload(data);
    assert.equal(item.dl, primary.file.split('/').pop(), item.slug);
    assert.deepEqual(item.dlSize ?? [item.width, item.height], [primary.width, primary.height], item.slug);
  }
  const reindeer = index.find(item => item.slug === 'reindeer-snowy-lapland-birch-forest-twilight-phone');
  assert.match(reindeer.dl, /-1290x2796\.jpg$/);
});

test('every Quick preview matches the unpersonalized download by slug, never the gallery crop', () => {
  const index = JSON.parse(readFileSync('dist/search-index.json', 'utf8'));
  const html = readFileSync('dist/cards-all/index.html', 'utf8');
  const cards = new Map();
  for (const [card] of html.matchAll(/<article\b[^>]*>[\s\S]*?<\/article>/g)) {
    const slug = card.match(/data-quick-save="([^"]+)"/)?.[1];
    assert.ok(slug && !cards.has(slug), slug);
    cards.set(slug, card);
  }
  assert.equal(cards.size, index.length);
  for (const item of index) {
    const { slug, dl } = item;
    const card = cards.get(slug);
    const page = readFileSync('dist/wallpaper/' + slug + '/index.html', 'utf8');
    const primary = page.match(/<a\b[^>]*id="wp-dl-primary"[^>]*>[\s\S]*?<\/a>/)?.[0];
    const size = quickDownloadSize(item);
    assert.ok(primary?.includes('/wallpapers/' + slug + '/' + dl + '"'), slug);
    assert.ok(primary.includes('id="wp-dl-dim">' + size), slug);
    assert.equal(card?.match(/data-qp-dl="([^"]+)"/)?.[1], dl, slug);
    assert.equal(card.match(/data-qp-dim="([^"]+)"/)?.[1], size, slug);
    assert.ok(card.includes(item.width + '×' + item.height), slug);
  }
});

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
  // Gaming niche synonyms
  assert.ok(finds('gaming', 'dark battlestation oled desk'));
  assert.ok(finds('gamer', 'minimalist esports setup'));
  assert.ok(finds('battlestation', 'oled gaming monitor'));
  assert.ok(finds('scifi', 'monolith sci-fi corridor'));
  assert.ok(finds('arcade', 'neon cyberpunk night'));
  // Aesthetic niche synonyms
  assert.ok(finds('aesthetic', 'cozy wabi-sabi plaster'));
  assert.ok(finds('lofi', 'rainy vintage analog window'));
  assert.ok(finds('dreamy', 'soft pastel blush sky'));
  assert.ok(finds('matcha', 'sage ceramic tea bowl'));
  assert.ok(finds('academia', 'cozy dark library corner'));
  // Dual monitor 32:9 synonyms
  assert.ok(finds('dual', '32:9 superwide desert panorama'));
  assert.ok(finds('dual-monitor', '5120x1440 basalt horizon'));
  assert.ok(finds('32:9', '3840x1080 dual monitor landscape'));
  assert.ok(finds('5120x1440', 'super-ultrawide slate ridges'));
  assert.ok(finds('superwide', '32:9 panorama'));
});

test('typos are corrected to the most common catalog word', () => {
  const counts = wordCounts(['mountain lake', 'mountain forest', 'aurora sky', 'star anise bundle']);
  assert.equal(correctWord('mountian', counts), 'mountain');
  assert.equal(correctWord('forrest', counts), 'forest');
  assert.equal(correctWord('aurura', counts), 'aurora');
  assert.equal(correctWord('anime', counts), null);
  assert.equal(correctWord('lake', counts), null);
});

test('a short typo gets its missed or swapped letter back, only for words the catalog uses often', () => {
  const counts = new Map([['green', 60], ['pink', 40], ['heron', 2], ['lake', 50]]);
  assert.equal(correctWord('gren', counts), 'green');
  assert.equal(correctWord('pnik', counts), 'pink');
  assert.equal(correctWord('hero', counts), null, 'rare words are not guessed');
  assert.equal(correctWord('cake', counts), null, 'a different letter is a different word');
  assert.equal(correctWord('gre', counts), null);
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
    slug: 'basalt-dual-32x9',
    title: 'Basalt Sea Stacks Panorama in 32:9',
    description: 'Continuous ocean horizon for two monitors.',
    category: 'nature',
    tags: ['dual-monitor', '32-9', '5120x1440', 'ocean'],
    orientation: 'landscape',
    width: 5120,
    height: 1440,
    color: '#222428',
    family: 'white',
    thumb: '/wallpapers/basalt-dual-32x9/thumb.webp',
    tier: '4K',
    date: '2026-12-12',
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
  assert.equal(isGeneralSearchItem(SAMPLE_CATALOG[6]), false);
  const bundle = prepareSearchIndex(SAMPLE_CATALOG);
  assert.equal(bundle.items.length, 6);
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

  // Ultrawide (21:9) vs Dual (32:9) vs Desktop vs Phone
  const uw = filterAndRank(bundle.items, { device: 'ultrawide' });
  assert.deepEqual(
    uw.items.map((w) => w.slug),
    ['kyoto-rain-ultrawide'],
  );

  const dual = filterAndRank(bundle.items, { device: 'dual' });
  assert.deepEqual(
    dual.items.map((w) => w.slug),
    ['basalt-dual-32x9'],
  );

  // Text search for "dual monitor" and "5120x1440" surfaces 32:9 wallpapers
  const dualQuery = filterAndRank(bundle.items, { query: 'dual monitor' });
  assert.equal(dualQuery.items[0].slug, 'basalt-dual-32x9');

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

  // 4K+ (true 4K UHD >= 3840x2160 on both axes) and AMOLED toggles
  const only4k = filterAndRank(bundle.items, { res: '4k' });
  assert.deepEqual(
    only4k.items.map((w) => w.slug),
    ['minimal-concrete-arch'],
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

  // Sort: highest resolution (3840x2160 = 8.29M > 5120x1440 = 7.37M > 3840x1600 = 6.14M > 1440x3120 = 4.49M > 2560x1440 = 3.69M)
  const hiRes = filterAndRank(bundle.items, { sort: 'resolution' });
  assert.deepEqual(
    hiRes.items.map((w) => w.slug),
    ['minimal-concrete-arch', 'basalt-dual-32x9', 'kyoto-rain-ultrawide', 'minimal-dune-title', 'amoled-lunar-phone', 'alpine-lake-desc-minimal'],
  );
});

test('selectDownloadPresets handles native 32:9 (5120x1440, 3840x1080) and 21:9 sources cleanly', () => {
  const dual1440 = selectDownloadPresets(5120, 1440);
  assert.equal(dual1440.bucket, 'dual');
  assert.equal(dual1440.includeOriginal, false);
  assert.deepEqual(
    dual1440.fitting.map((s) => `${s.label}:${s.width}x${s.height}`),
    [
      'Dual 1440p:5120x1440',
      'Dual 1080p:3840x1080',
      'Ultrawide:3440x1440',
      'Ultrawide 1080p:2560x1080',
      '2K QHD:2560x1440',
      'Full HD:1920x1080',
    ],
  );

  const dual1080 = selectDownloadPresets(3840, 1080);
  assert.equal(dual1080.bucket, 'dual');
  assert.equal(dual1080.includeOriginal, false);
  assert.deepEqual(
    dual1080.fitting.map((s) => `${s.label}:${s.width}x${s.height}`),
    ['Dual 1080p:3840x1080', 'Ultrawide 1080p:2560x1080', 'Full HD:1920x1080'],
  );

  const uw = selectDownloadPresets(3840, 1600);
  assert.equal(uw.bucket, 'ultrawide');
  assert.equal(uw.includeOriginal, true);
  assert.equal(uw.fitting[0].label, 'Ultrawide');

  const std4k = selectDownloadPresets(3840, 2160);
  assert.equal(std4k.bucket, 'landscape');
  assert.equal(std4k.includeOriginal, false);
  assert.equal(std4k.fitting[0].label, '4K');

  // FIX-04: Tall portrait sources always keep native -original.jpg unless matching an exact preset
  for (const [w, h] of [
    [1561, 2796],
    [1573, 2796],
    [1440, 3120],
    [1080, 2340],
  ]) {
    const p = selectDownloadPresets(w, h);
    assert.equal(p.orientation, 'portrait');
    assert.equal(p.includeOriginal, true, `${w}x${h} tall portrait must includeOriginal`);
  }
  assert.equal(selectDownloadPresets(1290, 2796).includeOriginal, false);
  assert.equal(selectDownloadPresets(1440, 2560).includeOriginal, false);
});

test('matchAutocomplete returns prefix matches with wallpaper counts', () => {
  const bundle = prepareSearchIndex(SAMPLE_CATALOG);
  const matches = matchAutocomplete(bundle.vocab, 'min');
  assert.equal(matches[0].term, 'minimal');
  assert.equal(matches[0].count, 3);
});

test('stop-word stripping and device model aliases keep natural user queries returning relevant matches', () => {
  const EXTENDED = [
    ...SAMPLE_CATALOG,
    {
      slug: 'emerald-moss-forest-4k',
      title: 'Emerald Moss Forest Valley',
      description: 'Misty cedar pines and moss floor in 4K.',
      category: 'nature',
      tags: ['green', 'forest', 'moss', '4k', 'desktop'],
      orientation: 'landscape',
      width: 3840,
      height: 2160,
      color: '#182808',
      family: 'green',
      thumb: '/wallpapers/emerald-moss-forest-4k/thumb.webp',
      tier: '4K',
      date: '2026-12-15',
    },
    {
      slug: 'pink-washi-silk-phone',
      title: 'Magenta Washi Paper Folds',
      description: 'Soft pink Japanese paper texture for phone lock screens.',
      category: 'minimal',
      tags: ['pink', 'phone', 'aesthetic', 'minimal'],
      orientation: 'portrait',
      width: 1440,
      height: 3120,
      color: '#c86888',
      family: 'pink',
      thumb: '/wallpapers/pink-washi-silk-phone/thumb.webp',
      tier: '2K',
      date: '2026-12-15',
    },
  ];
  const bundle = prepareSearchIndex(EXTENDED);

  // Stop-word equivalence pairs from the owner audit
  assert.deepEqual(
    filterAndRank(bundle.items, { query: 'green wallpaper 4k' }).items.map((w) => w.slug),
    filterAndRank(bundle.items, { query: 'green 4k' }).items.map((w) => w.slug),
  );
  assert.ok(filterAndRank(bundle.items, { query: 'green wallpaper 4k' }).items.some((w) => w.slug === 'emerald-moss-forest-4k'));

  assert.deepEqual(
    filterAndRank(bundle.items, { query: 'pink phone wallpaper' }).items.map((w) => w.slug),
    filterAndRank(bundle.items, { query: 'pink phone' }).items.map((w) => w.slug),
  );
  assert.ok(filterAndRank(bundle.items, { query: 'pink phone wallpaper' }).items.some((w) => w.slug === 'pink-washi-silk-phone'));

  assert.deepEqual(
    filterAndRank(bundle.items, { query: 'dual monitor wallpaper' }).items.map((w) => w.slug),
    filterAndRank(bundle.items, { query: 'dual monitor' }).items.map((w) => w.slug),
  );
  assert.equal(filterAndRank(bundle.items, { query: 'dual monitor wallpaper' }).items[0].slug, 'basalt-dual-32x9');

  assert.deepEqual(
    filterAndRank(bundle.items, { query: 'black amoled iphone wallpaper' }).items.map((w) => w.slug),
    filterAndRank(bundle.items, { query: 'black amoled iphone' }).items.map((w) => w.slug),
  );
  assert.equal(filterAndRank(bundle.items, { query: 'black amoled iphone wallpaper' }).items[0].slug, 'amoled-lunar-phone');

  // Stop-word-only query returns full gallery instead of 0
  assert.equal(normalizeSearchQuery('free wallpapers'), '');
  assert.equal(filterAndRank(bundle.items, { query: 'wallpaper' }).items.length, bundle.items.length);

  // "aesthetic" is NOT stripped as a stop-word
  assert.equal(normalizeSearchQuery('aesthetic phone wallpaper'), 'aesthetic phone');
  assert.equal(filterAndRank(bundle.items, { query: 'aesthetic phone wallpaper' }).items[0].slug, 'pink-washi-silk-phone');

  // Device model aliases
  assert.ok(filterAndRank(bundle.items, { query: 'iPhone 16 Pro' }).items.every((w) => w.orientation === 'portrait'));
  assert.ok(filterAndRank(bundle.items, { query: 'iPhone 16 Pro Max' }).items.length >= 3);
  assert.ok(filterAndRank(bundle.items, { query: 'Galaxy S25 Ultra' }).items.every((w) => w.orientation === 'portrait'));
  assert.ok(filterAndRank(bundle.items, { query: 'Pixel 9' }).items.every((w) => w.orientation === 'portrait'));
  assert.equal(filterAndRank(bundle.items, { query: 'Odyssey G9' }).items[0].slug, 'basalt-dual-32x9');
  assert.ok(filterAndRank(bundle.items, { query: 'MacBook Pro' }).items.every((w) => w.orientation === 'landscape'));
  assert.ok(filterAndRank(bundle.items, { query: 'iPad Pro' }).items.length >= 4);
});

test('shared predicates enforce true 4K UHD (both axes >= 3840x2160) and unified AMOLED with /motivation/ isolation', () => {
  assert.equal(isTrue4kWallpaper({ width: 3840, height: 2160, category: 'nature', tags: [] }), true);
  assert.equal(isTrue4kWallpaper({ width: 3840, height: 1600, category: 'nature', tags: ['ultrawide'] }), false);
  assert.equal(isTrue4kWallpaper({ width: 5120, height: 1440, category: 'nature', tags: ['32-9'] }), false);
  assert.equal(isTrue4kWallpaper({ width: 3840, height: 2160, category: 'motivation', tags: ['motivation'] }), false);

  assert.equal(isAmoledWallpaper({ category: 'space', tags: ['amoled'], family: 'black' }), true);
  assert.equal(isAmoledWallpaper({ category: 'dark', tags: [], family: 'black' }), true);
  assert.equal(isAmoledWallpaper({ category: 'dark', tags: ['oled'], family: 'blue' }), true);
  assert.equal(isAmoledWallpaper({ category: 'motivation', tags: ['motivation', 'amoled'], family: 'black' }), false);
});

const wp = (slug, title, tags, over = {}) => ({
  slug,
  title,
  tags,
  description: '',
  category: 'nature',
  orientation: 'landscape',
  width: 3840,
  height: 2160,
  color: '#101010',
  family: 'black',
  thumb: `/${slug}/thumb.webp`,
  ...over,
});
const shop = prepareSearchIndex([
  wp('carving', 'Wood Carving Shadow', ['carafe', 'minimal']),
  wp('red-car', 'Red Supercar at Dusk', ['cars', 'supercar'], { category: 'cars', family: 'red', color: '#a01010' }),
  wp('suv', 'Black SUV in Snow', ['cars', 'winter'], { category: 'cars', seasons: ['winter'] }),
  wp('car-phone', 'Silver Coupe', ['cars'], { category: 'cars', orientation: 'portrait', width: 1440, height: 3200, color: '#e8e8ee', family: 'white' }),
  wp('peak', 'Snowy Mountain Peak', ['mountains', 'winter'], { seasons: ['winter'] }),
  wp('g9', 'Desert Mountain Panorama', ['mountains'], { width: 5120, height: 1440 }),
  wp('fox', 'Red Fox', ['wildlife', 'animals'], { category: 'wildlife' }),
  wp('quote', 'Discipline Beats Motivation', ['motivation'], { category: 'motivation' }),
]);
const slugsOf = (state) => runSearchQuery(shop, state).ranked.items.map((i) => i.slug);

test('a finished word finds its subject, not words that only start the same', () => {
  assert.deepEqual(slugsOf({ query: 'car' }).sort(), ['car-phone', 'red-car', 'suv']);
  assert.equal(containsWord('a stone hearth', 'earth'), false);
  assert.equal(containsWord('ringed planets', 'plane'), false);
  assert.ok(containsWord('snowy ridge', 'snow'));
  assert.ok(containsWord('a wildflower field', 'flower'));
});

test('phone models and screen ratios are understood', () => {
  assert.deepEqual(slugsOf({ query: 'samsung s25' }), ['car-phone']);
  assert.deepEqual(slugsOf({ query: 'iphone 17 pro max' }), ['car-phone']);
  assert.deepEqual(slugsOf({ query: '32:9' }), ['g9']);
});

test('the visitor\'s own screen comes first, but nothing is hidden and a named screen wins', () => {
  assert.equal(slugsOf({ query: 'car', prefer: 'phone' })[0], 'car-phone');
  assert.equal(slugsOf({ query: 'car', prefer: 'phone' }).length, 3);
  assert.notEqual(slugsOf({ query: 'car', prefer: 'desktop' })[0], 'car-phone');
  assert.equal(runSearchQuery(shop, { query: 'desktop car', prefer: 'phone' }).ranked.fitFirst, false);
  assert.equal(runSearchQuery(shop, { query: 'car', prefer: 'phone', sort: 'newest' }).ranked.fitFirst, false);
});

test('tone and season filters narrow the results', () => {
  assert.deepEqual(slugsOf({ tone: 'light' }), ['car-phone']);
  assert.deepEqual(slugsOf({ season: 'winter' }).sort(), ['peak', 'suv']);
  assert.deepEqual(slugsOf({ query: 'car', season: 'winter' }), ['suv']);
});

test('a typing mistake is corrected once, and a real word is left alone', () => {
  const run = runSearchQuery(shop, { query: 'mountian' });
  assert.equal(run.corrected, 'mountain');
  assert.equal(run.ranked.items.length, 2);
  assert.equal(runSearchQuery(shop, { query: 'mountian!' }).corrected, 'mountain');
  assert.equal(runSearchQuery(shop, { query: 'mountain' }).corrected, '');
});

test('a search with no pictures offers the closest ones that exist', () => {
  assert.equal(slugsOf({ query: 'red ferrari' }).length, 0);
  const { options } = closestSearches(shop, { query: 'red ferrari' });
  assert.equal(options[0].query, 'red cars');
  assert.equal(options[0].items[0].slug, 'red-car');
  assert.ok(options.every((o) => o.count > 0 && o.count === o.items.length));
  assert.deepEqual(closestSearches(shop, { query: 'zzzz' }).options, []);
});

test('filters that hide every match are reported instead of a dead end', () => {
  const state = { query: 'mountain', device: 'phone' };
  assert.equal(slugsOf(state).length, 0);
  assert.equal(closestSearches(shop, state).withoutFilters, 2);
  assert.equal(closestSearches(shop, { query: 'mountian', device: 'phone' }).withoutFilters, 2);
});

test('quotes never appear in search; the search points to /motivation/ instead', () => {
  assert.ok(!slugsOf({}).includes('quote'));
  assert.ok(!slugsOf({ query: 'motivation' }).includes('quote'));
  assert.equal(relatedLink('gym motivation')?.href, '/motivation/');
  assert.equal(relatedLink('quotes')?.href, '/motivation/');
  assert.equal(relatedLink('2027 calendar')?.href, '/calendar/');
  assert.equal(relatedLink('mountain'), null);
});

test('black and white means monochrome pictures, not pictures that hold both words', () => {
  const pic = (slug, title, tags) => ({ slug, title, tags, orientation: 'landscape', width: 3840, height: 2160, bucket: 'dark' });
  const bundle = prepareSearchIndex([
    pic('jet', 'Private Jet', ['black-and-white', 'cars']),
    pic('dunes', 'Desert Dunes', ['monochrome']),
    pic('lily', 'White Lily on Black', ['flower']),
  ]);
  const found = (query) => runSearchQuery(bundle, { query }).ranked.items.map((w) => w.slug).sort();
  for (const query of ['black and white', 'Black & White', 'black-and-white', 'b&w', 'monochrome']) {
    assert.deepEqual(found(query), ['dunes', 'jet'], query);
  }
});

test('sci-fi finds planets and neon however it is written, and suggestions read like words', () => {
  const pic = (slug, title, tags) => ({ slug, title, tags, orientation: 'landscape', width: 3840, height: 2160, bucket: 'dark' });
  const bundle = prepareSearchIndex([
    pic('outpost', 'Lunar Outpost', ['sci-fi', 'space']),
    pic('neon', 'Neon City', ['city']),
    pic('watch', 'Watch Movement Macro', ['gaming', 'carbon-fiber']),
    pic('wide', 'Fog Bridge', ['32-9']),
  ]);
  for (const query of ['sci fi', 'sci-fi', 'scifi']) {
    assert.deepEqual(runSearchQuery(bundle, { query }).ranked.items.map((w) => w.slug), ['outpost', 'neon'], query);
  }
  assert.deepEqual(matchAutocomplete(bundle.vocab, 'carb').map((v) => v.term), ['carbon fiber']);
  assert.deepEqual(matchAutocomplete(bundle.vocab, '32').map((v) => v.term), ['32:9']);
  assert.deepEqual(matchAutocomplete(bundle.vocab, 'sci').map((v) => v.term), ['sci-fi']);
});

test('HEX Delta-E itemFilter updates categoryCounts and totalBeforeCategory before category filtering', () => {
  const hexCatalog = prepareSearchIndex([
    wp('emerald-forest', 'Emerald Forest', ['green', 'forest'], { category: 'nature', color: '#1b6b3a', palette: ['1b6b3a', '0f3d21'] }),
    wp('ruby-coupe', 'Ruby Coupe', ['cars'], { category: 'cars', color: '#b91c1c', palette: ['b91c1c', '7f1d1d'] }),
    wp('jade-arch', 'Jade Archway', ['minimal'], { category: 'architecture', color: '#1f7a44', palette: ['1f7a44', '14532d'] }),
    wp('cobalt-space', 'Cobalt Nebula', ['space'], { category: 'space', color: '#1d4ed8', palette: ['1d4ed8', '1e3a8a'] }),
  ]);
  const targetHex = '#1c703e';
  const hexFilter = (item) =>
    bestPaletteDeltaE(targetHex, [item.color, ...(item.palette ?? []).map((h) => '#' + h)]) <= DEFAULT_HEX_MAX_DELTA_E;

  const allHex = runSearchQuery(hexCatalog, { itemFilter: hexFilter }).ranked;
  assert.equal(allHex.totalBeforeCategory, 2);
  assert.equal(allHex.categoryCounts.get('nature'), 1);
  assert.equal(allHex.categoryCounts.get('architecture'), 1);
  assert.equal(allHex.categoryCounts.get('cars') ?? 0, 0);
  assert.equal(allHex.categoryCounts.get('space') ?? 0, 0);

  // Clicking a category that shows count > 0 must yield that exact non-zero count even when another category is active
  const archOnly = runSearchQuery(hexCatalog, { category: 'architecture', itemFilter: hexFilter }).ranked;
  assert.deepEqual(archOnly.items.map((x) => x.slug), ['jade-arch']);
  assert.equal(archOnly.totalBeforeCategory, 2);
  assert.equal(archOnly.categoryCounts.get('nature'), 1);
  assert.equal(archOnly.categoryCounts.get('cars') ?? 0, 0);

  // Clicking a category with 0 HEX matches returns 0 results cleanly
  const carsOnly = runSearchQuery(hexCatalog, { category: 'cars', itemFilter: hexFilter }).ranked;
  assert.equal(carsOnly.items.length, 0);
});
