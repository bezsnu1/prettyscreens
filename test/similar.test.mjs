import test from 'node:test';
import assert from 'node:assert/strict';
import {
  matchesContextPill,
  pickUnvisitedNextSlug,
  rankSamePaletteWallpapers,
  rankSimilarWallpapers,
  resolveContextPill,
} from '../src/lib/similar.ts';

function wp(id, overrides = {}) {
  return {
    id,
    data: {
      title: overrides.title ?? id.replace(/-/g, ' '),
      category: overrides.category ?? 'nature',
      tags: overrides.tags ?? ['desktop', '4k', 'nature'],
      color: overrides.color ?? '#182430',
      family: overrides.family ?? 'blue',
      palette: overrides.palette ?? [overrides.color ?? '#182430'],
      width: overrides.width ?? 3840,
      height: overrides.height ?? 2160,
      orientation: overrides.orientation ?? 'landscape',
      ...(overrides.excludeFromHome !== undefined ? { excludeFromHome: overrides.excludeFromHome } : {}),
    },
  };
}

test('specific thematic tags (+4 each) decisively outrank generic tags (max +0.5 total)', () => {
  const target = wp('desert-monolith-4k', {
    category: 'nature',
    tags: ['desktop', '4k', 'minimal', 'modern', 'calm', 'dark', 'desert', 'monolith'],
    color: '#221c18',
    family: 'orange',
  });

  // Shares 6 generic tags ONLY (desktop, 4k, minimal, modern, calm, dark)
  const genericOnly = wp('generic-office-4k', {
    category: 'nature',
    tags: ['desktop', '4k', 'minimal', 'modern', 'calm', 'dark', 'ocean'],
    color: '#221c18',
    family: 'orange',
  });

  // Shares 1 specific thematic tag ('desert') even with different color family
  const thematicMatch = wp('saharan-desert-dusk-4k', {
    category: 'nature',
    tags: ['desert', 'dunes'],
    color: '#b87a42',
    family: 'red',
  });

  const ranked = rankSimilarWallpapers(target, [genericOnly, thematicMatch]);
  assert.equal(ranked[0].id, 'saharan-desert-dusk-4k');
});

test('32:9 dual-monitor, 21:9 ultrawide, AMOLED, orientation, and code-art penalties shape ranking', () => {
  const target32 = wp('obsidian-dunes-dual-32x9', {
    category: 'dark',
    tags: ['amoled', 'oled', '32-9', 'dunes'],
    color: '#050506',
    family: 'black',
    width: 5120,
    height: 1440,
    orientation: 'landscape',
  });

  const peer32 = wp('basalt-monolith-dual-32x9', {
    category: 'dark',
    tags: ['amoled', 'oled', '32-9'],
    color: '#08080a',
    family: 'black',
    width: 5120,
    height: 1440,
    orientation: 'landscape',
  });

  const peer16 = wp('basalt-monolith-16x9', {
    category: 'dark',
    tags: ['amoled', 'oled'],
    color: '#08080a',
    family: 'black',
    width: 3840,
    height: 2160,
    orientation: 'landscape',
  });

  const portraitMatch = wp('dunes-amoled-phone', {
    category: 'dark',
    tags: ['amoled', 'oled', 'dunes'],
    color: '#050506',
    family: 'black',
    width: 1440,
    height: 3120,
    orientation: 'portrait',
  });

  const codeRender = wp('basalt-code-render-32x9', {
    category: 'dark',
    tags: ['amoled', 'oled', '32-9'],
    color: '#08080a',
    family: 'black',
    width: 5120,
    height: 1440,
    orientation: 'landscape',
  });

  const ranked = rankSimilarWallpapers(target32, [portraitMatch, codeRender, peer16, peer32], {
    isCodeArt: (slug) => slug === 'basalt-code-render-32x9',
  });
  assert.equal(ranked[0].id, 'basalt-monolith-dual-32x9');
  assert.ok(ranked.findIndex((w) => w.id === 'basalt-monolith-16x9') < ranked.findIndex((w) => w.id === 'dunes-amoled-phone'));
  assert.ok(ranked.findIndex((w) => w.id === 'basalt-monolith-dual-32x9') < ranked.findIndex((w) => w.id === 'basalt-code-render-32x9'));
});

test('strict /motivation/ isolation across rankSimilarWallpapers, rankSamePaletteWallpapers, and context pills', () => {
  const quoteTarget = wp('discipline-quote-phone', {
    category: 'motivation',
    tags: ['motivation', 'amoled', 'dark', 'stoic'],
    color: '#050505',
    family: 'black',
    width: 1440,
    height: 3120,
    orientation: 'portrait',
  });
  const quotePeer = wp('consistency-quote-phone', {
    category: 'motivation',
    tags: ['motivation', 'amoled', 'stoic'],
    color: '#060606',
    family: 'black',
    width: 1440,
    height: 3120,
    orientation: 'portrait',
  });
  const generalAmoled = wp('lunar-eclipse-amoled-phone', {
    category: 'space',
    tags: ['amoled', 'dark', 'moon'],
    color: '#050505',
    family: 'black',
    width: 1440,
    height: 3120,
    orientation: 'portrait',
  });

  const pool = [quoteTarget, quotePeer, generalAmoled];
  const quoteSimilar = rankSimilarWallpapers(quoteTarget, pool);
  assert.deepEqual(quoteSimilar.map((w) => w.id), ['consistency-quote-phone']);

  const generalSimilar = rankSimilarWallpapers(generalAmoled, pool);
  assert.deepEqual(generalSimilar.map((w) => w.id), []);

  const generalPalette = rankSamePaletteWallpapers(generalAmoled, pool);
  assert.deepEqual(generalPalette.map((w) => w.id), []);

  const quotePill = resolveContextPill(quoteTarget);
  assert.equal(matchesContextPill(quoteTarget, generalAmoled, quotePill), false);
  assert.equal(matchesContextPill(quoteTarget, quotePeer, quotePill), true);
});

test('resolveContextPill picks Dual 32:9, Ultrawide 21:9, AMOLED, or category pill accurately', () => {
  assert.equal(resolveContextPill(wp('a', { width: 5120, height: 1440 })).label, 'Dual 32:9');
  assert.equal(resolveContextPill(wp('b', { width: 3840, height: 1600 })).label, 'Ultrawide 21:9');
  assert.equal(resolveContextPill(wp('c', { category: 'dark', tags: ['amoled'], color: '#040404' })).label, 'AMOLED');
  assert.equal(resolveContextPill(wp('d', { category: 'architecture', tags: ['travertine'], color: '#d5c7b2' })).label, 'More Architecture');
});

test('pickUnvisitedNextSlug skips recently viewed items to avoid A<->B Next loops', () => {
  const queue = ['wp-a', 'wp-b', 'wp-c', 'wp-d'];
  // User came from wp-a and is now on wp-b; wp-a is in recent history -> must advance to wp-c!
  assert.equal(pickUnvisitedNextSlug(queue, ['wp-b', 'wp-a'], 'wp-b'), 'wp-c');
  // If every candidate was already visited, fall back cleanly to first non-current item
  assert.equal(pickUnvisitedNextSlug(['wp-a', 'wp-c'], ['wp-b', 'wp-a', 'wp-c'], 'wp-b'), 'wp-a');
});

test('pickUnvisitedNextSlug excludes prevSlug so Previous and Next never point to the same wallpaper', () => {
  // Typical case: #1 (wp-a) was already visited, #2 (wp-prev) is the Previous link -> must advance to #3 (wp-c)
  assert.equal(pickUnvisitedNextSlug(['wp-a', 'wp-prev', 'wp-c', 'wp-d'], ['wp-cur', 'wp-a'], 'wp-cur', 'wp-prev'), 'wp-c');
  // Fallback case: every remaining candidate was visited, and wp-prev is first -> must still never pick wp-prev
  assert.equal(pickUnvisitedNextSlug(['wp-prev', 'wp-a', 'wp-c'], ['wp-cur', 'wp-a', 'wp-c'], 'wp-cur', 'wp-prev'), 'wp-a');
  // Tiny pool where only prevSlug exists -> returns null instead of duplicating Previous
  assert.equal(pickUnvisitedNextSlug(['wp-prev'], ['wp-cur'], 'wp-cur', 'wp-prev'), null);
});

test('photorealistic wallpapers never recommend excludeFromHome or manga-ink wallpapers', () => {
  const naturePhoto = wp('dolomites-mist-4k', {
    category: 'nature',
    tags: ['mountains', 'mist', 'minimal', 'dark', '4k'],
    color: '#111111',
    family: 'black',
  });
  const archPhoto = wp('travertine-arch-4k', {
    category: 'architecture',
    tags: ['travertine', 'minimal', '4k'],
    color: '#121212',
    family: 'black',
  });
  const mangaInk = wp('bw-manga-closeup-4k', {
    category: 'illustration',
    tags: ['manga-ink', 'monochrome-art', 'minimal', 'dark', '4k'],
    color: '#111111',
    family: 'black',
    excludeFromHome: true,
  });
  const mangaUntaggedExclude = wp('bw-silhouette-ink-4k', {
    category: 'minimal',
    tags: ['ink-silhouette', 'minimal', '4k'],
    color: '#111111',
    family: 'black',
  });
  const larpJet = wp('bw-private-jet-tarmac-4k', {
    category: 'cars',
    tags: ['quiet-luxury', 'private-jet', 'larp', 'dark', '4k'],
    color: '#111111',
    family: 'black',
    excludeFromHome: true,
  });

  const pool = [naturePhoto, archPhoto, mangaInk, mangaUntaggedExclude, larpJet];

  const similar = rankSimilarWallpapers(naturePhoto, pool);
  assert.deepEqual(similar.map((w) => w.id), ['travertine-arch-4k']);

  const palette = rankSamePaletteWallpapers(naturePhoto, pool);
  assert.deepEqual(palette.map((w) => w.id), ['travertine-arch-4k']);

  const pill = resolveContextPill(naturePhoto);
  assert.equal(matchesContextPill(naturePhoto, mangaInk, pill), false);
  assert.equal(matchesContextPill(naturePhoto, larpJet, pill), false);
});

test('manga-ink wallpapers isolate exclusively when >= 4 peers exist and prioritize manga peers when < 4', () => {
  const mangaTarget = wp('bw-manga-1-4k', {
    category: 'illustration',
    tags: ['manga-ink', 'monochrome-art', '4k'],
    color: '#0a0a0a',
    family: 'black',
    excludeFromHome: true,
  });
  const mangaPeers = [2, 3, 4, 5].map((n) =>
    wp(`bw-manga-${n}-4k`, {
      category: 'illustration',
      tags: ['manga-ink', 'monochrome-art', '4k'],
      color: '#0b0b0b',
      family: 'black',
      excludeFromHome: true,
    }),
  );
  const photo = wp('nordic-fjord-4k', {
    category: 'nature',
    tags: ['fjord', '4k'],
    color: '#0a0a0a',
    family: 'black',
  });

  // Pool >= 4 manga peers: strictly exclusive to manga-ink
  const exclusiveSimilar = rankSimilarWallpapers(mangaTarget, [mangaTarget, ...mangaPeers, photo]);
  assert.equal(exclusiveSimilar.length, 4);
  assert.equal(exclusiveSimilar.some((w) => w.id === 'nordic-fjord-4k'), false);

  const exclusivePalette = rankSamePaletteWallpapers(mangaTarget, [mangaTarget, ...mangaPeers, photo]);
  assert.equal(exclusivePalette.length, 4);
  assert.equal(exclusivePalette.some((w) => w.id === 'nordic-fjord-4k'), false);

  // Context pill for manga-ink targets manga-ink only
  const pill = resolveContextPill(mangaTarget);
  assert.equal(pill.label, 'More Manga Ink');
  assert.equal(matchesContextPill(mangaTarget, mangaPeers[0], pill), true);
  assert.equal(matchesContextPill(mangaTarget, photo, pill), false);

  // Pool < 4 manga peers (e.g. 2 peers in Wave L1): manga peers always come first ahead of fallback
  const smallPoolSimilar = rankSimilarWallpapers(mangaTarget, [mangaTarget, photo, mangaPeers[0], mangaPeers[1]]);
  assert.deepEqual(
    smallPoolSimilar.slice(0, 2).map((w) => w.id).sort(),
    ['bw-manga-2-4k', 'bw-manga-3-4k'],
  );
  assert.equal(smallPoolSimilar[2].id, 'nordic-fjord-4k');
});

test('non-manga excludeFromHome wallpapers never pull manga-ink illustrations into Similar', () => {
  const larpTarget = wp('bw-jet-supercars-4k', {
    category: 'cars',
    tags: ['quiet-luxury', 'private-jet', 'larp', 'cars'],
    color: '#101010',
    family: 'black',
    excludeFromHome: true,
  });
  const larpPeer = wp('bw-noir-watch-4k', {
    category: 'dark',
    tags: ['quiet-luxury', 'larp'],
    color: '#111111',
    family: 'black',
    excludeFromHome: true,
  });
  const mangaInk = wp('bw-manga-eyes-4k', {
    category: 'illustration',
    tags: ['manga-ink', 'monochrome-art'],
    color: '#101010',
    family: 'black',
    excludeFromHome: true,
  });
  const regularCar = wp('alpine-coupe-4k', {
    category: 'cars',
    tags: ['cars', 'coupe'],
    color: '#222222',
    family: 'gray',
  });

  const ranked = rankSimilarWallpapers(larpTarget, [larpTarget, mangaInk, regularCar, larpPeer]);
  assert.equal(ranked.some((w) => w.id === 'bw-manga-eyes-4k'), false);
  assert.equal(ranked[0].id, 'bw-noir-watch-4k');
});
