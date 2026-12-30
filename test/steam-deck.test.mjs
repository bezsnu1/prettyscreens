import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { STEAM_DECK_PICKS, STEAM_DECK_SIZE, STEAM_DECK_TAG, STEAM_DECK_TRIM_BOTTOM, steamDeckPriority } from '../src/lib/steam-deck.ts';
import { DYNAMIC_DEVICE_HUBS, filterDeviceHubWallpapers } from '../src/lib/seo-hubs.ts';
import { computeCenterCoverCrop } from '../src/lib/wallpaper-preview.ts';
import { browsedSizeOption, resolveBrowsedSize } from '../src/lib/browsed-size.ts';

const DIR = 'src/content/wallpapers';
const retired = JSON.stringify(JSON.parse(fs.readFileSync('src/data/retired.json', 'utf8')));
const all = fs
  .readdirSync(DIR)
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ id: f.slice(0, -5), data: JSON.parse(fs.readFileSync(`${DIR}/${f}`, 'utf8')) }));
const picks = Object.keys(STEAM_DECK_PICKS);
const hub = DYNAMIC_DEVICE_HUBS.find((h) => h.slug === 'steam-deck');

test('the steam-deck tag sits on the 22 picked wallpapers and nowhere else', () => {
  assert.equal(picks.length, 22);
  const tagged = all.filter((w) => w.data.tags.includes(STEAM_DECK_TAG)).map((w) => w.id);
  assert.deepEqual(tagged.sort(), [...picks].sort());
  for (const id of picks) {
    assert.ok(!retired.includes(`"${id}"`), `${id} is retired`);
    const { downloads } = all.find((w) => w.id === id).data;
    assert.ok(downloads.some((d) => d.width === 3840 && d.height === 2160), `${id} has no 3840x2160 file`);
  }
});

test('the page shows the picks in the chosen order, cover first', () => {
  const items = filterDeviceHubWallpapers(hub, all).sort((a, b) => hub.priority(b) - hub.priority(a));
  assert.deepEqual(items.map((w) => w.id), picks);
  assert.equal(items[0].id, 'white-sailboat-deep-blue-sea-aerial-wake-4k');
  assert.equal(hub.group, 'handhelds');
  assert.ok(hub.coverFirst);
  assert.equal(steamDeckPriority('not-a-pick'), 0);
  assert.ok(hub.intro.endsWith('They show in Desktop Mode.'));
  assert.ok(!hub.relatedLinks.some((l) => /valentines|\/tag\/(cats|gradient)/.test(l.href)));
});

test('the 1280x800 cut keeps the chosen side and leaves the bottom line out', () => {
  const cut = (x) => computeCenterCoverCrop(3840, 2160 - STEAM_DECK_TRIM_BOTTOM, STEAM_DECK_SIZE.w, STEAM_DECK_SIZE.h, x);
  assert.deepEqual(cut(50), { sx: 208, sy: 0, sw: 3424, sh: 2140 });
  assert.deepEqual(cut(100), { sx: 416, sy: 0, sw: 3424, sh: 2140 });
  assert.deepEqual(
    picks.filter((id) => STEAM_DECK_PICKS[id] === 100),
    [
      'red-alpine-train-stone-viaduct-autumn-forest-4k',
      'vacuum-tube-amp-amber-glow-oled-4k',
      'hot-air-balloons-misty-river-valley-sunrise-4k',
      'snowy-fjord-cabins-green-purple-aurora-4k',
    ],
  );
  assert.ok(picks.every((id) => [50, 100].includes(STEAM_DECK_PICKS[id])));
});

test('coming from the Steam Deck page preselects 1280x800', () => {
  const origin = 'https://prettyscreens.com';
  const size = resolveBrowsedSize(`${origin}/devices/steam-deck/`, origin, null);
  assert.deepEqual(size, STEAM_DECK_SIZE);
  assert.equal(browsedSizeOption([{ value: 'dl:0', w: 3840, h: 2160 }], size), 'crop:1280x800');
  assert.equal(resolveBrowsedSize(`${origin}/devices/dual-monitor/`, origin, '1280x800'), null);
});
