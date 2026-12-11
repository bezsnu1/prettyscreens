import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyTasteSignal,
  buildFeedOrder,
  createDefaultFilterState,
  createEmptyTasteProfile,
  filterFeedItems,
  matchesMood,
  reRankForYouTail,
  sanitizeTasteProfile,
  SIGNAL_WEIGHTS,
} from '../src/lib/discover-engine.ts';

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

  profile = applyTasteSignal(profile, item, 'dwell');
  assert.equal(profile.categories.nature, 10.5);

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
