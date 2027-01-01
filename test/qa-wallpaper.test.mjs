import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import sharp from 'sharp';
import {
  classifyDimensions,
  analyzeSharpness,
  analyzeZoneCalmness,
  measureAmoledBlack,
  analyzeTonalDepth,
  analyzeColorQuality,
  analyzeBorders,
  inspectWallpaperFile,
  assertWallpaperQuality,
  formatReport,
} from '../scripts/qa-wallpaper.mjs';
import {
  computeSignature,
  checkSimilarity,
  loadCatalogSignatures,
  signatureDistanceDetail,
  countSharedSpecificTokens,
} from '../scripts/similar-check.mjs';
import { processInboxBatch } from '../scripts/auto-inbox.mjs';
import { CONTENT_DIR, PUBLIC_DIR } from '../scripts/lib.mjs';

const execFileAsync = promisify(execFile);

/**
 * Builds a synthetic sharp RGB buffer with calm left/top UI zone,
 * natural macro tonal contrast, and crisp 1px micro-detail in the subject area.
 */
function makeSyntheticWallpaper(
  width,
  height,
  { busyZone = false, amoled = false, color = [30, 120, 70], phase = 0 } = {},
) {
  const rgb = Buffer.alloc(width * height * 3);
  const isPortrait = height > width;
  for (let y = 0; y < height; y++) {
    const ny = y / Math.max(1, height - 1);
    for (let x = 0; x < width; x++) {
      const nx = x / Math.max(1, width - 1);
      const idx = (y * width + x) * 3;
      const inZone = isPortrait ? y < height * 0.36 : x < width * 0.28;
      if (inZone && !busyZone) {
        if (amoled) {
          rgb[idx] = 0;
          rgb[idx + 1] = 0;
          rgb[idx + 2] = 0;
        } else {
          // Gentle, calm gradient in the UI zone (low edge gradient, natural tone)
          const shade = Math.round((isPortrait ? ny : nx) * 18);
          rgb[idx] = Math.max(0, Math.min(255, color[0] - 12 + shade));
          rgb[idx + 1] = Math.max(0, Math.min(255, color[1] - 12 + shade));
          rgb[idx + 2] = Math.max(0, Math.min(255, color[2] - 12 + shade));
        }
        continue;
      }
      if (amoled && !busyZone && ((isPortrait && y < height * 0.65) || (!isPortrait && x < width * 0.65))) {
        rgb[idx] = 0;
        rgb[idx + 1] = 0;
        rgb[idx + 2] = 0;
        continue;
      }
      // Natural macro lighting contour + crisp 1px micro-texture
      const macro = Math.round(
        Math.sin((nx * 2.2 + phase) * Math.PI) * 38 + Math.cos((ny * 1.6 + phase * 0.5) * Math.PI) * 28,
      );
      const hash = ((x * 73856093) ^ (y * 19349663)) & 255;
      const edge = ((x ^ y) & 1) ? 26 : -26;
      const stripe = busyZone && inZone ? (((x + y) & 2) ? 95 : -95) : 0;
      const delta = macro + Math.round((hash - 128) * 0.2) + edge + stripe;
      rgb[idx] = Math.max(0, Math.min(255, color[0] + delta));
      rgb[idx + 1] = Math.max(0, Math.min(255, color[1] + delta));
      rgb[idx + 2] = Math.max(0, Math.min(255, color[2] + delta));
    }
  }
  return rgb;
}

/** Paints hard solid border bars onto a copy of an RGB buffer. */
function addBorders(srcRgb, width, height, { top = 0, bottom = 0, left = 0, right = 0, barColor = [0, 0, 0] } = {}) {
  const rgb = Buffer.from(srcRgb);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (y < top || y >= height - bottom || x < left || x >= width - right) {
        const idx = (y * width + x) * 3;
        rgb[idx] = barColor[0];
        rgb[idx + 1] = barColor[1];
        rgb[idx + 2] = barColor[2];
      }
    }
  }
  return rgb;
}

test('classifyDimensions recognizes all 4 exact standards, warns non-standard, fails low-res', () => {
  assert.equal(classifyDimensions(3840, 2160).status, 'PASS');
  assert.equal(classifyDimensions(3840, 2160).format, '4K-16:9');
  assert.equal(classifyDimensions(3840, 1600).status, 'PASS');
  assert.equal(classifyDimensions(3840, 1600).format, 'UW-21:9');
  assert.equal(classifyDimensions(5120, 1440).status, 'PASS');
  assert.equal(classifyDimensions(5120, 1440).format, 'DUAL-32:9');
  assert.equal(classifyDimensions(1440, 3120).status, 'PASS');
  assert.equal(classifyDimensions(1440, 3120).format, 'PHONE-QHD+');

  assert.equal(classifyDimensions(3440, 1440).status, 'WARN');
  assert.equal(classifyDimensions(1440, 2560).status, 'WARN');

  assert.equal(classifyDimensions(1920, 1080).status, 'FAIL');
  assert.equal(classifyDimensions(720, 1280).status, 'FAIL');
});

test('analyzeSharpness passes crisp detail and fails flat or bicubic-upscaled images', async () => {
  const w = 1280;
  const h = 720;
  const sharpRgb = makeSyntheticWallpaper(w, h);
  const sharpGray = await sharp(sharpRgb, { raw: { width: w, height: h, channels: 3 } }).greyscale().raw().toBuffer();
  const sharpRes = analyzeSharpness(sharpGray, w, h);
  assert.equal(sharpRes.status, 'PASS', `expected PASS, got ${JSON.stringify(sharpRes)}`);

  // Soft gradient (flat)
  const flatGray = Buffer.alloc(w * h);
  for (let y = 0; y < h; y++) flatGray.fill(Math.round((y / h) * 180), y * w, (y + 1) * w);
  const flatRes = analyzeSharpness(flatGray, w, h);
  assert.equal(flatRes.status, 'FAIL');

  // Downscale 3x and bicubic-upscale back -> low HF ratio (waxy/upscaled)
  const downBuf = await sharp(sharpRgb, { raw: { width: w, height: h, channels: 3 } })
    .resize(Math.round(w / 3), Math.round(h / 3))
    .png()
    .toBuffer();
  const upGray = await sharp(downBuf).resize(w, h, { kernel: 'cubic' }).greyscale().raw().toBuffer();
  const upRes = analyzeSharpness(upGray, w, h);
  assert.equal(upRes.status, 'FAIL', `expected upscaled image to FAIL, got ${JSON.stringify(upRes)}`);
});

test('analyzeZoneCalmness checks top 34% on portrait and left 25% on landscape', () => {
  const calmPhone = makeSyntheticWallpaper(240, 512, { busyZone: false });
  const busyPhone = makeSyntheticWallpaper(240, 512, { busyZone: true });
  const calmPhoneRes = analyzeZoneCalmness(calmPhone, 240, 512, 'portrait');
  const busyPhoneRes = analyzeZoneCalmness(busyPhone, 240, 512, 'portrait');
  assert.equal(calmPhoneRes.zone, 'clock-top-34%');
  assert.equal(calmPhoneRes.status, 'PASS');
  assert.equal(busyPhoneRes.status, 'WARN');

  const calmDesk = makeSyntheticWallpaper(512, 288, { busyZone: false });
  const busyDesk = makeSyntheticWallpaper(512, 288, { busyZone: true });
  const calmDeskRes = analyzeZoneCalmness(calmDesk, 512, 288, 'landscape');
  const busyDeskRes = analyzeZoneCalmness(busyDesk, 512, 288, 'landscape');
  assert.equal(calmDeskRes.zone, 'icons-left-25%');
  assert.equal(calmDeskRes.status, 'PASS');
  assert.equal(busyDeskRes.status, 'WARN');
});

test('measureAmoledBlack reports RGB<=10 share and enforces threshold when required', () => {
  const mk = (blackCount, litCount) => {
    const buf = Buffer.alloc((blackCount + litCount) * 3);
    for (let i = 0; i < blackCount; i++) {
      buf[i * 3] = 4;
      buf[i * 3 + 1] = 6;
      buf[i * 3 + 2] = 8;
    }
    for (let i = blackCount; i < blackCount + litCount; i++) {
      buf[i * 3] = 120;
      buf[i * 3 + 1] = 140;
      buf[i * 3 + 2] = 160;
    }
    return buf;
  };

  const optionalLow = measureAmoledBlack(mk(10, 90), { requireAmoled: false });
  assert.equal(optionalLow.trueBlackPct, 10);
  assert.equal(optionalLow.status, 'PASS');

  const reqFail = measureAmoledBlack(mk(25, 75), { requireAmoled: true });
  assert.equal(reqFail.status, 'FAIL');

  const reqWarn = measureAmoledBlack(mk(48, 52), { requireAmoled: true });
  assert.equal(reqWarn.status, 'WARN');

  const reqPass = measureAmoledBlack(mk(75, 25), { requireAmoled: true });
  assert.equal(reqPass.status, 'PASS');
});

test('analyzeTonalDepth rejects flat/muddy frames while respecting clean AMOLED minimalism', () => {
  const w = 512;
  const h = 288;
  // Good dynamic range
  const good = makeSyntheticWallpaper(w, h, { color: [40, 110, 150] });
  assert.equal(analyzeTonalDepth(good, w, h).status, 'PASS');

  // Muddy/flat grey fog (narrow tonal span ~16)
  const flat = Buffer.alloc(w * h * 3);
  for (let i = 0; i < w * h; i++) {
    const v = 112 + (i % 15);
    flat[i * 3] = v;
    flat[i * 3 + 1] = v;
    flat[i * 3 + 2] = v;
  }
  const flatRes = analyzeTonalDepth(flat, w, h);
  assert.equal(flatRes.status, 'FAIL', JSON.stringify(flatRes));
  assert.match(flatRes.reason, /flat\/muddy/i);

  // Clean AMOLED minimalist scene (94% pure black + crisp bright crescent subject)
  const amoledGood = Buffer.alloc(w * h * 3);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 3;
      const dx = x - w * 0.7;
      const dy = y - h * 0.5;
      if (dx * dx + dy * dy < 42 * 42) {
        amoledGood[idx] = 210;
        amoledGood[idx + 1] = 185;
        amoledGood[idx + 2] = 140;
      }
    }
  }
  const amoledGoodRes = analyzeTonalDepth(amoledGood, w, h);
  assert.equal(amoledGoodRes.status, 'PASS', JSON.stringify(amoledGoodRes));

  // Dim/flat AMOLED void (almost no highlight separation)
  const amoledDim = Buffer.alloc(w * h * 3);
  for (let i = 0; i < w * h * 0.05; i++) {
    amoledDim[i * 3] = 20;
    amoledDim[i * 3 + 1] = 22;
    amoledDim[i * 3 + 2] = 24;
  }
  const amoledDimRes = analyzeTonalDepth(amoledDim, w, h);
  assert.equal(amoledDimRes.status, 'FAIL', JSON.stringify(amoledDimRes));
});

test('analyzeColorQuality passes natural tones and rejects oversaturated AI slop and plastic HDR clipping', () => {
  const w = 512;
  const h = 288;
  const natural = makeSyntheticWallpaper(w, h, { color: [40, 115, 85] });
  assert.equal(analyzeColorQuality(natural, w, h).status, 'PASS');

  // Neon AI slop (60% blazing magenta/cyan neon)
  const neon = Buffer.alloc(w * h * 3);
  for (let i = 0; i < w * h; i++) {
    const idx = i * 3;
    if (i < w * h * 0.6) {
      neon[idx] = 255;
      neon[idx + 1] = 12;
      neon[idx + 2] = 215;
    } else {
      neon[idx] = 20;
      neon[idx + 1] = 25;
      neon[idx + 2] = 45;
    }
  }
  const neonRes = analyzeColorQuality(neon, w, h);
  assert.equal(neonRes.status, 'FAIL', JSON.stringify(neonRes));
  assert.match(neonRes.reason, /oversaturated|clipping/i);

  // Plastic HDR (20% blown highlights + 20% crushed blacks on non-AMOLED)
  const hdr = makeSyntheticWallpaper(w, h, { color: [90, 95, 105] });
  for (let i = 0; i < Math.floor(w * h * 0.2); i++) {
    hdr[i * 3] = 255;
    hdr[i * 3 + 1] = 255;
    hdr[i * 3 + 2] = 255;
  }
  for (let i = Math.floor(w * h * 0.8); i < w * h; i++) {
    hdr[i * 3] = 0;
    hdr[i * 3 + 1] = 0;
    hdr[i * 3 + 2] = 0;
  }
  const hdrRes = analyzeColorQuality(hdr, w, h);
  assert.equal(hdrRes.status, 'FAIL', JSON.stringify(hdrRes));
  assert.match(hdrRes.reason, /HDR|clipping/i);
});

test('analyzeBorders passes clean full-bleed frames and fails letterbox, pillarbox, and 4-sided frames', () => {
  const w = 512;
  const h = 288;
  const clean = makeSyntheticWallpaper(w, h, { color: [60, 120, 165] });
  assert.equal(analyzeBorders(clean, w, h).status, 'PASS');

  // Top + bottom letterbox bars (24px = 8.3%)
  const letterboxed = addBorders(clean, w, h, { top: 24, bottom: 24, barColor: [0, 0, 0] });
  const lbRes = analyzeBorders(letterboxed, w, h);
  assert.equal(lbRes.status, 'FAIL', JSON.stringify(lbRes));
  assert.equal(lbRes.kind, 'letterbox');

  // Left + right pillarbox bars (32px = 6.25%)
  const pillarboxed = addBorders(clean, w, h, { left: 32, right: 32, barColor: [245, 245, 245] });
  const pbRes = analyzeBorders(pillarboxed, w, h);
  assert.equal(pbRes.status, 'FAIL', JSON.stringify(pbRes));
  assert.equal(pbRes.kind, 'pillarbox');

  // Full 4-sided picture frame
  const framed = addBorders(clean, w, h, { top: 18, bottom: 18, left: 18, right: 18, barColor: [250, 250, 250] });
  const frRes = analyzeBorders(framed, w, h);
  assert.equal(frRes.status, 'FAIL', JSON.stringify(frRes));
  assert.equal(frRes.kind, 'full-frame');
});

test('inspectWallpaperFile and CLI work on folder + return non-zero exit code on FAIL', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ps-qa-'));
  try {
    const goodPath = path.join(tmpDir, 'emerald-calm-scene-4k.png');
    const amoledPath = path.join(tmpDir, 'obsidian-void-amoled-phone.png');
    const badPath = path.join(tmpDir, 'blurry-small-test.png');

    // Good 3840x2160 emerald image
    const goodRgb = makeSyntheticWallpaper(3840, 2160, { color: [24, 130, 68] });
    await sharp(goodRgb, { raw: { width: 3840, height: 2160, channels: 3 } }).png({ compressionLevel: 1 }).toFile(goodPath);

    // Good 1440x3120 AMOLED phone image (>65% pure black)
    const amoledRgb = makeSyntheticWallpaper(1440, 3120, { amoled: true, color: [180, 180, 185] });
    await sharp(amoledRgb, { raw: { width: 1440, height: 3120, channels: 3 } }).png({ compressionLevel: 1 }).toFile(amoledPath);

    // Direct API check on good files
    const goodRes = await inspectWallpaperFile(goodPath);
    assert.equal(goodRes.status, 'PASS', formatReport([goodRes]));
    assert.equal(goodRes.colorFamily, 'green');

    const amoledRes = await inspectWallpaperFile(amoledPath);
    assert.equal(amoledRes.status, 'PASS', formatReport([amoledRes]));
    assert.equal(amoledRes.amoled.required, true);
    assert.ok(amoledRes.amoled.trueBlackPct >= 60);
    assert.equal(amoledRes.colorFamily, 'black');

    // CLI check on good-only files -> exit 0 + valid JSON
    const isolatedEnv = { ...process.env, PRETTYSCREENS_TEAM_DIR: 'none' };
    const { stdout } = await execFileAsync(process.execPath, ['scripts/qa-wallpaper.mjs', goodPath, amoledPath, '--json'], {
      env: isolatedEnv,
    });
    const parsed = JSON.parse(stdout);
    assert.equal(parsed.results.length, 2);
    assert.ok(parsed.results.every((r) => r.status === 'PASS'));

    // Add a failing small flat image and run CLI on whole folder -> exit 1
    await sharp({ create: { width: 800, height: 600, channels: 3, background: { r: 100, g: 110, b: 120 } } })
      .png()
      .toFile(badPath);

    let failedExit = 0;
    let folderOut = '';
    try {
      await execFileAsync(process.execPath, ['scripts/qa-wallpaper.mjs', tmpDir], { env: isolatedEnv });
    } catch (err) {
      failedExit = err.code;
      folderOut = err.stdout || '';
    }
    assert.equal(failedExit, 1, 'CLI must exit with code 1 when any file in folder gets FAIL');
    assert.match(folderOut, /\[PASS\] emerald-calm-scene-4k\.png/);
    assert.match(folderOut, /\[PASS\] obsidian-void-amoled-phone\.png/);
    assert.match(folderOut, /\[FAIL\] blurry-small-test\.png/);
    assert.match(folderOut, /FAIL: 1/);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test('qa-wallpaper --check-similar and assertWallpaperQuality block duplicate images and pass unique 4K', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ps-qa-sim-'));
  try {
    const uniquePath = path.join(tmpDir, 'unique-slate-landscape-4k.png');
    const uniqueRgb = makeSyntheticWallpaper(3840, 2160, { color: [55, 115, 145], phase: 0.7 });
    await sharp(uniqueRgb, { raw: { width: 3840, height: 2160, channels: 3 } }).png({ compressionLevel: 1 }).toFile(uniquePath);

    const uniqueSig = await computeSignature(uniquePath);

    // Against empty/unrelated catalog -> PASS
    const passReport = await assertWallpaperQuality(uniquePath, {
      checkSimilar: true,
      similarityCatalog: [],
    });
    assert.equal(passReport.status, 'PASS');
    assert.equal(passReport.similarity.tooSimilar, false);

    // Against catalog containing the same signature -> hard FAIL
    await assert.rejects(
      () =>
        assertWallpaperQuality(uniquePath, {
          checkSimilar: true,
          similarityCatalog: [{ slug: 'existing-identical-4k', orientation: 'landscape', sig: uniqueSig }],
        }),
      (err) => err.code === 'QA_GATE_REJECTED' && /too similar to existing "existing-identical-4k"/i.test(err.message),
    );

    // Excluding own slug (re-processing existing wallpaper) -> PASS
    const selfOk = await checkSimilarity(uniquePath, {
      excludeSlug: 'existing-identical-4k',
      catalog: [{ slug: 'existing-identical-4k', orientation: 'landscape', sig: uniqueSig }],
    });
    assert.equal(selfOk.status, 'PASS');

    // CLI --check-similar via R2_THUMBS_DIR fallback -> exits 1 (duplicate of catalog slug)
    const sampleSlug = 'deep-amethyst-fluted-glass-liquid-chrome-wave-4k';
    const tmpR2Thumbs = path.join(tmpDir, 'r2-thumbs');
    await fs.mkdir(path.join(tmpR2Thumbs, sampleSlug), { recursive: true });
    await sharp(uniquePath).resize(600, 338).webp({ quality: 80 }).toFile(path.join(tmpR2Thumbs, sampleSlug, 'thumb.webp'));
    let dupCode = 0;
    let dupOut = '';
    try {
      await execFileAsync(process.execPath, ['scripts/qa-wallpaper.mjs', uniquePath, '--check-similar'], {
        env: { ...process.env, PRETTYSCREENS_TEAM_DIR: 'none', R2_THUMBS_DIR: tmpR2Thumbs },
      });
    } catch (err) {
      dupCode = err.code;
      dupOut = err.stdout || '';
    }
    assert.equal(dupCode, 1, 'CLI --check-similar must exit 1 on duplicate of existing catalog wallpaper');
    assert.match(dupOut, /too similar to existing/i);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test('process-image.mjs hard-rejects weak, blurred, flat, bordered, and duplicate wallpapers without writing repo files', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ps-proc-'));
  const slugsToClean = [];
  const runProc = async (args, extraEnv = undefined) => {
    try {
      const res = await execFileAsync(process.execPath, ['scripts/process-image.mjs', ...args], {
        env: { ...process.env, PRETTYSCREENS_TEAM_DIR: 'none', ...(extraEnv || {}) },
      });
      return { code: 0, stdout: res.stdout, stderr: res.stderr };
    } catch (err) {
      return { code: err.code, stdout: err.stdout || '', stderr: err.stderr || '' };
    }
  };

  try {
    // 1. Undersized image (800x600)
    const smallPath = path.join(tmpDir, 'too-small.png');
    await sharp({ create: { width: 800, height: 600, channels: 3, background: { r: 60, g: 90, b: 120 } } })
      .png()
      .toFile(smallPath);

    // 2. Crisp 4K base, plus blurred/upscaled, flat, and letterboxed 4K variants
    const crispRgb = makeSyntheticWallpaper(3840, 2160, { color: [48, 122, 92], phase: 1.3 });
    const crispPath = path.join(tmpDir, 'crisp-valid-4k.png');
    await sharp(crispRgb, { raw: { width: 3840, height: 2160, channels: 3 } }).png({ compressionLevel: 1 }).toFile(crispPath);

    const blurredPath = path.join(tmpDir, 'blurred-upscaled-4k.png');
    const tinyBuf = await sharp(crispRgb, { raw: { width: 3840, height: 2160, channels: 3 } })
      .resize(960, 540)
      .png()
      .toBuffer();
    await sharp(tinyBuf).resize(3840, 2160, { kernel: 'cubic' }).png({ compressionLevel: 1 }).toFile(blurredPath);

    const flatPath = path.join(tmpDir, 'flat-muddy-4k.png');
    const flatRgb = Buffer.alloc(3840 * 2160 * 3);
    for (let i = 0; i < 3840 * 2160; i++) {
      const v = 120 + ((i & 1) ? 8 : 0);
      flatRgb[i * 3] = v;
      flatRgb[i * 3 + 1] = v;
      flatRgb[i * 3 + 2] = v;
    }
    await sharp(flatRgb, { raw: { width: 3840, height: 2160, channels: 3 } }).png({ compressionLevel: 1 }).toFile(flatPath);

    const borderedPath = path.join(tmpDir, 'letterboxed-4k.png');
    const borderedRgb = addBorders(crispRgb, 3840, 2160, { top: 180, bottom: 180, barColor: [0, 0, 0] });
    await sharp(borderedRgb, { raw: { width: 3840, height: 2160, channels: 3 } }).png({ compressionLevel: 1 }).toFile(borderedPath);

    const slopPath = path.join(tmpDir, 'neon-slop-4k.png');
    const slopRgb = Buffer.alloc(3840 * 2160 * 3);
    for (let i = 0; i < 3840 * 2160; i++) {
      const idx = i * 3;
      const hi = i < 3840 * 2160 * 0.65;
      slopRgb[idx] = hi ? 255 : 25;
      slopRgb[idx + 1] = hi ? 10 : 30;
      slopRgb[idx + 2] = hi ? 220 : 45;
    }
    await sharp(slopRgb, { raw: { width: 3840, height: 2160, channels: 3 } }).png({ compressionLevel: 1 }).toFile(slopPath);

    // 3. Duplicate of an existing catalog wallpaper via R2_THUMBS_DIR fallback
    const existingSlug = 'deep-amethyst-fluted-glass-liquid-chrome-wave-4k';
    const tmpR2Thumbs = path.join(tmpDir, 'r2-thumbs');
    const dupPath = path.join(tmpDir, 'dup-candidate-4k.png');
    await fs.copyFile(crispPath, dupPath);
    await fs.mkdir(path.join(tmpR2Thumbs, existingSlug), { recursive: true });
    await sharp(dupPath).resize(600, 338).webp({ quality: 80 }).toFile(path.join(tmpR2Thumbs, existingSlug, 'thumb.webp'));

    const badCases = [
      { file: smallPath, slug: 'qa-test-reject-small', expect: /resolution too small/i },
      { file: blurredPath, slug: 'qa-test-reject-blur', expect: /soft|waxy|upscaled/i },
      { file: flatPath, slug: 'qa-test-reject-flat', expect: /flat\/muddy|soft\/flat/i },
      { file: borderedPath, slug: 'qa-test-reject-border', expect: /letterbox/i },
      { file: slopPath, slug: 'qa-test-reject-slop', expect: /oversaturated|clipping/i },
      { file: dupPath, slug: 'qa-test-reject-dup', expect: /too similar to existing/i, env: { R2_THUMBS_DIR: tmpR2Thumbs } },
    ];

    for (const c of badCases) {
      slugsToClean.push(c.slug);
      const res = await runProc([c.file, c.slug], c.env);
      assert.equal(res.code, 1, `expected process-image to reject ${c.slug}, got stdout=${res.stdout}`);
      assert.match(res.stderr, c.expect, `unexpected stderr for ${c.slug}: ${res.stderr}`);
      // Verify nothing was written to src/content/wallpapers or public/wallpapers
      const jsonExists = await fs.access(path.join(CONTENT_DIR, `${c.slug}.json`)).then(() => true, () => false);
      const pubExists = await fs.access(path.join(PUBLIC_DIR, c.slug)).then(() => true, () => false);
      assert.equal(jsonExists, false, `rejected ${c.slug} must not write JSON`);
      assert.equal(pubExists, false, `rejected ${c.slug} must not create public folder`);
    }

    // 4. Manual emergency override (--force) allows bypassing FAIL with a warning
    const forceSlug = 'qa-test-force-override';
    slugsToClean.push(forceSlug);
    const forceRes = await runProc([smallPath, forceSlug, '--force']);
    assert.equal(forceRes.code, 0, `expected --force to allow override, stderr=${forceRes.stderr}`);
    assert.match(forceRes.stderr, /--force specified: bypassing quality gate FAIL/i);

    // 5. Positive check: sharp unique 4K passes process-image.mjs and generates JSON + sizes
    const okSlug = 'qa-test-accept-crisp-4k';
    slugsToClean.push(okSlug);
    const okRes = await runProc([crispPath, okSlug]);
    assert.equal(okRes.code, 0, `expected crisp 4K to pass, stderr=${okRes.stderr}`);
    const outJson = JSON.parse(okRes.stdout);
    assert.equal(outJson.slug, okSlug);
    assert.equal(outJson.width, 3840);
    assert.equal(outJson.height, 2160);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
    for (const slug of slugsToClean) {
      await fs.rm(path.join(CONTENT_DIR, `${slug}.json`), { force: true });
      await fs.rm(path.join(PUBLIC_DIR, slug), { recursive: true, force: true });
    }
    await fs.rmdir(PUBLIC_DIR).catch(() => {});
  }
});

test('auto-inbox.mjs strictly rejects weak and duplicate files without deleting them from inbox', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ps-inbox-'));
  try {
    const crispRgb = makeSyntheticWallpaper(3840, 2160, { color: [40, 105, 138], phase: 0.4 });
    const crisp1 = path.join(tmpDir, '01-crisp-4k.png');
    const crispDup = path.join(tmpDir, '02-crisp-4k-duplicate.png');
    const smallBad = path.join(tmpDir, '03-small-bad.png');
    const borderedBad = path.join(tmpDir, '04-letterbox-bad.png');

    await sharp(crispRgb, { raw: { width: 3840, height: 2160, channels: 3 } }).png({ compressionLevel: 1 }).toFile(crisp1);
    await fs.copyFile(crisp1, crispDup);
    await sharp({ create: { width: 1024, height: 576, channels: 3, background: { r: 80, g: 80, b: 80 } } })
      .png()
      .toFile(smallBad);
    const lbRgb = addBorders(crispRgb, 3840, 2160, { top: 200, bottom: 200, barColor: [0, 0, 0] });
    await sharp(lbRgb, { raw: { width: 3840, height: 2160, channels: 3 } }).png({ compressionLevel: 1 }).toFile(borderedBad);

    const described = [];
    const processed = [];
    const quietLogger = { log() {}, warn() {}, error() {} };

    const { added, failed } = await processInboxBatch(
      ['01-crisp-4k.png', '02-crisp-4k-duplicate.png', '03-small-bad.png', '04-letterbox-bad.png'],
      {
        inboxDir: tmpDir,
        similarityCatalog: [],
        existingCategoriesFn: async () => ['abstract', 'nature'],
        describeFn: async (file) => {
          described.push(path.basename(file));
          return {
            title: 'Calm Slate Horizon Scene',
            description: 'Calm slate horizon scene with balanced tonal contrast suited for 4K desktop displays.',
            category: 'abstract',
            tags: ['slate', 'minimal', '4k', 'calm', 'desktop'],
            slug: 'calm-slate-horizon-scene-4k',
          };
        },
        uniqueSlugFn: async (s) => s,
        processImageFn: async (_file, slug) => {
          processed.push(slug);
        },
        logger: quietLogger,
      },
    );

    assert.equal(added.length, 1);
    assert.equal(failed.length, 3);
    assert.deepEqual(described, ['01-crisp-4k.png'], 'rejected files must never hit Gemini describe');
    assert.deepEqual(processed, ['calm-slate-horizon-scene-4k'], 'rejected files must never call processImage');

    // Accepted file is removed from inbox; rejected files remain untouched in inbox
    const remaining = (await fs.readdir(tmpDir)).sort();
    assert.deepEqual(remaining, ['02-crisp-4k-duplicate.png', '03-small-bad.png', '04-letterbox-bad.png']);
    assert.ok(failed.some((m) => m.includes('02-crisp-4k-duplicate.png') && /too similar/i.test(m)));
    assert.ok(failed.some((m) => m.includes('03-small-bad.png') && /resolution too small/i.test(m)));
    assert.ok(failed.some((m) => m.includes('04-letterbox-bad.png') && /letterbox/i.test(m)));
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test('similar-check 2.0 detects horizontal mirrors, avoids dark AMOLED false positives, excludes retired.json, and handles missing CI folders', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ps-sim2-'));
  try {
    // 1. Horizontal mirror (flipped) duplicate detection
    const w = 320;
    const h = 180;
    const origRgb = Buffer.alloc(w * h * 3);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 3;
        const leftSide = x < w * 0.45;
        origRgb[idx] = leftSide ? 210 : 28;
        origRgb[idx + 1] = leftSide ? Math.round((y / h) * 180) : 45;
        origRgb[idx + 2] = leftSide ? 60 : Math.round(140 + (x / w) * 90);
      }
    }
    const origPng = await sharp(origRgb, { raw: { width: w, height: h, channels: 3 } }).png().toBuffer();
    const flipPng = await sharp(origPng).flop().png().toBuffer();

    const sigOrig = await computeSignature(origPng);
    const sigFlip = await computeSignature(flipPng);
    assert.equal(sigOrig.bits.length, 128);
    assert.equal(sigOrig.bitsFlip.length, 128);

    const flipDetail = signatureDistanceDetail(sigFlip, sigOrig);
    assert.equal(flipDetail.flipped, true, 'horizontally mirrored image must be flagged as flipped');
    assert.ok(flipDetail.distance < 0.05, `expected near-zero flipped distance, got ${flipDetail.distance}`);

    const flipCheck = await checkSimilarity(flipPng, {
      candidateName: 'mirrored-scene-4k.png',
      catalog: [{ slug: 'original-scene-4k', source: 'live', orientation: 'landscape', sig: sigOrig }],
    });
    assert.equal(flipCheck.status, 'FAIL');
    assert.match(flipCheck.reason, /flipped/i);
    assert.match(flipCheck.reason, /\[live\]/);

    // 2. Anti-OLED false positive: two distinct bright shapes on pure #000000 black background
    const oledA = Buffer.alloc(w * h * 3); // left vertical pillar
    const oledB = Buffer.alloc(w * h * 3); // right circular ring
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 3;
        if (x > 40 && x < 72 && y > 24 && y < 156) {
          oledA[idx] = 190;
          oledA[idx + 1] = 160;
          oledA[idx + 2] = 120;
        }
        const dx = x - 220;
        const dy = y - 105;
        const dist = Math.hypot(dx, dy);
        if (dist > 22 && dist < 38) {
          oledB[idx] = 140;
          oledB[idx + 1] = 175;
          oledB[idx + 2] = 210;
        }
      }
    }
    const sigOledA = await computeSignature(await sharp(oledA, { raw: { width: w, height: h, channels: 3 } }).png().toBuffer());
    const sigOledB = await computeSignature(await sharp(oledB, { raw: { width: w, height: h, channels: 3 } }).png().toBuffer());
    assert.ok(sigOledA.meanLuma < 32 && sigOledB.meanLuma < 32, 'both synthetic AMOLED frames must be dark (<32 luma)');
    const oledCheck = await checkSimilarity(
      await sharp(oledB, { raw: { width: w, height: h, channels: 3 } }).png().toBuffer(),
      {
        candidateName: 'lunar-ring-amoled-4k.png',
        catalog: [{ slug: 'raku-vessel-amoled-4k', source: 'live', orientation: 'landscape', sig: sigOledA }],
      },
    );
    assert.equal(oledCheck.status, 'PASS', `two different dark AMOLED subjects must PASS, got ${JSON.stringify(oledCheck)}`);

    // 3. retired.json exclusion + missing CI folders + disk cache
    const contentDir = path.join(tmpDir, 'content');
    const publicRoot = path.join(tmpDir, 'public');
    const cacheDir = path.join(tmpDir, 'cache');
    const rejectedDir = path.join(tmpDir, 'odrzucone');
    await fs.mkdir(path.join(publicRoot, 'wallpapers', 'active-one'), { recursive: true });
    await fs.mkdir(path.join(publicRoot, 'wallpapers', 'retired-one'), { recursive: true });
    await fs.mkdir(contentDir, { recursive: true });
    await fs.mkdir(cacheDir, { recursive: true });
    await fs.mkdir(rejectedDir, { recursive: true });

    await fs.writeFile(path.join(publicRoot, 'wallpapers', 'active-one', 'thumb.webp'), origPng);
    await fs.writeFile(path.join(publicRoot, 'wallpapers', 'retired-one', 'thumb.webp'), origPng);
    await fs.writeFile(path.join(contentDir, 'active-one.json'), JSON.stringify({ orientation: 'landscape', thumb: '/wallpapers/active-one/thumb.webp' }));
    await fs.writeFile(path.join(contentDir, 'retired-one.json'), JSON.stringify({ orientation: 'landscape', thumb: '/wallpapers/retired-one/thumb.webp' }));
    const retiredPath = path.join(tmpDir, 'retired.json');
    await fs.writeFile(retiredPath, JSON.stringify(['retired-one']));
    await fs.writeFile(path.join(rejectedDir, 'rejected-scene-4k.png'), flipPng);

    const cachePath = path.join(cacheDir, 'qa-sig-cache-v1.json');
    const loaded = await loadCatalogSignatures({
      contentDir,
      publicRoot,
      retiredPath,
      cachePath,
      extraDirs: [
        { dir: path.join(tmpDir, 'non-existent-ci-folder'), source: 'pending' },
        { dir: rejectedDir, source: 'rejected' },
      ],
    });
    assert.equal(loaded.some((i) => i.slug === 'retired-one'), false, 'retired slug must be skipped by default');
    assert.equal(loaded.some((i) => i.slug === 'active-one' && i.source === 'live'), true);
    assert.equal(loaded.some((i) => i.slug === 'rejected-scene-4k' && i.source === 'rejected'), true);

    // Cache file written inside existing cacheDir
    const cacheRaw = JSON.parse(await fs.readFile(cachePath, 'utf8'));
    assert.ok(Object.keys(cacheRaw).length >= 2);

    // includeRetired: true brings back retired-one
    const withRetired = await loadCatalogSignatures({ contentDir, publicRoot, retiredPath, includeRetired: true, includeLocalFolders: false });
    assert.equal(withRetired.some((i) => i.slug === 'retired-one'), true);

    // Specific token extraction ignores generic words like 4k/amoled/dark/phone
    assert.deepEqual(
      countSharedSpecificTokens('st-moritz-frozen-lake-hypercar-4k.png', 'st-moritz-frozen-lake-dark-amoled-phone'),
      ['moritz', 'frozen', 'lake'],
    );
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});
