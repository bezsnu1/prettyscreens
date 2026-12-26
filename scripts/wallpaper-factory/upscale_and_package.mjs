#!/usr/bin/env node
/**
 * PrettyScreens Wallpaper Factory — 4K/5K/8K Upscaling & Multi-Format Packaging Pipeline
 *
 * Accepts raw Nano Banana 3 exports (e.g. 1344x756, 756x1344, or multi-panel tiles synced from
 * Google Drive) and produces production-ready 4K/5K/8K masters, WebP + AVIF deliverables,
 * responsive previews/thumbnails matching PrettyScreens byte caps, exact 21:9 / 32:9 / 48:9
 * panoramic crops or stitched panoramas, dominant 5-color HEX palette, and exact #000000 AMOLED score.
 *
 * Upscaling backends:
 *   1. Real-ESRGAN (`realesrgan-ncnn-vulkan`) via --realesrgan or REALESRGAN_BIN env (oversampled AI-SR)
 *   2. Automatic clean fallback: progressive multi-step Sharp Lanczos3 + adaptive edge-aware sharpening
 *
 * Usage:
 *   node scripts/wallpaper-factory/upscale_and_package.mjs <input-file-or-dir> --out <dir> [options]
 *   node scripts/wallpaper-factory/upscale_and_package.mjs --tiles left.jpg,right.jpg --format dual_32_9 --slug my-pano --out <dir>
 *
 * Options:
 *   --out <dir>              Output package root directory (default: ./factory-packaged)
 *   --format <code>          Target format (phone_9_16|desktop_16_9|ultrawide_21_9|dual_32_9|triple_48_9; auto-detected if omitted)
 *   --slug <slug>            Explicit output slug (for single-file or --tiles runs)
 *   --tiles <a,b[,c]>        Comma-separated horizontal tiles to stitch seamlessly before upscaling (21:9, 32:9, 48:9)
 *   --overlap <px>           Tile overlap width in pixels for --tiles (default: 420)
 *   --engine <mode>          auto | realesrgan | sharp (default: auto)
 *   --realesrgan <path>      Path to realesrgan-ncnn-vulkan executable (or env REALESRGAN_BIN)
 *   --model <name>           Real-ESRGAN model name (default: realesrgan-x4plus or env REALESRGAN_MODEL)
 *   --amoled                 Apply #000000 black-floor clamp & enforce AMOLED scoring
 *   --tall-phone             Use 1440x3120 (19.5:9) master target for phone_9_16 instead of 1440x2560
 *   --include-5k             Also generate 5K (5120x2880) WebP/AVIF master for desktop_16_9
 *   --include-8k             Also generate 8K Dual-4K (7680x2160) WebP master for dual_32_9
 *   --derive-panoramas       For 16:9 desktop inputs, also derive an exact 21:9 (3840x1600) cropped variant
 *   --with-jpeg-downloads    Also generate PrettyScreens JPEG download ladder matching scripts/lib.mjs
 *   --skip-avif              Skip AVIF master encoding (keeps responsive thumb/preview AVIF) for faster batch runs
 *   --record-manifest <path> Append packaged master records to manifest.jsonl
 *   --json                   Print JSON summary
 *   --help, -h               Show usage
 */
import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import sharp from 'sharp';
import { colorFamily } from '../color-family.mjs';
import {
  IMAGE_EXT,
  PREVIEWS,
  extractPalette,
  selectDownloadPresets,
  slugify,
  writeCapped,
  writeThumbs,
} from '../lib.mjs';
import { analyzeSharpness } from '../qa-wallpaper.mjs';
import { computeSignature } from '../similar-check.mjs';
import {
  FACTORY_FORMATS,
  inspectFactoryWallpaper,
  appendManifestRecords,
  loadManifest,
  measureFactoryAmoled,
} from './qa_check.mjs';
import { stitchHorizontal } from './stitch_panorama.mjs';

const execFileAsync = promisify(execFile);

export const PACKAGE_TARGETS = Object.freeze({
  phone_9_16: {
    code: 'phone_9_16',
    aspect: 9 / 16,
    width: 1440,
    height: 2560,
    tallWidth: 1440,
    tallHeight: 3120,
    masterTag: 'phone-qhd',
    orientation: 'portrait',
    responsiveWidths: [600, 900, 1200],
  },
  desktop_16_9: {
    code: 'desktop_16_9',
    aspect: 16 / 9,
    width: 3840,
    height: 2160,
    bonus5k: { width: 5120, height: 2880, tag: '5k-5120x2880' },
    masterTag: '4k-3840x2160',
    orientation: 'landscape',
    responsiveWidths: [600, 1200, 1600, 2400],
  },
  ultrawide_21_9: {
    code: 'ultrawide_21_9',
    aspect: 3840 / 1600, // 2.4000 exact UW4K
    width: 3840,
    height: 1600,
    masterTag: 'uw21x9-3840x1600',
    orientation: 'landscape',
    responsiveWidths: [600, 1200, 1600, 2400],
  },
  dual_32_9: {
    code: 'dual_32_9',
    aspect: 32 / 9, // 3.5556
    width: 5120,
    height: 1440,
    bonus8k: { width: 7680, height: 2160, tag: '8k-dual-7680x2160' },
    masterTag: 'dual32x9-5120x1440',
    orientation: 'landscape',
    responsiveWidths: [600, 1200, 1600, 2400],
  },
  triple_48_9: {
    code: 'triple_48_9',
    aspect: 48 / 9, // 5.3333
    width: 7680,
    height: 1440,
    masterTag: 'triple48x9-7680x1440',
    orientation: 'landscape',
    responsiveWidths: [600, 1200, 1600, 2400],
  },
});

const toHex = ({ r, g, b }) => '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');

/**
 * Infers target PrettyScreens factory format from raw dimensions and optional filename hints.
 * Rejects tablet/square ratios (0.65..1.62) unless an explicit valid --format override is provided.
 */
export function inferTargetFormat(width, height, { explicitFormat = null, fileName = '' } = {}) {
  if (explicitFormat) {
    if (!PACKAGE_TARGETS[explicitFormat]) {
      throw new Error(`Unsupported target format "${explicitFormat}". Allowed: ${Object.keys(PACKAGE_TARGETS).join(', ')}`);
    }
    return explicitFormat;
  }

  const ratio = width / Math.max(1, height);
  if (ratio >= 0.65 && ratio <= 1.62) {
    throw new Error(
      `Unsupported tablet/square source aspect ratio ${width}x${height} (ratio ${ratio.toFixed(2)}). PrettyScreens excludes tablets; pass --format explicitly only if cropping intentionally.`,
    );
  }

  if (ratio < 0.65) return 'phone_9_16';
  if (ratio >= 4.5 || /48x9|triple/i.test(fileName)) return 'triple_48_9';
  if (ratio >= 3.0 || /32x9|dual/i.test(fileName)) return 'dual_32_9';
  if (ratio >= 2.1 || /21x9|ultrawide/i.test(fileName)) return 'ultrawide_21_9';
  return 'desktop_16_9';
}

/**
 * Validates that transforming source dimensions into target dimensions does not introduce
 * excessive aspect-ratio distortion (> 2.2x crop loss).
 */
export function assertAspectCompatibility(srcW, srcH, dstW, dstH, { allowWideCrop = false } = {}) {
  const srcRatio = srcW / Math.max(1, srcH);
  const dstRatio = dstW / Math.max(1, dstH);
  const ratioFactor = Math.max(srcRatio / dstRatio, dstRatio / srcRatio);
  const maxFactor = allowWideCrop ? 2.6 : 1.55;
  if (ratioFactor > maxFactor) {
    throw new Error(
      `Aspect ratio distortion guard: source ${srcW}x${srcH} (${srcRatio.toFixed(2)}) -> target ${dstW}x${dstH} (${dstRatio.toFixed(2)}) loses too much framing (${ratioFactor.toFixed(2)}x > ${maxFactor}x). Stitch horizontal tiles for 32:9 / 48:9 instead of cropping 16:9.`,
    );
  }
  return { srcRatio: +srcRatio.toFixed(4), dstRatio: +dstRatio.toFixed(4), ratioFactor: +ratioFactor.toFixed(3) };
}

/**
 * Checks whether a Real-ESRGAN binary is available on disk or PATH.
 */
export async function resolveRealEsrganBin(explicitBin = null) {
  const candidate = explicitBin || process.env.REALESRGAN_BIN || null;
  if (candidate) {
    try {
      await fs.access(candidate);
      return path.resolve(candidate);
    } catch {
      return null;
    }
  }
  const pathDirs = (process.env.PATH || '').split(path.delimiter).filter(Boolean);
  for (const dir of pathDirs) {
    for (const name of ['realesrgan-ncnn-vulkan', 'realesrgan-ncnn-vulkan.exe']) {
      const full = path.join(dir, name);
      try {
        await fs.access(full);
        return full;
      } catch {
        /* continue */
      }
    }
  }
  return null;
}

/**
 * Softly clamps sub-threshold near-black compression noise (RGB <= 5) to pure #000000
 * with a smooth ramp across RGB 6..12 so OLED/AMOLED panels switch off cleanly without banding.
 */
export async function applyAmoledBlackFloorClamp(inputBuffer, { zeroCutoff = 5, rampEnd = 12 } = {}) {
  const { data, info } = await sharp(inputBuffer, { limitInputPixels: 300_000_000 })
    .removeAlpha()
    .toColourspace('srgb')
    .raw()
    .toBuffer({ resolveWithObject: true });

  const span = Math.max(1, rampEnd - zeroCutoff);
  for (let i = 0; i < data.length; i += 3) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const mx = Math.max(r, g, b);
    if (mx <= zeroCutoff) {
      data[i] = 0;
      data[i + 1] = 0;
      data[i + 2] = 0;
    } else if (mx < rampEnd) {
      const scale = (mx - zeroCutoff) / span;
      data[i] = Math.round(r * scale);
      data[i + 1] = Math.round(g * scale);
      data[i + 2] = Math.round(b * scale);
    }
  }

  return sharp(data, { raw: { width: info.width, height: info.height, channels: 3 } }).png().toBuffer();
}

/**
 * Progressive multi-step Sharp/Lanczos3 upscaling + adaptive edge-aware sharpening fallback.
 * Limits each resize step to <= 1.6x, oversamples slightly when upscaling, applies controlled
 * unsharp masking tuned to the scale factor, and lands cleanly on exact target dimensions.
 */
export async function upscaleWithSharpFallback(inputBuffer, targetW, targetH, { position = 'centre' } = {}) {
  const meta = await sharp(inputBuffer, { limitInputPixels: 300_000_000 }).rotate().metadata();
  const srcW = meta.width;
  const srcH = meta.height;
  const scaleFactor = Math.max(targetW / Math.max(1, srcW), targetH / Math.max(1, srcH));

  // If already at or above target size, perform single high-precision Lanczos3 cover crop/downscale
  if (scaleFactor <= 1.02) {
    const buf = await sharp(inputBuffer, { limitInputPixels: 300_000_000 })
      .rotate()
      .resize({ width: targetW, height: targetH, fit: 'cover', position, kernel: sharp.kernel.lanczos3 })
      .sharpen({ sigma: 0.55, m1: 0.35, m2: 0.7 })
      .png({ compressionLevel: 6 })
      .toBuffer();
    return { buffer: buf, engine: 'native-lanczos3', scaleFactor: +scaleFactor.toFixed(3), passes: 1 };
  }

  // First normalize exact aspect ratio at source scale so every progressive pass preserves framing
  const dstRatio = targetW / targetH;
  const srcRatio = srcW / srcH;
  let curW = srcW;
  let curH = srcH;
  if (Math.abs(srcRatio - dstRatio) / dstRatio > 0.005) {
    if (srcRatio > dstRatio) curW = Math.round(srcH * dstRatio);
    else curH = Math.round(srcW / dstRatio);
  }

  let curBuf = await sharp(inputBuffer, { limitInputPixels: 300_000_000 })
    .rotate()
    .resize({ width: curW, height: curH, fit: 'cover', position, kernel: sharp.kernel.lanczos3 })
    .png({ compressionLevel: 3 })
    .toBuffer();

  // Progressive <=1.55x Lanczos3 steps up to target (oversampled 1.15x on final climb for crispness)
  const overW = scaleFactor > 1.35 ? Math.round(targetW * 1.15) : targetW;
  const overH = scaleFactor > 1.35 ? Math.round(targetH * 1.15) : targetH;
  let passes = 0;

  while (curW < overW || curH < overH) {
    const nextW = Math.min(overW, Math.round(curW * 1.55));
    const nextH = Math.min(overH, Math.round(curH * 1.55));
    const finalClimb = nextW === overW && nextH === overH;
    curBuf = await sharp(curBuf, { limitInputPixels: 300_000_000 })
      .resize({ width: nextW, height: nextH, fit: 'fill', kernel: sharp.kernel.lanczos3 })
      // Subtle mid-step micro-contrast restoration prevents mushy edges without white ringing
      .sharpen(finalClimb ? { sigma: 0.9, m1: 0.45, m2: 1.15 } : { sigma: 0.6, m1: 0.3, m2: 0.75 })
      .png({ compressionLevel: 3 })
      .toBuffer();
    curW = nextW;
    curH = nextH;
    passes++;
    if (passes >= 6) break;
  }

  // Oversample downscale to exact target resolution + final micro-contrast finish
  const finalBuf = await sharp(curBuf, { limitInputPixels: 300_000_000 })
    .resize({ width: targetW, height: targetH, fit: 'fill', kernel: sharp.kernel.lanczos3 })
    .sharpen({ sigma: 0.7, m1: 0.4, m2: 1.0 })
    .png({ compressionLevel: 6 })
    .toBuffer();

  return {
    buffer: finalBuf,
    engine: 'sharp-lanczos-fallback',
    scaleFactor: +scaleFactor.toFixed(3),
    passes,
  };
}

/**
 * Upscales an image to exact (targetW, targetH) using Real-ESRGAN when available,
 * falling back cleanly to progressive Sharp Lanczos3 + adaptive sharpening.
 */
export async function upscaleMasterImage(
  inputPathOrBuffer,
  targetW,
  targetH,
  {
    engine = 'auto',
    realesrganBin = null,
    model = process.env.REALESRGAN_MODEL || 'realesrgan-x4plus',
    isAmoled = false,
    position = 'centre',
    runner = execFileAsync,
    logger = console,
  } = {},
) {
  const inputBuffer = Buffer.isBuffer(inputPathOrBuffer)
    ? inputPathOrBuffer
    : await fs.readFile(inputPathOrBuffer);

  const meta = await sharp(inputBuffer, { limitInputPixels: 300_000_000 }).rotate().metadata();
  const srcW = meta.width;
  const srcH = meta.height;
  const scaleFactor = Math.max(targetW / Math.max(1, srcW), targetH / Math.max(1, srcH));

  let result = null;
  let fallbackReason = null;

  if (engine !== 'sharp' && scaleFactor > 1.05) {
    const bin = await resolveRealEsrganBin(realesrganBin);
    if (bin) {
      const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'wf-esrgan-'));
      try {
        const inPng = path.join(tmpDir, 'in.png');
        const outPng = path.join(tmpDir, 'out-x4.png');
        await sharp(inputBuffer, { limitInputPixels: 300_000_000 }).rotate().png().toFile(inPng);
        const args = ['-i', inPng, '-o', outPng, '-n', model, '-s', '4', '-f', 'png'];
        const modelsDir = path.join(path.dirname(bin), 'models');
        const hasModels = await fs.access(modelsDir).then(() => true).catch(() => false);
        if (hasModels) args.push('-m', modelsDir);

        await runner(bin, args, { timeout: 300_000 });
        const upBuf = await fs.readFile(outPng);
        const sized = await sharp(upBuf, { limitInputPixels: 300_000_000 })
          .resize({ width: targetW, height: targetH, fit: 'cover', position, kernel: sharp.kernel.lanczos3 })
          .sharpen({ sigma: 0.6, m1: 0.4, m2: 0.85 })
          .png({ compressionLevel: 6 })
          .toBuffer();

        result = {
          buffer: sized,
          engine: 'realesrgan',
          model,
          scaleFactor: +scaleFactor.toFixed(3),
          passes: 1,
        };
      } catch (err) {
        if (engine === 'realesrgan') {
          throw new Error(`Real-ESRGAN failed (${err.message}) and --engine realesrgan disabled fallback`);
        }
        fallbackReason = `Real-ESRGAN error (${err.message}); fell back to Sharp Lanczos3`;
        logger?.warn?.(`⚠ ${fallbackReason}`);
      } finally {
        await fs.rm(tmpDir, { recursive: true, force: true });
      }
    } else if (engine === 'realesrgan') {
      throw new Error('Real-ESRGAN binary not found (set --realesrgan or REALESRGAN_BIN)');
    } else {
      fallbackReason = 'realesrgan-ncnn-vulkan not installed; used progressive Sharp Lanczos3 + adaptive sharpen';
    }
  }

  if (!result) {
    result = await upscaleWithSharpFallback(inputBuffer, targetW, targetH, { position });
    if (fallbackReason) result.fallback_reason = fallbackReason;
  }

  if (isAmoled) {
    result.buffer = await applyAmoledBlackFloorClamp(result.buffer);
    result.amoled_clamped = true;
  }

  return {
    ...result,
    inputWidth: srcW,
    inputHeight: srcH,
    outputWidth: targetW,
    outputHeight: targetH,
  };
}

/**
 * Grades AMOLED true-black quality from measured exact #000000 and OLED-off (RGB<=10) shares.
 */
export function computeAmoledScore(exactZeroBlackPct, oledBlackPct, nearBlackPct) {
  let grade = 'none';
  if (exactZeroBlackPct >= 55 && oledBlackPct >= 65) grade = 'S';
  else if (exactZeroBlackPct >= 40 && oledBlackPct >= 55) grade = 'A';
  else if (oledBlackPct >= 40) grade = 'B';
  else if (oledBlackPct >= 20) grade = 'C';
  return {
    grade,
    exact_zero_black_pct: exactZeroBlackPct,
    oled_black_pct: oledBlackPct,
    near_black_pct: nearBlackPct,
    qualifies_amoled: oledBlackPct >= 40,
  };
}

/**
 * Extracts dominant HEX color, 5-color HEX palette, color family, AMOLED score,
 * and native 100%-zoom sharpness metrics from an image buffer.
 */
export async function analyzePackagedMaster(buffer, { isAmoled = false } = {}) {
  const { dominant } = await sharp(buffer, { limitInputPixels: 300_000_000 }).resize(64).stats();
  const dominantHex = toHex(dominant);
  const paletteHex = await extractPalette(buffer, dominantHex);
  const family = await colorFamily(buffer);

  const { data: smallRgb } = await sharp(buffer, { limitInputPixels: 300_000_000 })
    .resize({ width: 640, height: 640, fit: 'inside' })
    .removeAlpha()
    .toColourspace('srgb')
    .raw()
    .toBuffer({ resolveWithObject: true });

  const amoledRaw = measureFactoryAmoled(smallRgb, { requireAmoled: isAmoled });
  const amoledScore = computeAmoledScore(
    amoledRaw.exactZeroBlackPct,
    amoledRaw.oledBlackPct,
    amoledRaw.nearBlackPct,
  );

  const { data: grayBuf, info: nativeInfo } = await sharp(buffer, { limitInputPixels: 300_000_000 })
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const sharpness = analyzeSharpness(grayBuf, nativeInfo.width, nativeInfo.height);
  const signature = await computeSignature(buffer);

  return {
    dominant_hex: dominantHex,
    palette_hex: paletteHex,
    color_family: family,
    amoled_score: amoledScore,
    sharpness: {
      status: sharpness.status,
      top_lap: sharpness.topLap,
      median_lap: sharpness.medianLap,
      hf_ratio: sharpness.hfRatio,
    },
    signature,
  };
}

/**
 * Stitches 2 or 3 horizontal tiles cleanly (for 21:9, 32:9, or 48:9 panoramas) into a PNG buffer.
 */
export async function stitchTileChain(tilePaths, { overlap = 420, targetRatio = null } = {}) {
  if (!Array.isArray(tilePaths) || tilePaths.length < 2 || tilePaths.length > 3) {
    throw new Error(`--tiles expects 2 or 3 horizontal tile files (got ${tilePaths?.length || 0})`);
  }
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'wf-tiles-'));
  try {
    const firstOut = path.join(tmpDir, 'stitch-01.png');
    if (tilePaths.length === 2) {
      const info = await stitchHorizontal(tilePaths[0], tilePaths[1], firstOut, {
        approxOverlap: overlap,
        targetRatio,
      });
      return { buffer: await fs.readFile(firstOut), stitchInfo: [info] };
    }
    // 3-panel 48:9 chain: (Left + Center) -> + Right
    const info1 = await stitchHorizontal(tilePaths[0], tilePaths[1], firstOut, {
      approxOverlap: overlap,
      targetRatio: null,
    });
    const finalOut = path.join(tmpDir, 'stitch-final.png');
    // For the 2nd stitch we match the right edge of (L+C) against tilePaths[2] using sharp
    const lcMeta = await sharp(firstOut).metadata();
    const rMeta = await sharp(tilePaths[2]).metadata();
    // Crop rightmost rMeta.width slice of (L+C), stitch with tilePaths[2], then prepend left prefix!
    const prefixW = lcMeta.width - rMeta.width;
    const rightSlicePath = path.join(tmpDir, 'lc-right.png');
    await sharp(firstOut)
      .extract({ left: prefixW, top: 0, width: rMeta.width, height: rMeta.height })
      .png()
      .toFile(rightSlicePath);
    const tailOut = path.join(tmpDir, 'tail.png');
    const info2 = await stitchHorizontal(rightSlicePath, tilePaths[2], tailOut, {
      approxOverlap: overlap,
      targetRatio: null,
    });
    const prefixBuf = await sharp(firstOut)
      .extract({ left: 0, top: 0, width: prefixW, height: info2.height })
      .png()
      .toBuffer();
    const tailBuf = await fs.readFile(tailOut);
    const totalW = prefixW + info2.width;
    let combined = sharp({
      create: { width: totalW, height: info2.height, channels: 3, background: { r: 0, g: 0, b: 0 } },
    }).composite([
      { input: prefixBuf, left: 0, top: 0 },
      { input: tailBuf, left: prefixW, top: 0 },
    ]);
    if (targetRatio) {
      let finalW = totalW;
      let finalH = Math.round(finalW / targetRatio);
      if (finalH > info2.height) {
        finalH = info2.height;
        finalW = Math.min(totalW, Math.round(finalH * targetRatio));
      }
      combined = combined.extract({
        left: Math.floor((totalW - finalW) / 2),
        top: Math.floor((info2.height - finalH) / 2),
        width: finalW,
        height: finalH,
      });
    }
    await combined.png().toFile(finalOut);
    const finalMeta = await sharp(finalOut).metadata();
    return {
      buffer: await fs.readFile(finalOut),
      stitchInfo: [info1, { ...info2, finalWidth: finalMeta.width, finalHeight: finalMeta.height }],
    };
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
}

/**
 * Full end-to-end upscale + packaging workflow for a single wallpaper (or stitched tile set).
 */
export async function packageWallpaper(inputOrTiles, options = {}) {
  const {
    outRoot = path.resolve('factory-packaged'),
    format: explicitFormat = null,
    slug: explicitSlug = null,
    engine = 'auto',
    realesrganBin = null,
    model = process.env.REALESRGAN_MODEL || 'realesrgan-x4plus',
    amoled: explicitAmoled = false,
    tallPhone = false,
    include5k = false,
    include8k = false,
    derivePanoramas = false,
    withJpegDownloads = false,
    skipAvif = false,
    overlap = 420,
    runner = execFileAsync,
    logger = console,
  } = options;

  let sourceBuffer;
  let sourceName;
  let stitchInfo = null;

  if (Array.isArray(inputOrTiles)) {
    const inferredRatio = explicitFormat && PACKAGE_TARGETS[explicitFormat] ? PACKAGE_TARGETS[explicitFormat].aspect : null;
    const stitched = await stitchTileChain(inputOrTiles, { overlap, targetRatio: inferredRatio });
    sourceBuffer = stitched.buffer;
    stitchInfo = stitched.stitchInfo;
    sourceName = explicitSlug || path.basename(inputOrTiles[0]);
  } else {
    sourceBuffer = Buffer.isBuffer(inputOrTiles) ? inputOrTiles : await fs.readFile(inputOrTiles);
    sourceName = explicitSlug || (typeof inputOrTiles === 'string' ? path.basename(inputOrTiles) : 'wallpaper');
  }

  const srcMeta = await sharp(sourceBuffer, { limitInputPixels: 300_000_000 }).rotate().metadata();
  const formatCode = inferTargetFormat(srcMeta.width, srcMeta.height, {
    explicitFormat,
    fileName: sourceName,
  });
  const spec = PACKAGE_TARGETS[formatCode];
  const targetW = formatCode === 'phone_9_16' && tallPhone ? spec.tallWidth : spec.width;
  const targetH = formatCode === 'phone_9_16' && tallPhone ? spec.tallHeight : spec.height;
  const isAmoled = Boolean(explicitAmoled) || /(^|[^a-z])amoled([^a-z]|$)/i.test(sourceName);

  const aspectInfo = assertAspectCompatibility(srcMeta.width, srcMeta.height, targetW, targetH, {
    allowWideCrop: Boolean(explicitFormat),
  });

  const slug = slugify(explicitSlug || sourceName.replace(/\.[^.]+$/, ''));
  const pkgDir = path.join(outRoot, slug);
  await fs.mkdir(pkgDir, { recursive: true });

  // 1. Upscale to exact master dimensions
  const up = await upscaleMasterImage(sourceBuffer, targetW, targetH, {
    engine,
    realesrganBin,
    model,
    isAmoled,
    runner,
    logger,
  });

  const variants = [];
  const recordFile = async (relName, width, height, role) => {
    const full = path.join(pkgDir, relName);
    const st = await fs.stat(full);
    variants.push({ file: relName, width, height, bytes: st.size, role });
  };

  // 2. Write primary 4K/UW/Dual/Triple/Phone WebP (+ optional AVIF) master
  const masterWebpName = `${slug}-${spec.masterTag}.webp`;
  await sharp(up.buffer, { limitInputPixels: 300_000_000 })
    .webp({ quality: isAmoled ? 92 : 90, effort: 5, smartSubsample: true })
    .toFile(path.join(pkgDir, masterWebpName));
  await recordFile(masterWebpName, targetW, targetH, 'master-webp');

  if (!skipAvif) {
    const masterAvifName = `${slug}-${spec.masterTag}.avif`;
    await sharp(up.buffer, { limitInputPixels: 300_000_000 })
      .avif({ quality: 56, effort: 4 })
      .toFile(path.join(pkgDir, masterAvifName));
    await recordFile(masterAvifName, targetW, targetH, 'master-avif');
  }

  // 3. Optional 5K (desktop 16:9) or 8K (dual 32:9) bonus masters
  if (include5k && formatCode === 'desktop_16_9') {
    const up5k = await upscaleMasterImage(sourceBuffer, spec.bonus5k.width, spec.bonus5k.height, {
      engine,
      realesrganBin,
      model,
      isAmoled,
      runner,
      logger,
    });
    const name5k = `${slug}-${spec.bonus5k.tag}.webp`;
    await sharp(up5k.buffer, { limitInputPixels: 300_000_000 })
      .webp({ quality: 90, effort: 5, smartSubsample: true })
      .toFile(path.join(pkgDir, name5k));
    await recordFile(name5k, spec.bonus5k.width, spec.bonus5k.height, 'master-5k-webp');
  }

  if (include8k && formatCode === 'dual_32_9') {
    const up8k = await upscaleMasterImage(sourceBuffer, spec.bonus8k.width, spec.bonus8k.height, {
      engine,
      realesrganBin,
      model,
      isAmoled,
      runner,
      logger,
    });
    const name8k = `${slug}-${spec.bonus8k.tag}.webp`;
    await sharp(up8k.buffer, { limitInputPixels: 300_000_000 })
      .webp({ quality: 90, effort: 5, smartSubsample: true })
      .toFile(path.join(pkgDir, name8k));
    await recordFile(name8k, spec.bonus8k.width, spec.bonus8k.height, 'master-8k-webp');
  }

  // 4. Optional derived 21:9 ultrawide crop from 4K 16:9 master (controlled exact 2.40:1 aspect)
  if (derivePanoramas && formatCode === 'desktop_16_9') {
    const uwName = `${slug}-uw21x9-3840x1600.webp`;
    await sharp(up.buffer, { limitInputPixels: 300_000_000 })
      .resize({ width: 3840, height: 1600, fit: 'cover', position: sharp.strategy.attention, kernel: sharp.kernel.lanczos3 })
      .webp({ quality: 90, effort: 5, smartSubsample: true })
      .toFile(path.join(pkgDir, uwName));
    await recordFile(uwName, 3840, 1600, 'derived-21x9-webp');
  }

  // 5. Responsive thumbs & previews matching PrettyScreens scripts/lib.mjs exact filenames & byte caps
  await writeThumbs(up.buffer, pkgDir);
  const thumbMeta = await sharp(path.join(pkgDir, 'thumb.webp')).metadata();
  await recordFile('thumb.webp', thumbMeta.width, thumbMeta.height, 'thumb-webp');
  await recordFile('thumb.avif', thumbMeta.width, thumbMeta.height, 'thumb-avif');

  const previewW = Math.min(1600, targetW);
  await writeCapped(up.buffer, pkgDir, PREVIEWS, { width: previewW });
  const prevMeta = await sharp(path.join(pkgDir, 'preview.webp')).metadata();
  await recordFile('preview.webp', prevMeta.width, prevMeta.height, 'preview-webp');
  await recordFile('preview.avif', prevMeta.width, prevMeta.height, 'preview-avif');

  if (spec.orientation === 'landscape' && targetW >= 2400) {
    const detailPath = path.join(pkgDir, 'detail-2400.avif');
    await sharp(up.buffer, { limitInputPixels: 300_000_000 })
      .resize({ width: 2400 })
      .avif({ quality: 50, effort: 4 })
      .toFile(detailPath);
    const dm = await sharp(detailPath).metadata();
    await recordFile('detail-2400.avif', dm.width, dm.height, 'detail-2400-avif');
  } else if (spec.orientation === 'portrait') {
    for (const w of [900, 1200]) {
      if (w >= targetW) continue;
      const heroName = `hero-${w}.avif`;
      const heroPath = path.join(pkgDir, heroName);
      await sharp(up.buffer, { limitInputPixels: 300_000_000 })
        .resize({ width: w })
        .avif({ quality: 44, effort: 4 })
        .toFile(heroPath);
      const hm = await sharp(heroPath).metadata();
      await recordFile(heroName, hm.width, hm.height, `hero-${w}-avif`);
    }
  }

  // 6. Optional JPEG download ladder matching scripts/lib.mjs selectDownloadPresets()
  const downloads = [];
  if (withJpegDownloads) {
    const { includeOriginal, fitting } = selectDownloadPresets(targetW, targetH);
    if (includeOriginal) {
      const file = `${slug}-original.jpg`;
      await sharp(up.buffer, { limitInputPixels: 300_000_000 })
        .jpeg({ quality: 92, mozjpeg: true })
        .toFile(path.join(pkgDir, file));
      await recordFile(file, targetW, targetH, 'download-original-jpg');
      downloads.push({ label: 'Original', width: targetW, height: targetH, file: `/wallpapers/${slug}/${file}` });
    }
    for (const preset of fitting) {
      const file = `${slug}-${preset.width}x${preset.height}.jpg`;
      const exact = preset.width === targetW && preset.height === targetH;
      const pipe = exact
        ? sharp(up.buffer, { limitInputPixels: 300_000_000 }).jpeg({ quality: 92, mozjpeg: true })
        : sharp(up.buffer, { limitInputPixels: 300_000_000 })
            .resize({ width: preset.width, height: preset.height, fit: 'cover', position: sharp.strategy.attention, kernel: sharp.kernel.lanczos3 })
            .jpeg({ quality: 90, mozjpeg: true });
      await pipe.toFile(path.join(pkgDir, file));
      await recordFile(file, preset.width, preset.height, 'download-jpg');
      downloads.push({ label: preset.label, width: preset.width, height: preset.height, file: `/wallpapers/${slug}/${file}` });
    }
  }

  // 7. Extract palette (5 HEX), color family, AMOLED #000000 score, sharpness & signature
  const masterWebpBytes = await fs.readFile(path.join(pkgDir, masterWebpName));
  const sha256 = crypto.createHash('sha256').update(masterWebpBytes).digest('hex');
  const analysis = await analyzePackagedMaster(masterWebpBytes, { isAmoled });

  // Check the final encoded pixels, including borders, composition and color.
  const finalQA = await inspectFactoryWallpaper(path.join(pkgDir, masterWebpName), {format:formatCode, amoled:isAmoled});
  const qaStatus = finalQA.status === 'PASS' && up.scaleFactor > 2 ? 'WARN' : finalQA.status;
  const qaReasons = [...finalQA.reasons];
  if (up.scaleFactor > 2) qaReasons.push('Inspect at actual pixels before using an enlargement above 2x');
  const packageMeta = {
    qa_status: qaStatus,
    qa_reasons: qaReasons,
    schema_version: '2.0.0',
    packaged_at: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
    slug,
    format: formatCode,
    orientation: spec.orientation,
    input: {
      source: Array.isArray(inputOrTiles) ? inputOrTiles.map((p) => path.basename(p)) : sourceName,
      width: srcMeta.width,
      height: srcMeta.height,
      stitched: Boolean(stitchInfo),
      stitch_info: stitchInfo,
    },
    master: {
      file: masterWebpName,
      width: targetW,
      height: targetH,
      aspect_ratio: FACTORY_FORMATS[formatCode].ratios[0],
      aspect_check: aspectInfo,
      bytes: masterWebpBytes.length,
      sha256,
      upscale_engine: up.engine,
      scale_factor: up.scaleFactor,
      amoled_clamped: Boolean(up.amoled_clamped),
      ...(up.fallback_reason ? { fallback_reason: up.fallback_reason } : {}),
    },
    dominant_hex: analysis.dominant_hex,
    color_family: analysis.color_family,
    palette_hex: analysis.palette_hex,
    amoled_score: analysis.amoled_score,
    sharpness: analysis.sharpness,
    variants,
    ...(downloads.length ? { downloads } : {}),
  };

  await fs.writeFile(path.join(pkgDir, 'package-meta.json'), JSON.stringify(packageMeta, null, 2) + '\n', 'utf8');

  return {
    pkgDir,
    packageMeta,
    manifestRecord: {
      recorded_at: packageMeta.packaged_at,
      slug,
      concept_id: null,
      file: path.join(slug, masterWebpName),
      format: formatCode,
      width: targetW,
      height: targetH,
      bytes: masterWebpBytes.length,
      sha256,
      qa_status: qaStatus,
      qa_reasons: qaReasons,
      scale_factor: up.scaleFactor,
      source_width: srcMeta.width,
      source_height: srcMeta.height,
      sharpness_lap: analysis.sharpness.top_lap,
      sharpness_hf: analysis.sharpness.hf_ratio,
      amoled_exact_zero_pct: analysis.amoled_score.exact_zero_black_pct,
      amoled_oled_black_pct: analysis.amoled_score.oled_black_pct,
      color_family: analysis.color_family,
      dominant_hex: analysis.dominant_hex,
      palette_hex: analysis.palette_hex,
      upscale_engine: up.engine,
      signature: analysis.signature,
    },
  };
}

async function collectInputs(target) {
  const st = await fs.stat(target);
  if (st.isFile()) return [path.resolve(target)];
  const entries = (await fs.readdir(target, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name));
  return entries.filter((e) => e.isFile() && IMAGE_EXT.test(e.name)).map((e) => path.resolve(target, e.name));
}

function printHelp() {
  console.log(`PrettyScreens Wallpaper Factory — 4K/5K/8K Upscaling & Packaging Pipeline

Usage:
  node scripts/wallpaper-factory/upscale_and_package.mjs <file-or-dir> --out <dir> [options]
  node scripts/wallpaper-factory/upscale_and_package.mjs --tiles a.jpg,b.jpg --format dual_32_9 --slug my-pano --out <dir>

Options:
  --out <dir>              Output root directory (default: ./factory-packaged)
  --format <code>          phone_9_16 | desktop_16_9 | ultrawide_21_9 | dual_32_9 | triple_48_9
  --slug <slug>            Explicit output slug
  --tiles <a,b[,c]>        Stitch 2 or 3 horizontal tiles before upscaling (21:9, 32:9, 48:9)
  --overlap <px>           Tile overlap width in px (default: 420)
  --engine <mode>          auto | realesrgan | sharp (default: auto)
  --realesrgan <path>      Path to realesrgan-ncnn-vulkan binary (or REALESRGAN_BIN env)
  --model <name>           Real-ESRGAN model (default: realesrgan-x4plus)
  --amoled                 Enable #000000 black-floor clamping & AMOLED scoring
  --tall-phone             Use 1440x3120 target for phone_9_16
  --include-5k             Include 5120x2880 (5K) WebP for desktop_16_9
  --include-8k             Include 7680x2160 (8K Dual-4K) WebP for dual_32_9
  --derive-panoramas       Also derive 3840x1600 (21:9) crop from desktop_16_9
  --with-jpeg-downloads    Also generate PrettyScreens JPEG download presets
  --skip-avif              Skip full-res AVIF master encoding
  --record-manifest <path> Append new records to manifest.jsonl
  --json                   Output machine-readable JSON
`);
}

async function runCli(argv) {
  const pos = [];
  const opts = {
    outRoot: path.resolve('factory-packaged'),
    format: null,
    slug: null,
    tiles: null,
    overlap: 420,
    engine: 'auto',
    realesrganBin: null,
    model: process.env.REALESRGAN_MODEL || 'realesrgan-x4plus',
    amoled: false,
    tallPhone: false,
    include5k: false,
    include8k: false,
    derivePanoramas: false,
    withJpegDownloads: false,
    skipAvif: false,
    recordManifest: null,
    json: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') {
      printHelp();
      return 0;
    } else if (a === '--out') opts.outRoot = path.resolve(argv[++i]);
    else if (a === '--format') opts.format = argv[++i];
    else if (a === '--slug') opts.slug = argv[++i];
    else if (a === '--tiles') opts.tiles = argv[++i].split(',').map((s) => path.resolve(s.trim()));
    else if (a === '--overlap') opts.overlap = Number(argv[++i]);
    else if (a === '--engine') opts.engine = argv[++i];
    else if (a === '--realesrgan') opts.realesrganBin = argv[++i];
    else if (a === '--model') opts.model = argv[++i];
    else if (a === '--amoled') opts.amoled = true;
    else if (a === '--tall-phone') opts.tallPhone = true;
    else if (a === '--include-5k') opts.include5k = true;
    else if (a === '--include-8k') opts.include8k = true;
    else if (a === '--derive-panoramas') opts.derivePanoramas = true;
    else if (a === '--with-jpeg-downloads') opts.withJpegDownloads = true;
    else if (a === '--skip-avif') opts.skipAvif = true;
    else if (a === '--record-manifest') opts.recordManifest = path.resolve(argv[++i]);
    else if (a === '--json') opts.json = true;
    else if (a.startsWith('-')) {
      console.error(`Unknown flag: ${a}`);
      return 1;
    } else {
      pos.push(a);
    }
  }

  const jobs = [];
  if (opts.tiles) {
    jobs.push(opts.tiles);
  } else {
    for (const p of pos) jobs.push(...(await collectInputs(p)));
  }

  if (!jobs.length) {
    printHelp();
    return 1;
  }

  const summaries = [];
  const manifestAdditions = [];

  for (const job of jobs) {
    const { packageMeta, manifestRecord } = await packageWallpaper(job, opts);
    summaries.push(packageMeta);
    manifestAdditions.push(manifestRecord);
    if (!opts.json) {
      const m = packageMeta.master;
      const am = packageMeta.amoled_score;
      console.log(
        `✓ ${packageMeta.slug} | ${packageMeta.input.width}x${packageMeta.input.height} → ${m.width}x${m.height} (${packageMeta.format}, ${m.upscale_engine}) | ${packageMeta.variants.length} files | Palette:${packageMeta.palette_hex.join(',')} | AMOLED:#000=${am.exact_zero_black_pct}% (${am.grade})`,
      );
    }
  }

  if (opts.recordManifest && manifestAdditions.length) {
    const existing = await loadManifest(opts.recordManifest);
    const knownSha = new Set(existing.map((r) => r.sha256));
    const fresh = [];
    for (const r of manifestAdditions) {
      if (r.qa_status === 'FAIL' || !r.sha256 || knownSha.has(r.sha256)) continue;
      knownSha.add(r.sha256);
      fresh.push(r);
    }
    if (fresh.length) await appendManifestRecords(opts.recordManifest, fresh);
  }

  if (opts.json) console.log(JSON.stringify({ packaged: summaries }, null, 2));
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await runCli(process.argv.slice(2));
}
