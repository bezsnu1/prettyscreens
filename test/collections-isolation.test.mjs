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
