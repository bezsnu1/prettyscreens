import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  applyPs10GalleryOrder,
  getPs10Guide,
  PS10_GALLERY_ORDER,
  PS10_GUIDES,
  PS10_PATHS,
  resolvePs10Blocks,
} from '../src/lib/ps10-hubs.ts';
import { curateOrderPure } from '../src/lib/curate.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const DIST = path.join(ROOT, 'dist');
const WP_DIR = path.join(ROOT, 'src', 'content', 'wallpapers');
const RETIRED = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'data', 'retired.json'), 'utf8')));
const RETIRE_QUEUE_MD = fs.readFileSync(path.join(ROOT, 'docs', 'RETIRE_QUEUE.md'), 'utf8');
const PROCEDURAL_MD = fs.readFileSync(path.join(ROOT, 'docs', 'PROCEDURAL_ART.md'), 'utf8');

const QUEUED = new Set([...RETIRE_QUEUE_MD.matchAll(/^- ([a-z0-9-]+) \|/gm)].map((m) => m[1]));
const OWNER_PICKS = new Set(['echeveria-succulent-rosette-dew-drops-phone', 'sunlit-pool-caustics-floating-leaf-4k']);
const CODE_ART = new Set(
  [...PROCEDURAL_MD.matchAll(/^([a-z0-9]+(?:-[a-z0-9]+)+) \|/gm)]
    .map((m) => m[1])
    .filter((id) => !OWNER_PICKS.has(id)),
);

function loadBrowseWallpapers() {
  const files = fs.readdirSync(WP_DIR).filter((f) => f.endsWith('.json'));
  const items = [];
  for (const file of files) {
    const id = file.replace(/\.json$/, '');
    if (RETIRED.has(id)) continue;
    const raw = JSON.parse(fs.readFileSync(path.join(WP_DIR, file), 'utf8'));
    const tags = Array.isArray(raw.tags) ? raw.tags : [];
    if (raw.category === 'motivation' || tags.includes('motivation')) continue;
    items.push({
      id,
      data: {
        ...raw,
        tags,
        added: new Date(raw.added),
      },
    });
  }
  return items.sort((a, b) => b.data.added.getTime() - a.data.added.getTime());
}

const WP_MAP = new Map(loadBrowseWallpapers().map((w) => [w.id, w]));

const REPLACED_OUT_SLUGS = [
  'sage-highland-hills-celadon-mist-layers-phone',
  'white-sailboat-deep-blue-sea-aerial-wake-4k',
  'kyoto-emerald-bamboo-grove-morning-mist',
  'minimal-snowfall-alpine-peaks-mist',
  'mechanical-chronograph-gear-train-oled-4k',
  'midnight-blue-wedge-sports-car-rooftop-rain-4k',
];

const REPLACED_IN_SLUGS = [
  'misty-emerald-golf-fairway-sunrise-dew-phone',
  'matte-black-helicopter-snowy-alpine-helipad-4k',
  'bamboo-forest-morning-sun-rays-stone-path-4k',
  'lone-oak-tree-snowy-field-winter-fog-4k',
  'forged-carbon-titanium-watch-gears-macro-oled-4k',
  'ringed-gas-giant-rising-over-moon-horizon-4k',
];

const PAGES_WITH_TABLES = new Set([
  '/color/green/',
  '/resolution/1080x2400/',
  '/resolution/3840x2160/',
  '/mac/',
  '/devices/samsung-tablet/',
  '/resolution/3840x1080/',
  '/resolution/2560x1600/',
  '/resolution/2560x1440/',
]);

function decodeHtml(s) {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function extractGallerySlugs(html) {
  const gridStart = html.indexOf('data-grid-wrapper');
  assert.ok(gridStart !== -1, 'Expected data-grid-wrapper in built HTML');
  const gridSlice = html.slice(gridStart);
  const slugs = [];
  for (const m of gridSlice.matchAll(/class="card-link"[^>]*href="\/wallpaper\/([^/]+)\/"/g)) {
    slugs.push(m[1]);
  }
  return slugs;
}

test('PS-10 config covers all 10 routes, uses all 6 1:1 replacement slugs, and has 0 retired/motivation picks', () => {
  assert.equal(PS10_PATHS.length, 10);

  const allGuideSlugs = [];
  const allPinnedSlugs = new Set();

  for (const route of PS10_PATHS) {
    const guide = PS10_GUIDES[route];
    assert.ok(guide, `Missing guide config for ${route}`);
    assert.ok(guide.heading.length >= 10, `Guide heading too short for ${route}`);

    const rule = PS10_GALLERY_ORDER[route];
    assert.ok(rule, `Missing gallery order rule for ${route}`);

    if (route === '/resolution/1179x2556/') {
      assert.equal(rule.preserveOrder, true, '/resolution/1179x2556/ must preserve original order');
      assert.equal(rule.pinnedSlugs, undefined, '/resolution/1179x2556/ must not pin any slugs');
    } else {
      assert.notEqual(rule.preserveOrder, true, `${route} should customize gallery order`);
      assert.ok((rule.pinnedSlugs?.length ?? 0) >= 3, `${route} must pin at least 3 wallpapers`);
      for (const slug of rule.pinnedSlugs ?? []) {
        assert.ok(!allPinnedSlugs.has(slug), `Pinned slug ${slug} duplicated across PS-10 pages`);
        allPinnedSlugs.add(slug);
        assert.ok(WP_MAP.has(slug), `Pinned slug ${slug} on ${route} must be an active browse wallpaper`);
        assert.ok(!RETIRED.has(slug), `Pinned slug ${slug} on ${route} must not be retired`);
      }
    }

    for (const block of guide.blocks) {
      if (block.type === 'picks' || block.type === 'inlinePicksParagraph') {
        const list = block.type === 'picks' ? block.items : block.picks;
        for (const item of list) {
          allGuideSlugs.push(item.slug);
          assert.ok(WP_MAP.has(item.slug), `Recommended slug ${item.slug} on ${route} must be active and non-motivation`);
          assert.ok(!RETIRED.has(item.slug), `Recommended slug ${item.slug} on ${route} must not be retired`);
        }
      }
    }
  }

  for (const oldSlug of REPLACED_OUT_SLUGS) {
    assert.ok(!allGuideSlugs.includes(oldSlug), `Replaced-out 1:1 slug must not appear in PS-10 guides: ${oldSlug}`);
    assert.ok(!allPinnedSlugs.has(oldSlug), `Replaced-out 1:1 slug must not appear in PS-10 pins: ${oldSlug}`);
  }
  for (const newSlug of REPLACED_IN_SLUGS) {
    assert.ok(allGuideSlugs.includes(newSlug), `1:1 replacement slug missing from PS-10 guides: ${newSlug}`);
    assert.ok(allPinnedSlugs.has(newSlug), `1:1 replacement slug missing from PS-10 pins: ${newSlug}`);
  }
});

test('resolvePs10Blocks automatically omits retired wallpaper links and descriptions', () => {
  const green = getPs10Guide('/color/green/');
  const withdrawn = new Set(['kyoto-emerald-moss-basalt-garden-step-4k']);
  const filteredGreen = resolvePs10Blocks(green.blocks, withdrawn);
  const picksBlock = filteredGreen.find((b) => b.type === 'picks');
  assert.ok(picksBlock && picksBlock.type === 'picks');
  assert.equal(picksBlock.items.length, 4);
  assert.ok(!picksBlock.items.some((i) => i.slug === 'kyoto-emerald-moss-basalt-garden-step-4k'));

  const dual = getPs10Guide('/resolution/3840x1080/');
  const filteredDualOne = resolvePs10Blocks(dual.blocks, new Set(['arctic-tundra-aurora-night-ultrawide']));
  const inlineOne = filteredDualOne.find((b) => b.type === 'inlinePicksParagraph');
  assert.ok(inlineOne && inlineOne.type === 'inlinePicksParagraph');
  assert.equal(inlineOne.picks.length, 1);
  assert.equal(inlineOne.picks[0].slug, 'brutalist-concrete-monolith-fog-ultrawide');

  const filteredDualNone = resolvePs10Blocks(
    dual.blocks,
    new Set(['arctic-tundra-aurora-night-ultrawide', 'brutalist-concrete-monolith-fog-ultrawide']),
  );
  const inlineNone = filteredDualNone.find((b) => b.type === 'inlinePicksParagraph');
  assert.ok(inlineNone && inlineNone.type === 'inlinePicksParagraph');
  assert.equal(inlineNone.picks.length, 0);
});

test('applyPs10GalleryOrder pins picks, demotes panoramas on /mac/, skips retired slugs, and leaves /resolution/1179x2556/ untouched', () => {
  const sample = [
    {
      id: 'pano-32x9',
      data: { width: 5120, height: 1440, orientation: 'landscape', category: 'nature', tags: ['32:9'], downloads: [] },
    },
    {
      id: 'pano-21x9',
      data: { width: 3840, height: 1600, orientation: 'landscape', category: 'nature', tags: ['21:9'], downloads: [] },
    },
    {
      id: 'regular-4k-a',
      data: { width: 3840, height: 2160, orientation: 'landscape', category: 'minimal', tags: ['calm'], downloads: [] },
    },
    {
      id: 'still-misty-lake-lone-tree-right-focus-4k',
      data: { width: 3840, height: 2160, orientation: 'landscape', category: 'minimal', tags: ['calm'], downloads: [] },
    },
    {
      id: 'muted-peach-sand-dunes-calm-focus-desktop',
      data: { width: 3840, height: 2160, orientation: 'landscape', category: 'minimal', tags: ['calm'], downloads: [] },
    },
  ];

  const macOrdered = applyPs10GalleryOrder('/mac/', sample, new Set(['muted-peach-sand-dunes-calm-focus-desktop']));
  assert.equal(macOrdered[0].id, 'still-misty-lake-lone-tree-right-focus-4k');
  assert.equal(macOrdered[1].id, 'regular-4k-a');
  assert.equal(macOrdered[2].id, 'muted-peach-sand-dunes-calm-focus-desktop');
  assert.deepEqual(
    macOrdered.slice(-2).map((w) => w.id),
    ['pano-32x9', 'pano-21x9'],
    'Panoramas >= 2.0 aspect ratio must be demoted behind standard 16:9 items on /mac/',
  );

  const phoneInput = [sample[0], sample[2], sample[1]];
  const phone1179 = applyPs10GalleryOrder('/resolution/1179x2556/', phoneInput);
  assert.deepEqual(
    phone1179.map((w) => w.id),
    phoneInput.map((w) => w.id),
    '/resolution/1179x2556/ order must remain 100% unchanged',
  );
});

test('PS-08 copy is preserved alongside PS-10 intro, H1, and FAQ updates', () => {
  const macAstro = fs.readFileSync(path.join(ROOT, 'src', 'pages', 'mac.astro'), 'utf8');
  assert.ok(
    macAstro.includes('widescreen 4K backgrounds for MacBook, iMac 4.5K, and Apple Studio Display.'),
    '/mac/ must keep the PS-08 intro claim fix',
  );
  assert.ok(!macAstro.includes('engineered for Liquid Retina XDR'), '/mac/ must not reintroduce XDR claim');

  const seoHubs = fs.readFileSync(path.join(ROOT, 'src', 'lib', 'seo-hubs.ts'), 'utf8');
  assert.ok(seoHubs.includes("h1: 'Samsung Galaxy Tab Wallpapers (Tab S9 to S12, 16:10)'"));
  assert.ok(seoHubs.includes("resolutionBadge: 'Up to 2960×1848 · 16:10'"));
  assert.ok(seoHubs.includes("countSuffix: 'Galaxy Tab picks'"));
  assert.ok(
    seoHubs.includes(
      'The Galaxy Tab S9 is 2560x1600, the S9+ and S10+ are 2800x1752, and the S9 Ultra and S10 Ultra are 2960x1848. The Tab S9 FE is smaller, at 2304x1440.',
    ),
    '/devices/samsung-tablet/ must keep PS-08 FAQ answer #1 unchanged',
  );
  assert.ok(
    seoHubs.includes(
      'It depends on the model. The Tab S9, S9+, S10+, S11, S12+, and all Ultra models since the S9 have AMOLED screens',
    ),
    '/devices/samsung-tablet/ must update FAQ answer #2 for LCD FE/Lite models',
  );
  assert.ok(seoHubs.includes("seoTitle: 'Free Samsung Tablet Wallpapers: Galaxy Tab 4K & OLED'"));

  const resolutions = fs.readFileSync(path.join(ROOT, 'src', 'lib', 'resolutions.ts'), 'utf8');
  assert.ok(
    resolutions.includes(
      'Two close sizes work with the same files: 1080×2340 on the Galaxy S22 to S26 and recent Galaxy A phones, and 1080×2424 on the Pixel 9, 10 and 11.',
    ),
  );
  assert.ok(resolutions.includes("devices: '16:10 laptops and tablets held sideways'"));
  assert.ok(
    resolutions.includes('Download the QHD size for an exact match, or the 4K file if the same wallpaper also goes on a 4K screen.'),
  );
  assert.ok(!resolutions.includes('Night scenes and space come first.'));
});

test('Built dist/ renders all 10 PS-10 pages cleanly with unique pins, /mac/ panorama demotion, 1179x2556 exact order, and 0 motivation leaks', (t) => {
  if (!fs.existsSync(path.join(DIST, 'index.html'))) {
    t.skip('dist/ not built yet');
    return;
  }

  // Global Base CSS must stay under 38.0 KB and must not absorb PS-10 styles.
  const astroDir = path.join(DIST, '_astro');
  const baseCssFile = fs.readdirSync(astroDir).find((f) => f.startsWith('Base.') && f.endsWith('.css'));
  assert.ok(baseCssFile, 'Expected Base.*.css in dist/_astro');
  const baseCss = fs.readFileSync(path.join(astroDir, baseCssFile), 'utf8');
  assert.ok(Buffer.byteLength(baseCss, 'utf8') <= 38 * 1024, 'Global Base CSS exceeds 38.0 KB budget');
  assert.ok(!baseCss.includes('ps10-guide'), 'PS-10 styles must stay out of global Base CSS');

  const top24ByRoute = new Map();

  for (const route of PS10_PATHS) {
    const htmlPath = path.join(DIST, route.slice(1), 'index.html');
    assert.ok(fs.existsSync(htmlPath), `Missing built HTML for ${route}`);
    const html = fs.readFileSync(htmlPath, 'utf8');
    const guide = PS10_GUIDES[route];

    assert.ok(html.includes(`data-ps10-guide="${route}"`), `${route} missing Ps10HubGuide section`);
    assert.ok(decodeHtml(html).includes(guide.heading), `${route} missing expected guide H2: ${guide.heading}`);

    // Verify table wrapper & th scope="col" on pages that include comparison tables.
    if (PAGES_WITH_TABLES.has(route)) {
      assert.match(html, /class="ps10-table-wrap"\s+role="region"\s+aria-label="[^"]+"\s+tabindex="0"/);
      assert.match(html, /<table class="ps10-table">/);
      const tableHtml = html.match(/<table class="ps10-table">[\s\S]*?<\/table>/i)?.[0] ?? '';
      const ths = [...tableHtml.matchAll(/<th\b([^>]*)>/gi)];
      assert.ok(ths.length >= 2, `${route} table missing <th> headers`);
      for (const th of ths) {
        assert.match(th[1], /\bscope="col"/i, `${route} table <th> missing scope="col"`);
      }
    }

    // Verify every link inside the PS-10 guide exists in dist/ and never points to a retired wallpaper or /motivation/.
    const guideSection = html.match(/<section[^>]*data-ps10-guide="[^"]+"[\s\S]*?<\/section>/i)?.[0] ?? '';
    assert.ok(guideSection.length > 0, `${route} failed to extract ps10-guide section`);
    for (const m of guideSection.matchAll(/href="(\/[^"#?]*)"/gi)) {
      const href = m[1];
      assert.ok(!href.startsWith('/motivation/'), `${route} guide must not link to /motivation/: ${href}`);
      const targetFile = path.join(DIST, href.slice(1), 'index.html');
      assert.ok(fs.existsSync(targetFile), `${route} guide has broken internal link: ${href}`);
      const wpMatch = href.match(/^\/wallpaper\/([^/]+)\/$/);
      if (wpMatch) {
        assert.ok(!RETIRED.has(wpMatch[1]), `${route} guide links to retired wallpaper: ${wpMatch[1]}`);
        assert.ok(WP_MAP.has(wpMatch[1]), `${route} guide links to non-browse wallpaper: ${wpMatch[1]}`);
      }
    }

    // Verify gallery cards: 0 retired, 0 motivation, pinned order on 9 pages.
    const cardSlugs = extractGallerySlugs(html);
    assert.ok(cardSlugs.length >= 12, `${route} rendered too few cards (${cardSlugs.length})`);
    for (const slug of cardSlugs) {
      assert.ok(!RETIRED.has(slug), `${route} gallery contains retired wallpaper: ${slug}`);
      assert.ok(WP_MAP.has(slug), `${route} gallery leaked motivation/non-browse wallpaper: ${slug}`);
    }
    top24ByRoute.set(route, cardSlugs.slice(0, 24));

    const rule = PS10_GALLERY_ORDER[route];
    if (rule.pinnedSlugs) {
      assert.deepEqual(
        cardSlugs.slice(0, rule.pinnedSlugs.length),
        [...rule.pinnedSlugs],
        `${route} gallery must lead with its pinned PS-10 picks`,
      );
    }
  }

  // /mac/: zero 21:9, 32:9, or 48:9 panoramas in the first 48 rendered cards.
  const macHtml = fs.readFileSync(path.join(DIST, 'mac', 'index.html'), 'utf8');
  const macCards = extractGallerySlugs(macHtml);
  assert.ok(macCards.length >= 48);
  for (const slug of macCards.slice(0, 48)) {
    const wp = WP_MAP.get(slug);
    assert.ok(wp, `/mac/ unknown slug: ${slug}`);
    const ratio = wp.data.width / wp.data.height;
    assert.ok(ratio < 2.0, `/mac/ top 48 must not contain 21:9/32:9 panorama: ${slug} (${wp.data.width}x${wp.data.height})`);
  }

  // /devices/samsung-tablet/: H1, PS-08 FAQ #1, and updated FAQ #2 match in both HTML and FAQPage JSON-LD.
  const tabHtml = fs.readFileSync(path.join(DIST, 'devices', 'samsung-tablet', 'index.html'), 'utf8');
  assert.ok(tabHtml.includes('<h1>Samsung Galaxy Tab Wallpapers (Tab S9 to S12, 16:10)</h1>'));
  assert.ok(tabHtml.includes('<title>Free Samsung Tablet Wallpapers: Galaxy Tab 4K &amp; OLED</title>'));
  const tabLds = [...tabHtml.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi)].map((m) =>
    JSON.parse(m[1]),
  );
  const faqLd = tabLds.find((x) => x['@type'] === 'FAQPage');
  assert.ok(faqLd, '/devices/samsung-tablet/ missing FAQPage JSON-LD');
  assert.match(faqLd.mainEntity[0].acceptedAnswer.text, /The Tab S9 FE is smaller, at 2304x1440/);
  assert.match(faqLd.mainEntity[1].acceptedAnswer.text, /It depends on the model\./);
  assert.ok(decodeHtml(tabHtml).includes(faqLd.mainEntity[1].acceptedAnswer.text), 'FAQ #2 HTML must match FAQPage JSON-LD');

  // /resolution/1179x2556/: HARD EXCEPTION — exact same 48-card order as pure matchResolution (no PS-10 reorder).
  const browseAll = loadBrowseWallpapers();
  const target1179 = 1179 / 2556;
  const maxSize = (w) => {
    let width = w.data.width;
    let height = w.data.height;
    for (const d of w.data.downloads) {
      if (d.width * d.height > width * height) {
        width = d.width;
        height = d.height;
      }
    }
    return { width, height };
  };
  const big1179 = (w) => {
    const s = maxSize(w);
    return s.width >= 1179 && s.height >= 2556;
  };
  const fits1179 = browseAll.filter((w) => Math.abs(w.data.width / w.data.height / target1179 - 1) <= 0.16);
  const expected1179 = curateOrderPure(fits1179, { codeArt: CODE_ART, queued: QUEUED })
    .sort((a, b) => Number(big1179(b)) - Number(big1179(a)))
    .slice(0, 48)
    .map((w) => w.id);
  const html1179 = fs.readFileSync(path.join(DIST, 'resolution', '1179x2556', 'index.html'), 'utf8');
  const actual1179 = extractGallerySlugs(html1179).slice(0, 48);
  assert.deepEqual(
    actual1179,
    expected1179,
    '/resolution/1179x2556/ gallery order must remain 100% identical to pre-PS-10 order',
  );
  assert.ok(html1179.includes('<title>Free 1179x2556 Wallpapers: iPhone 15 &amp; 16 Dynamic OLED</title>'));

  // Verify sibling hubs do not share identical top-24 sequences.
  const desktopPeers = ['/resolution/3840x2160/', '/resolution/2560x1440/', '/resolution/2560x1600/', '/mac/', '/devices/samsung-tablet/'];
  for (let i = 0; i < desktopPeers.length; i++) {
    for (let j = i + 1; j < desktopPeers.length; j++) {
      const a = top24ByRoute.get(desktopPeers[i]);
      const b = top24ByRoute.get(desktopPeers[j]);
      assert.notDeepEqual(a, b, `${desktopPeers[i]} and ${desktopPeers[j]} must not open with identical top 24`);
    }
  }
  assert.notDeepEqual(
    top24ByRoute.get('/resolution/1080x2400/'),
    top24ByRoute.get('/resolution/1179x2556/'),
    '/resolution/1080x2400/ and /resolution/1179x2556/ must not open with identical top 24',
  );
});
