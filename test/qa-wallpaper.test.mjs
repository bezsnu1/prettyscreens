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
  inspectWallpaperFile,
  formatReport,
} from '../scripts/qa-wallpaper.mjs';

const execFileAsync = promisify(execFile);

/** Builds a synthetic sharp RGB buffer with calm left/top zone and crisp fine detail in subject area. */
function makeSyntheticWallpaper(width, height, { busyZone = false, amoled = false, color = [30, 120, 70] } = {}) {
  const rgb = Buffer.alloc(width * height * 3);
  const isPortrait = height > width;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 3;
      const inZone = isPortrait ? y < height * 0.36 : x < width * 0.28;
      if (inZone && !busyZone) {
        if (amoled) {
          rgb[idx] = 0;
          rgb[idx + 1] = 0;
          rgb[idx + 2] = 0;
        } else {
          rgb[idx] = color[0];
          rgb[idx + 1] = color[1];
          rgb[idx + 2] = color[2];
        }
        continue;
      }
      if (amoled && !busyZone && ((isPortrait && y < height * 0.65) || (!isPortrait && x < width * 0.65))) {
        rgb[idx] = 0;
        rgb[idx + 1] = 0;
        rgb[idx + 2] = 0;
        continue;
      }
      // Crisp 1px micro-texture + geometric ridges (high Laplacian and high HF ratio)
      const hash = ((x * 73856093) ^ (y * 19349663)) & 255;
      const edge = ((x ^ y) & 1) ? 28 : -28;
      const stripe = busyZone && inZone ? (((x + y) & 2) ? 95 : -95) : 0;
      const delta = Math.round((hash - 128) * 0.22) + edge + stripe;
      rgb[idx] = Math.max(0, Math.min(255, color[0] + delta));
      rgb[idx + 1] = Math.max(0, Math.min(255, color[1] + delta));
      rgb[idx + 2] = Math.max(0, Math.min(255, color[2] + delta));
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
  assert.equal(busyPhoneRes.status, 'FAIL');

  const calmDesk = makeSyntheticWallpaper(512, 288, { busyZone: false });
  const busyDesk = makeSyntheticWallpaper(512, 288, { busyZone: true });
  const calmDeskRes = analyzeZoneCalmness(calmDesk, 512, 288, 'landscape');
  const busyDeskRes = analyzeZoneCalmness(busyDesk, 512, 288, 'landscape');
  assert.equal(calmDeskRes.zone, 'icons-left-25%');
  assert.equal(calmDeskRes.status, 'PASS');
  assert.equal(busyDeskRes.status, 'FAIL');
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
    const { stdout } = await execFileAsync(process.execPath, ['scripts/qa-wallpaper.mjs', goodPath, amoledPath, '--json']);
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
      await execFileAsync(process.execPath, ['scripts/qa-wallpaper.mjs', tmpDir]);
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
