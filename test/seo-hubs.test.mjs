import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DYNAMIC_DEVICE_HUBS,
  FOURK_HUBS,
  getBuilt4kHubs,
  getBuiltDeviceHubs,
  getBuiltPhoneHubs,
  HOME_SEO,
  MIN_HUB_WALLPAPERS,
  PHONE_HUBS,
  resolveWallpaperHubLink,
  TOP_TAG_OVERRIDES,
} from '../src/lib/seo-hubs.ts';
import { isMotivationItem } from '../src/lib/wallpaper-predicates.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const WALLPAPERS_DIR = path.join(ROOT, 'src', 'content', 'wallpapers');
const RETIRED_PATH = path.join(ROOT, 'src', 'data', 'retired.json');

function loadActiveWallpapers() {
  const retired = new Set(JSON.parse(fs.readFileSync(RETIRED_PATH, 'utf8')));
  return fs
    .readdirSync(WALLPAPERS_DIR)
    .filter((f) => f.endsWith('.json'))
    .map((f) => ({
      id: f.replace(/\.json$/, ''),
      data: JSON.parse(fs.readFileSync(path.join(WALLPAPERS_DIR, f), 'utf8')),
    }))
    .filter((w) => !retired.has(w.id));
}

test('SEO matrix hubs enforce >= 12 quality threshold and 0 /motivation/ leaks on real catalog', () => {
  const active = loadActiveWallpapers();
  const built4k = getBuilt4kHubs(active);
  const builtPhone = getBuiltPhoneHubs(active);
  const builtDevices = getBuiltDeviceHubs(active);

  assert.ok(built4k.length >= 18, `Expected >= 18 active /4k/ hubs, got ${built4k.length}`);
  assert.ok(builtPhone.length >= 18, `Expected >= 18 active /phone/ hubs, got ${builtPhone.length}`);
  assert.equal(builtDevices.length, DYNAMIC_DEVICE_HUBS.length, 'All 7 dynamic flagship devices should be active');

  // /4k/green/ must always stay active
  assert.ok(built4k.some(({ hub }) => hub.slug === 'green'), '/4k/green/ must stay active');

  for (const [group, list] of [
    ['4k', built4k],
    ['phone', builtPhone],
    ['devices', builtDevices],
  ]) {
    for (const { hub, items } of list) {
      assert.ok(
        items.length >= MIN_HUB_WALLPAPERS,
        `${group}/${hub.slug} has ${items.length} items (< ${MIN_HUB_WALLPAPERS})`,
      );
      const leaked = items.filter((w) => isMotivationItem(w) || w.id.includes('-quote-'));
      assert.deepEqual(leaked, [], `${group}/${hub.slug} leaked /motivation/ quotes`);
      assert.ok(hub.seoTitle.length >= 30 && hub.seoTitle.length <= 60, `${group}/${hub.slug} title length ${hub.seoTitle.length}`);
      const desc = hub.seoDescription(items.length);
      assert.ok(desc.length >= 120 && desc.length <= 160, `${group}/${hub.slug} desc length ${desc.length}: "${desc}"`);
      assert.ok(hub.faqs.length >= 2, `${group}/${hub.slug} must have >= 2 FAQs`);
    }
  }
});

test('HOME_SEO and TOP_TAG_OVERRIDES satisfy SEO length limits and uniqueness', () => {
  assert.ok(HOME_SEO.title.length >= 30 && HOME_SEO.title.length <= 44, `HOME_SEO title length ${HOME_SEO.title.length}`);
  assert.ok(HOME_SEO.description.length >= 120 && HOME_SEO.description.length <= 160, `HOME_SEO desc length ${HOME_SEO.description.length}`);

  const tagKeys = Object.keys(TOP_TAG_OVERRIDES);
  assert.ok(tagKeys.length >= 26, `Expected at least 26 TAG_OVERRIDES, got ${tagKeys.length}`);

  const seenTitles = new Set();
  for (const [slug, ov] of Object.entries(TOP_TAG_OVERRIDES)) {
    assert.ok(ov.title.length >= 30 && ov.title.length <= 60, `tag/${slug} title length ${ov.title.length}`);
    assert.equal(seenTitles.has(ov.title), false, `Duplicate tag title: ${ov.title}`);
    seenTitles.add(ov.title);
    const desc = ov.description(25, 14);
    assert.ok(desc.length >= 120 && desc.length <= 160, `tag/${slug} desc length ${desc.length}: "${desc}"`);
  }
});

test('resolveWallpaperHubLink maps non-motivation wallpapers upward and returns null for motivation quotes', () => {
  const active4k = new Set(FOURK_HUBS.map((h) => h.slug));
  const activePhone = new Set(PHONE_HUBS.map((h) => h.slug));

  const quoteWp = {
    id: 'discipline-quote-phone',
    data: {
      title: 'Stay Consistent',
      category: 'motivation',
      tags: ['motivation', 'dark'],
      color: '#000000',
      width: 1440,
      height: 3120,
      orientation: 'portrait',
      thumb: '/t.webp',
      preview: '/p.webp',
    },
  };
  assert.equal(resolveWallpaperHubLink(quoteWp, active4k, activePhone), null);

  const nature4k = {
    id: 'alpine-peak-4k',
    data: {
      title: 'Alpine Peak',
      category: 'nature',
      tags: ['nature', 'mountains'],
      color: '#1b2b3a',
      width: 3840,
      height: 2160,
      orientation: 'landscape',
      thumb: '/t.webp',
      preview: '/p.webp',
    },
  };
  assert.deepEqual(resolveWallpaperHubLink(nature4k, active4k, activePhone), {
    href: '/4k/nature/',
    label: 'Nature 4K Wallpapers',
  });

  const darkPhone = {
    id: 'obsidian-night-phone',
    data: {
      title: 'Obsidian Night',
      category: 'dark',
      tags: ['dark', 'amoled'],
      color: '#050505',
      width: 1440,
      height: 3120,
      orientation: 'portrait',
      thumb: '/t.webp',
      preview: '/p.webp',
    },
  };
  assert.deepEqual(resolveWallpaperHubLink(darkPhone, active4k, activePhone), {
    href: '/phone/dark/',
    label: 'Dark Phone Wallpapers',
  });
});
