import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import { diversifyTopDesktopPure, homeGalleryPure, HOME_SSR_PER_DEVICE, HOME_SSR_WIDE } from '../src/lib/home-gallery-pure.ts';
import { isExcludedFromHome, isMotivationItem } from '../src/lib/wallpaper-predicates.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const WALLPAPERS_DIR = path.join(ROOT, 'src', 'content', 'wallpapers');
const RETIRED_PATH = path.join(ROOT, 'src', 'data', 'retired.json');

function mkWp(id, overrides = {}) {
  return {
    id,
    data: {
      title: overrides.title ?? id.replace(/-/g, ' '),
      category: overrides.category ?? 'nature',
      tags: overrides.tags ?? ['desktop', '4k', 'nature'],
      color: overrides.color ?? '#1a2430',
      family: overrides.family ?? 'blue',
      width: overrides.width ?? 3840,
      height: overrides.height ?? 2160,
      orientation: overrides.orientation ?? 'landscape',
      added: new Date(overrides.added ?? '2026-12-20T12:00:00Z'),
      ...(overrides.excludeFromHome !== undefined ? { excludeFromHome: overrides.excludeFromHome } : {}),
    },
  };
}

function loadActiveCatalog() {
  const retired = new Set(JSON.parse(fs.readFileSync(RETIRED_PATH, 'utf8')));
  return fs
    .readdirSync(WALLPAPERS_DIR)
    .filter((f) => f.endsWith('.json'))
    .map((f) => {
      const id = f.replace(/\.json$/, '');
      const raw = JSON.parse(fs.readFileSync(path.join(WALLPAPERS_DIR, f), 'utf8'));
      return {
        id,
        data: {
          ...raw,
          added: new Date(raw.added),
        },
      };
    })
    .filter((w) => !retired.has(w.id));
}

test('homeGalleryPure excludes excludeFromHome wallpapers across all 4 screen buckets (ssr and more)', () => {
  const normalItems = [
    mkWp('alpine-valley-4k', { category: 'nature', width: 3840, height: 2160, orientation: 'landscape' }),
    mkWp('brutalist-arch-4k', { category: 'architecture', width: 3840, height: 2160, orientation: 'landscape' }),
    mkWp('fjord-mist-phone', { category: 'nature', width: 1440, height: 3120, orientation: 'portrait' }),
    mkWp('aurora-fjord-ultrawide', { category: 'nature', width: 3840, height: 1600, orientation: 'landscape' }),
    mkWp('basalt-sea-dual-32x9', { category: 'dark', width: 5120, height: 1440, orientation: 'landscape' }),
  ];

  const excludedItems = [
    mkWp('bw-manga-closeup-4k', {
      category: 'illustration',
      tags: ['manga-ink', 'monochrome-art', 'desktop', '4k'],
      width: 3840,
      height: 2160,
      orientation: 'landscape',
      added: '2026-12-20T23:59:00Z',
      excludeFromHome: true,
    }),
    mkWp('bw-private-jet-tarmac-4k', {
      category: 'cars',
      tags: ['quiet-luxury', 'private-jet', 'larp', 'cars', '4k'],
      width: 3840,
      height: 2160,
      orientation: 'landscape',
      added: '2026-12-20T23:58:00Z',
      excludeFromHome: true,
    }),
    mkWp('bw-noir-watch-phone', {
      category: 'dark',
      tags: ['quiet-luxury', 'larp', 'phone'],
      width: 1440,
      height: 3120,
      orientation: 'portrait',
      added: '2026-12-20T23:57:00Z',
      excludeFromHome: true,
    }),
    mkWp('bw-ink-silhouette-ultrawide', {
      category: 'illustration',
      tags: ['manga-ink', 'ink-silhouette', 'ultrawide'],
      width: 3840,
      height: 1600,
      orientation: 'landscape',
      added: '2026-12-20T23:56:00Z',
      excludeFromHome: true,
    }),
    mkWp('bw-ink-panorama-dual-32x9', {
      category: 'illustration',
      tags: ['manga-ink', 'monochrome-art', '32-9'],
      width: 5120,
      height: 1440,
      orientation: 'landscape',
      added: '2026-12-20T23:55:00Z',
      excludeFromHome: true,
    }),
  ];

  const { ssr, more } = homeGalleryPure([...normalItems, ...excludedItems]);
  const allRendered = [...ssr, ...more].map((r) => r.wp);

  assert.equal(allRendered.length, normalItems.length);
  for (const ex of excludedItems) {
    assert.equal(
      allRendered.some((w) => w.id === ex.id),
      false,
      `excludeFromHome wallpaper "${ex.id}" leaked into homeGallery`,
    );
  }

  // Defense in depth: diversifyTopDesktopPure also never picks excludeFromHome items into top showcase slots
  const top = diversifyTopDesktopPure([...excludedItems.slice(0, 2), ...normalItems.slice(0, 2)]);
  assert.equal(isExcludedFromHome(top[0]), false);
});

test('existing active catalog works unchanged in homeGalleryPure with zero regressions', () => {
  const active = loadActiveCatalog();
  const browse = active.filter((w) => !isMotivationItem(w));

  assert.ok(active.length >= 804, `expected at least 804 active wallpapers, got ${active.length}`);
  assert.equal(
    active.filter((w) => isExcludedFromHome(w)).length,
    0,
    'existing catalog wallpapers should default to excludeFromHome: false',
  );

  const { ssr, more } = homeGalleryPure(browse);
  assert.equal(ssr.length, HOME_SSR_PER_DEVICE * 2 + HOME_SSR_WIDE * 2);
  assert.ok(more.length > 0, 'expected /home-more/ cards');

  const combined = [...ssr, ...more].map((r) => r.wp);
  assert.equal(
    combined.some((w) => isMotivationItem(w) || isExcludedFromHome(w)),
    false,
    'homeGallery must contain zero motivation or excludeFromHome wallpapers',
  );
});
