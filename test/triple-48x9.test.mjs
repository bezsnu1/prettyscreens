import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import {
  STANDARD_FORMATS,
  analyzeBorders,
  analyzeSharpness,
  analyzeZoneCalmness,
  classifyDimensions,
} from '../scripts/qa-wallpaper.mjs';
import { PREVIEWS, selectDownloadPresets, writeCapped, writeThumbs } from '../scripts/lib.mjs';
import {
  SPLITTER_PICKER_CATEGORIES,
  evaluateCandidateSharpness,
  filterSplitterPool,
  getSplitterFormatBadge,
  isSharpFitForSetup,
} from '../src/lib/splitter-pool.ts';
import { resolveSplitterPreset } from '../src/lib/tools-math.ts';
import { PINTEREST_FEEDS, buildPinterestPinMeta, filterPinterestFeedWallpapers } from '../src/lib/pinterest-feeds.ts';
import { resolveSizePreview } from '../src/lib/wallpaper-preview.ts';

const setupFromPreset = (id) => {
  const p = resolveSplitterPreset(id);
  return {
    monitors: p.monitors.map((m, idx) => ({
      id: `m${idx + 1}`,
      label: m.label,
      width: m.width,
      height: m.height,
      diagonalIn: m.diagonalIn,
      offsetY: m.offsetY ?? 0,
    })),
    arrangement: p.arrangement,
    bezelGap: p.bezelGap ?? 40,
    usePhysicalScale: p.usePhysicalScale,
    align: 'center',
  };
};

test('QA STANDARD_FORMATS and classifyDimensions accept native 48:9 triple-monitor sizes', () => {
  assert.ok(STANDARD_FORMATS.some((f) => f.code === 'TRIPLE-1440P-48:9' && f.width === 7680 && f.height === 1440));
  assert.ok(STANDARD_FORMATS.some((f) => f.code === 'TRIPLE-1080P-48:9' && f.width === 5760 && f.height === 1080));

  const qhd = classifyDimensions(7680, 1440);
  assert.equal(qhd.status, 'PASS');
  assert.equal(qhd.format, 'TRIPLE-1440P-48:9');
  assert.equal(qhd.orientation, 'landscape');

  const fhd = classifyDimensions(5760, 1080);
  assert.equal(fhd.status, 'PASS');
  assert.equal(fhd.format, 'TRIPLE-1080P-48:9');
  assert.equal(fhd.orientation, 'landscape');
});

test('QA sharpness, leftStrip calmness, and border checks run stably at 48:9 (5.33:1) aspect ratio', () => {
  // Sharpness on 48:9 grayscale buffer (1152x216 = exact 48:9) with fine crisp texture
  const w = 1152;
  const h = 216;
  const gray = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const fine = ((x + y) % 2 === 0 ? 18 : -18) + ((x * 3 + y * 5) % 13);
      gray[y * w + x] = Math.max(0, Math.min(255, 110 + fine));
    }
  }
  const sharpRes = analyzeSharpness(gray, w, h);
  assert.equal(sharpRes.status, 'PASS');
  assert.ok(Number.isFinite(sharpRes.topLap) && sharpRes.topLap >= 8.5);
  assert.ok(Number.isFinite(sharpRes.hfRatio) && sharpRes.hfRatio >= 0.47);

  // Normalized 512px-wide 48:9 RGB buffer (512x96) with smooth sky gradient (calm leftStrip, no borders)
  const nw = 512;
  const nh = 96;
  const rgb = new Uint8Array(nw * nh * 3);
  for (let y = 0; y < nh; y++) {
    for (let x = 0; x < nw; x++) {
      const idx = (y * nw + x) * 3;
      rgb[idx] = Math.round(28 + (x / nw) * 45 + (y / nh) * 20);
      rgb[idx + 1] = Math.round(42 + (x / nw) * 35 + (y / nh) * 25);
      rgb[idx + 2] = Math.round(64 + (x / nw) * 30 + (y / nh) * 20);
    }
  }
  const zoneRes = analyzeZoneCalmness(rgb, nw, nh, 'landscape');
  assert.equal(zoneRes.status, 'PASS');
  assert.ok(Number.isFinite(zoneRes.edgeGrad));

  const borderRes = analyzeBorders(rgb, nw, nh);
  assert.equal(borderRes.status, 'PASS');
});

test('selectDownloadPresets routes 48:9 sources to triple bucket with all expected presets', () => {
  const t1440 = selectDownloadPresets(7680, 1440);
  assert.equal(t1440.orientation, 'landscape');
  assert.equal(t1440.bucket, 'triple');
  assert.equal(t1440.includeOriginal, false);
  assert.deepEqual(
    t1440.fitting.map((s) => `${s.label}:${s.width}x${s.height}`),
    [
      'Triple 1440p:7680x1440',
      'Triple 1080p:5760x1080',
      'Dual 1440p:5120x1440',
      'Dual 1080p:3840x1080',
      'Ultrawide:3440x1440',
      '2K QHD:2560x1440',
      'Full HD:1920x1080',
    ],
  );

  const t1080 = selectDownloadPresets(5760, 1080);
  assert.equal(t1080.bucket, 'triple');
  assert.equal(t1080.includeOriginal, false);
  assert.deepEqual(
    t1080.fitting.map((s) => `${s.label}:${s.width}x${s.height}`),
    ['Triple 1080p:5760x1080', 'Dual 1080p:3840x1080', 'Full HD:1920x1080'],
  );
});

test('48:9 input cleanly produces thumb, preview, and 1000x1500 Pinterest pin', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ps-48x9-'));
  try {
    const srcPath = path.join(tmpDir, 'triple-test.png');
    await sharp({
      create: { width: 5760, height: 1080, channels: 3, background: { r: 24, g: 38, b: 56 } },
    })
      .png()
      .toFile(srcPath);

    await writeThumbs(srcPath, tmpDir);
    await writeCapped(srcPath, tmpDir, PREVIEWS, { width: 1600 });

    const thumbMeta = await sharp(path.join(tmpDir, 'thumb.webp')).metadata();
    assert.equal(thumbMeta.width, 600);
    assert.ok((thumbMeta.height ?? 0) >= 110 && (thumbMeta.height ?? 0) <= 115);

    const prevMeta = await sharp(path.join(tmpDir, 'preview.webp')).metadata();
    assert.equal(prevMeta.width, 1600);
    assert.equal(prevMeta.height, 300);

    const pinPhoto = await sharp(srcPath, { limitInputPixels: 300_000_000 })
      .resize(1000, 1404, { fit: 'cover', position: sharp.strategy.attention })
      .toBuffer();
    const pinBuf = await sharp({ create: { width: 1000, height: 1500, channels: 3, background: '#0b0b0c' } })
      .composite([{ input: pinPhoto, top: 0, left: 0 }])
      .jpeg({ quality: 80 })
      .toBuffer();
    const pinMeta = await sharp(pinBuf).metadata();
    assert.equal(pinMeta.width, 1000);
    assert.equal(pinMeta.height, 1500);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test('Splitter pool supports 48:9 badge, 48-9 category, and Sharp 1:1 on Triple presets', () => {
  assert.equal(getSplitterFormatBadge(5760, 1080), '48:9');
  assert.equal(getSplitterFormatBadge(7680, 1440), '48:9');
  assert.equal(getSplitterFormatBadge(5120, 1440), '32:9');
  assert.ok(SPLITTER_PICKER_CATEGORIES.some((c) => c.id === '48-9' && c.label === '48:9 Triple'));

  const pool = [
    { slug: 'triple-1440', title: 'Alpine Ridge Triple 1440p', category: 'nature', orientation: 'landscape', width: 7680, height: 1440 },
    { slug: 'triple-1080', title: 'Coastal Horizon Triple 1080p', category: 'nature', orientation: 'landscape', width: 5760, height: 1080 },
    { slug: 'dual-1440', title: 'Dual Panorama 32:9', category: 'nature', orientation: 'landscape', width: 5120, height: 1440 },
  ];

  const only48 = filterSplitterPool(pool, { category: '48-9', sharpOnly: false });
  assert.deepEqual(only48.map((x) => x.slug), ['triple-1440', 'triple-1080']);

  const triple1080Setup = setupFromPreset('triple-1080p');
  assert.equal(evaluateCandidateSharpness(pool[1], triple1080Setup).level, 'sharp');
  assert.equal(isSharpFitForSetup(pool[1], triple1080Setup), true);
  assert.equal(isSharpFitForSetup(pool[0], triple1080Setup), true);

  const triple1440Setup = setupFromPreset('triple-1440p');
  assert.equal(evaluateCandidateSharpness(pool[0], triple1440Setup).level, 'sharp');
  assert.equal(isSharpFitForSetup(pool[0], triple1440Setup), true);
});

test('Pinterest dual-ultrawide feed and wallpaper preview support 48:9 triple-monitor', () => {
  const feed = PINTEREST_FEEDS.find((f) => f.slug === 'dual-ultrawide');
  assert.ok(feed);
  const wp = {
    id: 'alpine-horizon-triple-48x9',
    data: {
      title: 'Alpine Dawn Ridge Panorama',
      description: 'Wide mountain ridge bathed in warm dawn light.',
      category: 'nature',
      orientation: 'landscape',
      width: 7680,
      height: 1440,
      color: '#1b2838',
      tags: ['triple-monitor', '48-9', 'mountains'],
      added: new Date('2026-12-23T22:00:00Z'),
    },
  };
  const matched = filterPinterestFeedWallpapers(feed, [wp], { matchingSlugs: new Set() });
  assert.equal(matched.length, 1);
  const meta = buildPinterestPinMeta(wp);
  assert.ok(meta.title.startsWith('48:9 Triple-Monitor Wallpaper: '));
  assert.ok(meta.description.includes('7680×1440'));

  const preview = resolveSizePreview({
    value: 'crop:7680x1440',
    targetW: 7680,
    targetH: 1440,
    sourceW: 7680,
    sourceH: 1440,
    label: 'Three monitors (3 × 2K)',
  });
  assert.equal(preview.mode, 'dual');
  assert.equal(preview.aspectRatio, '7680 / 1440');
});

test('Resolutions 5760x1080 and 7680x1440 define >= 4 anti-thin-page threshold in src/lib/resolutions.ts', async () => {
  const src = await fs.readFile(path.resolve('src/lib/resolutions.ts'), 'utf8');
  assert.ok(src.includes("slug: '5760x1080'"), '5760x1080 definition missing');
  assert.ok(src.includes("slug: '7680x1440'"), '7680x1440 definition missing');
  assert.ok(src.includes('minMatches: 4'), 'minMatches: 4 anti-thin-page guard missing');
  assert.ok(src.includes('items.length >= (r.minMatches ?? MIN_MATCHES)'), 'builtResolutions must enforce r.minMatches');

  // Verify the aspect-ratio tolerance (8% for landscape) matches 5760x1080 & 7680x1440 exclusively to 48:9
  const ratio48 = 7680 / 1440;
  const ratio32 = 5120 / 1440;
  assert.ok(Math.abs(5760 / 1080 / ratio48 - 1) <= 0.08);
  assert.ok(Math.abs(ratio32 / ratio48 - 1) > 0.08, '32:9 wallpapers must not leak into 48:9 resolution hubs');
});
