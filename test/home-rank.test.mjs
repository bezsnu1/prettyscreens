import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAffinityScore,
  extractCardThemes,
  hasEnoughTasteSignal,
  HOME_TASTE_MAX_SHARE,
  HOME_TASTE_MIN_SIGNAL,
  rankHomeCards,
  recordTasteSignal,
  TASTE_DECAY_FACTOR,
} from '../src/lib/home-rank.ts';
import { createEmptyTasteProfile } from '../src/lib/discover-engine.ts';

function makeCard(id, category, tags, colorFamily, baseRank, title = '') {
  return {
    id,
    title: title || id.replace(/-/g, ' '),
    category,
    tags,
    colorFamily,
    baseRank,
  };
}

function buildMixedCatalog() {
  const cards = [];
  let rank = 0;
  // 14 mountain cards spread through the catalog (including deep positions)
  for (let i = 1; i <= 14; i++) {
    cards.push(
      makeCard(
        `alpine-mountain-peak-ridge-${i}-4k`,
        'nature',
        ['mountains', 'alpine', 'peak', '4k', 'desktop'],
        i % 2 === 0 ? 'blue' : 'green',
        rank++,
      ),
    );
  }
  // 26 other distinct genres (cars, space, architecture, forest, ocean, city, animals, material)
  const others = [
    ['gt-supercar-rain-coupe', 'cars', ['cars', 'supercar', 'coupe', 'dark'], 'black'],
    ['deep-space-nebula-galaxy', 'space', ['space', 'nebula', 'galaxy', 'amoled'], 'purple'],
    ['brutalist-concrete-arch', 'architecture', ['architecture', 'concrete', 'arch', 'minimal'], 'gray'],
    ['misty-pine-forest-cedar', 'nature', ['forest', 'pine', 'cedar', 'green'], 'green'],
    ['coastal-ocean-wave-surf', 'nature', ['ocean', 'waves', 'coast', 'blue'], 'blue'],
    ['tokyo-rainy-city-alley', 'city', ['city', 'street', 'tokyo', 'night'], 'red'],
    ['wild-owl-forest-portrait', 'animals', ['animal', 'owl', 'wildlife'], 'orange'],
    ['fluted-glass-chrome-sculpture', 'abstract', ['glass', 'chrome', 'sculpture'], 'white'],
  ];
  for (let round = 0; round < 4; round++) {
    for (const [slug, cat, tags, fam] of others) {
      cards.push(makeCard(`${slug}-${round}-4k`, cat, tags, fam, rank++));
    }
  }
  // Give a neutral interleaved baseRank so mountains are initially ~3-4 in top 24 (like SSR)
  const nonMountains = cards.filter((c) => !c.id.startsWith('alpine-mountain'));
  const mountains = cards.filter((c) => c.id.startsWith('alpine-mountain'));
  const interleaved = [];
  let mi = 0;
  let ni = 0;
  let r = 0;
  while (mi < mountains.length || ni < nonMountains.length) {
    if (r % 7 === 2 && mi < mountains.length) {
      interleaved.push({ ...mountains[mi++], baseRank: r++ });
    } else if (ni < nonMountains.length) {
      interleaved.push({ ...nonMountains[ni++], baseRank: r++ });
    } else {
      interleaved.push({ ...mountains[mi++], baseRank: r++ });
    }
  }
  return interleaved;
}

test('new visitor with empty or single-view profile gets exact neutral SSR order (anti-cold-start)', () => {
  const catalog = buildMixedCatalog();
  const empty = createEmptyTasteProfile();
  assert.equal(hasEnoughTasteSignal(empty), false);

  const resEmpty = rankHomeCards(catalog, empty);
  assert.equal(resEmpty.personalized, false);
  assert.deepEqual(
    resEmpty.items.map((c) => c.id),
    catalog.map((c) => c.id),
  );

  // Single accidental view (+1.5 < 4) must NOT trigger personalization
  const oneView = recordTasteSignal(empty, catalog[2], 'dwell');
  assert.equal(hasEnoughTasteSignal(oneView), false);
  const resOneView = rankHomeCards(catalog, oneView);
  assert.equal(resOneView.personalized, false);

  // Two views (1.5 * 0.92 + 1.5 = 2.88 < 4) still below threshold
  const twoViews = recordTasteSignal(oneView, catalog[2], 'dwell');
  assert.equal(hasEnoughTasteSignal(twoViews), false);

  // Third view (2.88 * 0.92 + 1.5 = 4.15 >= 4) crosses threshold
  const threeViews = recordTasteSignal(twoViews, catalog[2], 'dwell');
  assert.equal(hasEnoughTasteSignal(threeViews), true);
  assert.ok(HOME_TASTE_MIN_SIGNAL >= 4);
});

test('user who downloaded 5 mountain wallpapers gets more mountains, never >45% and never back-to-back mountains', () => {
  const catalog = buildMixedCatalog();
  const emptyRes = rankHomeCards(catalog, createEmptyTasteProfile());
  const baselineMountainsTop24 = emptyRes.items.slice(0, 24).filter((c) => extractCardThemes(c).has('mountains')).length;

  let profile = createEmptyTasteProfile();
  const mountainItems = catalog.filter((c) => c.id.startsWith('alpine-mountain')).slice(0, 5);
  for (const m of mountainItems) {
    profile = recordTasteSignal(profile, m, 'download');
  }

  // Generic technical tags must not pollute profile.tags
  assert.equal(profile.tags['4k'], undefined);
  assert.equal(profile.tags.desktop, undefined);
  assert.ok((profile.tags.mountains || 0) > 10);

  const ranked = rankHomeCards(catalog, profile);
  assert.equal(ranked.personalized, true);

  const top24 = ranked.items.slice(0, 24);
  const personalizedMountainsTop24 = top24.filter((c) => extractCardThemes(c).has('mountains')).length;

  // Noticeably more mountains than neutral SSR baseline
  assert.ok(
    personalizedMountainsTop24 > baselineMountainsTop24,
    `expected more mountains than baseline (${baselineMountainsTop24}), got ${personalizedMountainsTop24}`,
  );
  // Hard anti-monoculture cap: never more than 45% (10 of 24)
  const maxAllowed = Math.floor(24 * HOME_TASTE_MAX_SHARE);
  assert.ok(
    personalizedMountainsTop24 <= maxAllowed,
    `mountains exceeded 45% cap: ${personalizedMountainsTop24} > ${maxAllowed}`,
  );

  // Hard adjacency guard: never 2 mountain cards directly side-by-side in top 24
  for (let i = 1; i < top24.length; i++) {
    const prevIsMountain = extractCardThemes(top24[i - 1]).has('mountains');
    const curIsMountain = extractCardThemes(top24[i]).has('mountains');
    assert.equal(
      prevIsMountain && curIsMountain,
      false,
      `found back-to-back mountain cards at positions ${i - 1} and ${i}: ${top24[i - 1].id}, ${top24[i].id}`,
    );
  }

  // Already-downloaded mountain wallpapers must be demoted behind fresh mountain wallpapers
  const downloadedIds = new Set(mountainItems.map((m) => m.id));
  const firstDownloadedPos = ranked.items.findIndex((c) => downloadedIds.has(c.id));
  const firstFreshMountainPos = ranked.items.findIndex(
    (c) => c.id.startsWith('alpine-mountain') && !downloadedIds.has(c.id),
  );
  assert.ok(
    firstFreshMountainPos >= 0 && firstFreshMountainPos < firstDownloadedPos,
    `fresh mountain (${firstFreshMountainPos}) should appear before already-downloaded mountain (${firstDownloadedPos})`,
  );
});

test('weight decay (0.92), logarithmic damping, and profile reset work accurately', () => {
  const catalog = buildMixedCatalog();
  let profile = createEmptyTasteProfile();
  const mountain = catalog.find((c) => c.id.startsWith('alpine-mountain'));
  const car = catalog.find((c) => c.category === 'cars');

  // 1 download on mountain (+5)
  profile = recordTasteSignal(profile, mountain, 'download');
  assert.equal(profile.categories.nature, 5);
  assert.ok(profile.downloaded?.includes(mountain.id));

  // Subsequent car download decays old nature weight by 0.92 (5 * 0.92 = 4.6)
  profile = recordTasteSignal(profile, car, 'download');
  assert.equal(profile.categories.nature, Math.round(5 * TASTE_DECAY_FACTOR * 100) / 100);
  assert.equal(profile.categories.cars, 5);

  // Logarithmic damping: 10x weight does NOT give 10x affinity score
  const freshMountain = catalog.find((c) => c.id.startsWith('alpine-mountain') && c.id !== mountain.id);
  const mildProfile = { tags: { mountains: 5 }, categories: { nature: 5 }, colors: {}, dismissed: [] };
  const heavyProfile = { tags: { mountains: 30 }, categories: { nature: 30 }, colors: {}, dismissed: [] };
  const mildScore = computeAffinityScore(freshMountain, mildProfile);
  const heavyScore = computeAffinityScore(freshMountain, heavyProfile);
  assert.ok(heavyScore > mildScore);
  assert.ok(heavyScore < mildScore * 2.5, `expected log1p damping, got mild=${mildScore}, heavy=${heavyScore}`);

  // Resetting to empty profile immediately restores exact neutral SSR order
  const afterReset = rankHomeCards(catalog, createEmptyTasteProfile());
  assert.equal(afterReset.personalized, false);
  assert.deepEqual(
    afterReset.items.map((c) => c.id),
    catalog.map((c) => c.id),
  );
});
