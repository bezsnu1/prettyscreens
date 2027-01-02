import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DEPTH_BAND_BOTTOM, DEPTH_BAND_TOP, CLOCK_DIGITS_BOTTOM, CLOCK_DIGITS_TOP } from '../src/lib/lock-screen-clock.ts';

const TOOL = 'src/pages/tools/depth-effect-crop-checker.astro';
const GUIDES = [
  'src/content/guides/iphone-android-lock-screen-depth-effect-framing-guide.md',
  'src/content/guides/iphone-16-17-pro-lock-screen-depth-effect-guide.md',
  'src/content/guides/ios-26-liquid-glass-spatial-lock-screen-wallpapers.md',
];
const read = (file) => fs.readFileSync(file, 'utf8');

/** The band the tool really draws, in whole percent of the screen height. */
function toolBand() {
  const src = read(TOOL);
  assert.ok(src.includes('const bandTop = H * DEPTH_BAND_TOP;'), 'the tool must draw the shared band top');
  assert.ok(src.includes('const bandH = H * (DEPTH_BAND_BOTTOM - DEPTH_BAND_TOP);'), 'the tool must draw the shared band height');
  return [Math.round(DEPTH_BAND_TOP * 100), Math.round(DEPTH_BAND_BOTTOM * 100)];
}

/** The clock digits that the tools draw, in whole percent of the screen height. */
const DIGITS = [Math.round(CLOCK_DIGITS_TOP * 100), Math.round(CLOCK_DIGITS_BOTTOM * 100)];

const RANGE = /(\d+(?:\.\d+)?)\s*%?\s*(?:–|-|to|and)\s*(\d+(?:\.\d+)?)\s*%/g;
const percentRanges = (text) => [...text.matchAll(RANGE)].map((m) => [Number(m[1]), Number(m[2])]);

function textFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const file = path.join(dir, e.name);
    if (e.isDirectory()) return file === path.join('src', 'content', 'wallpapers') ? [] : textFiles(file);
    return /\.(md|astro|ts|mjs)$/.test(e.name) ? [file] : [];
  });
}

test('every page that gives a Depth Effect height uses the band drawn by the tool', () => {
  const [top, bottom] = toolBand();
  const wrong = [];
  let found = 0;
  for (const file of textFiles('src')) {
    read(file).split('\n').forEach((line, i) => {
      // Look sentence by sentence, so a clock or widget range next to the band is not mistaken for it.
      for (const sentence of line.split(/(?<=[.?!])\s/)) {
        if (!/depth.effect|crest|silhouette|green band|sweet spot|subject (?:tip|peak|apex)/i.test(sentence)) continue;
        for (const [a, b] of percentRanges(sentence)) {
          // The position of the clock digits may be named in the same sentence.
          if (a === DIGITS[0] && b === DIGITS[1]) continue;
          found += 1;
          if (a !== top || b !== bottom) wrong.push(`${file}:${i + 1}: ${a}–${b}%`);
        }
      }
    });
  }
  assert.deepEqual(wrong, [], `Depth Effect band must be ${top}–${bottom}%`);
  assert.ok(found >= 15, `expected to check at least 15 mentions, got ${found}`);
});

test('the three framing guides state the tool band and say it is only a guide', () => {
  const [top, bottom] = toolBand();
  for (const file of GUIDES) {
    const src = read(file);
    assert.ok(percentRanges(src).some(([a, b]) => a === top && b === bottom), `${file} must state ${top}–${bottom}%`);
    assert.match(src, /They are a guide, not an Apple rule/, `${file} must say that the band is a guide`);
    for (const [, row] of src.matchAll(/<tr>([\s\S]*?)<\/tr>/g)) {
      if (!/Depth Effect overlap/.test(row)) continue;
      assert.deepEqual(percentRanges(row), [[top, bottom]], `${file}: the zone table must use the tool band`);
    }
  }
});

test('Depth Effect pixel ranges are the tool band at each screen height', () => {
  const [top, bottom] = toolBand();
  const px = (height) => [Math.round((height * top) / 100), Math.round((height * bottom) / 100)];
  const guide = read('src/content/guides/iphone-16-17-pro-lock-screen-depth-effect-guide.md');

  const rows = [...guide.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map((m) => m[1]).filter((row) => /y = /.test(row));
  assert.equal(rows.length, 4, 'expected four screen sizes in the pixel table');
  for (const row of rows) {
    const height = Number(row.match(/\d{4} × (\d{4})/)[1]);
    const range = row.match(/y = (\d+) px – (\d+) px/).slice(1).map(Number);
    assert.deepEqual(range, px(height), `wrong band for a ${height} px tall screen`);
  }

  const [a, b] = px(2622);
  assert.ok(guide.includes(`between y = ${a} px and y = ${b} px`), 'quick answer must use the 1206×2622 band');

  const framing = read('src/content/guides/iphone-android-lock-screen-depth-effect-framing-guide.md');
  const [c, d] = px(3120);
  assert.ok(framing.includes(`between y = ${c} px and y = ${d} px`), 'FAQ must use the 1440×3120 band');
  const digits = [CLOCK_DIGITS_TOP, CLOCK_DIGITS_BOTTOM].map((share) => Math.round(3120 * share));
  assert.ok(
    framing.includes(`from about y = ${digits[0]} px to y = ${digits[1]} px (${DIGITS[0]}% to ${DIGITS[1]}% from the top)`),
    'FAQ must use the clock digits drawn by the tools',
  );
});

test('no guide table lists the iPhone 17 as a 6.1-inch or 1179×2556 phone', () => {
  for (const name of fs.readdirSync('src/content/guides')) {
    const src = read(path.join('src/content/guides', name));
    for (const [, row] of src.matchAll(/<tr>([\s\S]*?)<\/tr>/g)) {
      if (!/iPhone[^<]*\b17\b(?!\s*(?:e|Pro Max))/.test(row)) continue;
      assert.doesNotMatch(row, /1179|6\.1/, `${name}: iPhone 17 has a 6.3-inch 1206×2622 screen`);
    }
  }
  const guide = read('src/content/guides/iphone-16-17-pro-lock-screen-depth-effect-guide.md');
  const row = [...guide.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map((m) => m[1]).find((r) => r.includes('1206 × 2622'));
  assert.match(row, /\/ 17 \//, 'iPhone 17 must be in the 1206×2622 row');
});
