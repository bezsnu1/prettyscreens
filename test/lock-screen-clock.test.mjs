import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import {
  CLOCK_DATE_MIDDLE,
  CLOCK_DIGITS_BOTTOM,
  CLOCK_DIGITS_TOP,
  CLOCK_WIDGETS_TOP,
  DEPTH_BAND_BOTTOM,
  DEPTH_BAND_TOP,
  drawLockScreenClock,
} from '../src/lib/lock-screen-clock.ts';
import { analyzeClockZoneLuminance, drawTopClockDimmer } from '../src/lib/lock-screen-math.ts';

const read = (file) => fs.readFileSync(file, 'utf8');
const TOOLS = ['src/pages/tools/depth-effect-crop-checker.astro', 'src/scripts/lock-screen-preview.ts'];

/** First and last row with ink, as a share of the height, for the rows from `from` down. */
function inkRows(ctx, w, h, from) {
  const px = ctx.getImageData(0, 0, w, h).data;
  const rows = [];
  for (let y = Math.round(from * h); y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (px[(y * w + x) * 4 + 3] > 127) {
        rows.push(y);
        break;
      }
    }
  }
  return [rows[0] / h, (rows.at(-1) + 1) / h];
}

test('the Depth Effect Checker and the Lock Screen Preview draw the one shared clock', () => {
  for (const file of TOOLS) {
    const src = read(file);
    assert.match(src, /drawLockScreenClock\(/, `${file} must draw the shared clock`);
    assert.doesNotMatch(src, /9:41/, `${file} must not draw a clock of its own`);
  }
});

test('the drawn digits fill the shared space on every phone size and with every font', () => {
  const fonts = fs.readdirSync('scripts/fonts').filter((name) => /\.(ttf|otf|woff2?)$/.test(name));
  assert.ok(fonts.length > 0, 'expected a font file to draw with');
  fonts.forEach((name, i) => {
    assert.ok(GlobalFonts.registerFromPath(`scripts/fonts/${name}`, `ClockTest${i}`), `could not load ${name}`);
    for (const [w, h] of [[440, 956], [1320, 2868], [1179, 2556], [1440, 3120], [1344, 2992]]) {
      const ctx = createCanvas(w, h).getContext('2d');
      ctx.fillStyle = '#fff';
      drawLockScreenClock(ctx, w, h, { date: '', fontFamily: `ClockTest${i}` });
      const [top, bottom] = inkRows(ctx, w, h, 0);
      assert.ok(Math.abs(top - CLOCK_DIGITS_TOP) < 0.003, `${name} ${w}x${h}: digits start at ${top}`);
      assert.ok(Math.abs(bottom - CLOCK_DIGITS_BOTTOM) < 0.003, `${name} ${w}x${h}: digits end at ${bottom}`);
    }
  });
});

test('the clock matches the screenshots on the Apple developer site', () => {
  const near = (value, measured) => assert.ok(Math.abs(value - measured) <= 0.005, `${value} is not near ${measured}`);
  near(CLOCK_DATE_MIDDLE, 0.106);
  near(CLOCK_DIGITS_TOP, 0.133);
  near(CLOCK_DIGITS_BOTTOM, 0.232);
  near(CLOCK_WIDGETS_TOP, 0.252);
});

test('the Depth Effect band covers only the lower edge of the digits', () => {
  const covered = (CLOCK_DIGITS_BOTTOM - DEPTH_BAND_TOP) / (CLOCK_DIGITS_BOTTOM - CLOCK_DIGITS_TOP);
  assert.ok(covered > 0 && covered < 1 / 3, `the band covers ${Math.round(covered * 100)}% of the digits`);
  assert.ok(DEPTH_BAND_BOTTOM > CLOCK_DIGITS_BOTTOM);
});

test('both tools tell visitors that the clock position is an approximation', () => {
  assert.match(read(TOOLS[0]), /The clock position is an approximation/);
  assert.match(read('src/content/tool-copy/tools-depth-effect-crop-checker.md'), /clock position is an approximation/);
  assert.match(read('src/content/tool-copy/tools-lock-screen-preview.md'), /approximate positions[\s\S]*Apple does not publish exact values/);
});

/** A preview-sized picture with one color down to `edge` and another below it, with the dimmer on top. */
function clockContrast(top, rest, edge, dimmerPct = 0) {
  const [w, h] = [440, 956];
  const ctx = createCanvas(w, h).getContext('2d');
  ctx.fillStyle = rest;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, w, h * edge);
  drawTopClockDimmer(ctx, w, h, dimmerPct);
  return analyzeClockZoneLuminance(ctx.getImageData(0, 0, w, h).data, w, h);
}

test('a bright area right behind the clock is reported, whatever is under it', () => {
  const bright = clockContrast('#dcdcdc', '#101418', 0.235);
  assert.equal(bright.level, 'bright');
  assert.ok(bright.meanLuminance > 200, `measured ${bright.meanLuminance}`);

  // The opposite picture: dark behind the clock, bright from just under the digits.
  assert.equal(clockContrast('#101418', '#dcdcdc', 0.235).level, 'crisp');
});

test('the dimmer that Auto sets makes the clock readable, also on pure white', () => {
  for (const top of ['#dcdcdc', '#ffffff', '#909090']) {
    for (const edge of [0.235, 1]) {
      const { recommendedDimmerPct } = clockContrast(top, '#101418', edge);
      assert.ok(recommendedDimmerPct > 0, `${top}: Auto must suggest a dimmer`);
      assert.equal(clockContrast(top, '#101418', edge, recommendedDimmerPct).level, 'crisp', `${top} at ${recommendedDimmerPct}%`);
    }
  }
});

test('Auto counts from the picture without the current dimmer', () => {
  const src = read('src/scripts/lock-screen-preview.ts');
  assert.match(src, /recommendedDimmerPct = contrast\.level === 'bright' \? plain\.recommendedDimmerPct : 0;/);
});
