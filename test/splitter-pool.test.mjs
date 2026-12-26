import test from 'node:test';
import assert from 'node:assert/strict';
import {
  drawFromShuffleDeck,
  evaluateCandidateSharpness,
  filterSplitterPool,
  getSplitterFormatBadge,
  isSharpFitForSetup,
  resolveSplitterPool,
  shuffleList,
  stepInPool,
} from '../src/lib/splitter-pool.ts';
import { resolveSplitterPreset } from '../src/lib/tools-math.ts';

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
    slug: 'alpine-glacier-panorama-32x9',
    title: 'Alpine Glacier Panorama Dawn',
    category: 'nature',
    tags: ['32-9', 'mountains', 'snow'],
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
    slug: 'legacy-code-art-32x9',
    title: 'Legacy Procedural Stripes',
    category: 'abstract',
    tags: ['32-9'],
    orientation: 'landscape',
    width: 5120,
    height: 1440,
    code: true,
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

const setupFromPreset = (id) => {
  const p = resolveSplitterPreset(id);
  return {
    monitors: p.monitors.map((m, idx) => ({
      id: `m${idx + 1}`,
      label: m.label,
      width: m.width,
      height: m.height,
      diagonalIn: m.diagonalIn,
      offsetY: m.offsetY ?? 0,
    })),
    arrangement: p.arrangement,
    bezelGap: p.bezelGap ?? 40,
    usePhysicalScale: p.usePhysicalScale,
    align: 'center',
  };
};

test('filterSplitterPool excludes portrait, /motivation/, and code art, and sorts smartly by layout', () => {
  const wideHorizontal = filterSplitterPool(SAMPLE_ITEMS, { category: 'all', preferTall: false });
  assert.equal(wideHorizontal.length, 6);
  assert.equal(wideHorizontal.some((w) => w.orientation !== 'landscape'), false);
  assert.equal(wideHorizontal.some((w) => w.category === 'motivation'), false);
  assert.equal(wideHorizontal.some((w) => w.code), false);
  // Side-by-side: 32:9 first, then 21:9, then 4K 16:9
  assert.equal(wideHorizontal[0].slug, 'obsidian-basalt-dual-32x9');
  assert.equal(wideHorizontal[2].slug, 'patagonia-fjord-superyacht-21x9');
  assert.equal(wideHorizontal[3].slug, 'alpine-hypercar-st-moritz-4k');

  // Stacked / Vertical+Horizontal: 4K 16:9 first, then 21:9, then 32:9
  const wideTall = filterSplitterPool(SAMPLE_ITEMS, { category: 'all', preferTall: true });
  assert.equal(wideTall[0].slug, 'alpine-hypercar-st-moritz-4k');
  assert.equal(wideTall[3].slug, 'patagonia-fjord-superyacht-21x9');
  assert.equal(wideTall[4].slug, 'obsidian-basalt-dual-32x9');
});

test('100% Sharp Only on Dual 1440p returns exclusively native 5120x1440+ 32:9 Sharp 1:1 panoramas (zero 74% Good)', () => {
  const dual1440 = setupFromPreset('dual-1440p');
  const res = resolveSplitterPool(SAMPLE_ITEMS, { category: 'all', sharpOnly: true, setup: dual1440 });
  assert.equal(res.fallbackNotice, null);
  assert.deepEqual(
    res.items.map((w) => w.slug),
    ['obsidian-basalt-dual-32x9', 'alpine-glacier-panorama-32x9'],
  );
  for (const item of res.items) {
    const sh = evaluateCandidateSharpness(item, dual1440);
    assert.equal(sh.level, 'sharp', `${item.slug} must be Sharp 1:1 on Dual 1440p`);
  }
  // 16:9 4K and 21:9 must NOT pass 100% Sharp Only on Dual 1440p
  assert.equal(isSharpFitForSetup({ width: 3840, height: 2160 }, dual1440), false);
  assert.equal(isSharpFitForSetup({ width: 3840, height: 1600 }, dual1440), false);
});

test('100% Sharp Only on Dual 1080p includes both 32:9 and 21:9 Sharp 1:1 panoramas without narrow 16:9 crops', () => {
  const dual1080 = setupFromPreset('dual-1080p');
  const res = resolveSplitterPool(SAMPLE_ITEMS, { category: 'all', sharpOnly: true, setup: dual1080 });
  assert.equal(res.fallbackNotice, null);
  assert.deepEqual(
    res.items.map((w) => w.slug),
    ['obsidian-basalt-dual-32x9', 'alpine-glacier-panorama-32x9', 'patagonia-fjord-superyacht-21x9'],
  );
  for (const item of res.items) {
    assert.equal(evaluateCandidateSharpness(item, dual1080).level, 'sharp');
  }
});

test('Extreme setups (Dual 4K 7680px, Triple 1440p, Stacked 1440p) safely fall back instead of returning empty or soft 16:9 on wide', () => {
  const dual4k = setupFromPreset('dual-4k');
  const res4k = resolveSplitterPool(SAMPLE_ITEMS, { category: 'all', sharpOnly: true, setup: dual4k });
  assert.ok(res4k.fallbackNotice && res4k.fallbackNotice.includes('5120×1440'));
  assert.deepEqual(
    res4k.items.map((w) => w.slug),
    ['obsidian-basalt-dual-32x9', 'alpine-glacier-panorama-32x9'],
  );

  const stacked = setupFromPreset('stacked-dual-1440p');
  const resStacked = resolveSplitterPool(SAMPLE_ITEMS, { category: 'all', preferTall: true, sharpOnly: true, setup: stacked });
  assert.ok(resStacked.fallbackNotice && resStacked.fallbackNotice.includes('4K'));
  assert.equal(resStacked.items.length, 3);
  assert.equal(resStacked.items.every((w) => w.width >= 3840 && w.height >= 2160), true);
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

  const nextCycle = drawFromShuffleDeck(pool, current, queue, rng);
  assert.notEqual(nextCycle.slug, current);

  assert.equal(stepInPool(pool, 'a', 1), 'b');
  assert.equal(stepInPool(pool, 'a', -1), 'd');
  assert.equal(stepInPool(pool, 'd', 1), 'a');

  assert.deepEqual(shuffleList(pool, rng).sort(), [...pool].sort());
});

const MIXED_CATALOG = [
  ...SAMPLE_ITEMS,
  {
    slug: 'canyon-sunset-triple-48x9',
    title: 'Grand Canyon Sunset Triple 48:9',
    category: 'nature',
    tags: ['triple-monitor', '48-9', 'canyon'],
    orientation: 'landscape',
    width: 5760,
    height: 1080,
  },
];

test('PLP Triple + Size match + 32-9 broadens incompatible format filter to 4K without hiding resolution needs or showing soft files as native', () => {
  const plp = setupFromPreset('triple-plp');
  const res = resolveSplitterPool(MIXED_CATALOG, {
    category: '32-9',
    preferTall: true,
    sharpOnly: true,
    setup: plp,
  });

  assert.equal(res.items.length, 3, 'PLP Triple + Size match + 32-9 must return 4K fallback items instead of 0');
  assert.equal(
    res.items.every((w) => w.width >= 3840 && w.height >= 2160),
    true,
    'PLP Triple fallback must keep tall 4K candidates and never include soft 32:9/48:9 strips',
  );
  assert.equal(res.sharpCount, 0, 'enlarged 4K fallback items must never be counted as native 1:1 sharp');
  assert.equal(res.effectiveCategory, 'all');
  assert.ok(res.fallbackNotice, 'fallback notice must explain why 4K alternatives are shown');
  assert.match(res.fallbackNotice, /5216×2276/, 'notice must preserve required setup resolution');
  assert.match(res.fallbackNotice, /32:9/, 'notice must explain that 32:9 had no tall-enough match');
  assert.match(res.fallbackNotice, /4K/, 'notice must describe the shown 4K alternatives');
  assert.match(res.fallbackNotice, /no native|enlarged/i, 'notice must not present upscaled files as native');

  // If a tall 4K-height panorama exists (e.g. 11520x2160), category 32-9 matches directly without broadening.
  const withTriple4k = [
    ...MIXED_CATALOG,
    {
      slug: 'alpine-ridge-triple-4k-48x9',
      title: 'Alpine Ridge Triple 4K',
      category: 'nature',
      tags: ['triple-monitor', '48-9'],
      orientation: 'landscape',
      width: 11520,
      height: 2160,
    },
  ];
  const resTallPano = resolveSplitterPool(withTriple4k, {
    category: '32-9',
    preferTall: true,
    sharpOnly: true,
    setup: plp,
  });
  assert.deepEqual(resTallPano.items.map((w) => w.slug), ['alpine-ridge-triple-4k-48x9']);
  assert.equal(resTallPano.effectiveCategory, '32-9');
  assert.equal(resTallPano.sharpCount, 0);
  assert.ok(resTallPano.fallbackNotice && resTallPano.fallbackNotice.includes('5216×2276'));
});

test('resolveSplitterPool distinguishes genuine lack of matching files from incompatible format-filter exclusion', () => {
  const plp = setupFromPreset('triple-plp');
  const dual4k = setupFromPreset('dual-4k');
  const dual1440 = setupFromPreset('dual-1440p');
  const triple1080 = setupFromPreset('triple-1080p');

  // 1. Unmatched search query -> genuinely empty, no contradictory "Showing ..." banner
  const missingQuery = resolveSplitterPool(MIXED_CATALOG, {
    category: '32-9',
    query: 'nonexistent-dragon',
    preferTall: true,
    sharpOnly: true,
    setup: plp,
  });
  assert.deepEqual(missingQuery.items, []);
  assert.equal(missingQuery.sharpCount, 0);
  assert.equal(missingQuery.fallbackNotice, null);

  // 2. Query that matches only a soft 32:9 panorama on PLP Triple must not bypass the query or return soft files
  const softOnlyQuery = resolveSplitterPool(MIXED_CATALOG, {
    category: '32-9',
    query: 'glacier',
    preferTall: true,
    sharpOnly: true,
    setup: plp,
  });
  assert.deepEqual(softOnlyQuery.items, []);
  assert.equal(softOnlyQuery.sharpCount, 0);
  assert.equal(softOnlyQuery.fallbackNotice, null);

  // 3. Topic category with no matches in fallback pool -> genuinely empty, never drops topic filter
  const missingSpaceDual4k = resolveSplitterPool(SAMPLE_ITEMS, {
    category: 'space',
    sharpOnly: true,
    setup: dual4k,
  });
  assert.deepEqual(missingSpaceDual4k.items, []);
  assert.equal(missingSpaceDual4k.sharpCount, 0);
  assert.equal(missingSpaceDual4k.fallbackNotice, null);

  const no4kSpacePool = MIXED_CATALOG.filter((w) => w.slug !== 'nebula-dust-pillars-4k');
  const missingSpacePlp = resolveSplitterPool(no4kSpacePool, {
    category: 'space',
    preferTall: true,
    sharpOnly: true,
    setup: plp,
  });
  assert.deepEqual(missingSpacePlp.items, []);
  assert.equal(missingSpacePlp.sharpCount, 0);
  assert.equal(missingSpacePlp.fallbackNotice, null);

  // 4. Format category absent from the entire catalog (48-9 on SAMPLE_ITEMS) -> genuinely empty
  const absent48Plp = resolveSplitterPool(SAMPLE_ITEMS, {
    category: '48-9',
    preferTall: true,
    sharpOnly: true,
    setup: plp,
  });
  assert.deepEqual(absent48Plp.items, []);
  assert.equal(absent48Plp.sharpCount, 0);
  assert.equal(absent48Plp.fallbackNotice, null);

  const absent48Dual4k = resolveSplitterPool(SAMPLE_ITEMS, {
    category: '48-9',
    sharpOnly: true,
    setup: dual4k,
  });
  assert.deepEqual(absent48Dual4k.items, []);
  assert.equal(absent48Dual4k.sharpCount, 0);
  assert.equal(absent48Dual4k.fallbackNotice, null);

  // 5. Empty or HD-only catalog -> genuinely empty with null fallbackNotice
  const hdOnly = [
    { slug: 'small-hd', title: 'Small HD', category: 'nature', orientation: 'landscape', width: 1920, height: 1080 },
  ];
  for (const setup of [plp, dual4k, setupFromPreset('triple-1440p')]) {
    const resEmpty = resolveSplitterPool(hdOnly, { category: 'all', sharpOnly: true, setup });
    assert.deepEqual(resEmpty.items, []);
    assert.equal(resEmpty.sharpCount, 0);
    assert.equal(resEmpty.fallbackNotice, null);
  }

  // 6. Setups that DO have native 1:1 matches must keep empty tabs empty rather than sneaking enlarged files in
  const dual1440No48 = resolveSplitterPool(MIXED_CATALOG, {
    category: '48-9',
    sharpOnly: true,
    setup: dual1440,
  });
  assert.deepEqual(dual1440No48.items, [], '5760x1080 is enlarged 33% on Dual 1440p and must not appear as native');
  assert.equal(dual1440No48.sharpCount, 0);
  assert.equal(dual1440No48.fallbackNotice, null);

  const triple1080NoDark = resolveSplitterPool(MIXED_CATALOG, {
    category: 'dark',
    sharpOnly: true,
    setup: triple1080,
  });
  assert.deepEqual(triple1080NoDark.items, [], '5120x1440 dark is enlarged 13% on Triple 1080p and must not appear as native');
  assert.equal(triple1080NoDark.sharpCount, 0);
  assert.equal(triple1080NoDark.fallbackNotice, null);
});

test('resolveSplitterPool covers three screens, two screens, and mixed layouts with honest sharpness and resolution requirements', () => {
  // Three screens: Triple 1080p (native 48:9 exists)
  const triple1080 = setupFromPreset('triple-1080p');
  const t1080Sharp = resolveSplitterPool(MIXED_CATALOG, { category: '32-9', sharpOnly: true, setup: triple1080 });
  assert.deepEqual(t1080Sharp.items.map((w) => w.slug), ['canyon-sunset-triple-48x9']);
  assert.equal(t1080Sharp.sharpCount, 1);
  assert.equal(t1080Sharp.fallbackNotice, null);

  const t1080Unfiltered = resolveSplitterPool(MIXED_CATALOG, { category: '32-9', sharpOnly: false, setup: triple1080 });
  assert.equal(t1080Unfiltered.items.length, 3);
  assert.equal(t1080Unfiltered.sharpCount, 1, 'sharpCount must reflect real native 1:1 count even when Size match is off');

  // Three screens: Triple 1440p (no native 7680x1440)
  const triple1440 = setupFromPreset('triple-1440p');
  const t1440From4k = resolveSplitterPool(MIXED_CATALOG, { category: '4k', sharpOnly: true, setup: triple1440 });
  assert.equal(t1440From4k.items[0].slug, 'canyon-sunset-triple-48x9');
  assert.equal(t1440From4k.items.length, 3);
  assert.equal(t1440From4k.sharpCount, 0);
  assert.equal(t1440From4k.effectiveCategory, 'all');
  assert.match(t1440From4k.fallbackNotice || '', /7680×1440/);
  assert.match(t1440From4k.fallbackNotice || '', /4K Desktop/);

  const t1440Only48 = resolveSplitterPool(MIXED_CATALOG, { category: '48-9', sharpOnly: true, setup: triple1440 });
  assert.deepEqual(t1440Only48.items.map((w) => w.slug), ['canyon-sunset-triple-48x9']);
  assert.equal(t1440Only48.effectiveCategory, '48-9');
  assert.equal(t1440Only48.sharpCount, 0);
  assert.ok(t1440Only48.fallbackNotice && !t1440Only48.fallbackNotice.includes('5120×1440'));

  // Three screens: Triple 4K (all fallback items are soft)
  const triple4k = setupFromPreset('triple-4k');
  const t4k = resolveSplitterPool(MIXED_CATALOG, { category: 'all', sharpOnly: true, setup: triple4k });
  assert.equal(t4k.sharpCount, 0);
  assert.equal(t4k.items[0].slug, 'canyon-sunset-triple-48x9');
  assert.match(t4k.fallbackNotice || '', /11520×2160/);
  assert.match(t4k.fallbackNotice || '', /softer/i);

  // Two screens: Dual 4K with stale 4k category broadens to 5120x1440+ panoramas ranked by sharpness
  const dual4k = setupFromPreset('dual-4k');
  const d4kFrom4k = resolveSplitterPool(MIXED_CATALOG, { category: '4k', sharpOnly: true, setup: dual4k });
  assert.equal(d4kFrom4k.items[0].width, 5120, '5120x1440 (0.66) must rank ahead of 5760x1080 (0.50) on Dual 4K');
  assert.equal(d4kFrom4k.sharpCount, 0);
  assert.equal(d4kFrom4k.effectiveCategory, 'all');
  assert.match(d4kFrom4k.fallbackNotice || '', /7728×2160/);
  assert.match(d4kFrom4k.fallbackNotice || '', /softer/i);

  // Two screens: Stacked 1440p with stale 32-9 category broadens to tall 4K
  const stacked1440 = setupFromPreset('stacked-dual-1440p');
  const s1440From32 = resolveSplitterPool(MIXED_CATALOG, {
    category: '32-9',
    preferTall: true,
    sharpOnly: true,
    setup: stacked1440,
  });
  assert.equal(s1440From32.items.length, 3);
  assert.equal(s1440From32.items.every((w) => w.height >= 2160), true);
  assert.equal(s1440From32.sharpCount, 0);
  assert.equal(s1440From32.effectiveCategory, 'all');
  assert.match(s1440From32.fallbackNotice || '', /2560×2920/);

  // Mixed layout: 27" 1440p + 24" Vertical (with PPI: 3888x2276 -> fallback; without PPI: 3688x1920 -> native 4K)
  const vhPpi = setupFromPreset('vh-1440-1080');
  const vhFrom32 = resolveSplitterPool(MIXED_CATALOG, {
    category: '32-9',
    preferTall: true,
    sharpOnly: true,
    setup: vhPpi,
  });
  assert.equal(vhFrom32.items.length, 3);
  assert.equal(vhFrom32.items.every((w) => w.height >= 2160), true);
  assert.equal(vhFrom32.sharpCount, 0);
  assert.equal(vhFrom32.effectiveCategory, 'all');
  assert.match(vhFrom32.fallbackNotice || '', /3888×2276/);

  const vhNoPpi = { ...vhPpi, usePhysicalScale: false };
  const vhNoPpiAll = resolveSplitterPool(MIXED_CATALOG, { category: 'all', preferTall: true, sharpOnly: true, setup: vhNoPpi });
  assert.equal(vhNoPpiAll.items.length, 3);
  assert.equal(vhNoPpiAll.sharpCount, 3);
  assert.equal(vhNoPpiAll.fallbackNotice, null);
  const vhNoPpi32 = resolveSplitterPool(MIXED_CATALOG, { category: '32-9', preferTall: true, sharpOnly: true, setup: vhNoPpi });
  assert.deepEqual(vhNoPpi32.items, [], '32:9 5120x1440 is not native for 3688x1920 when native 4K exists');
  assert.equal(vhNoPpi32.sharpCount, 0);
  assert.equal(vhNoPpi32.fallbackNotice, null);

  // Mixed layout: 27" 1440p + 24" 1080p landscape (4880x1440 -> native 32:9 exists)
  const mixedDual = setupFromPreset('dual-1440p-1080p');
  const mixedDualRes = resolveSplitterPool(MIXED_CATALOG, { category: 'all', sharpOnly: true, setup: mixedDual });
  assert.deepEqual(
    mixedDualRes.items.map((w) => w.slug),
    ['obsidian-basalt-dual-32x9', 'alpine-glacier-panorama-32x9'],
  );
  assert.equal(mixedDualRes.sharpCount, 2);
  assert.equal(mixedDualRes.fallbackNotice, null);

  // Mixed layout: Stacked Monitor + Laptop (3323x2997 -> 4K reaches 0.72 good, enlarged)
  const stackedLaptop = setupFromPreset('stacked-laptop');
  const slRes = resolveSplitterPool(MIXED_CATALOG, { category: 'all', preferTall: true, sharpOnly: true, setup: stackedLaptop });
  assert.equal(slRes.items.length, 3);
  assert.equal(slRes.sharpCount, 0);
  assert.equal(evaluateCandidateSharpness(slRes.items[0], stackedLaptop).level, 'good');
  assert.match(slRes.fallbackNotice || '', /3323×2997/);
  assert.match(slRes.fallbackNotice || '', /enlarged/i);

  // Mixed layout: Stacked 4K + 1080p (3840x3288 -> even 4K is 0.66 soft, must flag softer)
  const stacked4kLaptop = {
    arrangement: 'stacked',
    bezelGap: 48,
    usePhysicalScale: false,
    align: 'center',
    monitors: [
      { id: 'm1', label: 'Top 4K', width: 3840, height: 2160, diagonalIn: 27 },
      { id: 'm2', label: 'Bottom HD', width: 1920, height: 1080, diagonalIn: 15.6 },
    ],
  };
  const s4kLapRes = resolveSplitterPool(MIXED_CATALOG, {
    category: '32-9',
    preferTall: true,
    sharpOnly: true,
    setup: stacked4kLaptop,
  });
  assert.equal(s4kLapRes.items.length, 3);
  assert.equal(s4kLapRes.sharpCount, 0);
  assert.equal(s4kLapRes.effectiveCategory, 'all');
  assert.equal(evaluateCandidateSharpness(s4kLapRes.items[0], stacked4kLaptop).level, 'soft');
  assert.match(s4kLapRes.fallbackNotice || '', /3840×3288/);
  assert.match(s4kLapRes.fallbackNotice || '', /softer/i);

  // Custom 2D stacked arrangement (two landscape monitors placed vertically via posX/posY)
  const custom2dStacked = {
    arrangement: 'horizontal',
    bezelGap: 40,
    usePhysicalScale: false,
    align: 'center',
    monitors: [
      { id: 'm1', label: 'Top', width: 2560, height: 1440, posX: 0, posY: 0 },
      { id: 'm2', label: 'Bottom', width: 2560, height: 1440, posX: 0, posY: 1480 },
    ],
  };
  const custom2dRes = resolveSplitterPool(MIXED_CATALOG, {
    category: '32-9',
    preferTall: true,
    sharpOnly: true,
    setup: custom2dStacked,
  });
  assert.equal(custom2dRes.items.length, 3);
  assert.equal(custom2dRes.items.every((w) => w.height >= 2160), true);
  assert.equal(custom2dRes.sharpCount, 0);
  assert.equal(custom2dRes.effectiveCategory, 'all');
  assert.match(custom2dRes.fallbackNotice || '', /2560×2920/);
});
