import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COLLECTIONS,
  filterCollectionWallpapers,
  isMotivationWallpaper,
  liveCollections,
} from '../src/lib/collections.ts';
import { SEASONS, matchesSeason } from '../src/lib/seasons.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const WALLPAPERS_DIR = path.join(ROOT, 'src', 'content', 'wallpapers');
const RETIRED_PATH = path.join(ROOT, 'src', 'data', 'retired.json');

function loadActiveWallpapers() {
  const retired = new Set(JSON.parse(fs.readFileSync(RETIRED_PATH, 'utf8')));
  return fs
    .readdirSync(WALLPAPERS_DIR)
    .filter((f) => f.endsWith('.json'))
    .map((f) => {
      const id = f.replace(/\.json$/, '');
      const data = JSON.parse(fs.readFileSync(path.join(WALLPAPERS_DIR, f), 'utf8'));
      return { id, data };
    })
    .filter((w) => !retired.has(w.id));
}

test('filterCollectionWallpapers blocks /motivation/ quote leaks in all general collections', () => {
  const quoteFixtures = [
    {
      id: 'morning-start-before-ready-earthrise-quote-phone',
      data: {
        title: 'Start Before You Feel Ready',
        category: 'motivation',
        tags: ['motivation', 'amoled', 'oled', 'dark', 'lock-screen'],
        color: '#050608',
        orientation: 'portrait',
      },
    },
    {
      id: 'calm-attention-energy-sage-eucalyptus-quote-4k',
      data: {
        title: 'Where Attention Goes Energy Flows',
        category: 'motivation',
        tags: ['motivation', 'minimal', 'calm', 'desktop', 'warm'],
        color: '#d8d4c8',
        orientation: 'landscape',
      },
    },
    {
      id: 'morning-make-today-count-travertine-arches-quote-phone',
      data: {
        title: 'Make Today Count',
        category: 'motivation',
        tags: ['motivation', 'architecture', 'brutalist', 'arches', 'warm', 'golden'],
        color: '#c9b39c',
        orientation: 'portrait',
      },
    },
  ];

  const generalCollections = COLLECTIONS.filter((c) => !c.includeMotivation);
  assert.ok(generalCollections.length >= 15);

  for (const col of generalCollections) {
    const matched = filterCollectionWallpapers(col, quoteFixtures);
    assert.equal(
      matched.length,
      0,
      `General collection "${col.slug}" leaked motivation quote(s): ${matched.map((w) => w.id).join(', ')}`,
    );
  }
});

test('real catalog general collections and /category/ browse pool contain zero /motivation/ wallpapers', () => {
  const active = loadActiveWallpapers();
  const motivationItems = active.filter((w) => isMotivationWallpaper(w));
  const browsePool = active.filter((w) => !isMotivationWallpaper(w));

  assert.ok(motivationItems.length > 0, 'expected active motivation wallpapers in catalog');
  assert.ok(browsePool.length > 0, 'expected active general wallpapers in catalog');

  // /category/ browse pool must never include motivation category or -quote- slugs
  const browseCategories = new Set(browsePool.map((w) => w.data.category));
  assert.equal(browseCategories.has('motivation'), false, '/category/ pool must exclude motivation category');
  const leakedQuotesInBrowse = browsePool.filter((w) => w.id.includes('-quote-'));
  assert.deepEqual(leakedQuotesInBrowse, [], 'browse pool must contain zero -quote- wallpapers');

  // Every general collection built against the full active catalog must return 0 motivation items
  for (const col of COLLECTIONS.filter((c) => !c.includeMotivation)) {
    const items = filterCollectionWallpapers(col, active);
    const leaked = items.filter((w) => isMotivationWallpaper(w) || w.id.includes('-quote-'));
    assert.deepEqual(
      leaked.map((w) => w.id),
      [],
      `Collection "${col.slug}" leaked motivation wallpapers`,
    );
  }

  // liveCollections on browsePool must never surface motivation-only collections
  const liveBrowse = liveCollections(browsePool);
  assert.ok(liveBrowse.length >= 15);
  for (const col of liveBrowse) {
    assert.notEqual(col.includeMotivation, true, `Browse liveCollections included motivation collection "${col.slug}"`);
  }
});

test('dual-monitor curated collections meet >= 12 threshold with zero daylight supercar leaks in night cars', () => {
  const active = loadActiveWallpapers();
  const browsePool = active.filter((w) => !isMotivationWallpaper(w));

  for (const slug of ['dual-monitor-oled-dark', 'dual-monitor-cars-night', 'dual-monitor-nature-panoramas']) {
    const col = COLLECTIONS.find((c) => c.slug === slug);
    assert.ok(col, `Expected collection "${slug}" to exist`);
    const items = filterCollectionWallpapers(col, browsePool);
    const minCount = col.minItems ?? 12;
    assert.ok(items.length >= minCount, `Expected "${slug}" to have >= ${minCount} items, got ${items.length}`);
    if (slug === 'dual-monitor-cars-night') {
      const daylightLeaks = items.filter(
        (w) => w.data.tags.includes('daylight') || w.data.tags.includes('street-spotting'),
      );
      assert.deepEqual(
        daylightLeaks.map((w) => w.id),
        [],
        'dual-monitor-cars-night must exclude daylight / street-spotting supercars',
      );
    }
  }
});

test('/winter/ season excludes space wallpapers (unless aurora) even with ice tag', () => {
  const winter = SEASONS.find((s) => s.slug === 'winter');
  assert.ok(winter, 'Expected winter season');

  const icyMoonFixture = {
    id: 'ringed-gas-giant-icy-moon-fixture',
    data: {
      title: 'Ringed Gas Giant Rising over an Icy Moon',
      description: 'Gas giant rising above an icy alien moon.',
      category: 'space',
      tags: ['space', 'planet', 'ice', '4k'],
    },
  };
  assert.equal(matchesSeason(winter, icyMoonFixture), false, 'space wallpaper with ice tag must not match /winter/');

  const spaceAuroraFixture = {
    id: 'orbital-aurora-fixture',
    data: {
      title: 'Orbital Aurora over Earth Horizon',
      description: 'Green aurora glowing above Earth from orbit.',
      category: 'space',
      tags: ['space', 'aurora', 'earth'],
    },
  };
  assert.equal(matchesSeason(winter, spaceAuroraFixture), true, 'space wallpaper with aurora may still match /winter/');

  const active = loadActiveWallpapers();
  const winterSpaceLeaks = active.filter(
    (w) =>
      w.data.category === 'space' &&
      !(w.data.tags ?? []).some((t) => ['aurora', 'northern lights'].includes(t.toLowerCase())) &&
      !/\b(aurora|northern lights)\b/i.test(`${w.data.title} ${w.data.description}`) &&
      matchesSeason(winter, w),
  );
  assert.deepEqual(
    winterSpaceLeaks.map((w) => w.id),
    [],
    '/winter/ must not include non-aurora space wallpapers',
  );
});

test('quiet-luxury-st-moritz and monochrome-manga-ink enforce minItems 4 threshold and activate cleanly', () => {
  const active = loadActiveWallpapers();
  const browsePool = active.filter((w) => !isMotivationWallpaper(w));
  const liveNow = liveCollections(browsePool).map((c) => c.slug);

  for (const slug of ['quiet-luxury-st-moritz', 'monochrome-manga-ink']) {
    const col = COLLECTIONS.find((c) => c.slug === slug);
    assert.ok(col, `Expected collection "${slug}" to exist`);
    assert.equal(col.minItems, 4, `Expected "${slug}" to have minItems: 4`);
    assert.equal(col.includeMotivation, false, `Expected "${slug}" to exclude /motivation/`);
    const matched = filterCollectionWallpapers(col, browsePool);
    assert.equal(
      liveNow.includes(slug),
      matched.length >= col.minItems,
      `"${slug}" activation must match its minItems threshold (${matched.length}/${col.minItems})`,
    );
  }

  const luxuryFixtures = ['quiet-luxury', 'st-moritz', 'alpine-luxury', 'private-jet'].map((tag, i) => ({
    id: `luxury-fixture-${i}`,
    data: { title: `Luxury ${i}`, category: 'cars', tags: [tag, 'cars'], color: '#1a1a1a', orientation: 'landscape' },
  }));
  const mangaFixtures = ['manga-ink', 'monochrome-art', 'ink-silhouette', 'manga-ink'].map((tag, i) => ({
    id: `manga-fixture-${i}`,
    data: { title: `Manga ${i}`, category: 'illustration', tags: [tag, 'black-and-white'], color: '#0a0a0a', orientation: 'landscape' },
  }));
  const quoteTrap = {
    id: 'quote-luxury-trap',
    data: { title: 'Quote', category: 'motivation', tags: ['motivation', 'quiet-luxury', 'manga-ink'], color: '#000000', orientation: 'portrait' },
  };

  const liveWithFixtures = liveCollections([...luxuryFixtures, ...mangaFixtures, quoteTrap]).map((c) => c.slug);
  assert.ok(liveWithFixtures.includes('quiet-luxury-st-moritz'));
  assert.ok(liveWithFixtures.includes('monochrome-manga-ink'));

  const luxCol = COLLECTIONS.find((c) => c.slug === 'quiet-luxury-st-moritz');
  const mangaCol = COLLECTIONS.find((c) => c.slug === 'monochrome-manga-ink');
  assert.equal(filterCollectionWallpapers(luxCol, [...luxuryFixtures, ...mangaFixtures, quoteTrap]).length, 4);
  assert.equal(filterCollectionWallpapers(mangaCol, [...luxuryFixtures, ...mangaFixtures, quoteTrap]).length, 4);
});
