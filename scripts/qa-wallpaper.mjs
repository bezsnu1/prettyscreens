#!/usr/bin/env node
// Local zero-cost wallpaper quality gate for PrettyScreens.com (System Produkcji Tapet 2.0).
// Usage:
//   node scripts/qa-wallpaper.mjs <file-or-dir> [more-paths...] [--amoled] [--check-similar] [--json] [--recursive] [--expect-color <family>]
//   npm run qa:wallpaper -- <file-or-dir> [--amoled] [--check-similar]
//
// Exit codes:
//   0 = all checked images are PASS or WARN (no FAIL)
//   1 = at least one image got FAIL, or invalid input / no images found
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { colorFamily } from './color-family.mjs';
import { IMAGE_EXT } from './lib.mjs';
import { checkSimilarity, loadCatalogSignatures } from './similar-check.mjs';

export const STANDARD_FORMATS = Object.freeze([
  { width: 3840, height: 2160, code: '4K-16:9', label: '4K Desktop 16:9', orientation: 'landscape' },
  { width: 3840, height: 1600, code: 'UW-21:9', label: 'Ultrawide 21:9', orientation: 'landscape' },
  { width: 5120, height: 1440, code: 'DUAL-32:9', label: 'Dual Monitor 32:9', orientation: 'landscape' },
  { width: 11520, height: 2160, code: 'TRIPLE-4K-48:9', label: 'Triple Monitor 4K 48:9', orientation: 'landscape' },
  { width: 7680, height: 1440, code: 'TRIPLE-1440P-48:9', label: 'Triple Monitor 1440p 48:9', orientation: 'landscape' },
  { width: 5760, height: 1080, code: 'TRIPLE-1080P-48:9', label: 'Triple Monitor 1080p 48:9', orientation: 'landscape' },
  { width: 1440, height: 3120, code: 'PHONE-QHD+', label: 'Phone QHD+ 19.5:9', orientation: 'portrait' },
]);

/**
 * Calibrated thresholds (verified against 15 recent crisp 4K/UW/32:9/Phone drops,
 * 14 retired soft/waxy AI images, simulated 1080p/720p->4K upscales, and all 639 active wallpapers).
 */
export const THRESHOLDS = Object.freeze({
  // Native-resolution sharpness (5x5 grid of 256x256 crops at 100% zoom)
  sharpness: {
    topLapFail: 6.0,    // < 6.0 = empty gradient / heavy blur / soapy AI
    topLapWarn: 8.5,    // 6.0..8.5 = low detail density, check 100% crop manually
    hfRatioFail: 0.43,  // < 0.43 = waxy AI or low-res upscale (1080p->4K scores ~0.34-0.36)
    hfRatioWarn: 0.47,  // 0.43..0.47 = borderline micro-contrast (crisp 4K scores >= 0.49)
  },
  // Portrait lock-screen clock zone (top 34%, inner 84% width on 512px normalized scale)
  clockZone: {
    gradWarn: 9.5,
    gradFail: 16.0,
    edgePctWarn: 25.0,
    edgePctFail: 42.0,
    comboGradFail: 12.0,
    comboStdFail: 52.0,
    midToneStdWarn: 48.0,
  },
  // Landscape desktop left icon strip (left 25% width, y 5%..90% on 512px normalized scale)
  leftStrip: {
    gradWarn: 10.0,
    gradFail: 15.0,
    edgePctWarn: 25.0,
    edgePctFail: 40.0,
    stdWarn: 54.0,
  },
  // AMOLED true-black pixel share (R<=10 && G<=10 && B<=10)
  amoled: {
    channelMax: 10,
    nearBlackLumaMax: 18,
    failPct: 40.0, // required minimum when --amoled or filename contains "amoled"
    warnPct: 55.0, // recommended pure-black share for dedicated AMOLED drops
  },
  // Tonal depth / dynamic range (catches flat/muddy frames while respecting clean AMOLED/minimal)
  tonal: {
    range96Fail: 32,       // p98 - p2 < 32 on non-AMOLED = flat/washed out
    range96Warn: 45,       // 32..45 = low dynamic range
    stdFail: 10.0,         // luma std < 10.0 on non-AMOLED = muddy/flat
    stdWarn: 13.5,         // 10.0..13.5 = low contrast
    amoledRange99Fail: 32, // p99.5 - p0.5 on AMOLED (>=40% pure black)
    amoledRange99Warn: 55,
    amoledStdFail: 5.0,
    amoledComboRange: 42,  // range99 < 42 AND std < 6.5 on AMOLED = dim/muddy void
    amoledComboStd: 6.5,
    amoledStdWarn: 8.0,
  },
  // Over-saturated AI slop / plastic HDR / channel clipping
  colorQuality: {
    neonSlopFailPct: 38.0,    // S>0.85, V>0.65, max-min>150
    neonSlopWarnPct: 22.0,
    extSatFailPct: 55.0,      // S>0.90, V>0.35 combined with high meanSat
    extSatFailMeanSat: 0.85,
    extSatWarnPct: 40.0,
    extSatWarnMeanSat: 0.80,
    channelClipFailPct: 8.0,  // hard neon RGB channel clipping (max>=253, min<=20)
    channelClipWarnPct: 3.0,
    clipHiFailPct: 35.0,      // blown pure-white pixels (R,G,B>=252)
    clipHiWarnPct: 18.0,
    plasticHdrHiPct: 12.0,    // simultaneous clipped highlights + crushed shadows on non-AMOLED
    plasticHdrLoPct: 12.0,
  },
  // Hard edge borders / letterboxing / pillarboxing / frames
  borders: {
    minBandPct: 1.5,          // minimum border thickness (% of side)
    maxBandPct: 22.0,         // above 22% is intentional negative space (sky / AMOLED void)
    lineStdMax: 4.0,          // uniform strip max per-line RGB std
    lineDriftMax: 6.0,        // max RGB drift from outermost line
    stepMin: 20.0,            // average RGB jump across inner border edge
    coverageMinPct: 65.0,     // % of edge span showing hard transition
    pairColorDiffMax: 16.0,   // opposite bars must share a matching colour
    singleBarStdMax: 1.2,     // single-edge hard bar must be digitally flat
    singleBarCovMinPct: 95.0, // and razor-straight across >=95% of the edge on k=band+1
    singleBarStepMin: 28.0,
  },
  // Thin 1-5px edge artifacts (Gemini 1px bright edge / Real-ESRGAN 3px amplified strip / thin dark seam)
  // Evaluated at 100% native resolution on all 4 edges (top, bottom, left, right).
  edgeArtifacts: {
    depthPx: 40,          // strip depth sampled inward from each edge
    edgeTransitions: 5,   // transitions d <-> d+1 for d = 0..4 (covers outermost 0..5 px)
    innerStart: 6,        // inner baseline zone d = 6..39 px (transitions 6<->7 .. 38<->39)
    baseFloor: 0.2,       // minimum denominator for jump/baseStep ratio on ultra-smooth gradients
    failJump: 2.5,        // |delta luma| >= 2.5 (on 0..255 scale) -> FAIL (with ratio & quarters)
    failRatio: 3.0,       // |delta luma| / max(baseFloor, baseStep) >= 3.0 -> FAIL
    warnJump: 1.5,        // 1.5..2.5 borderline edge jump -> WARN
    warnRatio: 3.0,       // borderline ratio >= 3.0 -> WARN
    minQuarters: 3,       // edge jump must appear consistently in >= 3 of 4 equal quarters (Q1..Q4)
    quarterMinShare: 0.2, // quarter jump >= max(quarterMinAbs, absJump * 0.20)
    quarterMinAbs: 0.6,   // absolute luma floor inside each agreeing quarter
    quarterMinRatio: 1.8, // quarter jump / max(baseFloor, quarterBaseStep) >= 1.8
  },
  // Minimum non-standard fallback sizes (WARN instead of FAIL)
  minLandscape: { width: 2560, height: 1080 },
  minPortrait: { width: 1080, height: 1920 },
  minSquare: 2048,
});

const STATUS_RANK = { PASS: 0, WARN: 1, FAIL: 2 };
const worstStatus = (...statuses) =>
  statuses.reduce((acc, s) => (STATUS_RANK[s] > STATUS_RANK[acc] ? s : acc), 'PASS');

/**
 * Classifies image dimensions against PrettyScreens target standards.
 * @param {number} width
 * @param {number} height
 */
export function classifyDimensions(width, height) {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return {
      status: 'FAIL',
      format: 'INVALID-DIMS',
      label: 'Invalid dimensions',
      orientation: 'unknown',
      width,
      height,
      reason: `invalid image dimensions ${width}x${height}`,
    };
  }
  const exact = STANDARD_FORMATS.find((f) => f.width === width && f.height === height);
  if (exact) {
    return {
      status: 'PASS',
      format: exact.code,
      label: exact.label,
      orientation: exact.orientation,
      width,
      height,
      reason: null,
    };
  }

  const ratio = width / Math.max(1, height);
  const orientation = ratio > 1.15 ? 'landscape' : ratio < 0.87 ? 'portrait' : 'square';

  if (orientation === 'landscape') {
    if (width >= THRESHOLDS.minLandscape.width && height >= THRESHOLDS.minLandscape.height) {
      return {
        status: 'WARN',
        format: 'NON-STD-L',
        label: 'Non-standard landscape',
        orientation,
        width,
        height,
        reason: `non-standard landscape size ${width}x${height} (target 3840x2160, 3840x1600, 5120x1440, 5760x1080, or 7680x1440)`,
      };
    }
    return {
      status: 'FAIL',
      format: 'LOW-RES-L',
      label: 'Undersized landscape',
      orientation,
      width,
      height,
      reason: `resolution too small ${width}x${height} (expected 3840x2160, 3840x1600, 5120x1440, 5760x1080, or 7680x1440)`,
    };
  }

  if (orientation === 'portrait') {
    if (width >= THRESHOLDS.minPortrait.width && height >= THRESHOLDS.minPortrait.height) {
      return {
        status: 'WARN',
        format: 'NON-STD-P',
        label: 'Non-standard portrait',
        orientation,
        width,
        height,
        reason: `non-standard phone size ${width}x${height} (target 1440x3120)`,
      };
    }
    return {
      status: 'FAIL',
      format: 'LOW-RES-P',
      label: 'Undersized portrait',
      orientation,
      width,
      height,
      reason: `resolution too small ${width}x${height} (expected 1440x3120)`,
    };
  }

  if (width >= THRESHOLDS.minSquare && height >= THRESHOLDS.minSquare) {
    return {
      status: 'WARN',
      format: 'SQUARE',
      label: 'Non-standard square',
      orientation,
      width,
      height,
      reason: `square aspect ${width}x${height} outside standard desktop/phone targets`,
    };
  }
  return {
    status: 'FAIL',
    format: 'LOW-RES-SQ',
    label: 'Undersized square',
    orientation,
    width,
    height,
    reason: `unsupported small size ${width}x${height}`,
  };
}

/**
 * Computes 1px and 2px 4-neighbor Laplacian RMS and intensity std-dev on a single grayscale tile.
 * @param {Uint8Array} gray
 * @param {number} w
 * @param {number} h
 */
function measureTileSharpness(gray, w, h) {
  let sum = 0;
  let sumSq = 0;
  for (let i = 0; i < gray.length; i++) {
    const v = gray[i];
    sum += v;
    sumSq += v * v;
  }
  const mean = sum / Math.max(1, gray.length);
  const std = Math.sqrt(Math.max(0, sumSq / Math.max(1, gray.length) - mean * mean));

  let lap1SumSq = 0;
  let count1 = 0;
  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    for (let x = 1; x < w - 1; x++) {
      const c = gray[row + x];
      const lap = 4 * c - gray[row + x - 1] - gray[row + x + 1] - gray[row - w + x] - gray[row + w + x];
      lap1SumSq += lap * lap;
      count1++;
    }
  }

  let lap2SumSq = 0;
  let count2 = 0;
  for (let y = 2; y < h - 2; y++) {
    const row = y * w;
    for (let x = 2; x < w - 2; x++) {
      const c = gray[row + x];
      const lap2 = 4 * c - gray[row + x - 2] - gray[row + x + 2] - gray[row - 2 * w + x] - gray[row + 2 * w + x];
      lap2SumSq += lap2 * lap2;
      count2++;
    }
  }

  const lapRms = Math.sqrt(lap1SumSq / Math.max(1, count1));
  const lap2Rms = Math.sqrt(lap2SumSq / Math.max(1, count2));
  const hfRatio = lap2Rms > 0.5 ? lapRms / lap2Rms : 0;
  return { lapRms, lap2Rms, hfRatio, std };
}

/**
 * Measures native-resolution sharpness across a 5x5 grid of 100%-zoom crops.
 * Top-20% tile Laplacian catches flat/blurry images without penalizing clean AMOLED/minimalist space.
 * High-to-mid frequency ratio (lap1 / lap2) exposes waxy AI renders and bicubic upscales.
 * @param {Uint8Array|Buffer} grayBuf
 * @param {number} width
 * @param {number} height
 */
export function analyzeSharpness(grayBuf, width, height) {
  const tileSize = Math.max(16, Math.min(256, Math.floor(Math.min(width, height) / 4)));
  const cols = 5;
  const rows = 5;
  const tiles = [];

  for (let r = 0; r < rows; r++) {
    const top = Math.max(0, Math.min(height - tileSize, Math.round(((r + 0.5) / rows) * (height - tileSize))));
    for (let c = 0; c < cols; c++) {
      const left = Math.max(0, Math.min(width - tileSize, Math.round(((c + 0.5) / cols) * (width - tileSize))));
      const tile = new Uint8Array(tileSize * tileSize);
      for (let y = 0; y < tileSize; y++) {
        const srcOff = (top + y) * width + left;
        tile.set(grayBuf.subarray(srcOff, srcOff + tileSize), y * tileSize);
      }
      tiles.push(measureTileSharpness(tile, tileSize, tileSize));
    }
  }

  const byLap = [...tiles].sort((a, b) => b.lapRms - a.lapRms);
  const top5 = byLap.slice(0, 5);
  const activeTiles = tiles.filter((t) => t.std >= 8 || t.lap2Rms >= 3);
  const hfPool = (activeTiles.length >= 3 ? activeTiles : top5).sort((a, b) => b.lapRms - a.lapRms).slice(0, 6);

  const avg = (arr, fn) => arr.reduce((s, x) => s + fn(x), 0) / Math.max(1, arr.length);
  const topLap = +avg(top5, (t) => t.lapRms).toFixed(2);
  const medianLap = +byLap[Math.floor(byLap.length / 2)].lapRms.toFixed(2);
  const hfRatio = +avg(hfPool, (t) => t.hfRatio).toFixed(3);

  const t = THRESHOLDS.sharpness;
  let status = 'PASS';
  let reason = null;
  if (topLap < t.topLapFail) {
    status = 'FAIL';
    reason = `soft/flat at 100% (Lap ${topLap} < ${t.topLapFail})`;
  } else if (hfRatio < t.hfRatioFail) {
    status = 'FAIL';
    reason = `waxy/upscaled edges at 100% (HF ${hfRatio} < ${t.hfRatioFail}, Lap ${topLap})`;
  } else if (topLap < t.topLapWarn || hfRatio < t.hfRatioWarn) {
    status = 'WARN';
    reason = `borderline 100% sharpness (Lap ${topLap}, HF ${hfRatio} — inspect crop)`;
  }

  return { status, topLap, medianLap, hfRatio, activeTiles: activeTiles.length, reason };
}

/**
 * Measures readability / calmness of the UI overlay zone on a normalized sRGB buffer (max side 512px):
 * - Portrait: top 34% lock-screen clock zone (x: 8%..92%, y: 0..34%)
 * - Landscape / square: left 25% desktop icon strip (x: 0..25%, y: 5%..90%)
 * @param {Uint8Array|Buffer} rgb
 * @param {number} width
 * @param {number} height
 * @param {'portrait'|'landscape'|'square'} orientation
 */
export function analyzeZoneCalmness(rgb, width, height, orientation) {
  const gray = new Float32Array(width * height);
  for (let i = 0, p = 0; i < rgb.length; i += 3, p++) {
    gray[p] = 0.2126 * rgb[i] + 0.7152 * rgb[i + 1] + 0.0722 * rgb[i + 2];
  }

  const isPortrait = orientation === 'portrait';
  const x0 = Math.max(1, isPortrait ? Math.floor(width * 0.08) : 1);
  const x1 = Math.min(width - 1, isPortrait ? Math.ceil(width * 0.92) : Math.max(3, Math.ceil(width * 0.25)));
  const y0 = Math.max(1, isPortrait ? 1 : Math.floor(height * 0.05));
  const y1 = Math.min(height - 1, isPortrait ? Math.max(3, Math.ceil(height * 0.34)) : Math.floor(height * 0.90));

  let sum = 0;
  let sumSq = 0;
  let gradSum = 0;
  let strongEdges = 0;
  let count = 0;

  for (let y = y0; y < y1; y++) {
    const row = y * width;
    for (let x = x0; x < x1; x++) {
      const v = gray[row + x];
      sum += v;
      sumSq += v * v;
      const gx = gray[row + x + 1] - gray[row + x - 1];
      const gy = gray[row + width + x] - gray[row - width + x];
      const g = Math.hypot(gx, gy) * 0.5;
      gradSum += g;
      if (g > 14) strongEdges++;
      count++;
    }
  }

  const meanLuma = +(sum / Math.max(1, count)).toFixed(1);
  const stdLuma = +Math.sqrt(Math.max(0, sumSq / Math.max(1, count) - meanLuma * meanLuma)).toFixed(1);
  const edgeGrad = +(gradSum / Math.max(1, count)).toFixed(2);
  const strongEdgePct = +((strongEdges / Math.max(1, count)) * 100).toFixed(1);

  let status = 'PASS';
  let reason = null;

  if (isPortrait) {
    const t = THRESHOLDS.clockZone;
    // Advisory WARN only (never hard FAIL): rich top detail is valid for full-bleed landscapes & iOS Depth Effect.
    if (
      edgeGrad > t.gradWarn ||
      strongEdgePct > t.edgePctWarn ||
      (stdLuma > t.midToneStdWarn && meanLuma >= 85 && meanLuma <= 175)
    ) {
      status = 'WARN';
      reason = `busy clock zone top 34% (grad ${edgeGrad}, edges ${strongEdgePct}%, std ${stdLuma})`;
    }
    return {
      zone: 'clock-top-34%',
      status,
      meanLuma,
      stdLuma,
      edgeGrad,
      strongEdgePct,
      suggestedClock: meanLuma < 145 ? 'white' : 'dark',
      reason,
    };
  }

  const t = THRESHOLDS.leftStrip;
  // Advisory WARN only (never hard FAIL): bold full-frame landscapes may carry rich detail on the left edge.
  if (edgeGrad > t.gradWarn || strongEdgePct > t.edgePctWarn || stdLuma > t.stdWarn) {
    status = 'WARN';
    reason = `busy left 25% icon strip (grad ${edgeGrad}, edges ${strongEdgePct}%, std ${stdLuma})`;
  }
  return {
    zone: 'icons-left-25%',
    status,
    meanLuma,
    stdLuma,
    edgeGrad,
    strongEdgePct,
    reason,
  };
}

/**
 * Measures true-black AMOLED pixel share (all RGB channels <= 10) and near-black OLED share (luma <= 18).
 * @param {Uint8Array|Buffer} rgb
 * @param {{ requireAmoled?: boolean, minAmoledPct?: number }} [opts]
 */
export function measureAmoledBlack(rgb, opts = {}) {
  const { requireAmoled = false, minAmoledPct = THRESHOLDS.amoled.failPct } = opts;
  const total = Math.max(1, rgb.length / 3);
  let trueBlack = 0;
  let nearBlack = 0;
  const chMax = THRESHOLDS.amoled.channelMax;
  const nbMax = THRESHOLDS.amoled.nearBlackLumaMax;

  for (let i = 0; i < rgb.length; i += 3) {
    const r = rgb[i];
    const g = rgb[i + 1];
    const b = rgb[i + 2];
    if (r <= chMax && g <= chMax && b <= chMax) trueBlack++;
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    if (luma <= nbMax) nearBlack++;
  }

  const trueBlackPct = +((trueBlack / total) * 100).toFixed(1);
  const nearBlackPct = +((nearBlack / total) * 100).toFixed(1);

  let status = 'PASS';
  let reason = null;
  if (requireAmoled) {
    if (trueBlackPct < minAmoledPct) {
      status = 'FAIL';
      reason = `AMOLED true-black ${trueBlackPct}% < required ${minAmoledPct}% (RGB<=10)`;
    } else if (trueBlackPct < Math.max(minAmoledPct, THRESHOLDS.amoled.warnPct)) {
      status = 'WARN';
      reason = `AMOLED true-black ${trueBlackPct}% (recommended >= ${THRESHOLDS.amoled.warnPct}%)`;
    }
  }

  return { status, required: requireAmoled, trueBlackPct, nearBlackPct, reason };
}

/**
 * Measures tonal dynamic range & contrast to reject flat / muddy frames while tolerating
 * intentional high-key minimalism and AMOLED true-black compositions.
 * @param {Uint8Array|Buffer} rgb
 * @param {number} width
 * @param {number} height
 */
export function analyzeTonalDepth(rgb, width, height) {
  const total = Math.max(1, width * height);
  const hist = new Uint32Array(256);
  let sumL = 0;
  let sumL2 = 0;
  let trueBlack = 0;
  const chMax = THRESHOLDS.amoled.channelMax;

  for (let i = 0; i < rgb.length; i += 3) {
    const r = rgb[i];
    const g = rgb[i + 1];
    const b = rgb[i + 2];
    const luma = Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b);
    hist[luma]++;
    sumL += luma;
    sumL2 += luma * luma;
    if (r <= chMax && g <= chMax && b <= chMax) trueBlack++;
  }

  const percentile = (p) => {
    const target = total * p;
    let acc = 0;
    for (let i = 0; i < 256; i++) {
      acc += hist[i];
      if (acc >= target) return i;
    }
    return 255;
  };

  const p05 = percentile(0.005);
  const p2 = percentile(0.02);
  const p98 = percentile(0.98);
  const p995 = percentile(0.995);
  const meanLuma = +(sumL / total).toFixed(1);
  const std = +Math.sqrt(Math.max(0, sumL2 / total - meanLuma * meanLuma)).toFixed(1);
  const trueBlackPct = +((trueBlack / total) * 100).toFixed(1);
  const range96 = p98 - p2;
  const range99 = p995 - p05;

  const t = THRESHOLDS.tonal;
  let status = 'PASS';
  let reason = null;

  if (trueBlackPct >= THRESHOLDS.amoled.failPct) {
    if (
      range99 < t.amoledRange99Fail ||
      std < t.amoledStdFail ||
      (range99 < t.amoledComboRange && std < t.amoledComboStd)
    ) {
      status = 'FAIL';
      reason = `flat/dim AMOLED contrast (range99 ${range99}, std ${std})`;
    } else if (range99 < t.amoledRange99Warn || std < t.amoledStdWarn) {
      status = 'WARN';
      reason = `low AMOLED contrast (range99 ${range99}, std ${std})`;
    }
  } else {
    if (range96 < t.range96Fail || std < t.stdFail) {
      status = 'FAIL';
      reason = `flat/muddy tonal range (p98-p2 ${range96} < ${t.range96Fail} or std ${std} < ${t.stdFail})`;
    } else if (range96 < t.range96Warn || std < t.stdWarn) {
      status = 'WARN';
      reason = `low tonal contrast (p98-p2 ${range96}, std ${std})`;
    }
  }

  return { status, range96, range99, std, meanLuma, trueBlackPct, reason };
}

/**
 * Detects oversaturated AI slop, neon colour-channel clipping, and plastic HDR clipping.
 * @param {Uint8Array|Buffer} rgb
 * @param {number} width
 * @param {number} height
 */
export function analyzeColorQuality(rgb, width, height) {
  const total = Math.max(1, width * height);
  const chMax = THRESHOLDS.amoled.channelMax;
  let neonSlop = 0;
  let extSat = 0;
  let channelClip = 0;
  let clipHi = 0;
  let clipLo = 0;
  let trueBlack = 0;
  let satSum = 0;
  let litCount = 0;

  for (let i = 0; i < rgb.length; i += 3) {
    const r = rgb[i];
    const g = rgb[i + 1];
    const b = rgb[i + 2];
    const mx = Math.max(r, g, b);
    const mn = Math.min(r, g, b);
    const diff = mx - mn;
    const sat = mx > 0 ? diff / mx : 0;
    const val = mx / 255;

    if (r <= chMax && g <= chMax && b <= chMax) {
      trueBlack++;
    } else {
      litCount++;
      satSum += sat;
    }
    if (sat > 0.9 && val > 0.35) extSat++;
    if (sat > 0.85 && val > 0.65 && diff > 150) neonSlop++;
    if (mx >= 253 && mn <= 20 && diff >= 233) channelClip++;
    if (r >= 252 && g >= 252 && b >= 252) clipHi++;
    if (r <= 3 && g <= 3 && b <= 3) clipLo++;
  }

  const neonSlopPct = +((neonSlop / total) * 100).toFixed(1);
  const extSatPct = +((extSat / total) * 100).toFixed(1);
  const channelClipPct = +((channelClip / total) * 100).toFixed(1);
  const clipHiPct = +((clipHi / total) * 100).toFixed(1);
  const clipLoPct = +((clipLo / total) * 100).toFixed(1);
  const trueBlackPct = +((trueBlack / total) * 100).toFixed(1);
  const meanSat = litCount > 0 ? +(satSum / litCount).toFixed(3) : 0;

  const t = THRESHOLDS.colorQuality;
  const failReasons = [];
  const warnReasons = [];

  if (neonSlopPct >= t.neonSlopFailPct) {
    failReasons.push(`oversaturated neon AI slop (${neonSlopPct}% >= ${t.neonSlopFailPct}%)`);
  } else if (neonSlopPct >= t.neonSlopWarnPct) {
    warnReasons.push(`high neon saturation (${neonSlopPct}%)`);
  }

  if (extSatPct >= t.extSatFailPct && meanSat >= t.extSatFailMeanSat) {
    failReasons.push(`oversaturated colour cast (extSat ${extSatPct}%, meanSat ${meanSat})`);
  } else if (extSatPct >= t.extSatWarnPct && meanSat >= t.extSatWarnMeanSat) {
    warnReasons.push(`heavy colour saturation (extSat ${extSatPct}%, meanSat ${meanSat})`);
  }

  if (channelClipPct >= t.channelClipFailPct) {
    failReasons.push(`severe RGB channel clipping (${channelClipPct}% >= ${t.channelClipFailPct}%)`);
  } else if (channelClipPct >= t.channelClipWarnPct) {
    warnReasons.push(`elevated RGB channel clipping (${channelClipPct}%)`);
  }

  if (clipHiPct >= t.clipHiFailPct) {
    failReasons.push(`blown-out clipped highlights (${clipHiPct}% >= ${t.clipHiFailPct}%)`);
  } else if (trueBlackPct < THRESHOLDS.amoled.failPct && clipHiPct >= t.plasticHdrHiPct && clipLoPct >= t.plasticHdrLoPct) {
    failReasons.push(`plastic HDR clipping (highlights ${clipHiPct}% + crushed blacks ${clipLoPct}%)`);
  } else if (clipHiPct >= t.clipHiWarnPct) {
    warnReasons.push(`high clipped highlights (${clipHiPct}%)`);
  }

  const status = failReasons.length ? 'FAIL' : warnReasons.length ? 'WARN' : 'PASS';
  const reason = failReasons.length ? failReasons.join('; ') : warnReasons.length ? warnReasons.join('; ') : null;

  return { status, neonSlopPct, extSatPct, meanSat, channelClipPct, clipHiPct, clipLoPct, reason };
}

/**
 * Detects hard solid borders, letterboxing (top+bottom bars), pillarboxing (left+right bars),
 * or full 4-sided frames without triggering on organic negative space or skies.
 * @param {Uint8Array|Buffer} rgb
 * @param {number} width
 * @param {number} height
 */
export function analyzeBorders(rgb, width, height) {
  const cfg = THRESHOLDS.borders;

  const scanSide = (side) => {
    const isH = side === 'top' || side === 'bottom';
    const dim = isH ? height : width;
    const len = isH ? width : height;
    const minBand = Math.max(4, Math.floor(dim * (cfg.minBandPct / 100)));
    const maxBand = Math.floor(dim * (cfg.maxBandPct / 100));

    const getPx = (k, j) => {
      const idx = isH
        ? ((side === 'top' ? k : dim - 1 - k) * width + j) * 3
        : (j * width + (side === 'left' ? k : dim - 1 - k)) * 3;
      return [rgb[idx], rgb[idx + 1], rgb[idx + 2]];
    };

    const lineStats = [];
    for (let k = 0; k < maxBand + 4 && k < dim; k++) {
      let sr = 0;
      let sg = 0;
      let sb = 0;
      let sr2 = 0;
      let sg2 = 0;
      let sb2 = 0;
      for (let j = 0; j < len; j++) {
        const [r, g, b] = getPx(k, j);
        sr += r;
        sg += g;
        sb += b;
        sr2 += r * r;
        sg2 += g * g;
        sb2 += b * b;
      }
      const mr = sr / len;
      const mg = sg / len;
      const mb = sb / len;
      const std = Math.sqrt(Math.max(0, (sr2 / len - mr * mr + sg2 / len - mg * mg + sb2 / len - mb * mb) / 3));
      lineStats.push({ mr, mg, mb, std });
    }

    const ref = lineStats[0];
    let band = 0;
    let stdSum = 0;
    for (let k = 0; k < maxBand && k < lineStats.length; k++) {
      const s = lineStats[k];
      const d = Math.hypot(s.mr - ref.mr, s.mg - ref.mg, s.mb - ref.mb);
      if (s.std <= cfg.lineStdMax && d <= cfg.lineDriftMax) {
        band = k + 1;
        stdSum += s.std;
      } else {
        break;
      }
    }

    if (band < minBand || band >= maxBand) {
      return { detected: false, band: 0, pct: 0, step: 0, coverage: 0, step1: 0, cov1: 0, avgBandStd: 0, ref };
    }

    const avgBandStd = +(stdSum / band).toFixed(2);
    const j0 = Math.floor(len * 0.12);
    const j1 = Math.ceil(len * 0.88);
    const span = Math.max(1, j1 - j0);

    const measureEdgeAt = (off) => {
      const k2 = Math.min(dim - 1, band + off);
      let changed = 0;
      let stepSum = 0;
      for (let j = j0; j < j1; j++) {
        const [r, g, b] = getPx(k2, j);
        const diff = Math.hypot(r - ref.mr, g - ref.mg, b - ref.mb);
        stepSum += diff;
        if (diff >= 18) changed++;
      }
      return {
        cov: (changed / span) * 100,
        step: stepSum / span,
      };
    };

    const m1 = measureEdgeAt(1);
    const m2 = measureEdgeAt(2);
    const bestCov = Math.max(m1.cov, m2.cov);
    const bestStep = Math.max(m1.step, m2.step);
    const detected = bestCov >= cfg.coverageMinPct && bestStep >= cfg.stepMin;

    return {
      detected,
      band,
      pct: +((band / dim) * 100).toFixed(1),
      step: +bestStep.toFixed(1),
      coverage: +bestCov.toFixed(1),
      step1: +m1.step.toFixed(1),
      cov1: +m1.cov.toFixed(1),
      avgBandStd,
      ref,
    };
  };

  const sides = {
    top: scanSide('top'),
    bottom: scanSide('bottom'),
    left: scanSide('left'),
    right: scanSide('right'),
  };

  const colorClose = (a, b) =>
    Math.hypot(a.ref.mr - b.ref.mr, a.ref.mg - b.ref.mg, a.ref.mb - b.ref.mb) <= cfg.pairColorDiffMax;
  const hasLetterbox = sides.top.detected && sides.bottom.detected && colorClose(sides.top, sides.bottom);
  const hasPillarbox = sides.left.detected && sides.right.detected && colorClose(sides.left, sides.right);
  const hasFullFrame = hasLetterbox && hasPillarbox;
  const detectedSides = Object.entries(sides)
    .filter(([, s]) => s.detected)
    .map(([name]) => name);
  const strongSingleSides = Object.entries(sides)
    .filter(
      ([, s]) =>
        s.detected &&
        s.avgBandStd <= cfg.singleBarStdMax &&
        s.cov1 >= cfg.singleBarCovMinPct &&
        s.step1 >= cfg.singleBarStepMin,
    )
    .map(([name]) => name);

  let status = 'PASS';
  let kind = 'none';
  let reason = null;

  if (hasFullFrame) {
    status = 'FAIL';
    kind = 'full-frame';
    reason = `hard border frame on all 4 edges (top ${sides.top.pct}%, bottom ${sides.bottom.pct}%, left ${sides.left.pct}%, right ${sides.right.pct}%)`;
  } else if (hasLetterbox) {
    status = 'FAIL';
    kind = 'letterbox';
    reason = `letterbox bars detected (top ${sides.top.pct}%, bottom ${sides.bottom.pct}%)`;
  } else if (hasPillarbox) {
    status = 'FAIL';
    kind = 'pillarbox';
    reason = `pillarbox bars detected (left ${sides.left.pct}%, right ${sides.right.pct}%)`;
  } else if (strongSingleSides.length > 0) {
    status = 'FAIL';
    kind = 'single-bar';
    const desc = strongSingleSides.map((s) => `${s} ${sides[s].pct}%`).join(', ');
    reason = `hard solid border bar on ${desc}`;
  } else if (detectedSides.length > 0) {
    status = 'WARN';
    kind = 'single-bar';
    const desc = detectedSides.map((s) => `${s} ${sides[s].pct}%`).join(', ');
    reason = `possible border strip on ${desc}`;
  }

  return { status, kind, detectedSides, hasLetterbox, hasPillarbox, hasFullFrame, sides, reason };
}

/**
 * Detects thin 1-5px bright or dark edge artifacts across all 4 edges at 100% native resolution.
 * Reuses the already-decoded grayscale buffer from inspectWallpaperFile (0 extra Sharp decodes).
 * Compares outer transitions (0..5px) against the max baseline step in the inner 6..39px strip
 * and requires consistent same-sign agreement across at least 3 of 4 equal edge quarters (Q1..Q4).
 * @param {Uint8Array|Buffer} grayBuf
 * @param {number} width
 * @param {number} height
 * @param {Partial<typeof THRESHOLDS.edgeArtifacts>} [opts]
 */
export function analyzeEdgeArtifacts(grayBuf, width, height, opts = {}) {
  const cfg = { ...THRESHOLDS.edgeArtifacts, ...opts };
  const depth = cfg.depthPx;
  if (!Number.isFinite(width) || !Number.isFinite(height) || Math.min(width, height) < depth * 2 + 8) {
    return { status: 'PASS', worstSide: null, detectedSides: [], sides: {}, reason: null };
  }

  const scanSide = (side) => {
    const isH = side === 'top' || side === 'bottom';
    const len = isH ? width : height;
    const qSize = Math.floor(len / 4);
    const qBounds = [
      [0, qSize],
      [qSize, qSize * 2],
      [qSize * 2, qSize * 3],
      [qSize * 3, len],
    ];

    const full = new Float64Array(depth);
    const q = [
      new Float64Array(depth),
      new Float64Array(depth),
      new Float64Array(depth),
      new Float64Array(depth),
    ];

    for (let d = 0; d < depth; d++) {
      let totalSum = 0;
      if (isH) {
        const rowOff = (side === 'top' ? d : height - 1 - d) * width;
        for (let qi = 0; qi < 4; qi++) {
          const [start, end] = qBounds[qi];
          let qSum = 0;
          for (let j = start; j < end; j++) {
            qSum += grayBuf[rowOff + j];
          }
          q[qi][d] = qSum / Math.max(1, end - start);
          totalSum += qSum;
        }
      } else {
        const col = side === 'left' ? d : width - 1 - d;
        for (let qi = 0; qi < 4; qi++) {
          const [start, end] = qBounds[qi];
          let qSum = 0;
          for (let j = start; j < end; j++) {
            qSum += grayBuf[j * width + col];
          }
          q[qi][d] = qSum / Math.max(1, end - start);
          totalSum += qSum;
        }
      }
      full[d] = totalSum / Math.max(1, len);
    }

    let baseStep = 0;
    const qBaseStep = [0, 0, 0, 0];
    for (let d = cfg.innerStart + 1; d < depth; d++) {
      const step = Math.abs(full[d] - full[d - 1]);
      if (step > baseStep) baseStep = step;
      for (let qi = 0; qi < 4; qi++) {
        const qs = Math.abs(q[qi][d] - q[qi][d - 1]);
        if (qs > qBaseStep[qi]) qBaseStep[qi] = qs;
      }
    }

    const baseDenom = Math.max(cfg.baseFloor, baseStep);
    let best = null;

    for (let d = 0; d < cfg.edgeTransitions; d++) {
      const diff = full[d] - full[d + 1];
      const absJump = Math.abs(diff);
      const sign = diff >= 0 ? 1 : -1;
      const ratio = absJump / baseDenom;

      const ddMin = Math.max(0, d - 1);
      const ddMax = Math.min(cfg.edgeTransitions - 1, d + 1);
      let quartersAgree = 0;
      const quarterJumps = [];

      for (let qi = 0; qi < 4; qi++) {
        let bestQ = 0;
        for (let dd = ddMin; dd <= ddMax; dd++) {
          const qv = (q[qi][dd] - q[qi][dd + 1]) * sign;
          if (qv > bestQ) bestQ = qv;
        }
        quarterJumps.push(+bestQ.toFixed(2));
        const qRatio = bestQ / Math.max(cfg.baseFloor, qBaseStep[qi]);
        if (
          bestQ >= Math.max(cfg.quarterMinAbs, absJump * cfg.quarterMinShare) &&
          qRatio >= cfg.quarterMinRatio
        ) {
          quartersAgree++;
        }
      }

      let status = 'PASS';
      if (absJump >= cfg.failJump && ratio >= cfg.failRatio && quartersAgree >= cfg.minQuarters) {
        status = 'FAIL';
      } else if (absJump >= cfg.warnJump && ratio >= cfg.warnRatio && quartersAgree >= cfg.minQuarters) {
        status = 'WARN';
      }

      const cand = { d, diff, absJump, ratio, quartersAgree, quarterJumps, status };
      if (
        !best ||
        STATUS_RANK[cand.status] > STATUS_RANK[best.status] ||
        (STATUS_RANK[cand.status] === STATUS_RANK[best.status] &&
          (cand.quartersAgree > best.quartersAgree ||
            (cand.quartersAgree === best.quartersAgree && cand.absJump > best.absJump)))
      ) {
        best = cand;
      }
    }

    return {
      side,
      status: best.status,
      jump: +best.diff.toFixed(2),
      absJump: +best.absJump.toFixed(2),
      direction: best.diff >= 0 ? 'bright' : 'dark',
      baseStep: +baseStep.toFixed(2),
      ratio: +best.ratio.toFixed(2),
      peakOffset: best.d,
      quartersAgree: best.quartersAgree,
      quarterJumps: best.quarterJumps,
      outer6: Array.from({ length: Math.min(6, depth) }, (_, k) => +full[k].toFixed(2)),
    };
  };

  const sides = {
    top: scanSide('top'),
    bottom: scanSide('bottom'),
    left: scanSide('left'),
    right: scanSide('right'),
  };

  const status = worstStatus(sides.top.status, sides.bottom.status, sides.left.status, sides.right.status);
  const detectedList = Object.values(sides)
    .filter((s) => s.status !== 'PASS')
    .sort((a, b) => STATUS_RANK[b.status] - STATUS_RANK[a.status] || b.absJump - a.absJump);
  const detectedSides = detectedList.map((s) => s.side);
  const worstSide = detectedSides[0] || null;

  let reason = null;
  if (detectedList.length > 0) {
    const desc = detectedList
      .map((s) => {
        const signed = `${s.jump >= 0 ? '+' : ''}${s.jump.toFixed(2)}`;
        return `${s.side} (${s.direction} ${signed} luma at ${s.peakOffset}px, ${s.ratio.toFixed(2)}x base, ${s.quartersAgree}/4 quarters)`;
      })
      .join('; ');
    reason = `thin edge artifact on ${desc}`;
  }

  return { status, worstSide, detectedSides, sides, reason };
}

/**
 * Evaluates a single image buffer or file path through all PrettyScreens 2.0 QA gates.
 * @param {string|Buffer} input
 * @param {{
 *   name?: string,
 *   amoled?: boolean,
 *   minAmoledPct?: number,
 *   expectColor?: string,
 *   checkSimilar?: boolean,
 *   similarLimit?: number,
 *   excludeSlug?: string|null,
 *   similarityCatalog?: Awaited<ReturnType<typeof loadCatalogSignatures>>|null,
 *   contentDir?: string,
 *   publicRoot?: string,
 * }} [options]
 */
export async function inspectWallpaperFile(input, options = {}) {
  const fileLabel = options.name || (typeof input === 'string' ? path.basename(input) : '<buffer>');
  const requireAmoled = Boolean(options.amoled) || /(^|[^a-z])amoled([^a-z]|$)/i.test(fileLabel);

  // Decode native-resolution grayscale (EXIF-rotated) for exact dimensions + 100% sharpness crops
  const { data: grayBuf, info: nativeInfo } = await sharp(input, { limitInputPixels: 300_000_000 })
    .rotate()
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const dimensions = classifyDimensions(nativeInfo.width, nativeInfo.height);
  const sharpness = analyzeSharpness(grayBuf, nativeInfo.width, nativeInfo.height);
  const edgeArtifacts = analyzeEdgeArtifacts(grayBuf, nativeInfo.width, nativeInfo.height);

  // Normalized max-512px sRGB decode for AMOLED black %, UI zone calmness, tonal depth, colour slop & borders
  const { data: smallRgb, info: smallInfo } = await sharp(input, { limitInputPixels: 300_000_000 })
    .rotate()
    .resize({ width: 512, height: 512, fit: 'inside' })
    .removeAlpha()
    .toColourspace('srgb')
    .raw()
    .toBuffer({ resolveWithObject: true });

  const zone = analyzeZoneCalmness(smallRgb, smallInfo.width, smallInfo.height, dimensions.orientation);
  const amoled = measureAmoledBlack(smallRgb, {
    requireAmoled,
    minAmoledPct: options.minAmoledPct ?? THRESHOLDS.amoled.failPct,
  });
  const tonal = analyzeTonalDepth(smallRgb, smallInfo.width, smallInfo.height);
  const colorQuality = analyzeColorQuality(smallRgb, smallInfo.width, smallInfo.height);
  const borders = analyzeBorders(smallRgb, smallInfo.width, smallInfo.height);
  const color = await colorFamily(input);

  let similarity = null;
  if (options.checkSimilar) {
    similarity = await checkSimilarity(input, {
      limit: options.similarLimit,
      candidateName: fileLabel,
      excludeSlug: options.excludeSlug,
      catalog: options.similarityCatalog,
      contentDir: options.contentDir,
      publicRoot: options.publicRoot,
      teamRoot: options.teamRoot,
      r2ThumbsDir: options.r2ThumbsDir,
      retiredPath: options.retiredPath,
      includeRetired: options.includeRetired,
      includeLocalFolders: options.includeLocalFolders,
      extraDirs: options.extraDirs,
      cachePath: options.cachePath,
    });
  }

  const reasons = [
    dimensions.reason,
    sharpness.reason,
    zone.reason,
    amoled.reason,
    tonal.reason,
    colorQuality.reason,
    borders.reason,
    edgeArtifacts.reason,
    similarity?.reason,
  ].filter(Boolean);
  let colorStatus = 'PASS';
  if (options.expectColor && color !== options.expectColor.toLowerCase()) {
    colorStatus = 'WARN';
    reasons.push(`color family is "${color}" (expected "${options.expectColor.toLowerCase()}")`);
  }

  const status = worstStatus(
    dimensions.status,
    sharpness.status,
    zone.status,
    amoled.status,
    tonal.status,
    colorQuality.status,
    borders.status,
    edgeArtifacts.status,
    colorStatus,
    similarity?.status || 'PASS',
  );

  return {
    file: typeof input === 'string' ? input : fileLabel,
    name: fileLabel,
    status,
    dimensions,
    sharpness,
    zone,
    amoled,
    tonal,
    colorQuality,
    borders,
    edgeArtifacts,
    similarity,
    colorFamily: color,
    reasons,
  };
}

/**
 * Shared hard quality + similarity gate used by process-image.mjs and auto-inbox.mjs.
 * Rejects any image with QA FAIL or similarity < SIMILAR_LIMIT unless options.force is true.
 * @param {string|Buffer} input
 * @param {Parameters<typeof inspectWallpaperFile>[1] & { force?: boolean }} [options]
 */
export async function assertWallpaperQuality(input, options = {}) {
  const report = await inspectWallpaperFile(input, {
    ...options,
    checkSimilar: options.checkSimilar ?? true,
  });
  if (report.status === 'FAIL' && !options.force) {
    const err = new Error(`Quality gate rejected "${report.name}": ${report.reasons.join('; ')}`);
    err.code = 'QA_GATE_REJECTED';
    err.report = report;
    err.reasons = report.reasons;
    throw err;
  }
  return report;
}

/**
 * Collects image files from a list of file or directory paths.
 * @param {string[]} targets
 * @param {{ recursive?: boolean }} [opts]
 */
export async function collectImageFiles(targets, opts = {}) {
  const out = [];
  const walk = async (target) => {
    const stat = await fs.stat(target);
    if (stat.isFile()) {
      if (IMAGE_EXT.test(target)) out.push(path.resolve(target));
      else throw new Error(`Unsupported image extension: ${target}`);
      return;
    }
    if (stat.isDirectory()) {
      const entries = (await fs.readdir(target, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name));
      for (const entry of entries) {
        const full = path.join(target, entry.name);
        if (entry.isDirectory()) {
          if (opts.recursive) await walk(full);
        } else if (entry.isFile() && IMAGE_EXT.test(entry.name)) {
          out.push(path.resolve(full));
        }
      }
    }
  };
  for (const t of targets) await walk(t);
  return [...new Set(out)];
}

/**
 * Formats a concise, scannable terminal report for QA results.
 * @param {Awaited<ReturnType<typeof inspectWallpaperFile>>[]} results
 */
export function formatReport(results) {
  const lines = [];
  for (const r of results) {
    const tag = r.status.padEnd(4);
    const dim = `${r.dimensions.width}x${r.dimensions.height} (${r.dimensions.format})`;
    const sharpStr = `Lap:${r.sharpness.topLap} HF:${r.sharpness.hfRatio}`;
    const zoneTag = r.zone.zone === 'clock-top-34%' ? `Clock34:g${r.zone.edgeGrad}/e${r.zone.strongEdgePct}%` : `Left25:g${r.zone.edgeGrad}/e${r.zone.strongEdgePct}%`;
    const tonalStr = r.tonal ? `Dyn:${r.tonal.range96}/s${r.tonal.std}` : null;
    const amoledStr = `AMOLED:${r.amoled.trueBlackPct}%${r.amoled.required ? '*' : ''}`;
    let edgeStr = null;
    if (r.edgeArtifacts) {
      if (r.edgeArtifacts.status === 'PASS') {
        edgeStr = 'Edge:ok';
      } else if (r.edgeArtifacts.detectedSides?.length) {
        const detail = r.edgeArtifacts.detectedSides
          .map((side) => {
            const s = r.edgeArtifacts.sides?.[side];
            const signed = s ? `${s.jump >= 0 ? '+' : ''}${s.jump.toFixed(2)}` : '';
            return `${side}${signed}`;
          })
          .join(',');
        edgeStr = `Edge:${r.edgeArtifacts.status}(${detail})`;
      } else {
        edgeStr = `Edge:${r.edgeArtifacts.status}`;
      }
    }
    const simStr = r.similarity ? `Sim:${r.similarity.closest ? r.similarity.closest.distance.toFixed(3) : 'n/a'}` : null;
    const colorStr = `Color:${r.colorFamily}`;
    const reasonStr = r.reasons.length ? ` | ${r.reasons.join('; ')}` : '';
    const parts = [dim, sharpStr, zoneTag, tonalStr, amoledStr, edgeStr, simStr, colorStr].filter(Boolean);
    lines.push(`[${tag}] ${r.name} | ${parts.join(' | ')}${reasonStr}`);
  }
  const pass = results.filter((r) => r.status === 'PASS').length;
  const warn = results.filter((r) => r.status === 'WARN').length;
  const fail = results.filter((r) => r.status === 'FAIL').length;
  lines.push(`--- Summary: ${results.length} checked | PASS: ${pass} | WARN: ${warn} | FAIL: ${fail} ---`);
  return lines.join('\n');
}

function printHelp() {
  console.log(`PrettyScreens Wallpaper QA Gate (local Sharp + color-family.mjs, $0 cost)

Usage:
  node scripts/qa-wallpaper.mjs <file-or-dir> [more-paths...] [options]
  npm run qa:wallpaper -- <file-or-dir> [options]

Options:
  --amoled                 Enforce AMOLED true-black threshold (RGB<=10 >= ${THRESHOLDS.amoled.failPct}%, auto-enabled for "*amoled*" files)
  --min-amoled <percent>   Override required AMOLED true-black % threshold
  --expect-color <family>  Warn if measured color family differs (black, blue, gray, green, orange, pink, purple, red, white)
  --check-similar          Check perceptual similarity against catalog + local queues (enabled by default in CLI)
  --no-similar             Skip perceptual similarity check in CLI
  --similar-limit <score>  Override similarity distance threshold (default 0.075 or SIMILAR_LIMIT env)
  --recursive, -r          Scan subdirectories when given a folder
  --strict                 Exit with code 1 on WARN as well as FAIL
  --json                   Output machine-readable JSON
  --help, -h               Show this help

Target formats:
  3840x2160 (4K Desktop 16:9) | 3840x1600 (Ultrawide 21:9) | 5120x1440 (Dual 32:9) | 1440x3120 (Phone QHD+)
`);
}

async function runCli(argv) {
  const targets = [];
  let amoled = false;
  let minAmoledPct;
  let expectColor;
  let checkSimilar = true;
  let similarLimit;
  let recursive = false;
  let strict = false;
  let json = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      printHelp();
      return 0;
    }
    if (arg === '--amoled') amoled = true;
    else if (arg === '--check-similar') checkSimilar = true;
    else if (arg === '--no-similar') checkSimilar = false;
    else if (arg === '--recursive' || arg === '-r') recursive = true;
    else if (arg === '--strict') strict = true;
    else if (arg === '--json') json = true;
    else if (arg === '--min-amoled') {
      minAmoledPct = Number(argv[++i]);
      if (!Number.isFinite(minAmoledPct) || minAmoledPct < 0 || minAmoledPct > 100) {
        console.error('Invalid --min-amoled percentage (expected 0..100).');
        return 1;
      }
      amoled = true;
    } else if (arg === '--similar-limit') {
      similarLimit = Number(argv[++i]);
      if (!Number.isFinite(similarLimit) || similarLimit <= 0 || similarLimit > 1) {
        console.error('Invalid --similar-limit score (expected 0..1).');
        return 1;
      }
      checkSimilar = true;
    } else if (arg === '--expect-color') {
      const val = argv[++i];
      if (!val || val.startsWith('-')) {
        console.error('Missing color family after --expect-color.');
        return 1;
      }
      expectColor = val;
    } else if (arg.startsWith('-')) {
      console.error(`Unknown option: ${arg}`);
      return 1;
    } else {
      targets.push(arg);
    }
  }

  if (!targets.length) {
    printHelp();
    return 1;
  }

  let files;
  try {
    files = await collectImageFiles(targets, { recursive });
  } catch (err) {
    console.error(`Error: ${err.message}`);
    return 1;
  }

  if (!files.length) {
    console.error('No supported image files found in the specified path(s).');
    return 1;
  }

  const similarityCatalog = checkSimilar ? await loadCatalogSignatures() : null;
  if (checkSimilar && similarityCatalog.length === 0) {
    console.error(
      '⚠ Similarity catalog is empty (0 signatures loaded); Sim will report n/a. Set PRETTYSCREENS_TEAM_DIR or R2_THUMBS_DIR if needed.',
    );
  }

  const results = [];
  for (const file of files) {
    try {
      results.push(
        await inspectWallpaperFile(file, {
          amoled,
          minAmoledPct,
          expectColor,
          checkSimilar,
          similarLimit,
          similarityCatalog,
        }),
      );
    } catch (err) {
      results.push({
        file,
        name: path.basename(file),
        status: 'FAIL',
        dimensions: { status: 'FAIL', format: 'ERROR', label: 'Unreadable image', orientation: 'unknown', width: 0, height: 0, reason: err.message },
        sharpness: { status: 'FAIL', topLap: 0, medianLap: 0, hfRatio: 0, activeTiles: 0, reason: null },
        zone: { zone: 'unknown', status: 'FAIL', meanLuma: 0, stdLuma: 0, edgeGrad: 0, strongEdgePct: 0, reason: null },
        amoled: { status: 'FAIL', required: amoled, trueBlackPct: 0, nearBlackPct: 0, reason: null },
        tonal: { status: 'FAIL', range96: 0, range99: 0, std: 0, meanLuma: 0, trueBlackPct: 0, reason: null },
        colorQuality: { status: 'FAIL', neonSlopPct: 0, extSatPct: 0, meanSat: 0, channelClipPct: 0, clipHiPct: 0, clipLoPct: 0, reason: null },
        borders: { status: 'FAIL', kind: 'none', detectedSides: [], hasLetterbox: false, hasPillarbox: false, hasFullFrame: false, sides: {}, reason: null },
        edgeArtifacts: { status: 'FAIL', worstSide: null, detectedSides: [], sides: {}, reason: null },
        similarity: null,
        colorFamily: 'unknown',
        reasons: [`failed to read image: ${err.message}`],
      });
    }
  }

  if (json) {
    console.log(JSON.stringify({ results }, null, 2));
  } else {
    console.log(formatReport(results));
  }

  const hasFail = results.some((r) => r.status === 'FAIL');
  const hasWarn = results.some((r) => r.status === 'WARN');
  return hasFail || (strict && hasWarn) ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await runCli(process.argv.slice(2));
}
