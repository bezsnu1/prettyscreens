import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import sharp from 'sharp';
import {
  analyzeBorders,
  analyzeEdgeArtifacts,
  inspectWallpaperFile,
  formatReport,
} from '../scripts/qa-wallpaper.mjs';
import {
  isValidTeamRoot,
  resolveTeamRoot,
  getLocalQueueDirs,
  resolveDefaultCachePath,
} from '../scripts/similar-check.mjs';
import {
  DEFAULT_TRIM_EDGE_PX,
  parseUpscaleArgs,
  trimSourceEdges,
} from '../scripts/upscale-lowres.mjs';

const execFileAsync = promisify(execFile);

/** Builds a smooth grayscale buffer (natural vertical gradient, optional gentle vignette). */
function makeSmoothGray(width, height, { base = 90, range = 60, vignette = false } = {}) {
  const buf = Buffer.alloc(width * height);
  const cx = (width - 1) / 2;
  const cy = (height - 1) / 2;
  for (let y = 0; y < height; y++) {
    const ny = y / Math.max(1, height - 1);
    const dy = (y - cy) / Math.max(1, cy);
    const row = y * width;
    for (let x = 0; x < width; x++) {
      let v = base + ny * range;
      if (vignette) {
        const dx = (x - cx) / Math.max(1, cx);
        const r2 = dx * dx + dy * dy;
        v -= r2 * 22;
      }
      buf[row + x] = Math.max(0, Math.min(255, Math.round(v)));
    }
  }
  return buf;
}

/** Paints a thin delta-luma strip on one edge of a grayscale buffer (optional partial span [startFrac, endFrac]). */
function applyEdgeStrip(srcGray, width, height, side, thicknessPx, deltaLuma, { startFrac = 0, endFrac = 1 } = {}) {
  const buf = Buffer.from(srcGray);
  const isH = side === 'top' || side === 'bottom';
  const len = isH ? width : height;
  const j0 = Math.floor(len * startFrac);
  const j1 = Math.ceil(len * endFrac);
  for (let d = 0; d < thicknessPx; d++) {
    for (let j = j0; j < j1; j++) {
      const idx = isH
        ? (side === 'top' ? d : height - 1 - d) * width + j
        : j * width + (side === 'left' ? d : width - 1 - d);
      buf[idx] = Math.max(0, Math.min(255, buf[idx] + deltaLuma));
    }
  }
  return buf;
}

/** Builds a synthetic sharp 4K RGB buffer (calm left zone, crisp detail on the right). */
function makeSharpRgb(width, height, { color = [38, 118, 86] } = {}) {
  const rgb = Buffer.alloc(width * height * 3);
  for (let y = 0; y < height; y++) {
    const ny = y / Math.max(1, height - 1);
    for (let x = 0; x < width; x++) {
      const nx = x / Math.max(1, width - 1);
      const idx = (y * width + x) * 3;
      if (x < width * 0.28) {
        const shade = Math.round(nx * 18);
        rgb[idx] = Math.max(0, Math.min(255, color[0] - 12 + shade));
        rgb[idx + 1] = Math.max(0, Math.min(255, color[1] - 12 + shade));
        rgb[idx + 2] = Math.max(0, Math.min(255, color[2] - 12 + shade));
        continue;
      }
      const macro = Math.round(Math.sin(nx * 2.2 * Math.PI) * 38 + Math.cos(ny * 1.6 * Math.PI) * 28);
      const hash = ((x * 73856093) ^ (y * 19349663)) & 255;
      const edge = ((x ^ y) & 1) ? 26 : -26;
      const delta = macro + Math.round((hash - 128) * 0.2) + edge;
      rgb[idx] = Math.max(0, Math.min(255, color[0] + delta));
      rgb[idx + 1] = Math.max(0, Math.min(255, color[1] + delta));
      rgb[idx + 2] = Math.max(0, Math.min(255, color[2] + delta));
    }
  }
  return rgb;
}

test('analyzeEdgeArtifacts passes clean 4K gradients and natural vignettes without false positives', () => {
  const grad = makeSmoothGray(3840, 2160, { base: 60, range: 110, vignette: false });
  const gradRes = analyzeEdgeArtifacts(grad, 3840, 2160);
  assert.equal(gradRes.status, 'PASS', JSON.stringify(gradRes));
  assert.deepEqual(gradRes.detectedSides, []);
  assert.equal(gradRes.worstSide, null);
  assert.equal(gradRes.reason, null);

  const vig = makeSmoothGray(1920, 1080, { base: 110, range: 45, vignette: true });
  const vigRes = analyzeEdgeArtifacts(vig, 1920, 1080);
  assert.equal(vigRes.status, 'PASS', JSON.stringify(vigRes));
  assert.deepEqual(vigRes.detectedSides, []);
});

test('analyzeEdgeArtifacts catches 1px and 3px bright (+18) and dark (-18) strips on all 4 edges', () => {
  const w = 1280;
  const h = 720;
  const base = makeSmoothGray(w, h, { base: 110, range: 20 });

  for (const side of ['top', 'bottom', 'left', 'right']) {
    for (const thickness of [1, 3]) {
      const bright = applyEdgeStrip(base, w, h, side, thickness, 18);
      const bRes = analyzeEdgeArtifacts(bright, w, h);
      assert.equal(bRes.status, 'FAIL', `bright ${thickness}px on ${side}: ${JSON.stringify(bRes)}`);
      assert.equal(bRes.worstSide, side);
      assert.equal(bRes.sides[side].direction, 'bright');
      assert.equal(bRes.sides[side].quartersAgree, 4);

      const dark = applyEdgeStrip(base, w, h, side, thickness, -18);
      const dRes = analyzeEdgeArtifacts(dark, w, h);
      assert.equal(dRes.status, 'FAIL', `dark ${thickness}px on ${side}: ${JSON.stringify(dRes)}`);
      assert.equal(dRes.worstSide, side);
      assert.equal(dRes.sides[side].direction, 'dark');
      assert.equal(dRes.sides[side].quartersAgree, 4);
    }
  }
});

test('analyzeEdgeArtifacts requires Q>=3 quarters agreement (1/4 and 2/4 local objects PASS, 3/4 FAIL)', () => {
  const w = 1280;
  const h = 720;
  const base = makeSmoothGray(w, h, { base: 60, range: 10 });

  // Local bright object covering 1/4 of the bottom edge (3px tall) -> PASS (Q=1)
  const q1Buf = applyEdgeStrip(base, w, h, 'bottom', 3, 180, { startFrac: 0, endFrac: 0.25 });
  const q1Res = analyzeEdgeArtifacts(q1Buf, w, h);
  assert.equal(q1Res.status, 'PASS', JSON.stringify(q1Res));
  assert.equal(q1Res.sides.bottom.quartersAgree, 1);

  // Local bright object covering 2/4 of the bottom edge (3px tall) -> PASS (Q=2)
  const q2Buf = applyEdgeStrip(base, w, h, 'bottom', 3, 180, { startFrac: 0, endFrac: 0.5 });
  const q2Res = analyzeEdgeArtifacts(q2Buf, w, h);
  assert.equal(q2Res.status, 'PASS', JSON.stringify(q2Res));
  assert.equal(q2Res.sides.bottom.quartersAgree, 2);

  // Strip spanning 3/4 of the bottom edge -> FAIL (Q=3)
  const q3Buf = applyEdgeStrip(base, w, h, 'bottom', 2, 16, { startFrac: 0, endFrac: 0.75 });
  const q3Res = analyzeEdgeArtifacts(q3Buf, w, h);
  assert.equal(q3Res.status, 'FAIL', JSON.stringify(q3Res));
  assert.equal(q3Res.sides.bottom.quartersAgree, 3);
});

test('analyzeEdgeArtifacts WARN threshold (+2.0 luma) respects --strict and reports JSON status', async () => {
  const w = 1440;
  const h = 3120;
  const flatGray = makeSmoothGray(w, h, { base: 100, range: 0 });
  const warnGray = applyEdgeStrip(flatGray, w, h, 'bottom', 1, 2);
  const direct = analyzeEdgeArtifacts(warnGray, w, h);
  assert.equal(direct.status, 'WARN', JSON.stringify(direct));
  assert.equal(direct.worstSide, 'bottom');
  assert.equal(direct.sides.bottom.quartersAgree, 4);

  // Build a crisp 3840x2160 image that passes all other gates, with a uniform +2 luma 1px bottom strip
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ps15-warn-'));
  try {
    const rgb = makeSharpRgb(3840, 2160, { color: [40, 115, 85] });
    for (let x = 0; x < 3840; x++) {
      const idx = (2159 * 3840 + x) * 3;
      rgb[idx] = Math.min(255, rgb[idx] + 2);
      rgb[idx + 1] = Math.min(255, rgb[idx + 1] + 2);
      rgb[idx + 2] = Math.min(255, rgb[idx + 2] + 2);
    }
    const imgPath = path.join(tmpDir, 'borderline-edge-4k.png');
    await sharp(rgb, { raw: { width: 3840, height: 2160, channels: 3 } }).png({ compressionLevel: 1 }).toFile(imgPath);

    const env = { ...process.env, PRETTYSCREENS_TEAM_DIR: 'none' };
    const { stdout } = await execFileAsync(
      process.execPath,
      ['scripts/qa-wallpaper.mjs', imgPath, '--no-similar', '--json'],
      { env },
    );
    const parsed = JSON.parse(stdout);
    assert.equal(parsed.results[0].status, 'WARN');
    assert.equal(parsed.results[0].edgeArtifacts.status, 'WARN');
    assert.equal(parsed.results[0].edgeArtifacts.worstSide, 'bottom');

    let strictCode = 0;
    try {
      await execFileAsync(
        process.execPath,
        ['scripts/qa-wallpaper.mjs', imgPath, '--no-similar', '--strict'],
        { env },
      );
    } catch (err) {
      strictCode = err.code;
    }
    assert.equal(strictCode, 1, '--strict must exit 1 on edgeArtifacts WARN');
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test('analyzeEdgeArtifacts coexists with analyzeBorders letterbox and guards small buffers (<88px)', async () => {
  const small = makeSmoothGray(64, 64, { base: 80, range: 20 });
  const smallRes = analyzeEdgeArtifacts(small, 64, 64);
  assert.equal(smallRes.status, 'PASS');
  assert.deepEqual(smallRes.detectedSides, []);

  // 180px solid black letterbox bars on 3840x2160 -> borders FAIL (letterbox), edgeArtifacts PASS
  const w = 3840;
  const h = 2160;
  const rgb = makeSharpRgb(w, h, { color: [50, 120, 150] });
  for (let y = 0; y < h; y++) {
    if (y < 180 || y >= h - 180) {
      rgb.fill(0, y * w * 3, (y + 1) * w * 3);
    }
  }
  const smallRgb = await sharp(rgb, { raw: { width: w, height: h, channels: 3 } })
    .resize({ width: 512, height: 512, fit: 'inside' })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const borderRes = analyzeBorders(smallRgb.data, smallRgb.info.width, smallRgb.info.height);
  assert.equal(borderRes.status, 'FAIL');
  assert.equal(borderRes.kind, 'letterbox');

  const grayFull = await sharp(rgb, { raw: { width: w, height: h, channels: 3 } })
    .greyscale()
    .raw()
    .toBuffer();
  const edgeRes = analyzeEdgeArtifacts(grayFull, w, h);
  assert.equal(edgeRes.status, 'PASS', JSON.stringify(edgeRes));
});

test('inspectWallpaperFile end-to-end fails a 4K image with a 2px bright bottom strip and formats Edge:FAIL', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ps15-e2e-'));
  try {
    const w = 3840;
    const h = 2160;
    const rgb = makeSharpRgb(w, h, { color: [35, 112, 82] });
    for (let y = h - 2; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 3;
        rgb[idx] = Math.min(255, rgb[idx] + 24);
        rgb[idx + 1] = Math.min(255, rgb[idx + 1] + 24);
        rgb[idx + 2] = Math.min(255, rgb[idx + 2] + 24);
      }
    }
    const imgPath = path.join(tmpDir, 'bright-strip-4k.png');
    await sharp(rgb, { raw: { width: w, height: h, channels: 3 } }).png({ compressionLevel: 1 }).toFile(imgPath);

    const report = await inspectWallpaperFile(imgPath, { checkSimilar: false });
    assert.equal(report.status, 'FAIL', formatReport([report]));
    assert.equal(report.edgeArtifacts.status, 'FAIL');
    assert.equal(report.edgeArtifacts.worstSide, 'bottom');
    assert.equal(report.borders.status, 'PASS');

    const line = formatReport([report]);
    assert.match(line, /Edge:FAIL\(bottom\+/);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test('upscale-lowres.mjs --trim-edge defaults to 6, supports 0, validates input, and trims 1px edge strip cleanly', async () => {
  assert.equal(DEFAULT_TRIM_EDGE_PX, 6);
  assert.deepEqual(parseUpscaleArgs(['realesrgan.exe', 'slug-a']), {
    exe: 'realesrgan.exe',
    only: ['slug-a'],
    trimEdge: 6,
  });
  assert.deepEqual(parseUpscaleArgs(['realesrgan.exe', '--trim-edge', '0', 'slug-b']), {
    exe: 'realesrgan.exe',
    only: ['slug-b'],
    trimEdge: 0,
  });
  assert.deepEqual(parseUpscaleArgs(['--trim-edge=8', 'realesrgan.exe']), {
    exe: 'realesrgan.exe',
    only: [],
    trimEdge: 8,
  });
  assert.throws(() => parseUpscaleArgs(['realesrgan.exe', '--trim-edge', '-1']), /Invalid --trim-edge/);
  assert.throws(() => parseUpscaleArgs(['realesrgan.exe', '--trim-edge', 'abc']), /Invalid --trim-edge/);

  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ps15-trim-'));
  try {
    // 1024x576 source with a 1px bright artifact on bottom edge
    const w = 1024;
    const h = 576;
    const gray = applyEdgeStrip(makeSmoothGray(w, h, { base: 90, range: 20 }), w, h, 'bottom', 1, 22);
    assert.equal(analyzeEdgeArtifacts(gray, w, h).status, 'FAIL');

    const srcPath = path.join(tmpDir, 'src.png');
    const outPath = path.join(tmpDir, 'src-trim.png');
    await sharp(gray, { raw: { width: w, height: h, channels: 1 } }).png().toFile(srcPath);

    // Trim 6px off all 4 sides -> 1012x564, artifact gone -> PASS
    const trimmed = await trimSourceEdges(srcPath, outPath, 6);
    assert.equal(trimmed.trimmed, true);
    assert.equal(trimmed.width, w - 12);
    assert.equal(trimmed.height, h - 12);
    const { data: trimmedGray, info } = await sharp(outPath).greyscale().raw().toBuffer({ resolveWithObject: true });
    assert.equal(info.width, w - 12);
    assert.equal(info.height, h - 12);
    assert.equal(analyzeEdgeArtifacts(trimmedGray, info.width, info.height).status, 'PASS');

    // --trim-edge 0 skips trimming
    const skippedZero = await trimSourceEdges(srcPath, path.join(tmpDir, 'unused.png'), 0);
    assert.equal(skippedZero.trimmed, false);
    assert.equal(skippedZero.inputPath, srcPath);

    // Small image (< 512px) skips trimming
    const tinyPath = path.join(tmpDir, 'tiny.png');
    await sharp({ create: { width: 400, height: 300, channels: 3, background: { r: 50, g: 50, b: 50 } } })
      .png()
      .toFile(tinyPath);
    const skippedSmall = await trimSourceEdges(tinyPath, path.join(tmpDir, 'tiny-trim.png'), 6);
    assert.equal(skippedSmall.trimmed, false);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test('resolveTeamRoot discovers prettyscreens-team from nested worktrees, honors PRETTYSCREENS_TEAM_DIR, and fixes Sim:n/a', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ps15-team-'));
  try {
    const teamDir = path.join(tmpDir, 'prettyscreens-team');
    const nestedSite = path.join(tmpDir, 'Studio-WWW', 'PrettyScreens', 'ps-15a', 'site');
    const sampleSlug = 'deep-amethyst-fluted-glass-liquid-chrome-wave-4k';
    const r2ThumbDir = path.join(teamDir, 'r2-thumbs', sampleSlug);
    const scriptsCacheDir = path.join(teamDir, 'scripts', '.cache');
    const emptyInvalidDir = path.join(tmpDir, 'empty-not-team');

    await fs.mkdir(nestedSite, { recursive: true });
    await fs.mkdir(r2ThumbDir, { recursive: true });
    await fs.mkdir(scriptsCacheDir, { recursive: true });
    await fs.mkdir(emptyInvalidDir, { recursive: true });

    // Upward discovery from depth 4 worktree
    assert.equal(isValidTeamRoot(teamDir), true);
    assert.equal(isValidTeamRoot(emptyInvalidDir), false);
    assert.equal(resolveTeamRoot({ startDir: nestedSite, env: {} }), teamDir);

    // Env overrides: explicit path, 'none' disable, invalid directory without sentinels
    assert.equal(resolveTeamRoot({ startDir: tmpDir, env: { PRETTYSCREENS_TEAM_DIR: teamDir } }), teamDir);
    assert.equal(resolveTeamRoot({ startDir: nestedSite, env: { PRETTYSCREENS_TEAM_DIR: 'none' } }), null);
    assert.equal(resolveTeamRoot({ startDir: nestedSite, env: { PRETTYSCREENS_TEAM_DIR: emptyInvalidDir } }), null);

    // Queue dirs & cache fallback to scripts/.cache
    assert.equal(getLocalQueueDirs(null).length, 0);
    assert.equal(getLocalQueueDirs(teamDir).length, 3);
    assert.equal(resolveDefaultCachePath(teamDir), path.join(scriptsCacheDir, 'qa-sig-cache-v2.json'));

    // Build synthetic 4K candidate and copy its thumb into r2-thumbs/<sampleSlug>/thumb.webp
    const rgb = makeSharpRgb(3840, 2160, { color: [48, 118, 140] });
    const candPath = path.join(tmpDir, 'dup-check-4k.png');
    await sharp(rgb, { raw: { width: 3840, height: 2160, channels: 3 } }).png({ compressionLevel: 1 }).toFile(candPath);
    await sharp(candPath).resize(600, 338).webp({ quality: 80 }).toFile(path.join(r2ThumbDir, 'thumb.webp'));

    // CLI with PRETTYSCREENS_TEAM_DIR=<teamDir> -> detects duplicate (exit 1, real Sim:0.xxx, writes cache)
    let dupCode = 0;
    let dupOut = '';
    try {
      await execFileAsync(process.execPath, ['scripts/qa-wallpaper.mjs', candPath, '--check-similar'], {
        env: { ...process.env, PRETTYSCREENS_TEAM_DIR: teamDir, R2_THUMBS_DIR: '' },
      });
    } catch (err) {
      dupCode = err.code;
      dupOut = err.stdout || '';
    }
    assert.equal(dupCode, 1, `expected exit 1 on duplicate, got stdout=${dupOut}`);
    assert.match(dupOut, /Sim:0\.\d{3}/);
    assert.doesNotMatch(dupOut, /Sim:n\/a/);
    const cacheFile = path.join(scriptsCacheDir, 'qa-sig-cache-v2.json');
    const cacheStat = await fs.stat(cacheFile);
    assert.ok(cacheStat.isFile() && cacheStat.size > 10);

    // CLI with PRETTYSCREENS_TEAM_DIR=none (CI mode) -> exits 0, warns on stderr, does not crash
    const ciRes = await execFileAsync(process.execPath, ['scripts/qa-wallpaper.mjs', candPath, '--check-similar'], {
      env: { ...process.env, PRETTYSCREENS_TEAM_DIR: 'none', R2_THUMBS_DIR: '' },
    });
    assert.match(ciRes.stdout, /Sim:n\/a/);
    assert.match(ciRes.stderr, /Similarity catalog is empty/i);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});
