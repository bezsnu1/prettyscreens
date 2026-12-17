import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PINTEREST_FEED_LIMIT,
  PINTEREST_FEEDS,
  filterPinterestFeedWallpapers,
  renderPinterestFeedXml,
} from '../src/lib/pinterest-feeds.ts';
import { isMotivationItem } from '../src/lib/wallpaper-predicates.mjs';
import { COLLECTIONS, matchesCollection } from '../src/lib/collections.ts';
import { SEASONS, matchesSeason } from '../src/lib/seasons.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const WALLPAPERS_DIR = path.join(ROOT, 'src', 'content', 'wallpapers');
const RETIRED_PATH = path.join(ROOT, 'src', 'data', 'retired.json');
const PAIRS_PATH = path.join(ROOT, 'src', 'data', 'pairs.json');

const EXPECTED_SLUGS = [
  'phone',
  'dual-ultrawide',
  'matching',
  'amoled',
  'minimal',
  'motivation',
  'nature',
  'cars',
  'space',
  'winter',
];

function loadActiveCatalog() {
  const retired = new Set(JSON.parse(fs.readFileSync(RETIRED_PATH, 'utf8')));
  const pairs = JSON.parse(fs.readFileSync(PAIRS_PATH, 'utf8'));
  const active = fs
    .readdirSync(WALLPAPERS_DIR)
    .filter((f) => f.endsWith('.json'))
    .map((f) => {
      const id = f.replace(/\.json$/, '');
      const data = JSON.parse(fs.readFileSync(path.join(WALLPAPERS_DIR, f), 'utf8'));
      data.added = new Date(data.added);
      return { id, data };
    })
    .filter((w) => !retired.has(w.id))
    .sort((a, b) => b.data.added.getTime() - a.data.added.getTime());

  const activeById = new Set(active.map((w) => w.id));
  const matchingSlugs = new Set(
    pairs.flatMap(([d, p]) => (activeById.has(d) && activeById.has(p) ? [d, p] : [])),
  );
  const carsCol = COLLECTIONS.find((c) => c.slug === 'cinematic-night-cars-4k');
  const winterSeason = SEASONS.find((s) => s.slug === 'winter');

  return {
    active,
    ctx: {
      matchingSlugs,
      matchesCars: (wp) => matchesCollection(carsCol, wp),
      matchesWinter: (wp) => matchesSeason(winterSeason, wp),
    },
  };
}

test('defines all 10 required thematic Pinterest RSS feeds', () => {
  assert.deepEqual(
    PINTEREST_FEEDS.map((f) => f.slug),
    EXPECTED_SLUGS,
  );
  assert.equal(PINTEREST_FEED_LIMIT, 100);
});

test('strictly isolates /motivation/ wallpapers across all 10 thematic Pinterest feeds', () => {
  const quoteFixtures = [
    {
      id: 'fake-quote-phone-amoled-minimal-winter',
      data: {
        title: 'Snow & Discipline Quote',
        description: 'Winter snow motivation quote',
        category: 'motivation',
        orientation: 'portrait',
        width: 1440,
        height: 3120,
        color: '#050505',
        family: 'black',
        tags: ['motivation', 'amoled', 'minimal', 'cozy', 'winter', 'snow', 'cars', 'nature', 'space'],
        added: new Date('2026-12-17T00:00:00Z'),
      },
    },
    {
      id: 'fake-quote-dual-ultrawide',
      data: {
        title: 'Focus Quote Ultrawide',
        description: 'Focus motivation quote',
        category: 'nature',
        orientation: 'landscape',
        width: 5120,
        height: 1440,
        color: '#101010',
        tags: ['motivation', 'cars', 'automotive', 'winter', 'minimal'],
        added: new Date('2026-12-17T00:00:00Z'),
      },
    },
  ];
  const generalFixture = {
    id: 'non-quote-nature-4k',
    data: {
      title: 'Alpine Lake Dawn',
      description: 'Calm alpine lake at dawn',
      category: 'nature',
      orientation: 'landscape',
      width: 3840,
      height: 2160,
      color: '#1b3545',
      tags: ['nature', 'lake', '4k'],
      added: new Date('2026-12-17T00:00:00Z'),
    },
  };

  const ctx = {
    matchingSlugs: new Set(['fake-quote-phone-amoled-minimal-winter', 'non-quote-nature-4k']),
    matchesCars: () => true,
    matchesWinter: () => true,
  };

  for (const feed of PINTEREST_FEEDS) {
    const matched = filterPinterestFeedWallpapers(feed, [...quoteFixtures, generalFixture], ctx);
    if (feed.motivationOnly) {
      assert.deepEqual(
        matched.map((w) => w.id),
        quoteFixtures.map((w) => w.id),
        `Motivation feed must include only motivation items`,
      );
    } else {
      const leaked = matched.filter((w) => isMotivationItem(w));
      assert.deepEqual(
        leaked.map((w) => w.id),
        [],
        `General Pinterest feed "${feed.slug}" leaked motivation items`,
      );
    }
  }
});

test('real catalog populates all 10 Pinterest feeds cleanly with pin.jpg and zero isolation leaks', () => {
  const { active, ctx } = loadActiveCatalog();

  for (const feed of PINTEREST_FEEDS) {
    const matched = filterPinterestFeedWallpapers(feed, active, ctx);
    assert.ok(matched.length > 0, `Feed "${feed.slug}" matched 0 wallpapers`);

    if (feed.motivationOnly) {
      assert.ok(
        matched.every((w) => isMotivationItem(w)),
        `Feed "motivation" included non-motivation wallpaper(s)`,
      );
    } else {
      assert.equal(
        matched.filter((w) => isMotivationItem(w) || w.id.includes('-quote-')).length,
        0,
        `Feed "${feed.slug}" leaked /motivation/ wallpapers`,
      );
    }

    const capped = matched
      .filter((w) => fs.existsSync(path.join(ROOT, 'public', 'wallpapers', w.id, 'pin.jpg')))
      .slice(0, PINTEREST_FEED_LIMIT);
    assert.ok(capped.length > 0 && capped.length <= PINTEREST_FEED_LIMIT);
  }
});

test('renderPinterestFeedXml outputs valid RSS 2.0 XML with escaped fields and pin.jpg enclosure', () => {
  const feed = PINTEREST_FEEDS.find((f) => f.slug === 'amoled');
  const xml = renderPinterestFeedXml({
    siteName: 'PrettyScreens',
    baseUrl: 'https://prettyscreens.com/',
    feed,
    items: [
      {
        wp: {
          id: 'test-oled-slug',
          data: {
            title: 'Obsidian & Gold <4K> "Test"',
            description: "Deep black OLED scene with crisp contrast & zero glare.",
            category: 'dark',
            orientation: 'portrait',
            width: 1440,
            height: 3120,
            color: '#050505',
            tags: ['amoled'],
            added: new Date('2026-12-17T00:00:00Z'),
          },
        },
        pinSizeBytes: 123456,
      },
    ],
  });

  assert.match(xml, /^<\?xml version="1\.0" encoding="UTF-8"\?>/);
  assert.match(xml, /<rss version="2\.0" xmlns:atom="http:\/\/www\.w3\.org\/2005\/Atom">/);
  assert.match(xml, /<atom:link href="https:\/\/prettyscreens\.com\/pinterest-amoled\.xml" rel="self" type="application\/rss\+xml" \/>/);
  assert.match(xml, /<link>https:\/\/prettyscreens\.com\/amoled\/<\/link>/);
  assert.match(xml, /<title>Obsidian &amp; Gold &lt;4K&gt; &quot;Test&quot; – phone wallpaper<\/title>/);
  assert.match(
    xml,
    /<enclosure url="https:\/\/prettyscreens\.com\/wallpapers\/test-oled-slug\/pin\.jpg" type="image\/jpeg" length="123456" \/>/,
  );
});
