import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PINTEREST_FEED_LIMIT,
  PINTEREST_FEEDS,
  PINTEREST_PIN_TITLE_MAX,
  buildPinterestPinMeta,
  filterMainPinterestWallpapers,
  filterPinterestFeedWallpapers,
  renderPinterestFeedXml,
} from '../src/lib/pinterest-feeds.ts';
import { isMangaInkWallpaper, isMotivationItem } from '../src/lib/wallpaper-predicates.mjs';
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
  'quiet-luxury',
  'monochrome-ink',
  'gaming',
];

const DORMANT_NICHE_FEEDS = new Set(['quiet-luxury', 'monochrome-ink']);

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
  const quietLuxuryCol = COLLECTIONS.find((c) => c.slug === 'quiet-luxury-st-moritz');
  const winterSeason = SEASONS.find((s) => s.slug === 'winter');

  return {
    active,
    ctx: {
      matchingSlugs,
      matchesCars: (wp) => matchesCollection(carsCol, wp),
      matchesWinter: (wp) => matchesSeason(winterSeason, wp),
      matchesQuietLuxury: (wp) => matchesCollection(quietLuxuryCol, wp),
    },
  };
}

test('defines all 13 required thematic Pinterest RSS feeds', () => {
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

test('real catalog populates active Pinterest feeds cleanly with pin.jpg and zero isolation leaks', () => {
  const { active, ctx } = loadActiveCatalog();

  for (const feed of PINTEREST_FEEDS) {
    const matched = filterPinterestFeedWallpapers(feed, active, ctx);
    if (!DORMANT_NICHE_FEEDS.has(feed.slug)) {
      assert.ok(matched.length > 0, `Feed "${feed.slug}" matched 0 wallpapers`);
    }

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

    if (feed.mangaInkOnly) {
      assert.ok(
        matched.every((w) => isMangaInkWallpaper(w)),
        `Feed "monochrome-ink" included non-manga wallpaper(s)`,
      );
    } else {
      assert.equal(
        matched.filter((w) => isMangaInkWallpaper(w)).length,
        0,
        `Feed "${feed.slug}" leaked manga-ink wallpaper(s)`,
      );
    }

    if (matched.length > 0) {
      const capped = matched
        .filter((w) => fs.existsSync(path.join(ROOT, 'public', 'wallpapers', w.id, 'pin.jpg')))
        .slice(0, PINTEREST_FEED_LIMIT);
      assert.ok(capped.length > 0 && capped.length <= PINTEREST_FEED_LIMIT);
    }
  }
});

test('quiet-luxury, monochrome-ink, and gaming feeds match cleanly and isolate manga-ink from all photographic feeds', () => {
  const mangaFixture = {
    id: 'bw-manga-closeup-phone',
    data: {
      title: 'Fine Line Ink Closeup',
      description: 'Original black-and-white ink art.',
      category: 'illustration',
      orientation: 'portrait',
      width: 1440,
      height: 3120,
      color: '#050505',
      family: 'black',
      tags: ['manga-ink', 'monochrome-art', 'amoled', 'minimal', 'gaming', 'quiet-luxury', 'cars', 'winter'],
      added: new Date('2026-12-20T00:00:00Z'),
    },
  };
  const quietLuxuryFixture = {
    id: 'st-moritz-snow-supercar-phone',
    data: {
      title: 'Alpine Stone Hotel Snow Supercar',
      description: 'Matte supercar parked before an alpine stone hotel.',
      category: 'cars',
      orientation: 'portrait',
      width: 1440,
      height: 3120,
      color: '#202428',
      family: 'gray',
      tags: ['quiet-luxury', 'st-moritz', 'alpine-luxury', 'cars', 'phone'],
      added: new Date('2026-12-20T00:00:00Z'),
    },
  };
  const gamingFixture = {
    id: 'amoled-desk-setup-oled-gaming-4k',
    data: {
      title: 'Dark Anodized Desk Setup',
      description: 'Minimal OLED desk setup wallpaper.',
      category: 'dark',
      orientation: 'landscape',
      width: 3840,
      height: 2160,
      color: '#080809',
      family: 'black',
      tags: ['oled-gaming', 'desk-setup', 'amoled', '4k'],
      added: new Date('2026-12-20T00:00:00Z'),
    },
  };
  const quoteFixture = {
    id: 'quote-gaming-luxury-trap',
    data: {
      title: 'Stay Disciplined',
      description: 'Motivation quote.',
      category: 'motivation',
      orientation: 'portrait',
      width: 1440,
      height: 3120,
      color: '#040404',
      family: 'black',
      tags: ['motivation', 'quiet-luxury', 'manga-ink', 'gaming'],
      added: new Date('2026-12-20T00:00:00Z'),
    },
  };

  const fixtures = [mangaFixture, quietLuxuryFixture, gamingFixture, quoteFixture];
  const ctx = {
    matchingSlugs: new Set([mangaFixture.id, quietLuxuryFixture.id]),
    matchesCars: (wp) => wp.data.tags.includes('cars'),
    matchesWinter: (wp) => wp.data.tags.includes('winter'),
    matchesQuietLuxury: (wp) => wp.data.tags.includes('quiet-luxury'),
  };

  // Main /pinterest.xml excludes both /motivation/ and manga-ink
  const mainFiltered = filterMainPinterestWallpapers(fixtures);
  assert.deepEqual(
    mainFiltered.map((w) => w.id),
    [quietLuxuryFixture.id, gamingFixture.id],
  );

  // Manga-ink appears ONLY in monochrome-ink and in ZERO other thematic feeds
  for (const feed of PINTEREST_FEEDS) {
    const matched = filterPinterestFeedWallpapers(feed, fixtures, ctx).map((w) => w.id);
    if (feed.slug === 'monochrome-ink') {
      assert.deepEqual(matched, [mangaFixture.id]);
    } else {
      assert.equal(
        matched.includes(mangaFixture.id),
        false,
        `Photographic Pinterest feed "${feed.slug}" leaked manga-ink item`,
      );
    }
  }

  // Dedicated quiet-luxury and gaming feeds match their target items and exclude quotes/manga
  const qlFeed = PINTEREST_FEEDS.find((f) => f.slug === 'quiet-luxury');
  const gamingFeed = PINTEREST_FEEDS.find((f) => f.slug === 'gaming');
  assert.deepEqual(filterPinterestFeedWallpapers(qlFeed, fixtures, ctx).map((w) => w.id), [quietLuxuryFixture.id]);
  assert.deepEqual(filterPinterestFeedWallpapers(gamingFeed, fixtures, ctx).map((w) => w.id), [gamingFixture.id]);
  assert.equal(qlFeed.channelPath, '/collections/quiet-luxury-st-moritz/');
  assert.equal(PINTEREST_FEEDS.find((f) => f.slug === 'monochrome-ink').channelPath, '/collections/monochrome-manga-ink/');
  assert.equal(gamingFeed.channelPath, '/4k/gaming/');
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
  assert.match(xml, /<title>Obsidian &amp; Gold &lt;4K&gt; &quot;Test&quot; – Pure Black AMOLED iPhone Lock Screen Wallpaper<\/title>/);
  assert.match(xml, /1440×3120 pure black OLED download for iPhone and Android lock screens/);
  assert.match(
    xml,
    /<enclosure url="https:\/\/prettyscreens\.com\/wallpapers\/test-oled-slug\/pin\.jpg" type="image\/jpeg" length="123456" \/>/,
  );
});

test('buildPinterestPinMeta formats SEO titles and closing sentences across all 6 format buckets within 95 chars', () => {
  const mk = (overrides) => ({
    id: 'sample',
    data: {
      title: 'Alpine Twilight Ridge',
      description: 'Calm alpine mountain ridge at dusk',
      category: 'nature',
      orientation: 'landscape',
      width: 3840,
      height: 2160,
      color: '#1b2838',
      tags: ['nature'],
      added: new Date('2026-12-23T00:00:00Z'),
      ...overrides,
    },
  });

  const dual = buildPinterestPinMeta(mk({ width: 5120, height: 1440 }));
  assert.equal(dual.title, 'Alpine Twilight Ridge – 5120x1440 Dual-Monitor 32:9 Wallpaper');
  assert.match(dual.description, /5120×1440 32:9 dual-monitor download/);

  const uw = buildPinterestPinMeta(mk({ width: 3440, height: 1440 }));
  assert.equal(uw.title, 'Alpine Twilight Ridge – 21:9 Ultrawide Desktop Wallpaper');
  assert.match(uw.description, /3440×1440 21:9 ultrawide download/);

  const amoledPhone = buildPinterestPinMeta(mk({ orientation: 'portrait', width: 1440, height: 3120, color: '#040404', tags: ['amoled'] }));
  assert.equal(amoledPhone.title, 'Alpine Twilight Ridge – Pure Black AMOLED iPhone Lock Screen Wallpaper');
  assert.match(amoledPhone.description, /pure black OLED download/);

  const phone = buildPinterestPinMeta(mk({ orientation: 'portrait', width: 1440, height: 3120, color: '#8ab4d6', tags: ['nature'] }));
  assert.equal(phone.title, 'Alpine Twilight Ridge – iPhone & Android Lock Screen Wallpaper');
  assert.match(phone.description, /clock-safe framing/);

  const desk4k = buildPinterestPinMeta(mk({ width: 3840, height: 2160 }));
  assert.equal(desk4k.title, 'Alpine Twilight Ridge – 4K UHD Desktop & MacBook Wallpaper');
  assert.match(desk4k.description, /3840×2160 4K UHD download/);

  const hd = buildPinterestPinMeta(mk({ width: 1920, height: 1080 }));
  assert.equal(hd.title, 'Alpine Twilight Ridge – Free HD Desktop Wallpaper');
  assert.match(hd.description, /1920×1080 HD desktop download/);

  const longTitle = buildPinterestPinMeta(mk({
    title: 'Ultra Detailed Snowy Dolomites Mountain Peaks Reflections Under Glowing Alpenglow Sunset Sky Panorama',
    orientation: 'portrait',
    width: 1440,
    height: 3120,
    color: '#030303',
    tags: ['amoled'],
  }));
  assert.ok(longTitle.title.length <= PINTEREST_PIN_TITLE_MAX, `Expected <= ${PINTEREST_PIN_TITLE_MAX}, got ${longTitle.title.length}`);
  assert.match(longTitle.title, /Pure Black AMOLED iPhone Lock Screen Wallpaper$/);
});
