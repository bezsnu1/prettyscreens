import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  applyTasteSignal,
  buildFeedOrder,
  createDefaultFilterState,
  createEmptyTasteProfile,
  discoverUrl,
  readDiscoverParams,
  filterFeedItems,
  matchesMood,
  reRankForYouTail,
  sanitizeTasteProfile,
  SIGNAL_WEIGHTS,
} from '../src/lib/discover-engine.ts';
import { resolveDiscoverMode } from '../src/scripts/discovery-setup.ts';

test('Discover: Clear, next and reopening the address cannot revive a collection from either URL format', () => {
  const items = JSON.parse(fs.readFileSync('dist/discover-feed.json', 'utf8'));
  const collections = new Set(items.flatMap(item => item.collections ?? []));
  assert.ok(collections.size > 0);
  for (const collection of collections) {
    for (const separator of ['&', '#']) {
      const entry = new URL('https://example.test/discover/?qa=1&keep=ok' + separator + 'collection=' + collection);
      const selected = readDiscoverParams(entry).get('collection');
      assert.equal(selected, collection);
      const state = createDefaultFilterState();
      const active = discoverUrl(entry.href, { ...state, collection: selected }, 'portrait', 'first');
      assert.equal(readDiscoverParams(active).get('collection'), collection);
      const cleared = discoverUrl(active.href, state, 'portrait', 'second');
      const next = discoverUrl(cleared.href, state, 'portrait', 'third');
      assert.equal(next.search, '?qa=1&keep=ok');
      assert.deepEqual(Object.fromEntries(readDiscoverParams(new URL(next.href))), {
        qa: '1', keep: 'ok', w: 'third', orient: 'portrait',
      });
    }
  }
});

test('Discover: fragment wins, aliases and seeds are consumed, empty results drop w', () => {
  const url = new URL('https://example.test/discover/?qa=1&cat=dark&mood=space&orient=portrait&w=old&from=a&tag=x&color=red&collection=x#cat=nature&w=new&orient=landscape&from=b&tag=y&color=blue&collection=y&other=1');
  assert.deepEqual(Object.fromEntries(readDiscoverParams(url)), {
    qa: '1', mood: 'nature', orient: 'landscape', w: 'new', from: 'b', tag: 'y', color: 'blue', collection: 'y', other: '1',
  });
  assert.equal(readDiscoverParams(new URL('https://example.test/?cat=space')).get('mood'), 'space');
  assert.equal(readDiscoverParams(new URL('https://example.test/?cat=space#cat=dark&mood=all')).get('mood'), 'all');
  const filters = { ...createDefaultFilterState(), tag: 'light trail', color: 'black', mood: 'amoled' };
  const changed = discoverUrl(url.href, filters, 'landscape', 'third');
  assert.equal(changed.search, '?qa=1');
  assert.deepEqual(Object.fromEntries(readDiscoverParams(changed)), {
    qa: '1', other: '1', w: 'third', orient: 'landscape', tag: 'light trail', color: 'black', mood: 'amoled',
  });
  const latest = discoverUrl(changed.href, createDefaultFilterState(), 'latest');
  assert.deepEqual(Object.fromEntries(readDiscoverParams(latest)), { qa: '1', other: '1', mode: 'latest' });
  assert.equal(discoverUrl(latest.href, createDefaultFilterState(), 'foryou').hash, '#other=1');
});

test('FIX-06B: resolveDiscoverMode prioritizes fragment over query and explicit orientation over mode=latest within the same part', () => {
  // Fragment wins over query for orient / mode=latest pair
  assert.equal(resolveDiscoverMode(new URL('https://example.test/discover/?orient=landscape#mode=latest')), 'latest');
  assert.equal(resolveDiscoverMode(new URL('https://example.test/discover/?mode=latest#orient=portrait')), 'portrait');
  assert.equal(resolveDiscoverMode(new URL('https://example.test/discover/?orient=portrait#mode=latest')), 'latest');
  assert.equal(resolveDiscoverMode(new URL('https://example.test/discover/?mode=latest#orient=landscape')), 'landscape');

  // Within the same URL part, explicit valid orientation wins over mode=latest
  assert.equal(resolveDiscoverMode(new URL('https://example.test/discover/?orient=landscape&mode=latest')), 'landscape');
  assert.equal(resolveDiscoverMode(new URL('https://example.test/discover/?mode=latest&orient=portrait')), 'portrait');
  assert.equal(resolveDiscoverMode(new URL('https://example.test/discover/#orient=portrait&mode=latest')), 'portrait');
  assert.equal(resolveDiscoverMode(new URL('https://example.test/discover/#mode=latest&orient=landscape')), 'landscape');

  // Invalid values in fragment fall back to valid query
  assert.equal(resolveDiscoverMode(new URL('https://example.test/discover/?orient=portrait#orient=invalid&mode=bogus')), 'portrait');
  assert.equal(resolveDiscoverMode(new URL('https://example.test/discover/?mode=latest#orient=invalid')), 'latest');
  assert.equal(resolveDiscoverMode(new URL('https://example.test/discover/')), 'foryou');

  // Standalone modes survive syncUrlParams (discoverUrl) + refresh while preserving foreign params
  const standalone = [
    ['https://example.test/discover/?qa=1&keep=ok&mode=latest#other=1', 'latest', { qa: '1', keep: 'ok', other: '1', mode: 'latest', w: 'slug-1' }],
    ['https://example.test/discover/?qa=1&keep=ok#mode=latest&other=1', 'latest', { qa: '1', keep: 'ok', other: '1', mode: 'latest', w: 'slug-1' }],
    ['https://example.test/discover/?qa=1&keep=ok&orient=portrait#other=1', 'portrait', { qa: '1', keep: 'ok', other: '1', orient: 'portrait', w: 'slug-1' }],
    ['https://example.test/discover/?qa=1&keep=ok#orient=portrait&other=1', 'portrait', { qa: '1', keep: 'ok', other: '1', orient: 'portrait', w: 'slug-1' }],
    ['https://example.test/discover/?qa=1&keep=ok&orient=landscape#other=1', 'landscape', { qa: '1', keep: 'ok', other: '1', orient: 'landscape', w: 'slug-1' }],
    ['https://example.test/discover/?qa=1&keep=ok#orient=landscape&other=1', 'landscape', { qa: '1', keep: 'ok', other: '1', orient: 'landscape', w: 'slug-1' }],
  ];
  for (const [href, expectedMode, expectedParams] of standalone) {
    const resolved = resolveDiscoverMode(new URL(href));
    assert.equal(resolved, expectedMode, href);
    const synced = discoverUrl(href, createDefaultFilterState(), resolved, 'slug-1');
    assert.equal(synced.search, '?qa=1&keep=ok');
    assert.deepEqual(Object.fromEntries(readDiscoverParams(synced)), expectedParams);
    assert.equal(resolveDiscoverMode(new URL(synced.href)), expectedMode, 'must preserve mode on refresh: ' + synced.href);
  }

  // Conflicting entry cleaned to single active mode while preserving filters & foreign params
  const conflict = 'https://example.test/discover/?qa=1&keep=ok&orient=landscape&mood=dark#mode=latest&other=1';
  const mode1 = resolveDiscoverMode(new URL(conflict));
  assert.equal(mode1, 'latest');
  const synced1 = discoverUrl(conflict, { ...createDefaultFilterState(), mood: 'dark' }, mode1, 's1');
  assert.equal(synced1.search, '?qa=1&keep=ok');
  assert.deepEqual(Object.fromEntries(readDiscoverParams(synced1)), {
    qa: '1', keep: 'ok', other: '1', mode: 'latest', w: 's1', mood: 'dark',
  });
  assert.equal(resolveDiscoverMode(new URL(synced1.href)), 'latest');

  // discover.astro inline SSR-hide guard must also hide SSR slide on mode=latest
  const discoverAstro = fs.readFileSync(path.resolve('src/pages/discover.astro'), 'utf8');
  assert.match(discoverAstro, /reqMode\s*===\s*'latest'/, 'discover.astro SSR-hide script must cover mode=latest');
});

const makeItem = (overrides) => ({
  id: 'sample-photo-4k',
  title: 'Sample Alpine Fjord',
  url: '/wallpaper/sample-photo-4k/',
  thumb: '/wallpapers/sample-photo-4k/thumb.webp',
  color: '#0c1624',
  palette: ['#0c1624', '#1d3557', '#457b9d'],
  colorFamily: 'blue',
  width: 3840,
  height: 2160,
  orientation: 'landscape',
  category: 'nature',
  categoryLabel: 'Nature',
  tier: '4K',
  tags: ['fjord', 'aurora', 'winter', 'desktop'],
  collections: ['nordic-nature'],
  added: '2026-12-10',
  downloads: [{ label: '4K', width: 3840, height: 2160, file: '/wallpapers/sample-photo-4k/4k.jpg' }],
  ...overrides,
});

test('applyTasteSignal applies exact weights (+4 save, +5 download, +1.5 dwell, -1 skip, +6 more, -4 less)', () => {
  assert.equal(SIGNAL_WEIGHTS.save, 4);
  assert.equal(SIGNAL_WEIGHTS.download, 5);
  assert.equal(SIGNAL_WEIGHTS.dwell, 1.5);
  assert.equal(SIGNAL_WEIGHTS.skip, -1);
  assert.equal(SIGNAL_WEIGHTS.more, 6);

  const item = makeItem({ id: 'aurora-1', category: 'nature', colorFamily: 'green', tags: ['aurora', 'desktop', '4k'] });
  let profile = createEmptyTasteProfile();

  profile = applyTasteSignal(profile, item, 'save');
  assert.equal(profile.categories.nature, 4);
  assert.equal(profile.colors.green, 4);
  assert.equal(profile.tags.aurora, 4);
  // Generic device tags should not pollute taste personalization
  assert.equal(profile.tags.desktop, undefined);
  assert.equal(profile.tags['4k'], undefined);

  profile = applyTasteSignal(profile, item, 'download');
  assert.equal(profile.categories.nature, 9);
  assert.deepEqual(profile.downloaded, ['aurora-1']);

  profile = applyTasteSignal(profile, item, 'dwell');
  assert.equal(profile.categories.nature, 10.5);
  assert.deepEqual(profile.downloaded, ['aurora-1'], 'subsequent signals must preserve profile.downloaded');

  profile = applyTasteSignal(profile, item, 'skip');
  assert.equal(profile.categories.nature, 9.5);

  profile = applyTasteSignal(profile, item, 'more');
  assert.equal(profile.categories.nature, 15.5);

  const disliked = makeItem({ id: 'neon-city', category: 'cyberpunk', colorFamily: 'pink', tags: ['neon'] });
  profile = applyTasteSignal(profile, disliked, 'less');
  assert.ok(profile.dismissed.includes('neon-city'));
  assert.equal(profile.tags.neon, -4);

  const sanitized = sanitizeTasteProfile(JSON.parse(JSON.stringify(profile)));
  assert.deepEqual(sanitized.dismissed, ['neon-city']);
  assert.equal(sanitized.tags.aurora, 15.5);
});

test('filterFeedItems enforces /motivation/ isolation and filters by mood, tag, color, and collection', () => {
  const catalog = [
    makeItem({ id: 'amoled-void', category: 'dark', color: '#030304', colorFamily: 'black', tags: ['amoled', 'minimal'], collections: ['amoled-dark'] }),
    makeItem({ id: 'nebula-4k', category: 'space', color: '#141026', colorFamily: 'purple', tags: ['nebula', 'cosmos'], collections: ['deep-space-cosmos'] }),
    makeItem({ id: 'stoic-quote', category: 'motivation', color: '#101010', colorFamily: 'black', tags: ['motivation', 'stoic'] }),
    makeItem({ id: 'arch-concrete', category: 'architecture', color: '#b8b2a8', colorFamily: 'gray', tags: ['concrete', 'minimal'] }),
  ];

  // Zero motivation wallpapers ever leak through
  const allFiltered = filterFeedItems(catalog, createDefaultFilterState());
  assert.equal(allFiltered.length, 3);
  assert.ok(!allFiltered.some((w) => w.id === 'stoic-quote'));

  assert.equal(matchesMood(catalog[0], 'amoled'), true);
  assert.equal(matchesMood(catalog[3], 'amoled'), false);
  assert.deepEqual(
    filterFeedItems(catalog, { ...createDefaultFilterState(), mood: 'space' }).map((w) => w.id),
    ['nebula-4k'],
  );
  assert.deepEqual(
    filterFeedItems(catalog, { ...createDefaultFilterState(), tag: 'concrete' }).map((w) => w.id),
    ['arch-concrete'],
  );
  assert.deepEqual(
    filterFeedItems(catalog, { ...createDefaultFilterState(), color: 'purple' }).map((w) => w.id),
    ['nebula-4k'],
  );
  assert.deepEqual(
    filterFeedItems(catalog, { ...createDefaultFilterState(), collection: 'amoled-dark' }).map((w) => w.id),
    ['amoled-void'],
  );
});

test('buildFeedOrder and reRankForYouTail keep photos before code renders, flat renders last, and re-rank tail live without repeats', () => {
  const items = [
    makeItem({ id: 'flat-old', title: 'Old Flat', code: true, flat: true, tags: ['space', 'nebula'], category: 'space', colorFamily: 'purple' }),
    makeItem({ id: 'code-render', title: 'Code Render', code: true, tags: ['space', 'nebula'], category: 'space', colorFamily: 'purple' }),
    makeItem({ id: 'photo-forest', title: 'Forest Photo', tags: ['forest', 'pine'], category: 'nature', colorFamily: 'green' }),
    makeItem({ id: 'photo-nebula', title: 'Nebula Photo', tags: ['space', 'nebula'], category: 'space', colorFamily: 'purple' }),
    makeItem({ id: 'photo-arch', title: 'Arch Photo', tags: ['concrete', 'arches'], category: 'architecture', colorFamily: 'gray' }),
    makeItem({ id: 'quote-leak', title: 'Quote Leak', tags: ['motivation'], category: 'motivation' }),
  ];

  // Even when taste strongly favours space/nebula, photos must stay ahead of code renders and flat renders stay last
  let profile = createEmptyTasteProfile();
  profile = applyTasteSignal(profile, items[3], 'more');

  const initial = buildFeedOrder({
    items,
    mode: 'foryou',
    filters: createDefaultFilterState(),
    phoneViewport: false,
    profile,
    nowMs: Date.parse('2026-12-11T12:00:00Z'),
  });

  assert.equal(initial.length, 5);
  assert.ok(!initial.some((w) => w.id === 'quote-leak'));
  // First 3 must all be photos; 4th is code-render; 5th is flat-old
  assert.deepEqual(initial.slice(0, 3).every((w) => !w.code && !w.flat), true);
  assert.equal(initial[3].id, 'code-render');
  assert.equal(initial[4].id, 'flat-old');

  // Now simulate viewing slide 0 ('photo-arch') and tapping "More like this" on a forest item:
  // reRankForYouTail must keep slide 0 untouched, exclude seen/dismissed items from tail, and promote 'photo-forest' right after slide 0.
  const startOrder = [items[4], items[3], items[2], items[1], items[0]]; // arch, nebula, forest, code, flat
  let forestTaste = createEmptyTasteProfile();
  forestTaste = applyTasteSignal(forestTaste, items[2], 'more'); // +6 forest/nature/green
  forestTaste = applyTasteSignal(forestTaste, items[3], 'less'); // dismiss photo-nebula

  const reranked = reRankForYouTail(
    startOrder,
    1, // keep index 0 (photo-arch) in place
    new Set(['photo-arch']),
    {
      profile: forestTaste,
      savedIds: new Set(),
      recentIds: new Set(),
      nowMs: Date.parse('2026-12-11T12:00:00Z'),
    },
  );

  assert.equal(reranked[0].id, 'photo-arch');
  assert.equal(reranked[1].id, 'photo-forest');
  assert.ok(!reranked.some((w) => w.id === 'photo-nebula'), 'dismissed item removed from tail');
  assert.equal(reranked[reranked.length - 1].id, 'flat-old', 'flat render stays at very end');
});

test('For You diversity spacing avoids back-to-back same category and colorFamily while preserving quality tiers', () => {
  const seasonalBlueNature = Array.from({ length: 6 }, (_, i) =>
    makeItem({
      id: `winter-blue-${i}`,
      category: 'nature',
      colorFamily: 'blue',
      months: [12],
      added: '2026-12-12',
    }),
  );
  const variedPhotos = [
    makeItem({ id: 'arch-gray', category: 'architecture', colorFamily: 'gray', added: '2026-12-01' }),
    makeItem({ id: 'dark-black', category: 'dark', colorFamily: 'black', added: '2026-12-01' }),
    makeItem({ id: 'space-purple', category: 'space', colorFamily: 'purple', added: '2026-12-01' }),
    makeItem({ id: 'minimal-orange', category: 'minimal', colorFamily: 'orange', added: '2026-12-01' }),
    makeItem({ id: 'abstract-pink', category: 'abstract', colorFamily: 'pink', added: '2026-12-01' }),
    makeItem({ id: 'dark-red', category: 'dark', colorFamily: 'red', added: '2026-12-01' }),
  ];
  const codePiece = makeItem({ id: 'code-tail', code: true, category: 'minimal', colorFamily: 'white' });
  const quotePiece = makeItem({ id: 'quote-hidden', category: 'motivation', tags: ['motivation'] });

  const ordered = buildFeedOrder({
    items: [...seasonalBlueNature, ...variedPhotos, codePiece, quotePiece],
    mode: 'foryou',
    filters: createDefaultFilterState(),
    phoneViewport: false,
    profile: createEmptyTasteProfile(),
    nowMs: Date.parse('2026-12-12T12:00:00Z'),
  });

  assert.equal(ordered.length, 13);
  assert.ok(!ordered.some((w) => w.id === 'quote-hidden'));
  assert.equal(ordered[ordered.length - 1].id, 'code-tail', 'code render stays after all photos');

  // Across the first 10 photos, no two consecutive slides share the same category or colorFamily
  for (let i = 1; i < 10; i++) {
    assert.notEqual(ordered[i].category, ordered[i - 1].category, `same category at ${i - 1}/${i}`);
    assert.notEqual(ordered[i].colorFamily, ordered[i - 1].colorFamily, `same colorFamily at ${i - 1}/${i}`);
  }
});

test('For You avoids back-to-back same category even under strong localStorage taste profile', () => {
  const colors = ['blue', 'green', 'white', 'gray', 'orange'];
  const natureDominated = Array.from({ length: 24 }, (_, i) =>
    makeItem({
      id: `nature-${i}`,
      category: 'nature',
      colorFamily: colors[i % colors.length],
      added: '2026-12-12',
    }),
  );
  const otherCategories = [
    makeItem({ id: 'dark-1', category: 'dark', colorFamily: 'black', added: '2026-12-01' }),
    makeItem({ id: 'arch-1', category: 'architecture', colorFamily: 'gray', added: '2026-12-01' }),
    makeItem({ id: 'space-1', category: 'space', colorFamily: 'purple', added: '2026-12-01' }),
    makeItem({ id: 'minimal-1', category: 'minimal', colorFamily: 'white', added: '2026-12-01' }),
    makeItem({ id: 'sports-1', category: 'sports', colorFamily: 'red', added: '2026-12-01' }),
    makeItem({ id: 'abstract-1', category: 'abstract', colorFamily: 'pink', added: '2026-12-01' }),
  ];

  const heavyNatureProfile = sanitizeTasteProfile({
    categories: { nature: 15 },
    colors: { blue: 12 },
    tags: { fjord: 10 },
    dismissed: [],
  });

  const ordered = buildFeedOrder({
    items: [...natureDominated, ...otherCategories],
    mode: 'foryou',
    filters: createDefaultFilterState(),
    phoneViewport: false,
    profile: heavyNatureProfile,
    startSlug: 'nature-0',
    nowMs: Date.parse('2026-12-12T12:00:00Z'),
  });

  assert.equal(ordered[0].id, 'nature-0');
  // First 12 slides (including slide 0 -> slide 1 after startSlug) should not repeat the same category back-to-back
  for (let i = 1; i < 12; i++) {
    assert.notEqual(
      ordered[i].category,
      ordered[i - 1].category,
      `repeated category ${ordered[i].category} at slides ${i - 1}/${i}`,
    );
  }
});

test('default /discover/ feed hides excludeFromHome and manga-ink items unless filtered by collection, tag, or niche entry', () => {
  const catalog = [
    makeItem({ id: 'fjord-4k', category: 'nature', tags: ['fjord'], collections: ['nordic-nature'] }),
    makeItem({ id: 'arch-4k', category: 'architecture', tags: ['concrete'], collections: ['calm-minimal'] }),
    makeItem({
      id: 'bw-jet-larp-4k',
      category: 'cars',
      tags: ['quiet-luxury', 'private-jet', 'larp'],
      collections: ['quiet-luxury-st-moritz'],
      excludeFromHome: true,
    }),
    makeItem({
      id: 'bw-manga-1-4k',
      category: 'illustration',
      tags: ['manga-ink', 'monochrome-art'],
      collections: ['monochrome-manga-ink'],
      excludeFromHome: true,
    }),
  ];

  // Default unfiltered feed excludes both niche items
  const defaultFeed = buildFeedOrder({
    items: catalog,
    mode: 'foryou',
    filters: createDefaultFilterState(),
    phoneViewport: false,
    profile: createEmptyTasteProfile(),
    nowMs: Date.parse('2026-12-20T12:00:00Z'),
  });
  assert.deepEqual(defaultFeed.map((w) => w.id).sort(), ['arch-4k', 'fjord-4k']);

  // Explicit collection filter surfaces the niche collection cleanly
  const mangaCollectionFeed = buildFeedOrder({
    items: catalog,
    mode: 'foryou',
    filters: { ...createDefaultFilterState(), collection: 'monochrome-manga-ink' },
    phoneViewport: false,
    profile: createEmptyTasteProfile(),
    nowMs: Date.parse('2026-12-20T12:00:00Z'),
  });
  assert.deepEqual(mangaCollectionFeed.map((w) => w.id), ['bw-manga-1-4k']);

  // Explicit tag filter surfaces matching niche items
  const tagFeed = filterFeedItems(catalog, { ...createDefaultFilterState(), tag: 'quiet-luxury' });
  assert.deepEqual(tagFeed.map((w) => w.id), ['bw-jet-larp-4k']);

  // Entering from a niche startSlug includes that niche item first
  const fromNiche = buildFeedOrder({
    items: catalog,
    mode: 'foryou',
    filters: createDefaultFilterState(),
    phoneViewport: false,
    profile: createEmptyTasteProfile(),
    startSlug: 'bw-manga-1-4k',
    nowMs: Date.parse('2026-12-20T12:00:00Z'),
  });
  assert.equal(fromNiche[0].id, 'bw-manga-1-4k');
});

test('discover.ts wh-saved-updated handler updates prevSavedSet before recordSignal and guards re-entrancy (FIX-01)', () => {
  const src = fs.readFileSync(path.resolve('src/scripts/discover.ts'), 'utf8');
  const start = src.indexOf("window.addEventListener('wh-saved-updated'");
  assert.ok(start > 0, 'expected wh-saved-updated listener in discover.ts');
  const snippet = src.slice(start, start + 750);
  assert.match(snippet, /if\s*\(\s*handlingSavedUpdate\s*\)\s*return;/, 'must guard against synchronous re-entrancy');
  assert.match(snippet, /finally\s*\{\s*handlingSavedUpdate\s*=\s*false;/, 'must reset re-entrancy guard in finally');
  const setPos = snippet.indexOf('prevSavedSet = new Set(nextList)');
  const sigPos = snippet.indexOf("recordSignal(id, 'save'");
  assert.ok(setPos > 0 && sigPos > 0, 'expected both prevSavedSet assignment and recordSignal call');
  assert.ok(setPos < sigPos, 'prevSavedSet must be updated BEFORE recordSignal() to prevent RangeError recursion');

  // Behavioral simulation of synchronous re-entrant dispatch triggered inside recordSignal -> appendBatch
  let prevSavedSet = new Set(['a']);
  let handlingSavedUpdate = false;
  let calls = 0;
  let currentSaved = ['a', 'b'];
  const dispatchSavedUpdated = () => {
    if (handlingSavedUpdate) return;
    handlingSavedUpdate = true;
    try {
      const nextList = [...currentSaved];
      const prev = prevSavedSet;
      prevSavedSet = new Set(nextList);
      for (const id of nextList) {
        if (!prev.has(id)) {
          calls += 1;
          dispatchSavedUpdated(); // simulates appendBatch() firing wh-saved-updated synchronously
        }
      }
    } finally {
      handlingSavedUpdate = false;
    }
  };
  dispatchSavedUpdated();
  assert.equal(calls, 1, 're-entrant wh-saved-updated must execute recordSignal exactly once');
  assert.equal(handlingSavedUpdate, false);
});

test('Discover CSS locks scroll on html:has(.feed-shell) so desktop header menus are never clipped by body (FIX-10D)', () => {
  const stripComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');
  const discoverCss = stripComments(fs.readFileSync(path.resolve('src/styles/discover.css'), 'utf8'));
  const baseCss = stripComments(fs.readFileSync(path.resolve('src/styles/partials/base.css'), 'utf8'));
  const layoutCss = stripComments(fs.readFileSync(path.resolve('src/styles/partials/layout.css'), 'utf8'));

  // base.css intentionally keeps html { overflow-x: clip } for sticky positioning across other pages
  assert.match(baseCss, /html\s*\{[^}]*overflow-x\s*:\s*clip\b/, 'base.css must preserve html { overflow-x: clip }');

  // discover.css must lock scroll on html:has(.feed-shell), NOT overflow: hidden on body:has(.feed-shell)
  const htmlBlock = discoverCss.match(/html:has\(\.feed-shell\)\s*\{([^}]*)\}/);
  assert.ok(htmlBlock, 'discover.css must define html:has(.feed-shell) viewport scroll lock');
  assert.match(htmlBlock[1], /\boverflow\s*:\s*hidden\b/, 'html:has(.feed-shell) must set overflow: hidden');
  assert.match(htmlBlock[1], /\boverscroll-behavior\s*:\s*none\b/, 'html:has(.feed-shell) must set overscroll-behavior: none');

  const bodyBlocks = [...discoverCss.matchAll(/(?:^|[}\s])body:has\(\.feed-shell\)\s*\{([^}]*)\}/g)];
  assert.ok(bodyBlocks.length > 0, 'discover.css must retain body:has(.feed-shell) styling');
  for (const [, block] of bodyBlocks) {
    assert.doesNotMatch(
      block,
      /\boverflow(?:-[xy])?\s*:/,
      'body:has(.feed-shell) must not set overflow (clips desktop #browse-menu and #nav-tools-menu when html has overflow-x: clip)',
    );
  }
  assert.match(bodyBlocks[0][1], /\bbackground\s*:\s*#070708\b/, 'body:has(.feed-shell) must preserve #070708 background');
  assert.match(bodyBlocks[0][1], /\boverscroll-behavior\s*:\s*none\b/, 'body:has(.feed-shell) must preserve overscroll-behavior: none');

  // Header stacking context must remain above fixed .feed-shell
  const headerZ = Number(layoutCss.match(/\.site-header\s*\{[^}]*z-index\s*:\s*(\d+)/)?.[1]);
  const feedZ = Number(discoverCss.match(/\.feed-shell\s*\{[^}]*z-index\s*:\s*(\d+)/)?.[1]);
  assert.ok(headerZ > feedZ, `expected .site-header z-index (${headerZ}) > .feed-shell z-index (${feedZ})`);

  // Built /discover/ stylesheet must carry the root scroll lock without body overflow clipping
  const discoverHtml = fs.readFileSync(path.resolve('dist/discover/index.html'), 'utf8');
  const cssHrefs = [...discoverHtml.matchAll(/href="(\/_astro\/[^"]+\.css)"/g)].map((m) => m[1]);
  const builtCss = cssHrefs.map((href) => fs.readFileSync(path.resolve('dist', href.slice(1)), 'utf8')).join('\n');
  assert.match(
    builtCss,
    /html:has\(\.feed-shell\)\{[^}]*overflow:hidden[^}]*overscroll-behavior:none|html:has\(\.feed-shell\)\{[^}]*overscroll-behavior:none[^}]*overflow:hidden/,
    'built discover stylesheet must include html:has(.feed-shell) overflow:hidden and overscroll-behavior:none',
  );
  for (const [, block] of builtCss.matchAll(/body:has\(\.feed-shell\)\{([^}]*)\}/g)) {
    assert.doesNotMatch(block, /\boverflow(?:-[xy])?:/, 'built discover stylesheet must not set overflow on body:has(.feed-shell)');
  }
});
