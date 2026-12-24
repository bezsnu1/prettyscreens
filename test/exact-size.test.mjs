import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { browsedSizeOption, resolveBrowsedSize } from '../src/lib/browsed-size.ts';
import { EXACT_SIZE_PAGES, analyzeScreenMetrics } from '../src/lib/tools-math.ts';

const src = fs.readFileSync('src/lib/resolutions.ts', 'utf8');
const pages = src.split(/\n {2}\{\r?\n {4}slug: /).slice(1);
const ORIGIN = 'https://prettyscreens.com';

test('the browsed size is kept from a resolution page and between wallpaper pages only', () => {
  assert.deepEqual(resolveBrowsedSize(`${ORIGIN}/resolution/2560x1600/`, ORIGIN, null), { w: 2560, h: 1600 });
  assert.deepEqual(resolveBrowsedSize(`${ORIGIN}/wallpaper/some-picture/`, ORIGIN, '1206x2622'), { w: 1206, h: 2622 });
  assert.equal(resolveBrowsedSize(`${ORIGIN}/`, ORIGIN, '1206x2622'), null);
  assert.equal(resolveBrowsedSize(`${ORIGIN}/resolution/`, ORIGIN, '1206x2622'), null);
  assert.equal(resolveBrowsedSize('https://example.com/resolution/2560x1600/', ORIGIN, null), null);
  assert.equal(resolveBrowsedSize('', ORIGIN, '1206x2622'), null);
  assert.equal(resolveBrowsedSize(`${ORIGIN}/wallpaper/some-picture/`, ORIGIN, '1x1"><script>'), null);
});

test('a ready file wins, a cut is offered only when it is not enlarged or turned', () => {
  const wide = [
    { value: 'dl:0', w: 3840, h: 2160 },
    { value: 'dl:1', w: 2560, h: 1440 },
  ];
  assert.equal(browsedSizeOption(wide, { w: 2560, h: 1440 }), 'dl:1');
  assert.equal(browsedSizeOption(wide, { w: 2880, h: 1800 }), 'crop:2880x1800');
  assert.equal(browsedSizeOption(wide, { w: 5120, h: 1440 }), null);
  assert.equal(browsedSizeOption(wide, { w: 1206, h: 2622 }), null);
  assert.equal(browsedSizeOption([{ value: 'dl:0', w: 1290, h: 2796 }], { w: 1206, h: 2622 }), 'crop:1206x2622');
  assert.equal(browsedSizeOption([], { w: 1206, h: 2622 }), null);
});

test('every size page has its own copy of the right length', () => {
  assert.ok(pages.length >= 24);
  const seen = { seoTitle: new Set(), seoDescription: new Set(), intro: new Set() };
  for (const page of pages) {
    const slug = /^'(\d+)x(\d+)'/.exec(page);
    assert.match(page, new RegExp(`width: ${slug[1]},\\s+height: ${slug[2]},`), slug[0]);
    const read = (key) => new RegExp(`${key}:\\s+'((?:[^'\\\\]|\\\\.)*)'`).exec(page)?.[1];
    for (const key of Object.keys(seen)) {
      const value = read(key);
      assert.ok(value && !seen[key].has(value), `${slug[0]} ${key}`);
      seen[key].add(value);
    }
    assert.ok(read('seoTitle').length >= 30 && read('seoTitle').length <= 60, `${slug[0]} title ${read('seoTitle').length}`);
    assert.ok(read('seoDescription').length >= 120 && read('seoDescription').length <= 160, `${slug[0]} description ${read('seoDescription').length}`);
  }
});

test('the screen finder sends exact sizes to their own page', () => {
  for (const size of EXACT_SIZE_PAGES) assert.ok(src.includes(`slug: '${size}'`), size);
  const galaxy = analyzeScreenMetrics({ screenWidth: 360, screenHeight: 780, viewportWidth: 360, viewportHeight: 660, dpr: 3 });
  assert.equal(galaxy.ctaHref, '/resolution/1080x2340/');
  assert.doesNotMatch(galaxy.advice, /Super Retina/);
  const iphone = analyzeScreenMetrics({ screenWidth: 402, screenHeight: 874, viewportWidth: 402, viewportHeight: 740, dpr: 3 });
  assert.equal(iphone.ctaHref, '/resolution/1206x2622/');
  const laptop = analyzeScreenMetrics({ screenWidth: 1707, screenHeight: 1067, viewportWidth: 1707, viewportHeight: 940, dpr: 1.5 });
  assert.equal(laptop.ctaHref, '/resolution/2560x1600/');
});
