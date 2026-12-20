import test from 'node:test';
import assert from 'node:assert/strict';
import { isGeneralWallpaper, pickRandomWallpaper } from '../src/lib/random-wallpaper.ts';

const SAMPLE = [
  { slug: 'fjord-desktop-4k', category: 'nature', tags: ['fjord', 'desktop'], orientation: 'landscape' },
  { slug: 'alpine-desktop-4k', category: 'nature', tags: ['alpine', 'desktop'], orientation: 'landscape' },
  { slug: 'amoled-phone-1', category: 'dark', tags: ['amoled', 'phone'], orientation: 'portrait' },
  { slug: 'amoled-phone-2', category: 'dark', tags: ['oled', 'phone'], orientation: 'portrait' },
  { slug: 'quote-discipline-phone', category: 'motivation', tags: ['discipline', 'phone'], orientation: 'portrait' },
  { slug: 'tagged-quote-desktop', category: 'minimal', tags: ['motivation', 'calm'], orientation: 'landscape' },
];

test('isGeneralWallpaper enforces strict /motivation/ isolation', () => {
  assert.equal(isGeneralWallpaper(SAMPLE[0]), true);
  assert.equal(isGeneralWallpaper(SAMPLE[2]), true);
  assert.equal(isGeneralWallpaper(SAMPLE[4]), false);
  assert.equal(isGeneralWallpaper(SAMPLE[5]), false);
});

test('pickRandomWallpaper respects orientation and never picks motivation quotes', () => {
  for (let i = 0; i < 20; i++) {
    const desk = pickRandomWallpaper(SAMPLE, { orientation: 'landscape', rng: () => (i % 5) / 5 });
    assert.ok(desk.pick);
    assert.equal(desk.pick.orientation, 'landscape');
    assert.notEqual(desk.pick.slug, 'tagged-quote-desktop');

    const phone = pickRandomWallpaper(SAMPLE, { orientation: 'portrait', rng: () => (i % 5) / 5 });
    assert.ok(phone.pick);
    assert.equal(phone.pick.orientation, 'portrait');
    assert.notEqual(phone.pick.slug, 'quote-discipline-phone');
  }
});

test('pickRandomWallpaper avoids session repeats, skips currentSlug, and resets cleanly per orientation', () => {
  const first = pickRandomWallpaper(SAMPLE, {
    orientation: 'landscape',
    seenSlugs: ['amoled-phone-1'],
    currentSlug: 'fjord-desktop-4k',
    rng: () => 0,
  });
  assert.equal(first.pick?.slug, 'alpine-desktop-4k');
  assert.equal(first.reset, false);
  assert.deepEqual(first.nextSeen, ['amoled-phone-1', 'alpine-desktop-4k']);

  const second = pickRandomWallpaper(SAMPLE, {
    orientation: 'landscape',
    seenSlugs: first.nextSeen,
    currentSlug: 'alpine-desktop-4k',
    rng: () => 0,
  });
  assert.equal(second.pick?.slug, 'fjord-desktop-4k');
  assert.equal(second.reset, false);
  assert.deepEqual(second.nextSeen, ['amoled-phone-1', 'alpine-desktop-4k', 'fjord-desktop-4k']);

  // Both landscape items seen: resets landscape history while keeping portrait history intact.
  const third = pickRandomWallpaper(SAMPLE, {
    orientation: 'landscape',
    seenSlugs: second.nextSeen,
    currentSlug: 'fjord-desktop-4k',
    rng: () => 0,
  });
  assert.equal(third.pick?.slug, 'alpine-desktop-4k');
  assert.equal(third.reset, true);
  assert.deepEqual(third.nextSeen, ['amoled-phone-1', 'alpine-desktop-4k']);
});

test('isGeneralWallpaper and pickRandomWallpaper exclude excludeFromHome niche wallpapers', () => {
  const excludedDesktop = {
    slug: 'bw-manga-ink-4k',
    category: 'illustration',
    tags: ['manga-ink'],
    orientation: 'landscape',
    excludeFromHome: true,
  };
  assert.equal(isGeneralWallpaper(excludedDesktop), false);

  const pool = [...SAMPLE, excludedDesktop];
  for (let i = 0; i < 12; i++) {
    const res = pickRandomWallpaper(pool, { orientation: 'landscape', rng: () => (i % 6) / 6 });
    assert.ok(res.pick);
    assert.notEqual(res.pick.slug, 'bw-manga-ink-4k');
  }
});
