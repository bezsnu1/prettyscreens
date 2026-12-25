import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import {
  classifyAmoledTier,
  computeTrueBlackFromPixels,
  estimateOledBatterySaverPct,
  getAllAmoledScores,
  getAmoledScore,
} from '../src/lib/amoled-score.ts';
import {
  bestPaletteDeltaE,
  DESK_LED_PRESETS,
  hexDeltaE,
  matchPercentFromDeltaE,
  normalizeHex,
} from '../src/lib/color-match.ts';
import { SETUP_PACKS } from '../src/lib/setup-packs.ts';
import {
  buildPinOverlaySvg,
  PIN_HEIGHT,
  PIN_WIDTH,
  renderPinterestPinBuffer,
  resolvePinFormatBadge,
  resolvePinStyle,
  wrapPinTitle,
} from '../scripts/generate-pinterest-pins.mjs';

test('AMOLED True Black % calculator measures pure #000000 and <3% luminance pixels accurately', () => {
  // 4 pixels: 2 pure #000000, 1 near-black rgb(4,4,4) (<3% luma), 1 mid-gray rgb(120,120,120)
  const rgba = new Uint8ClampedArray([
    0, 0, 0, 255,
    0, 0, 0, 255,
    4, 4, 4, 255,
    120, 120, 120, 255,
  ]);
  const res = computeTrueBlackFromPixels(rgba, 4);
  assert.equal(res.totalPixels, 4);
  assert.equal(res.pureBlackPct, 50);
  assert.equal(res.trueBlackPct, 75);
  assert.equal(res.batterySaverPct, 45);
  assert.equal(res.tier, 'Ultra Saver');

  // Dark gray rgb(30,30,30) (~11.7% luma) must NOT count as <3% true black
  const darkGray = new Uint8ClampedArray([30, 30, 30, 255, 30, 30, 30, 255]);
  const grayRes = computeTrueBlackFromPixels(darkGray, 4);
  assert.equal(grayRes.trueBlackPct, 0);
  assert.equal(grayRes.tier, 'Dark');

  assert.equal(classifyAmoledTier(85), 'Ultra Saver');
  assert.equal(classifyAmoledTier(52), 'True AMOLED');
  assert.equal(classifyAmoledTier(25), 'OLED Friendly');
  assert.equal(estimateOledBatterySaverPct(100), 60);

  // Verify precomputed src/data/amoled-scores.json has valid measured scores
  const scores = getAllAmoledScores();
  const keys = Object.keys(scores);
  assert.ok(keys.length >= 50, `Expected >=50 measured AMOLED/dark scores, found ${keys.length}`);
  const sample = getAmoledScore('amoled-backlit-dandelion-seed-head-black-phone');
  assert.ok(sample && sample.tb >= 70 && sample.tier === 'Ultra Saver');
});

test('CIELAB Desk LED color matcher normalizes HEX, computes perceptual Delta E, and ranks palettes', () => {
  assert.equal(normalizeHex('#00E5FF'), '#00e5ff');
  assert.equal(normalizeHex('f0a'), '#ff00aa');
  assert.equal(normalizeHex('invalid'), null);

  assert.equal(hexDeltaE('#00e5ff', '#00e5ff'), 0);
  const closeCyan = hexDeltaE('#00e5ff', '#1ad4eb');
  const farRed = hexDeltaE('#00e5ff', '#ef4444');
  assert.ok(closeCyan < 15, `Expected close cyan dE < 15, got ${closeCyan}`);
  assert.ok(farRed > 60, `Expected cyan vs red dE > 60, got ${farRed}`);

  // Dark wallpaper with cyan accent in palette still matches Cyber Cyan desk LED
  const darkWithCyan = bestPaletteDeltaE('#00e5ff', ['#080808', '#101418', '#08d8f0']);
  const darkWithAmber = bestPaletteDeltaE('#00e5ff', ['#080808', '#381808', '#ff9e44']);
  assert.ok(darkWithCyan < 15);
  assert.ok(darkWithCyan < darkWithAmber);
  assert.ok(matchPercentFromDeltaE(darkWithCyan) >= 80);

  // Every built-in Desk LED preset has a valid 6-char hex
  assert.ok(DESK_LED_PRESETS.length >= 6);
  for (const p of DESK_LED_PRESETS) {
    assert.ok(normalizeHex(p.hex), `Invalid preset hex for ${p.id}`);
  }
});

test('All Complete Setup Packs reference real active non-retired wallpapers and valid HEX palettes', async () => {
  const retired = new Set(JSON.parse(await fs.readFile(path.resolve('src/data/retired.json'), 'utf8')));
  const seenSlugs = new Set();
  assert.ok(SETUP_PACKS.length >= 5);

  for (const pack of SETUP_PACKS) {
    assert.ok(!seenSlugs.has(pack.slug), `Duplicate pack slug: ${pack.slug}`);
    seenSlugs.add(pack.slug);
    assert.equal(pack.palette.length, 5);
    for (const hex of pack.palette) {
      assert.ok(normalizeHex(hex), `Invalid hex ${hex} in pack ${pack.slug}`);
    }
    for (const wpSlug of [pack.desktopSlug, pack.wideSlug, pack.phoneSlug]) {
      assert.ok(!retired.has(wpSlug), `Pack ${pack.slug} references retired wallpaper ${wpSlug}`);
      const jsonPath = path.resolve('src/content/wallpapers', `${wpSlug}.json`);
      const raw = JSON.parse(await fs.readFile(jsonPath, 'utf8'));
      assert.ok(raw.width > 0 && raw.height > 0);
    }
  }
});

test('Pinterest 2:3 pin generator resolves styles, wraps titles cleanly, and renders crisp 1000x1500 JPEGs', async () => {
  assert.equal(resolvePinStyle({ orientation: 'portrait', width: 1440, height: 3120 }), 'phone');
  assert.equal(resolvePinStyle({ orientation: 'landscape', width: 5760, height: 1080 }), 'desk');
  assert.equal(resolvePinStyle({ orientation: 'landscape', width: 3840, height: 2160 }, 'phone'), 'phone');

  assert.ok(resolvePinFormatBadge({ orientation: 'landscape', width: 5760, height: 1080 }).includes('48:9'));
  assert.ok(
    resolvePinFormatBadge({ orientation: 'portrait', width: 1440, height: 3120 }, { tb: 88, pb: 70, save: 53 }).includes('88% OLED'),
  );

  const wrapped = wrapPinTitle('Horseshoe Bend Canyon at Sunset Glow', 28, 2);
  assert.deepEqual(wrapped, ['Horseshoe Bend Canyon at', 'Sunset Glow']);

  const svg = buildPinOverlaySvg({
    style: 'phone',
    meta: {
      title: 'Midnight & Obsidian <OLED> Dunes',
      category: 'dark',
      width: 1440,
      height: 3120,
      color: '#080808',
      palette: ['#080808', '#182838', '#90a8c0'],
    },
    amoledScore: { tb: 85, pb: 78, save: 51 },
  });
  assert.ok(svg.includes('&amp;') && svg.includes('&lt;OLED&gt;'), 'SVG must XML-escape metadata');

  // Render real 1000x1500 JPEGs for both phone and 48:9 desk styles using synthetic sharp images
  const phoneSrc = await sharp({
    create: { width: 400, height: 800, channels: 3, background: { r: 12, g: 24, b: 42 } },
  })
    .png()
    .toBuffer();
  const phonePin = await renderPinterestPinBuffer({
    sourceBuffer: phoneSrc,
    meta: {
      title: 'Obsidian Midnight Mountain Peak',
      category: 'dark',
      orientation: 'portrait',
      width: 1440,
      height: 3120,
      color: '#080808',
      palette: ['#080808', '#182838', '#7898b8', '#c8d8e8'],
    },
    amoledScore: { tb: 84, pb: 72, save: 50 },
  });
  assert.equal(phonePin.style, 'phone');
  const phoneMeta = await sharp(phonePin.buffer).metadata();
  assert.equal(phoneMeta.width, PIN_WIDTH);
  assert.equal(phoneMeta.height, PIN_HEIGHT);
  assert.equal(phoneMeta.format, 'jpeg');

  const tripleSrc = await sharp({
    create: { width: 1200, height: 225, channels: 3, background: { r: 160, g: 82, b: 45 } },
  })
    .png()
    .toBuffer();
  const triplePin = await renderPinterestPinBuffer({
    sourceBuffer: tripleSrc,
    meta: {
      title: 'Horseshoe Bend Canyon at Sunset Glow',
      category: 'nature',
      orientation: 'landscape',
      width: 5760,
      height: 1080,
      color: '#381808',
      palette: ['#381808', '#784830', '#c07848', '#d89078'],
    },
  });
  assert.equal(triplePin.style, 'desk');
  const tripleMeta = await sharp(triplePin.buffer).metadata();
  assert.equal(tripleMeta.width, PIN_WIDTH);
  assert.equal(tripleMeta.height, PIN_HEIGHT);
  assert.equal(tripleMeta.format, 'jpeg');
});
