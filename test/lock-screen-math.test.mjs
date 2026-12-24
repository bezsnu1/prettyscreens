import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LOCK_SCREEN_PRESETS,
  analyzeClockZoneLuminance,
  buildLockScreenHowToTxt,
  clampHomeBlurPx,
  clampHomeDimPct,
  clampLockPanPct,
  clampLockZoomPct,
  clampTopDimmerPct,
  computeCoverCrop,
  panAfterDrag,
  zoomForDrag,
  getLockScreenPreset,
  resolveLockScreenBgFromIndex,
} from '../src/lib/lock-screen-math.ts';

function makeSolidRgba(w, h, r, g, b) {
  const arr = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < arr.length; i += 4) {
    arr[i] = r;
    arr[i + 1] = g;
    arr[i + 2] = b;
    arr[i + 3] = 255;
  }
  return arr;
}

test('LOCK_SCREEN_PRESETS cover flagship iPhone and Android native portrait dimensions', () => {
  assert.equal(LOCK_SCREEN_PRESETS.length, 5);
  const byId = Object.fromEntries(LOCK_SCREEN_PRESETS.map((p) => [p.id, p]));
  assert.equal(byId['iphone-16-pro-max'].width, 1320);
  assert.equal(byId['iphone-16-pro-max'].height, 2868);
  assert.equal(byId['iphone-16-pro-max'].cutout, 'dynamic-island');
  assert.equal(byId['iphone-16-pro'].width, 1206);
  assert.equal(byId['iphone-16-pro'].height, 2622);
  assert.equal(byId['iphone-15-pro-max'].width, 1290);
  assert.equal(byId['iphone-15-pro-max'].height, 2796);
  assert.equal(byId['galaxy-s25-ultra'].width, 1440);
  assert.equal(byId['galaxy-s25-ultra'].height, 3120);
  assert.equal(byId['galaxy-s25-ultra'].cutout, 'punch-hole');
  assert.equal(byId['pixel-9-pro-xl'].width, 1344);
  assert.equal(byId['pixel-9-pro-xl'].height, 2992);
  assert.equal(getLockScreenPreset('unknown-id').id, 'iphone-16-pro-max');
});

test('computeCoverCrop produces centered aspect-fill crops and respects zoom + pan bounds', () => {
  // Landscape 4K image cropped to tall iPhone 16 Pro Max (1320x2868)
  const crop = computeCoverCrop(3840, 2160, 1320, 2868, 100, 0, 0);
  assert.equal(Math.round(crop.sh), 2160);
  assert.ok(Math.abs(crop.sw / crop.sh - 1320 / 2868) < 0.002);
  assert.ok(crop.sx > 1400 && crop.sx < 1460);
  assert.equal(crop.sy, 0);

  // Panning all the way left/right stays inside source image
  const left = computeCoverCrop(3840, 2160, 1320, 2868, 100, -100, 0);
  const right = computeCoverCrop(3840, 2160, 1320, 2868, 100, 100, 0);
  assert.equal(left.sx, 0);
  assert.ok(Math.abs(right.sx + right.sw - 3840) < 0.01);

  // Zooming to 200% halves both sw and sh
  const zoomed = computeCoverCrop(1440, 3120, 1440, 3120, 200, 0, 0);
  assert.equal(Math.round(zoomed.sw), 720);
  assert.equal(Math.round(zoomed.sh), 1560);
  assert.equal(Math.round(zoomed.sx), 360);
  assert.equal(Math.round(zoomed.sy), 780);

  // Clamp helpers enforce valid ranges
  assert.equal(clampLockZoomPct(50), 100);
  assert.equal(clampLockZoomPct(400), 220);
  assert.equal(clampLockPanPct(-999), -100);
  assert.equal(clampLockPanPct(999), 100);
  assert.equal(clampTopDimmerPct(-5), 0);
  assert.equal(clampTopDimmerPct(95), 75);
  assert.equal(clampHomeBlurPx(99), 24);
  assert.equal(clampHomeDimPct(99), 45);
});

test('analyzeClockZoneLuminance flags bright skies and turns crisp after Top Clock Dimmer', () => {
  const w = 100;
  const h = 200;
  // Bright daytime sky in the upper clock zone
  const brightSky = makeSolidRgba(w, h, 220, 232, 245);
  const before = analyzeClockZoneLuminance(brightSky, w, h);
  assert.equal(before.level, 'bright');
  assert.match(before.label, /Bright sky/);
  assert.ok(before.meanLuminance > 125);
  assert.ok(before.recommendedDimmerPct >= 15 && before.recommendedDimmerPct <= 75);

  // Simulate applying the recommended Top Clock Dimmer (~72% effective darkening in the clock zone)
  const effectiveAlpha = (before.recommendedDimmerPct / 100) * 0.72;
  const dimmed = new Uint8ClampedArray(brightSky.length);
  for (let i = 0; i < brightSky.length; i += 4) {
    dimmed[i] = Math.round(brightSky[i] * (1 - effectiveAlpha));
    dimmed[i + 1] = Math.round(brightSky[i + 1] * (1 - effectiveAlpha));
    dimmed[i + 2] = Math.round(brightSky[i + 2] * (1 - effectiveAlpha));
    dimmed[i + 3] = 255;
  }
  const after = analyzeClockZoneLuminance(dimmed, w, h);
  assert.equal(after.level, 'crisp');
  assert.equal(after.label, 'The clock is easy to read');
  assert.equal(after.recommendedDimmerPct, 0);
});

test('resolveLockScreenBgFromIndex resolves valid wallpapers and strictly blocks /motivation/ items', () => {
  const index = [
    {
      slug: 'dolomites-peak-phone',
      title: 'Dolomites Peak',
      category: 'nature',
      tags: ['mountains', 'phone'],
      thumb: '/wallpapers/dolomites-peak-phone/thumb.webp',
      dl: '1440x3120.jpg',
      color: '#182430',
    },
    {
      slug: 'stay-focused-quote-phone',
      title: 'Stay Focused',
      category: 'motivation',
      tags: ['motivation', 'dark'],
      thumb: '/wallpapers/stay-focused-quote-phone/thumb.webp',
      dl: '1440x3120.jpg',
      color: '#000000',
    },
    {
      slug: 'stealth-quote-phone',
      title: 'Stealth Quote',
      category: 'minimal',
      tags: ['dark'],
      thumb: '/wallpapers/stealth-quote-phone/thumb.webp',
      color: '#000000',
    },
  ];

  const ok = resolveLockScreenBgFromIndex('dolomites-peak-phone', index);
  assert.ok(ok);
  assert.equal(ok.full, '/wallpapers/dolomites-peak-phone/1440x3120.jpg');

  assert.equal(resolveLockScreenBgFromIndex('stay-focused-quote-phone', index), null);
  assert.equal(resolveLockScreenBgFromIndex('stealth-quote-phone', index), null);
  assert.equal(resolveLockScreenBgFromIndex('missing-slug', index), null);

  const howTo = buildLockScreenHowToTxt(getLockScreenPreset('iphone-16-pro-max'));
  assert.match(howTo, /1320x2868/);
  assert.match(howTo, /01-lock-screen\.png/);
  assert.match(howTo, /02-home-screen-blur\.png/);
});

test('dragging always moves the picture, also when it has the exact shape of the screen', () => {
  // Same shape at 100%: no spare edge, so the drag zooms in first.
  assert.equal(zoomForDrag(1440, 3120, 1440, 3120, 100, 'y'), 120);
  // A wide photo on a phone already has room sideways, but none up and down.
  assert.equal(zoomForDrag(3840, 2160, 1320, 2868, 100, 'x'), 100);
  assert.equal(zoomForDrag(3840, 2160, 1320, 2868, 100, 'y'), 120);
  assert.equal(zoomForDrag(1440, 3120, 1440, 3120, 160, 'y'), 160);

  // Moving the finger down by 5% of the preview moves the picture down by the same 5%.
  const before = computeCoverCrop(1440, 3120, 1440, 3120, 120, 0, 0);
  const pan = panAfterDrag(0, 0.05, 3120, before.sh);
  const after = computeCoverCrop(1440, 3120, 1440, 3120, 120, 0, pan);
  assert.ok(Math.abs((before.sy - after.sy) / before.sh - 0.05) < 0.002);
  assert.equal(panAfterDrag(0, 5, 3120, before.sh), -100);
  assert.equal(panAfterDrag(30, 0.2, 100, 100), 30);
});
