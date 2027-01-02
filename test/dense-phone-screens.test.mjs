import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { isTallEnoughForPhoneCrop, screenPixels } from '../src/lib/wallpaper-preview.ts';

const read = (rel) => fs.readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');

test('screenPixels gives the real size of the densest phones', () => {
  assert.deepEqual(screenPixels(384, 832, 3.75), { w: 1440, h: 3120 }, 'Galaxy S24, S25 and S26 Ultra at QHD+');
  assert.deepEqual(screenPixels(384, 832, 3.5), { w: 1344, h: 2912 });
  assert.deepEqual(screenPixels(440, 956, 3), { w: 1320, h: 2868 }, 'iPhone Pro Max');
  assert.deepEqual(screenPixels(1920, 1080, 1), { w: 1920, h: 1080 });
});

test('screenPixels copes with a missing ratio, extreme zoom and a tiny screen', () => {
  assert.deepEqual(screenPixels(1920, 1080, undefined), { w: 1920, h: 1080 });
  assert.deepEqual(screenPixels(1920, 1080, 10), { w: 7680, h: 4320 });
  assert.deepEqual(screenPixels(100, 100, 1), { w: 320, h: 320 });
});

test('a 4K picture still gets an upright crop on a Galaxy Ultra', () => {
  assert.equal(isTallEnoughForPhoneCrop(2160, 832, 3.75), true);
  assert.equal(isTallEnoughForPhoneCrop(2160, 956, 3), true);
  assert.equal(isTallEnoughForPhoneCrop(1080, 832, 3.75), false, 'a 1080p picture is too small');
});

test('the wallpaper page and Discover both use the real screen size', () => {
  for (const file of ['src/scripts/wallpaper-page.ts', 'src/scripts/discover.ts']) {
    const src = read(file);
    assert.match(src, /screenPixels\(window\.screen\.width, window\.screen\.height, window\.devicePixelRatio\)/, file);
    assert.doesNotMatch(src, /devicePixelRatio \|\| 1, 3\)/, file);
  }
});
