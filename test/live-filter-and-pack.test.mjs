import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { normalizeHex } from '../src/lib/color-match.ts';
import { SETUP_PACKS } from '../src/lib/setup-packs.ts';
import {
  ASPECT_RATIO_CHIPS,
  LIVE_COLOR_DOTS,
  countByAspectChip,
  formatWallpaperBadge,
  getAspectChipId,
  matchSetupPackForWallpaper,
  pickSimilarVibeWallpapers,
} from '../src/lib/similar-pack.ts';

function makeWp(id, overrides = {}) {
  return {
    id,
    data: {
      title: overrides.title ?? id.replace(/-/g, ' '),
      category: overrides.category ?? 'nature',
      tags: overrides.tags ?? ['desktop', '4k', 'nature'],
      color: overrides.color ?? '#1c2430',
      palette: overrides.palette ?? [overrides.color ?? '#1c2430'],
      width: overrides.width ?? 3840,
      height: overrides.height ?? 2160,
      orientation: overrides.orientation ?? 'landscape',
      ...(overrides.excludeFromHome !== undefined ? { excludeFromHome: overrides.excludeFromHome } : {}),
    },
  };
}

test('ASPECT_RATIO_CHIPS exposes strictly the 5 target ratios with zero tablet or iPad references', () => {
  assert.equal(ASPECT_RATIO_CHIPS.length, 5);
  assert.deepEqual(
    ASPECT_RATIO_CHIPS.map((c) => c.ratio),
    ['9:16', '16:9', '21:9', '32:9', '48:9'],
  );
  assert.deepEqual(
    ASPECT_RATIO_CHIPS.map((c) => c.label),
    ['Phone 9:16', 'Desktop 16:9', 'Ultrawide 21:9', 'Dual 32:9', 'Triple 48:9'],
  );

  const serialized = JSON.stringify(ASPECT_RATIO_CHIPS).toLowerCase();
  assert.doesNotMatch(serialized, /\b(ipad|tablet)\b/, 'ASPECT_RATIO_CHIPS must never mention tablets or iPad');

  const triple = ASPECT_RATIO_CHIPS.find((c) => c.id === 'triple');
  assert.ok(triple);
  assert.equal(triple.screen, 'triple');
  assert.equal(triple.aspect, '48-9');
  assert.equal(triple.fallbackHref, '/devices/triple-monitor/');
});

test('LIVE_COLOR_DOTS provides valid HEX swatches, accessible labels, and border rings', () => {
  assert.deepEqual(
    LIVE_COLOR_DOTS.map((d) => d.id),
    ['black', 'blue', 'purple', 'green', 'orange', 'red', 'pink', 'gray', 'white'],
  );

  for (const dot of LIVE_COLOR_DOTS) {
    assert.ok(normalizeHex(dot.hex), `Invalid swatch HEX for ${dot.id}: ${dot.hex}`);
    assert.ok(dot.label.trim().length >= 3, `Accessible label missing for ${dot.id}`);
    assert.ok(dot.ring.trim().length > 0, `Border ring missing for ${dot.id}`);
  }
});

test('getAspectChipId, countByAspectChip, and formatWallpaperBadge classify all 5 screen formats cleanly', () => {
  const sample = [
    makeWp('phone-1', { width: 1440, height: 3120, orientation: 'portrait' }),
    makeWp('desk-4k', { width: 3840, height: 2160, orientation: 'landscape' }),
    makeWp('uw-21', { width: 3440, height: 1440, orientation: 'landscape' }),
    makeWp('dual-32', { width: 5120, height: 1440, orientation: 'landscape' }),
    makeWp('triple-48', { width: 5760, height: 1080, orientation: 'landscape' }),
  ];

  assert.deepEqual(
    sample.map((w) => getAspectChipId(w)),
    ['phone', 'desktop', 'ultrawide', 'dual', 'triple'],
  );
  assert.deepEqual(
    sample.map((w) => formatWallpaperBadge(w)),
    ['iPhone 9:16', '4K 16:9', 'Ultrawide 21:9', 'Dual 32:9', 'Triple 48:9'],
  );
  assert.deepEqual(countByAspectChip(sample), {
    phone: 1,
    desktop: 1,
    ultrawide: 1,
    dual: 1,
    triple: 1,
  });
});

test('matchSetupPackForWallpaper prioritizes direct membership, matches palette/mood, and isolates motivation quotes', () => {
  const firstPack = SETUP_PACKS[0];

  // Priority 1: Direct members (desktop, wide, phone)
  for (const memberSlug of [firstPack.desktopSlug, firstPack.wideSlug, firstPack.phoneSlug]) {
    const memberWp = makeWp(memberSlug, {
      category: 'dark',
      tags: ['amoled', 'oled', 'desert'],
      color: '#080808',
      palette: ['#080808', '#1c2028', '#8a96a8'],
    });
    const match = matchSetupPackForWallpaper(memberWp, SETUP_PACKS);
    assert.ok(match);
    assert.equal(match.pack.slug, firstPack.slug);
    assert.equal(match.isDirectMember, true);
    assert.equal(match.reason, 'Included in this Setup Pack');
  }

  // Priority 2: Aesthetic/palette matching for non-member wallpapers
  const mossWp = makeWp('forest-moss-basalt-steps-4k', {
    category: 'nature',
    tags: ['moss', 'forest', 'zen', 'calm'],
    color: '#0e160d',
    palette: ['#0e160d', '#22381c', '#456630', '#789860'],
  });
  const mossMatch = matchSetupPackForWallpaper(mossWp, SETUP_PACKS);
  assert.ok(mossMatch);
  assert.equal(mossMatch.isDirectMember, false);
  assert.equal(mossMatch.reason, 'Matched to this color palette & mood');
  assert.equal(mossMatch.pack.slug, 'kyoto-moss-cedar-sanctuary');

  const spaceWp = makeWp('deep-space-nebula-eclipse-4k', {
    category: 'space',
    tags: ['space', 'cosmos', 'amoled', 'oled'],
    color: '#05070c',
    palette: ['#05070c', '#0e2444', '#2a5688', '#90bae6'],
  });
  const spaceMatch = matchSetupPackForWallpaper(spaceWp, SETUP_PACKS);
  assert.ok(spaceMatch);
  assert.equal(spaceMatch.isDirectMember, false);
  assert.equal(spaceMatch.pack.slug, 'solar-eclipse-cosmos-oled');

  // Strict /motivation/ quote isolation
  const quoteCat = makeWp('stoic-focus-quote-phone', {
    category: 'motivation',
    tags: ['stoic', 'focus', 'dark'],
    color: '#080808',
    width: 1440,
    height: 3120,
    orientation: 'portrait',
  });
  const quoteTag = makeWp('minimal-discipline-quote-4k', {
    category: 'minimal',
    tags: ['motivation', 'minimal', 'dark'],
    color: '#080808',
  });
  assert.equal(matchSetupPackForWallpaper(quoteCat, SETUP_PACKS), null);
  assert.equal(matchSetupPackForWallpaper(quoteTag, SETUP_PACKS), null);
  assert.equal(matchSetupPackForWallpaper(mossWp, []), null);
});

test('pickSimilarVibeWallpapers returns up to 4 non-motivation, non-self matches prioritizing complementary screen formats', () => {
  const targetDesk = makeWp('obsidian-alpine-ridge-4k', {
    category: 'dark',
    tags: ['amoled', 'alpine', 'mountains', 'night'],
    color: '#080a0e',
    palette: ['#080a0e', '#1a2434', '#4d6078', '#a0b4cc'],
    width: 3840,
    height: 2160,
    orientation: 'landscape',
  });

  const pool = [
    targetDesk,
    makeWp('obsidian-alpine-ridge-phone', {
      category: 'dark',
      tags: ['amoled', 'alpine', 'mountains', 'night'],
      color: '#080a0e',
      palette: ['#080a0e', '#1c2638', '#526680'],
      width: 1440,
      height: 3120,
      orientation: 'portrait',
    }),
    makeWp('obsidian-alpine-ridge-dual-32x9', {
      category: 'dark',
      tags: ['amoled', 'alpine', 'mountains', '32-9'],
      color: '#090b10',
      palette: ['#090b10', '#1c2738', '#4f647d'],
      width: 5120,
      height: 1440,
      orientation: 'landscape',
    }),
    makeWp('midnight-fjord-peaks-4k', {
      category: 'dark',
      tags: ['amoled', 'mountains', 'fjord'],
      color: '#0a0d12',
      palette: ['#0a0d12', '#1d2b3d', '#58708c'],
      width: 3840,
      height: 2160,
      orientation: 'landscape',
    }),
    makeWp('moonlit-basalt-cliff-4k', {
      category: 'dark',
      tags: ['amoled', 'night', 'basalt'],
      color: '#0b0e13',
      palette: ['#0b0e13', '#1f2836', '#60738a'],
      width: 3840,
      height: 2160,
      orientation: 'landscape',
    }),
    makeWp('motivation-keep-going-phone', {
      category: 'motivation',
      tags: ['motivation', 'amoled', 'night'],
      color: '#080a0e',
      palette: ['#080a0e', '#1a2434'],
      width: 1440,
      height: 3120,
      orientation: 'portrait',
    }),
    makeWp('hidden-niche-manga-4k', {
      category: 'illustration',
      tags: ['manga-ink', 'dark', 'mountains'],
      color: '#080a0e',
      excludeFromHome: true,
    }),
  ];

  const picked = pickSimilarVibeWallpapers(targetDesk, pool, 4);
  assert.equal(picked.length, 4);
  const pickedIds = picked.map((w) => w.id);

  assert.ok(!pickedIds.includes(targetDesk.id), 'Must exclude self');
  assert.ok(!pickedIds.includes('motivation-keep-going-phone'), 'Must exclude motivation quotes');
  assert.ok(!pickedIds.includes('hidden-niche-manga-4k'), 'Must exclude manga-ink / excludeFromHome for normal wallpapers');
  assert.ok(pickedIds.includes('obsidian-alpine-ridge-phone'), 'Should prioritize matching phone sibling for 16:9 desktop');
  assert.ok(pickedIds.includes('obsidian-alpine-ridge-dual-32x9'), 'Should prioritize matching dual 32:9 sibling for 16:9 desktop');

  // Motivation targets must never pull general vibes
  const quoteTarget = makeWp('quote-target', { category: 'motivation', tags: ['motivation'] });
  assert.deepEqual(pickSimilarVibeWallpapers(quoteTarget, pool, 4), []);
});

test('SimilarVibePack.astro keeps <style> compact (<= 550 bytes raw) and LiveFilterBar.astro avoids tablet references', async () => {
  const packSrc = await fs.readFile(path.resolve('src/components/wallpaper/SimilarVibePack.astro'), 'utf8');
  const styleMatch = packSrc.match(/<style[^>]*>([\s\S]*?)<\/style>/);
  assert.ok(styleMatch, 'SimilarVibePack.astro should contain a <style> block');
  const rawCssBytes = Buffer.byteLength(styleMatch[1].trim(), 'utf8');
  assert.ok(
    rawCssBytes <= 550,
    `SimilarVibePack.astro <style> is ${rawCssBytes} bytes raw; must stay <= 550 bytes (target <= 420 bytes)`,
  );
  assert.ok(rawCssBytes <= 420, `SimilarVibePack.astro <style> is ${rawCssBytes} bytes raw; expected <= 420 bytes`);
  assert.ok(packSrc.includes('copy-hex-btn'), 'SimilarVibePack.astro must reuse .copy-hex-btn');
  assert.ok(packSrc.includes('/packs/#'), 'SimilarVibePack.astro must link to /packs/#<slug>');
  assert.ok(packSrc.includes('loading="lazy"'), 'SimilarVibePack.astro images must be lazy loaded');
  assert.doesNotMatch(packSrc.toLowerCase(), /\b(ipad|tablet)\b/, 'SimilarVibePack.astro must not mention tablets or iPad');

  const filterSrc = await fs.readFile(path.resolve('src/components/LiveFilterBar.astro'), 'utf8');
  assert.doesNotMatch(filterSrc.toLowerCase(), /\b(ipad|tablet)\b/, 'LiveFilterBar.astro must not mention tablets or iPad');
  assert.ok(filterSrc.includes('/tools/desk-rgb-theme-matcher/'), 'LiveFilterBar.astro must link to Desk LED HEX tool');
  assert.ok(filterSrc.includes('/devices/triple-monitor/'), 'LiveFilterBar.astro must link to Triple-Monitor 48:9 hub');
  assert.ok(filterSrc.includes('/tools/triple-monitor-splitter/'), 'LiveFilterBar.astro must link to 48:9 splitter');
  assert.ok(filterSrc.includes('home-device-bar'), 'LiveFilterBar.astro must bridge to #home-device-bar');
  assert.ok(filterSrc.includes('data-live-aspect'), 'LiveFilterBar.astro must toggle non-destructive 48:9 grid filter');
});
