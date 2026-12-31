import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  allocatePs10DesktopPeers,
  applyPs10GalleryOrder,
  getPs10Guide,
  PS10_DEMOTED_SLUGS,
  PS10_DESKTOP_PEER_PATHS,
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

const BROWSE_ALL = loadBrowseWallpapers();
const WP_MAP = new Map(BROWSE_ALL.map((w) => [w.id, w]));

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

const FAQ_ONLY_ULTRAWIDE_SLUGS = [
  'arctic-tundra-aurora-night-ultrawide',
  'brutalist-concrete-monolith-fog-ultrawide',
];

const PAGES_WITH_2COL_TABLES = new Set([
  '/color/green/',
  '/resolution/1080x2400/',
  '/resolution/3840x2160/',
  '/devices/samsung-tablet/',
  '/resolution/2560x1600/',
  '/resolution/2560x1440/',
]);

const PAGES_WITH_3COL_TABLES = new Set([
  '/mac/',
  '/resolution/3840x1080/',
]);

function extractGalleryCards(html) {
  const gridStart = html.indexOf('data-grid-wrapper');
  assert.ok(gridStart !== -1, 'Expected data-grid-wrapper in built HTML');
  const gridSlice = html.slice(gridStart);
  const cards = [];
  for (const m of gridSlice.matchAll(
    /<article\b[^>]*\bclass="card"[^>]*\bdata-rank="(\d+)"[\s\S]*?class="card-link"[^>]*href="\/wallpaper\/([^/]+)\/"/g,
  )) {
    cards.push({ rank: Number(m[1]), slug: m[2] });
  }
  return cards;
}

test('PS-10 config covers all 10 routes with strictly 32 verified pinnedSlugs, 2 FAQ-only 3840x1600 links, and 0 retired/motivation picks', () => {
  assert.equal(PS10_PATHS.length, 10);
  assert.equal(PS10_DEMOTED_SLUGS.size, 6);
  for (const slug of REPLACED_OUT_SLUGS) {
    assert.ok(PS10_DEMOTED_SLUGS.has(slug), `Missing demoted slug in PS10_DEMOTED_SLUGS: ${slug}`);
  }

  const allGuideSlugs = [];
  const allPinnedSlugs = new Set();

  for (const route of PS10_PATHS) {
    const guide = PS10_GUIDES[route];
    assert.ok(guide, `Missing guide config for ${route}`);
    assert.ok(guide.heading.length >= 10, `Guide heading too short for ${route}`);

    const rule = PS10_GALLERY_ORDER[route];
    assert.ok(rule, `Missing gallery order rule for ${route}`);

    if (route === '/resolution/1179x2556/') {
      assert.equal(guide.collapsible, false, '/resolution/1179x2556/ must render as plain visible section (not <details>)');
      assert.equal(rule.preserveOrder, true, '/resolution/1179x2556/ must preserve original order');
      assert.equal(rule.pinnedSlugs, undefined, '/resolution/1179x2556/ must not pin any slugs');
      assert.ok(!guide.blocks.some((b) => b.type === 'table'), '/resolution/1179x2556/ must not include a table');
    } else {
      assert.equal(guide.collapsible, true, `${route} must render inside collapsible <details class="ps10">`);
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

  assert.equal(allPinnedSlugs.size, 32, 'PS-10 must pin strictly the 32 verified 1:1 wallpapers from Astra');
  for (const uwSlug of FAQ_ONLY_ULTRAWIDE_SLUGS) {
    assert.ok(!allPinnedSlugs.has(uwSlug), `3840x1600 panorama must stay in FAQ only, never pinned: ${uwSlug}`);
    assert.ok(allGuideSlugs.includes(uwSlug), `3840x1600 panorama missing from /resolution/3840x1080/ FAQ: ${uwSlug}`);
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

test('applyPs10GalleryOrder demotes rejected slugs and >1.80 on /mac/, skips retired/motivation/dups, and keeps 1179x2556 untouched', () => {
  const mk = (id, width = 3840, height = 2160, category = 'minimal', tags = []) => ({
    id,
    data: { width, height, orientation: width >= height ? 'landscape' : 'portrait', category, tags, downloads: [] },
  });

  const sample = [
    mk('pano-32x9', 5120, 1440),
    mk('pano-185', 3700, 2000), // ratio 1.85 > 1.80
    mk('white-sailboat-deep-blue-sea-aerial-wake-4k', 3840, 2160), // rejected draft pick
    mk('motivation-leak', 3840, 2160, 'motivation', ['motivation']),
    mk('regular-4k-a', 3840, 2160),
    mk('regular-4k-a', 3840, 2160), // duplicate id
    mk('still-misty-lake-lone-tree-right-focus-4k', 3840, 2160),
    mk('handmade-washi-paper-maple-leaf-shadow-desktop', 3840, 2160),
  ];

  const macOrdered = applyPs10GalleryOrder('/mac/', sample, new Set(['handmade-washi-paper-maple-leaf-shadow-desktop']));
  assert.deepEqual(
    macOrdered.map((w) => w.id),
    [
      'still-misty-lake-lone-tree-right-focus-4k',
      'regular-4k-a',
      'pano-32x9',
      'pano-185',
      'white-sailboat-deep-blue-sea-aerial-wake-4k',
    ],
    '/mac/ must pin verified picks, strip retired/motivation/dups, and demote >1.80 and rejected picks behind regular items',
  );

  const phoneInput = [sample[0], sample[4], sample[2]];
  const phone1179 = applyPs10GalleryOrder('/resolution/1179x2556/', phoneInput);
  assert.deepEqual(
    phone1179.map((w) => w.id),
    phoneInput.map((w) => w.id),
    '/resolution/1179x2556/ order must remain 100% unchanged',
  );
});

test('allocatePs10DesktopPeers keeps top-12 and top-24 disjoint across 4K, QHD, 16:10, and Mac without dropping catalog items', () => {
  const mk = (id, width = 3840, height = 2160) => ({
    id,
    data: { width, height, orientation: 'landscape', category: 'nature', tags: [], downloads: [] },
  });
  const shared = [];
  for (const route of PS10_DESKTOP_PEER_PATHS) {
    for (const slug of PS10_GALLERY_ORDER[route].pinnedSlugs ?? []) {
      shared.push(mk(slug));
    }
  }
  for (let i = 0; i < 120; i++) shared.push(mk(`shared-photo-${i}`));
  shared.push(mk('mechanical-chronograph-gear-train-oled-4k'));
  const macPool = [...shared, mk('wide-banner-21x9', 3840, 1600)];

  const allocated = allocatePs10DesktopPeers({
    '/resolution/3840x2160/': shared,
    '/resolution/2560x1440/': shared,
    '/resolution/2560x1600/': shared,
    '/mac/': macPool,
  });

  const seenTop12 = new Set();
  const seenTop24 = new Set();
  for (const route of PS10_DESKTOP_PEER_PATHS) {
    const expectedLen = route === '/mac/' ? macPool.length : shared.length;
    assert.equal(allocated[route].length, expectedLen, `${route} must keep every catalog item`);
    const pins = PS10_GALLERY_ORDER[route].pinnedSlugs ?? [];
    assert.deepEqual(
      allocated[route].slice(0, pins.length).map((w) => w.id),
      [...pins],
      `${route} must lead with its pinnedSlugs`,
    );
    for (const w of allocated[route].slice(0, 12)) {
      assert.ok(!seenTop12.has(w.id), `Top-12 collision across desktop peers: ${w.id} on ${route}`);
      seenTop12.add(w.id);
    }
    for (const w of allocated[route].slice(0, 24)) {
      assert.ok(!seenTop24.has(w.id), `Top-24 collision across desktop peers: ${w.id} on ${route}`);
      seenTop24.add(w.id);
      assert.ok(!PS10_DEMOTED_SLUGS.has(w.id), `Rejected pick leaked into top 24 on ${route}: ${w.id}`);
    }
  }
  assert.equal(seenTop12.size, 48, '4 desktop peer hubs must show 48 unique cards across their top 12');
  assert.equal(seenTop24.size, 96, '4 desktop peer hubs must show 96 unique cards across their top 24');
  assert.ok(
    !allocated['/mac/'].slice(0, 24).some((w) => w.id === 'wide-banner-21x9'),
    '/mac/ must demote >1.80 aspect ratios behind position 24',
  );
  assert.ok(
    allocated['/mac/'].some((w) => w.id === 'wide-banner-21x9'),
    '/mac/ must keep demoted panoramas in the catalog',
  );
});

test('PS-08 copy is preserved and PS-10 CSS lives locally in Ps10HubGuide.astro (no external ps10-hub.css)', () => {
  assert.ok(
    !fs.existsSync(path.join(ROOT, 'src', 'styles', 'ps10-hub.css')),
    'PS-10 CSS must live locally in Ps10HubGuide.astro, not as a separate ps10-hub.css file',
  );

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

test('Built dist/ matches Astra layout, table rules, 32 pins, 4-peer de-duplication, /mac/ <=1.80, and 1179x2556 full-ID identity', (t) => {
  if (!fs.existsSync(path.join(DIST, 'index.html'))) {
    t.skip('dist/ not built yet');
    return;
  }

  // Global Base CSS must stay <= 38.0 KB and must not absorb PS-10 styles.
  const astroDir = path.join(DIST, '_astro');
  const baseCssFile = fs.readdirSync(astroDir).find((f) => f.startsWith('Base.') && f.endsWith('.css'));
  assert.ok(baseCssFile, 'Expected Base.*.css in dist/_astro');
  const baseCss = fs.readFileSync(path.join(astroDir, baseCssFile), 'utf8');
  assert.ok(Buffer.byteLength(baseCss, 'utf8') <= 38 * 1024, 'Global Base CSS exceeds 38.0 KB budget');
  assert.ok(!baseCss.includes('.ps10'), 'PS-10 styles must stay out of global Base CSS');

  const top12ByRoute = new Map();
  const top24ByRoute = new Map();

  for (const route of PS10_PATHS) {
    const htmlPath = path.join(DIST, route.slice(1), 'index.html');
    assert.ok(fs.existsSync(htmlPath), `Missing built HTML for ${route}`);
    const html = fs.readFileSync(htmlPath, 'utf8');
    const guide = PS10_GUIDES[route];

    const decodedHtml = html.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');
    assert.ok(html.includes(`data-ps10-guide="${route}"`), `${route} missing Ps10HubGuide block`);
    assert.ok(decodedHtml.includes(guide.heading), `${route} missing expected guide H2: ${guide.heading}`);

    let guideMarkup = '';
    if (route === '/resolution/1179x2556/') {
      const m = html.match(/<section[^>]*class="[^"]*\bps10\b[^"]*"[^>]*data-ps10-guide="\/resolution\/1179x2556\/"[\s\S]*?<\/section>/i);
      assert.ok(m, '/resolution/1179x2556/ must render a plain always-visible <section class="ps10">');
      guideMarkup = m[0];
      assert.ok(!/<details\b/i.test(guideMarkup), '/resolution/1179x2556/ must not wrap guide in <details>');
      assert.ok(!/<table\b/i.test(guideMarkup), '/resolution/1179x2556/ must not include a table');
      for (const sizeHref of ['/resolution/1170x2532/', '/resolution/1206x2622/', '/resolution/1290x2796/', '/resolution/1320x2868/']) {
        assert.ok(guideMarkup.includes(`href="${sizeHref}"`), `/resolution/1179x2556/ missing §7 link ${sizeHref}`);
      }
    } else {
      const m = html.match(
        new RegExp(`<details[^>]*class="[^"]*\\bps10\\b[^"]*"[^>]*data-ps10-guide="${route.replace(/\//g, '\\/')}"[\\s\\S]*?<\\/details>`, 'i'),
      );
      assert.ok(m, `${route} must render inside native <details class="ps10">`);
      guideMarkup = m[0];
      const openTag = guideMarkup.match(/^<details\b[^>]*>/i)?.[0] ?? '';
      assert.ok(!/\bopen\b/i.test(openTag), `${route} <details class="ps10"> must be closed by default`);
      assert.match(guideMarkup, /<summary[^>]*>\s*<h2\b[^>]*>[\s\S]*?<\/h2>\s*<\/summary>/i, `${route} must have <summary><h2>...</h2></summary>`);
    }

    // Guide block must sit before the gallery (never splitting gallery cards).
    const guideIdx = html.indexOf(`data-ps10-guide="${route}"`);
    const gridIdx = html.indexOf('data-grid-wrapper');
    assert.ok(guideIdx > 0 && gridIdx > guideIdx, `${route} guide must precede filters and gallery`);

    // Verify table rules: 2-col without .ps10-scroll, 3-col inside .ps10-scroll with caption + tabindex="0" + th scope=col/row.
    if (PAGES_WITH_2COL_TABLES.has(route)) {
      assert.ok(!guideMarkup.includes('ps10-scroll'), `${route} 2-col table must not use .ps10-scroll`);
      const tableMatch = guideMarkup.match(/<table\b[^>]*>[\s\S]*?<\/table>/i);
      assert.ok(tableMatch, `${route} missing 2-col <table>`);
      const tableHtml = tableMatch[0];
      assert.ok(!/\bclass="[^"]*\bwide\b/i.test(tableHtml), `${route} 2-col table must not use .wide`);
      assert.match(tableHtml, /<caption\b[^>]*id="[^"]+"[^>]*>[\s\S]*?<\/caption>/i, `${route} table missing <caption>`);
      assert.match(tableHtml, /<colgroup\b[^>]*>[\s\S]*?<\/colgroup>/i, `${route} table missing <colgroup>`);
      const theadHtml = tableHtml.match(/<thead\b[^>]*>[\s\S]*?<\/thead>/i)?.[0] ?? '';
      const tbodyHtml = tableHtml.match(/<tbody\b[^>]*>[\s\S]*?<\/tbody>/i)?.[0] ?? '';
      const colThs = [...theadHtml.matchAll(/<th\b([^>]*)>/gi)];
      assert.equal(colThs.length, 2, `${route} 2-col table must have 2 <th scope="col">`);
      for (const th of colThs) assert.match(th[1], /\bscope="col"/i);
      const rowThs = [...tbodyHtml.matchAll(/<th\b([^>]*)>/gi)];
      assert.ok(rowThs.length >= 3, `${route} 2-col table must have <th scope="row"> per body row`);
      for (const th of rowThs) assert.match(th[1], /\bscope="row"/i);
    }

    if (PAGES_WITH_3COL_TABLES.has(route)) {
      assert.match(
        guideMarkup,
        /<div[^>]*class="[^"]*\bps10-scroll\b[^"]*"[^>]*role="region"[^>]*aria-labelledby="([^"]+)"[^>]*tabindex="0"/i,
        `${route} 3-col table must be wrapped in .ps10-scroll with role="region", aria-labelledby, and tabindex="0"`,
      );
      const tableMatch = guideMarkup.match(/<table\b[^>]*class="[^"]*\bwide\b[^"]*"[^>]*>[\s\S]*?<\/table>/i);
      assert.ok(tableMatch, `${route} 3-col table must have class="wide"`);
      const tableHtml = tableMatch[0];
      assert.match(tableHtml, /<caption\b[^>]*id="[^"]+"[^>]*>[\s\S]*?<\/caption>/i, `${route} 3-col table missing <caption>`);
      assert.match(tableHtml, /<colgroup\b[^>]*>[\s\S]*?<\/colgroup>/i, `${route} 3-col table missing <colgroup>`);
      const theadHtml = tableHtml.match(/<thead\b[^>]*>[\s\S]*?<\/thead>/i)?.[0] ?? '';
      const tbodyHtml = tableHtml.match(/<tbody\b[^>]*>[\s\S]*?<\/tbody>/i)?.[0] ?? '';
      const colThs = [...theadHtml.matchAll(/<th\b([^>]*)>/gi)];
      assert.equal(colThs.length, 3, `${route} 3-col table must have 3 <th scope="col">`);
      for (const th of colThs) assert.match(th[1], /\bscope="col"/i);
      const rowThs = [...tbodyHtml.matchAll(/<th\b([^>]*)>/gi)];
      assert.ok(rowThs.length >= 3, `${route} 3-col table must have <th scope="row"> per body row`);
      for (const th of rowThs) assert.match(th[1], /\bscope="row"/i);
      assert.ok(guideMarkup.includes('Scroll for more'), `${route} 3-col table missing conditional scroll hint`);
    }

    if (route === '/color/green/') {
      assert.ok(guideMarkup.includes('ps10-pair'), '/color/green/ should pair 2-col table with immediately following picks list');
    }

    // Verify every link inside the PS-10 block exists in dist/ and never points to retired or /motivation/.
    for (const m of guideMarkup.matchAll(/href="(\/[^"#?]*)"/gi)) {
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

    // Verify gallery cards: sequential data-rank 0..N-1 (so Grid preserves order on reload/reset/Newest),
    // 0 retired, 0 motivation, pinned order on 9 pages, 0 rejected picks in top 24.
    const cards = extractGalleryCards(html);
    const cardSlugs = cards.map((c) => c.slug);
    assert.ok(cardSlugs.length >= 12, `${route} rendered too few cards (${cardSlugs.length})`);
    for (let i = 0; i < cards.length; i++) {
      assert.equal(cards[i].rank, i, `${route} card #${i} must carry sequential data-rank="${i}"`);
      assert.ok(!RETIRED.has(cards[i].slug), `${route} gallery contains retired wallpaper: ${cards[i].slug}`);
      assert.ok(WP_MAP.has(cards[i].slug), `${route} gallery leaked motivation/non-browse wallpaper: ${cards[i].slug}`);
    }

    top12ByRoute.set(route, cardSlugs.slice(0, 12));
    top24ByRoute.set(route, cardSlugs.slice(0, 24));

    const rule = PS10_GALLERY_ORDER[route];
    if (rule.pinnedSlugs) {
      assert.deepEqual(
        cardSlugs.slice(0, rule.pinnedSlugs.length),
        [...rule.pinnedSlugs],
        `${route} gallery must lead with Astra's exact pinnedSlugs`,
      );
      for (const slug of cardSlugs.slice(0, 24)) {
        assert.ok(!PS10_DEMOTED_SLUGS.has(slug), `${route} top 24 must not contain rejected draft pick: ${slug}`);
      }
    }
  }

  // /mac/: zero aspect ratios > 1.80 in the first 48 rendered cards.
  const macHtml = fs.readFileSync(path.join(DIST, 'mac', 'index.html'), 'utf8');
  const macCards = extractGalleryCards(macHtml).map((c) => c.slug);
  assert.equal(macCards.length, 48, '/mac/ must pass 48 pre-ranked SSR cards');
  for (const slug of macCards) {
    const wp = WP_MAP.get(slug);
    assert.ok(wp, `/mac/ unknown slug: ${slug}`);
    const ratio = wp.data.width / wp.data.height;
    assert.ok(ratio <= 1.8, `/mac/ top 48 must not contain aspect ratio > 1.80: ${slug} (${wp.data.width}x${wp.data.height}, ratio ${ratio.toFixed(2)})`);
  }

  // /color/white/: first 12 cards are uniform standard landscape (<= 1.80).
  for (const slug of top12ByRoute.get('/color/white/')) {
    const wp = WP_MAP.get(slug);
    assert.ok(wp && wp.data.orientation === 'landscape' && wp.data.width / wp.data.height <= 1.8, `/color/white/ top 12 must keep uniform landscape <=1.80 format: ${slug}`);
  }

  // 4 desktop peer hubs (4K, QHD, 16:10, Mac): zero overlaps in top 12 (48/48 unique) and zero overlaps in top 24 (96/96 unique).
  const peerTop12 = new Set();
  const peerTop24 = new Set();
  for (const route of PS10_DESKTOP_PEER_PATHS) {
    for (const slug of top12ByRoute.get(route)) {
      assert.ok(!peerTop12.has(slug), `Desktop peer top-12 repeat: ${slug} on ${route}`);
      peerTop12.add(slug);
    }
    for (const slug of top24ByRoute.get(route)) {
      assert.ok(!peerTop24.has(slug), `Desktop peer top-24 repeat: ${slug} on ${route}`);
      peerTop24.add(slug);
    }
  }
  assert.equal(peerTop12.size, 48, '4 desktop peer hubs must have 48/48 unique cards in top 12');
  assert.equal(peerTop24.size, 96, '4 desktop peer hubs must have 96/96 unique cards in top 24');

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
  assert.ok(tabHtml.includes(faqLd.mainEntity[1].acceptedAnswer.text), 'FAQ #2 HTML must match FAQPage JSON-LD');

  // /resolution/1179x2556/: HARD EXCEPTION — exact 100% full-list ID identity before/after (plus SSR 48, title, description, intro).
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
  const fits1179 = BROWSE_ALL.filter((w) => Math.abs(w.data.width / w.data.height / target1179 - 1) <= 0.16);
  const expectedFull1179 = curateOrderPure(fits1179, { codeArt: CODE_ART, queued: QUEUED }).sort(
    (a, b) => Number(big1179(b)) - Number(big1179(a)),
  );
  const afterFull1179 = applyPs10GalleryOrder('/resolution/1179x2556/', expectedFull1179, RETIRED);
  assert.deepEqual(
    afterFull1179.map((w) => w.id),
    expectedFull1179.map((w) => w.id),
    `/resolution/1179x2556/ full ID list (${expectedFull1179.length} items) must remain 100% identical`,
  );

  const html1179 = fs.readFileSync(path.join(DIST, 'resolution', '1179x2556', 'index.html'), 'utf8');
  const actual1179Ssr = extractGalleryCards(html1179).map((c) => c.slug);
  assert.deepEqual(
    actual1179Ssr,
    expectedFull1179.slice(0, 48).map((w) => w.id),
    '/resolution/1179x2556/ built SSR 48 cards must match pre-PS-10 order 100%',
  );
  assert.ok(html1179.includes('<title>Free 1179x2556 Wallpapers: iPhone 15 &amp; 16 Dynamic OLED</title>'));
  assert.ok(
    html1179.includes(
      'content="Download free wallpapers for 1179x2556 OLED screens: iPhone 14 Pro, 15, 15 Pro, and 16. Clean space for the Dynamic Island and clock, no watermarks."',
    ),
  );
  assert.ok(
    html1179.includes(
      '1179×2556 is used by the iPhone 14 Pro, 15, 15 Pro and 16. The Dynamic Island sits at the top, so portrait wallpapers with open sky or soft gradients up there look cleanest on the lock screen.',
    ),
  );
});
