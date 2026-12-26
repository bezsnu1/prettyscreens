#!/usr/bin/env node
/**
 * PrettyScreens Wallpaper Factory QA Validator & Manifest Deduplicator
 *
 * Checks every generated wallpaper against PrettyScreens production standards:
 *   1. Dimensions & aspect-ratio validation across 5 allowed formats (NO tablets)
 *   2. Edge border / letterbox / pillarbox / thin synthetic frame detection
 *   3. Native 100%-zoom sharpness (5x5 Laplacian RMS + HF micro-contrast ratio)
 *   4. Tonal dynamic range & anti-slop color quality (neon slop, RGB clipping, plastic HDR)
 *   5. Format-specific composition checks:
 *      - Phone 9:16: Top 25-30% Lock-Screen clock zone calmness
 *      - Desktop 16:9 & Ultrawide 21:9: Left 25% desktop icon strip calmness
 *      - Dual 32:9: Center bezel seam (x=46%-54%) focal-bisection guard
 *      - Triple 48:9: Dual bezel seams (x=31%-36% & x=64%-69%) focal-bisection guard
 *   6. AMOLED true-black pixel share: exact #000000 (RGB===0) & OLED-off (RGB<=10)
 *   7. Deduplication via append-only manifest.jsonl (SHA-256 + 128-bit H+V dHash + HSV/band similarity)
 *      plus optional live catalog similarity check (--check-catalog) and metadata SEO check (--metadata)
 *
 * Usage:
 *   node scripts/wallpaper-factory/qa_check.mjs <file-or-dir> [options]
 *
 * Options:
 *   --format <code>       Force expected format (phone_9_16|desktop_16_9|ultrawide_21_9|dual_32_9|triple_48_9)
 *   --amoled              Enforce AMOLED true-black gate (auto-enabled for *amoled* filenames or metadata is_amoled)
 *   --min-amoled <pct>    Override minimum OLED-off black % (default 40, recommended >= 55)
 *   --manifest <path>     Path to manifest.jsonl (default scripts/wallpaper-factory/manifest.jsonl)
 *   --record              Append PASS/WARN entries to manifest.jsonl (never appends FAIL)
 *   --reset-manifest      Overwrite manifest.jsonl cleanly with current validated batch (use with --record)
 *   --metadata <path>     Optional metadata.json providing per-file format, is_amoled, concept_id, and SEO fields
 *   --check-catalog       Also check perceptual similarity against live PrettyScreens catalog
 *   --pilot               Allow calibrated pilot-scale dimensions (>=1024px long side) while still enforcing exact aspect ratio & sharpness
 *   --strict              Exit with code 1 on WARN as well as FAIL
 *   --json                Print full machine-readable JSON report
 *   --help, -h            Show usage
 */
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { colorFamily } from '../color-family.mjs';
import { IMAGE_EXT, extractPalette } from '../lib.mjs';
import {
  THRESHOLDS,
  analyzeBorders,
  analyzeColorQuality,
  analyzeSharpness,
  analyzeTonalDepth,
} from '../qa-wallpaper.mjs';
import {
  checkSimilarity,
  computeSignature,
  loadCatalogSignatures,
  signatureDistanceDetail,
} from '../similar-check.mjs';

const THIS_DIR = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_MANIFEST_PATH = path.join(THIS_DIR, 'manifest.jsonl');

export const FACTORY_FORMATS = Object.freeze({
  phone_9_16: {
    code: 'phone_9_16',
    label: 'Phone 9:16 / 19.5:9',
    orientation: 'portrait',
    ratios: [9 / 16, 1440 / 3120, 1290 / 2796], // 0.5625, 0.4615, 0.4614
    ratioTol: 0.045,
    prodMin: { width: 1080, height: 1920 },
    prodTarget: { width: 1440, height: 2560 },
    pilotMin: { width: 720, height: 1280 },
  },
  desktop_16_9: {
    code: 'desktop_16_9',
    label: 'Desktop 4K 16:9',
    orientation: 'landscape',
    ratios: [16 / 9], // 1.7778
    ratioTol: 0.035,
    prodMin: { width: 2560, height: 1440 },
    prodTarget: { width: 3840, height: 2160 },
    pilotMin: { width: 1280, height: 720 },
  },
  ultrawide_21_9: {
    code: 'ultrawide_21_9',
    label: 'Ultrawide 21:9',
    orientation: 'landscape',
    ratios: [21 / 9, 3840 / 1600, 3440 / 1440], // 2.3333 .. 2.4000
    ratioTol: 0.045,
    prodMin: { width: 2560, height: 1080 },
    prodTarget: { width: 3840, height: 1600 },
    pilotMin: { width: 1440, height: 600 },
  },
  dual_32_9: {
    code: 'dual_32_9',
    label: 'Dual Monitor 32:9',
    orientation: 'landscape',
    ratios: [32 / 9], // 3.5556
    ratioTol: 0.04,
    prodMin: { width: 3840, height: 1080 },
    prodTarget: { width: 5120, height: 1440 },
    pilotMin: { width: 2048, height: 576 },
  },
  triple_48_9: {
    code: 'triple_48_9',
    label: 'Triple Monitor 48:9',
    orientation: 'landscape',
    ratios: [48 / 9], // 5.3333
    ratioTol: 0.04,
    prodMin: { width: 5760, height: 1080 },
    prodTarget: { width: 7680, height: 1440 },
    pilotMin: { width: 2880, height: 540 },
  },
});

const STATUS_RANK = { PASS: 0, WARN: 1, FAIL: 2 };
const worstStatus = (...statuses) =>
  statuses.reduce((acc, s) => (STATUS_RANK[s] > STATUS_RANK[acc] ? s : acc), 'PASS');

const toHex = ({ r, g, b }) => '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');

/**
 * Classifies dimensions against the 5 allowed PrettyScreens factory formats.
 * Explicitly rejects tablet / square aspect ratios (4:3, 3:2, 1:1, 4:5).
 */
export function classifyFactoryDimensions(width, height, { expectedFormat = null, pilot = false } = {}) {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return {
      status: 'FAIL',
      format: 'INVALID-DIMS',
      label: 'Invalid dimensions',
      orientation: 'unknown',
      width,
      height,
      ratio: 0,
      meetsProductionMaster: false,
      reason: `invalid image dimensions ${width}x${height}`,
    };
  }
  const ratio = width / Math.max(1, height);

  // Explicit anti-tablet / anti-square guard (ratios between 0.65 and 1.62)
  if (ratio >= 0.65 && ratio <= 1.62) {
    return {
      status: 'FAIL',
      format: 'FORBIDDEN-TABLET-OR-SQUARE',
      label: 'Unsupported tablet/square aspect ratio',
      orientation: ratio > 1.15 ? 'landscape' : ratio < 0.87 ? 'portrait' : 'square',
      width,
      height,
      ratio: +ratio.toFixed(4),
      meetsProductionMaster: false,
      reason: `forbidden tablet/square aspect ratio ${width}x${height} (ratio ${ratio.toFixed(2)}; PrettyScreens excludes tablets)`,
    };
  }

  let matched = null;
  if (expectedFormat !== null && expectedFormat !== undefined && expectedFormat !== '') {
    if (!FACTORY_FORMATS[expectedFormat]) {
      return {
        status: 'FAIL',
        format: String(expectedFormat),
        label: 'Unknown expected format',
        orientation: ratio > 1 ? 'landscape' : 'portrait',
        width,
        height,
        ratio: +ratio.toFixed(4),
        meetsProductionMaster: false,
        reason: `unknown expected format "${expectedFormat}" (allowed: ${Object.keys(FACTORY_FORMATS).join(', ')})`,
      };
    }
    const spec = FACTORY_FORMATS[expectedFormat];
    const bestDrift = Math.min(...spec.ratios.map((r) => Math.abs(ratio - r) / r));
    if (bestDrift > spec.ratioTol) {
      return {
        status: 'FAIL',
        format: expectedFormat,
        label: spec.label,
        orientation: spec.orientation,
        width,
        height,
        ratio: +ratio.toFixed(4),
        meetsProductionMaster: false,
        reason: `aspect ratio mismatch for ${expectedFormat}: got ${width}x${height} (${ratio.toFixed(3)}), drift ${(bestDrift * 100).toFixed(1)}% > ${(spec.ratioTol * 100).toFixed(1)}%`,
      };
    }
    matched = spec;
  } else {
    let bestSpec = null;
    let bestDrift = Infinity;
    for (const spec of Object.values(FACTORY_FORMATS)) {
      const d = Math.min(...spec.ratios.map((r) => Math.abs(ratio - r) / r));
      if (d < bestDrift) {
        bestDrift = d;
        bestSpec = spec;
      }
    }
    if (!bestSpec || bestDrift > bestSpec.ratioTol) {
      return {
        status: 'FAIL',
        format: 'NON-STD-RATIO',
        label: 'Unsupported aspect ratio',
        orientation: ratio > 1 ? 'landscape' : 'portrait',
        width,
        height,
        ratio: +ratio.toFixed(4),
        reason: `aspect ratio ${ratio.toFixed(3)} (${width}x${height}) does not match 9:16, 16:9, 21:9, 32:9, or 48:9`,
      };
    }
    matched = bestSpec;
  }

  const minReq = pilot ? matched.pilotMin : matched.prodMin;
  if (width < minReq.width || height < minReq.height) {
    return {
      status: 'FAIL',
      format: matched.code,
      label: matched.label,
      orientation: matched.orientation,
      width,
      height,
      ratio: +ratio.toFixed(4),
      reason: `resolution ${width}x${height} below ${pilot ? 'pilot' : 'production'} minimum ${minReq.width}x${minReq.height} for ${matched.code}`,
    };
  }

  const meetsTarget = width >= matched.prodTarget.width && height >= matched.prodTarget.height;
  const status = meetsTarget || pilot ? 'PASS' : 'WARN';
  const reason =
    !meetsTarget && !pilot
      ? `below master target ${matched.prodTarget.width}x${matched.prodTarget.height} (got ${width}x${height} for ${matched.code})`
      : null;

  return {
    status,
    format: matched.code,
    label: matched.label,
    orientation: matched.orientation,
    width,
    height,
    ratio: +ratio.toFixed(4),
    meetsProductionMaster: meetsTarget,
    reason,
  };
}

/**
 * Computes edge-gradient statistics inside a normalized bounding box [x0..x1, y0..y1] (0..1 fractions).
 */
function measureRegionEnergy(gray, width, height, box) {
  const x0 = Math.max(1, Math.floor(width * box.x0));
  const x1 = Math.min(width - 1, Math.ceil(width * box.x1));
  const y0 = Math.max(1, Math.floor(height * box.y0));
  const y1 = Math.min(height - 1, Math.ceil(height * box.y1));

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
  return { meanLuma, stdLuma, edgeGrad, strongEdgePct };
}

/**
 * Format-specific composition validation:
 * - Phone 9:16: Mandatory clean top 25-30% Lock Screen clock zone
 * - Desktop 16:9 / Ultrawide 21:9: Calm left 25% desktop icon strip
 * - Dual 32:9: Bezel-safe center seam (x=46%-54%) must not slice through peak focal complexity
 * - Triple 48:9: Dual bezel seams (x=30.5%-36%, x=64%-69.5%) clear of focal spikes
 */
export function analyzeFactoryComposition(rgb, width, height, formatCode) {
  const gray = new Float32Array(width * height);
  for (let i = 0, p = 0; i < rgb.length; i += 3, p++) {
    gray[p] = 0.2126 * rgb[i] + 0.7152 * rgb[i + 1] + 0.0722 * rgb[i + 2];
  }

  if (formatCode === 'phone_9_16') {
    const top30 = measureRegionEnergy(gray, width, height, { x0: 0.08, x1: 0.92, y0: 0.01, y1: 0.30 });
    let status = 'PASS';
    let reason = null;
    if (top30.edgeGrad > 14.0 || top30.strongEdgePct > 38.0) {
      status = 'FAIL';
      reason = `busy lock-screen clock zone top 30% (grad ${top30.edgeGrad}, edges ${top30.strongEdgePct}%)`;
    } else if (top30.edgeGrad > 9.0 || top30.strongEdgePct > 22.0) {
      status = 'WARN';
      reason = `moderately textured lock-screen top 30% (grad ${top30.edgeGrad}, edges ${top30.strongEdgePct}%)`;
    }
    return {
      zone: 'lockscreen-top-30%',
      status,
      ...top30,
      suggestedClock: top30.meanLuma < 145 ? 'white' : 'dark',
      reason,
    };
  }

  if (formatCode === 'dual_32_9') {
    const leftScreen = measureRegionEnergy(gray, width, height, { x0: 0.08, x1: 0.43, y0: 0.12, y1: 0.88 });
    const centerSeam = measureRegionEnergy(gray, width, height, { x0: 0.46, x1: 0.54, y0: 0.12, y1: 0.88 });
    const rightScreen = measureRegionEnergy(gray, width, height, { x0: 0.57, x1: 0.92, y0: 0.12, y1: 0.88 });
    const flankPeakGrad = Math.max(leftScreen.edgeGrad, rightScreen.edgeGrad, 1);
    const seamToFlankRatio = +(centerSeam.edgeGrad / flankPeakGrad).toFixed(2);

    let status = 'PASS';
    let reason = null;
    if (seamToFlankRatio > 1.45 && centerSeam.edgeGrad > 14.0) {
      status = 'FAIL';
      reason = `center bezel seam bisects main focal subject (seam grad ${centerSeam.edgeGrad} vs flank peak ${flankPeakGrad}, ratio ${seamToFlankRatio}x)`;
    } else if (seamToFlankRatio > 1.2 && centerSeam.edgeGrad > 11.0) {
      status = 'WARN';
      reason = `elevated detail on center 32:9 bezel seam (seam grad ${centerSeam.edgeGrad} vs flank ${flankPeakGrad})`;
    }
    return {
      zone: 'dual-center-bezel-46-54%',
      status,
      centerSeam,
      leftScreenGrad: leftScreen.edgeGrad,
      rightScreenGrad: rightScreen.edgeGrad,
      seamToFlankRatio,
      reason,
    };
  }

  if (formatCode === 'triple_48_9') {
    const seam1 = measureRegionEnergy(gray, width, height, { x0: 0.305, x1: 0.36, y0: 0.12, y1: 0.88 });
    const center = measureRegionEnergy(gray, width, height, { x0: 0.39, x1: 0.61, y0: 0.12, y1: 0.88 });
    const seam2 = measureRegionEnergy(gray, width, height, { x0: 0.64, x1: 0.695, y0: 0.12, y1: 0.88 });
    const maxSeamGrad = Math.max(seam1.edgeGrad, seam2.edgeGrad);
    const ratio = +(maxSeamGrad / Math.max(center.edgeGrad, 1)).toFixed(2);

    let status = 'PASS';
    let reason = null;
    if (ratio > 1.45 && maxSeamGrad > 14.0) {
      status = 'FAIL';
      reason = `triple-monitor bezel seam cuts high-detail focal zone (seam grad ${maxSeamGrad} vs center ${center.edgeGrad})`;
    } else if (ratio > 1.2 && maxSeamGrad > 11.0) {
      status = 'WARN';
      reason = `elevated detail near 48:9 bezel corridor (seam grad ${maxSeamGrad})`;
    }
    return {
      zone: 'triple-dual-bezels-33-67%',
      status,
      seamLeftGrad: seam1.edgeGrad,
      centerGrad: center.edgeGrad,
      seamRightGrad: seam2.edgeGrad,
      seamToCenterRatio: ratio,
      reason,
    };
  }

  // desktop_16_9 & ultrawide_21_9: calm left 25% desktop icon strip
  const left25 = measureRegionEnergy(gray, width, height, { x0: 0.01, x1: 0.25, y0: 0.05, y1: 0.90 });
  let status = 'PASS';
  let reason = null;
  if (left25.edgeGrad > 11.5 || left25.strongEdgePct > 28.0) {
    status = 'WARN';
    reason = `busy left 25% icon strip (grad ${left25.edgeGrad}, edges ${left25.strongEdgePct}%)`;
  }
  return {
    zone: 'icons-left-25%',
    status,
    ...left25,
    reason,
  };
}

/**
 * Checks thin synthetic edge strips (2-8px solid borders missed by larger letterbox bands)
 * in addition to PrettyScreens' full analyzeBorders().
 */
export function analyzeFactoryBorders(rgb, width, height) {
  const base = analyzeBorders(rgb, width, height);
  if (base.status === 'FAIL' || width < 16 || height < 16) return base;

  // Check outermost 2px frame ring for crisp solid white/gray synthetic border (e.g. AI gallery frames)
  const checkEdgeUniform = (side) => {
    const isH = side === 'top' || side === 'bottom';
    const len = isH ? width : height;
    let sr = 0, sg = 0, sb = 0, sr2 = 0, sg2 = 0, sb2 = 0;
    let innerDiff = 0;
    const outerK = side === 'top' || side === 'left' ? 0 : (isH ? height - 1 : width - 1);
    const innerK = side === 'top' || side === 'left' ? 4 : (isH ? height - 5 : width - 5);
    for (let j = 0; j < len; j++) {
      const idxO = isH ? (outerK * width + j) * 3 : (j * width + outerK) * 3;
      const idxI = isH ? (innerK * width + j) * 3 : (j * width + innerK) * 3;
      const r = rgb[idxO], g = rgb[idxO + 1], b = rgb[idxO + 2];
      sr += r; sg += g; sb += b;
      sr2 += r * r; sg2 += g * g; sb2 += b * b;
      innerDiff += Math.hypot(r - rgb[idxI], g - rgb[idxI + 1], b - rgb[idxI + 2]);
    }
    const mr = sr / len, mg = sg / len, mb = sb / len;
    const std = Math.sqrt(Math.max(0, (sr2 / len - mr * mr + sg2 / len - mg * mg + sb2 / len - mb * mb) / 3));
    const avgJump = innerDiff / len;
    return { std: +std.toFixed(2), avgJump: +avgJump.toFixed(1), meanRgb: [Math.round(mr), Math.round(mg), Math.round(mb)] };
  };

  const thin = {
    top: checkEdgeUniform('top'),
    bottom: checkEdgeUniform('bottom'),
    left: checkEdgeUniform('left'),
    right: checkEdgeUniform('right'),
  };
  const thinFlagged = Object.entries(thin)
    .filter(([, s]) => s.std <= 1.2 && s.avgJump >= 38)
    .map(([k]) => k);

  if (thinFlagged.length >= 2) {
    return {
      ...base,
      status: 'FAIL',
      kind: 'thin-synthetic-frame',
      detectedSides: [...new Set([...base.detectedSides, ...thinFlagged])],
      reason: `thin synthetic border frame detected on ${thinFlagged.join(', ')} edges`,
    };
  }
  return base;
}

/**
 * Measures BOTH strict pure #000000 (R===0 && G===0 && B===0) pixel share AND
 * OLED-off black (R<=10 && G<=10 && B<=10, matching PrettyScreens qa-wallpaper.mjs).
 */
export function measureFactoryAmoled(rgb, { requireAmoled = false, minAmoledPct = 40.0 } = {}) {
  const total = Math.max(1, rgb.length / 3);
  let exactZero = 0;
  let oledOff = 0;
  let nearBlack = 0;

  for (let i = 0; i < rgb.length; i += 3) {
    const r = rgb[i], g = rgb[i + 1], b = rgb[i + 2];
    if (r === 0 && g === 0 && b === 0) exactZero++;
    if (r <= 10 && g <= 10 && b <= 10) oledOff++;
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    if (luma <= 18) nearBlack++;
  }

  const exactZeroBlackPct = +((exactZero / total) * 100).toFixed(1);
  const oledBlackPct = +((oledOff / total) * 100).toFixed(1);
  const nearBlackPct = +((nearBlack / total) * 100).toFixed(1);

  let status = 'PASS';
  let reason = null;
  if (requireAmoled) {
    if (oledBlackPct < minAmoledPct) {
      status = 'FAIL';
      reason = `AMOLED OLED-black (RGB<=10) ${oledBlackPct}% < required ${minAmoledPct}% (exact #000000: ${exactZeroBlackPct}%)`;
    } else if (oledBlackPct < Math.max(minAmoledPct, 55.0)) {
      status = 'WARN';
      reason = `AMOLED OLED-black ${oledBlackPct}% below recommended 55% (exact #000000: ${exactZeroBlackPct}%)`;
    } else if (exactZeroBlackPct < 15.0) {
      status = 'WARN';
      reason = `AMOLED shadows slightly lifted: exact #000000 is ${exactZeroBlackPct}% (OLED RGB<=10 is ${oledBlackPct}%); crush black floor to #000000`;
    }
  }

  return {
    status,
    required: requireAmoled,
    exactZeroBlackPct,
    oledBlackPct,
    nearBlackPct,
    reason,
  };
}

/**
 * Loads existing append-only JSONL records from manifest.jsonl.
 */
export async function loadManifest(manifestPath) {
  try {
    const raw = await fs.readFile(manifestPath, 'utf8');
    const records = [];
    const lines = raw.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const trimmed = lines[i].trim();
      if (!trimmed) continue;
      try {
        records.push(JSON.parse(trimmed));
      } catch (err) {
        throw new Error(`Invalid JSON in ${path.basename(manifestPath)} at line ${i + 1}: ${err.message}`);
      }
    }
    return records;
  } catch (err) {
    if (err.code === 'ENOENT') return [];
    throw err;
  }
}

export async function appendManifestRecords(manifestPath, records, { reset = false } = {}) {
  await fs.mkdir(path.dirname(manifestPath), { recursive: true });
  const lines = records.map((r) => JSON.stringify(r)).join('\n') + (records.length ? '\n' : '');
  if (reset) {
    await fs.writeFile(manifestPath, lines, 'utf8');
  } else if (lines) {
    await fs.appendFile(manifestPath, lines, 'utf8');
  }
}

/**
 * Checks candidate image against manifest.jsonl records for exact SHA-256,
 * concept/slug collisions, and perceptual visual clones (128-bit H+V dHash + color/band/HSV).
 */
export function checkManifestDeduplication(candidate, manifestRecords) {
  let closest = null;

  for (const rec of manifestRecords) {
    if (rec.sha256 && candidate.sha256 && rec.sha256 === candidate.sha256) {
      return {
        status: 'FAIL',
        duplicateOf: rec.slug || rec.file,
        matchType: 'exact-sha256',
        distance: 0,
        reason: `exact byte-for-byte duplicate (SHA-256) of "${rec.slug || rec.file}" in manifest.jsonl`,
      };
    }
    if (candidate.conceptId && rec.concept_id && rec.concept_id === candidate.conceptId) {
      return {
        status: 'FAIL',
        duplicateOf: rec.slug || rec.file,
        matchType: 'duplicate-concept-id',
        distance: 0,
        reason: `concept_id "${candidate.conceptId}" already exists in manifest.jsonl ("${rec.slug || rec.file}")`,
      };
    }
    if (candidate.slug && rec.slug && rec.slug === candidate.slug) {
      return {
        status: 'FAIL',
        duplicateOf: rec.slug,
        matchType: 'duplicate-slug',
        distance: 0,
        reason: `slug "${candidate.slug}" already exists in manifest.jsonl`,
      };
    }
    if (rec.signature && candidate.signature) {
      const detail = signatureDistanceDetail(candidate.signature, rec.signature);
      if (!closest || detail.distance < closest.distance) {
        closest = {
          slug: rec.slug || rec.file,
          distance: detail.distance,
          structure: detail.structure,
          colour: detail.colour,
          paletteDist: detail.paletteDist,
          bandDist: detail.bandDist,
          flipped: detail.flipped,
        };
      }
    }
  }

  if (closest) {
    const isAmoledSig = (sig) =>
      (sig?.meanLuma ?? 128) < 32 || (Array.isArray(sig?.hsvHist) && (sig.hsvHist[12] ?? 0) >= 0.45);
    const closestRec = manifestRecords.find((r) => (r.slug || r.file) === closest.slug);
    const isDarkPair = isAmoledSig(candidate.signature) && isAmoledSig(closestRec?.signature);

    const isHardClone =
      (closest.distance <= 0.085 && closest.structure <= 0.18) ||
      (!isDarkPair && closest.distance <= 0.24 && closest.paletteDist <= 0.22 && closest.bandDist <= 0.075);
    const isNearClone =
      (closest.distance <= 0.12 && closest.structure <= 0.22) ||
      (!isDarkPair && closest.distance <= 0.28 && closest.paletteDist <= 0.25 && closest.bandDist <= 0.10);

    if (isHardClone) {
      return {
        status: 'FAIL',
        duplicateOf: closest.slug,
        matchType: 'perceptual-clone',
        closest,
        reason: `perceptual duplicate of "${closest.slug}" in manifest.jsonl (dist ${closest.distance}, struct ${closest.structure}, pal ${closest.paletteDist})`,
      };
    }
    if (isNearClone) {
      return {
        status: 'WARN',
        duplicateOf: closest.slug,
        matchType: 'near-similar',
        closest,
        reason: `visually close to "${closest.slug}" in manifest.jsonl (dist ${closest.distance}, struct ${closest.structure})`,
      };
    }
  }

  return {
    status: 'PASS',
    duplicateOf: null,
    matchType: 'unique',
    closest,
    reason: null,
  };
}

const ALLOWED_FACTORY_CATEGORIES = new Set([
  'nature',
  'minimal',
  'dark',
  'architecture',
  'abstract',
  'space',
  'cars',
  'sports',
]);

/**
 * Validates optional metadata.json entry against PrettyScreens SEO rules.
 */
export function validateMetadataEntry(meta) {
  if (!meta) return { status: 'PASS', issues: [] };
  if (typeof meta !== 'object' || Array.isArray(meta)) {
    return { status: 'FAIL', issues: ['metadata entry must be an object'] };
  }
  const issues = [];
  const warns = [];
  const PHOTO_CLAIM = /\bphotographed\b|\bthis photo(?:graph)?\b|\breal photo(?:graph)?\b|\bshot on\b|\bcaptured (?:on|with) (?:a |an )?(?:camera|film|drone|dslr)\b/i;

  if (JSON.stringify(meta).includes('TODO')) {
    issues.push('metadata contains TODO placeholder');
  }

  const title = typeof meta.title === 'string' ? meta.title.trim() : '';
  if (typeof meta.title !== 'string' || title.length < 25 || title.length > 60) {
    issues.push(`title length must be 25-60 chars (got ${typeof meta.title === 'string' ? title.length : typeof meta.title})`);
  }
  if (/\bwallpapers?\b/i.test(title)) {
    issues.push('title must not contain the word "wallpaper"');
  }

  const description = typeof meta.description === 'string' ? meta.description.trim() : '';
  if (typeof meta.description !== 'string' || !description) {
    issues.push(`description must be a non-empty string (got ${typeof meta.description})`);
  } else {
    if (description.length < 110 || description.length > 160) {
      warns.push(`description should be 110-160 chars (got ${description.length})`);
    }
    if (!/[.!?)"”]$/.test(description)) {
      issues.push('description must end with full sentence punctuation');
    }
  }

  const story = typeof meta.story === 'string' ? meta.story : '';
  if (PHOTO_CLAIM.test(`${title} ${description} ${story}`)) {
    issues.push('metadata claims real photograph instead of digital artwork');
  }

  if (!Array.isArray(meta.tags) || meta.tags.length < 5 || meta.tags.length > 8) {
    issues.push(`expected 5-8 lowercase SEO tags (got ${Array.isArray(meta.tags) ? meta.tags.length : 0})`);
  } else {
    const cleanTags = [];
    for (const t of meta.tags) {
      if (typeof t !== 'string' || !t.trim()) {
        issues.push('all tags must be non-empty strings');
      } else if (t !== t.toLowerCase()) {
        issues.push('all tags must be lowercase');
      } else {
        cleanTags.push(t.trim());
      }
    }
    if (new Set(cleanTags).size !== meta.tags.length) {
      issues.push('tags must not contain duplicates or blank entries');
    }
  }

  if (typeof meta.category !== 'string' || !meta.category.trim() || meta.category !== meta.category.toLowerCase()) {
    issues.push('category must be a single lowercase string');
  } else if (!ALLOWED_FACTORY_CATEGORIES.has(meta.category)) {
    issues.push(`unsupported category "${meta.category}" (allowed: ${[...ALLOWED_FACTORY_CATEGORIES].join(', ')})`);
  }

  if (
    !Array.isArray(meta.colors_hex) ||
    meta.colors_hex.length === 0 ||
    meta.colors_hex.some((h) => typeof h !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(h))
  ) {
    issues.push('colors_hex must be a non-empty array of valid #RRGGBB hex codes');
  }

  if (meta.slug !== undefined && (typeof meta.slug !== 'string' || !/^[a-z0-9-]+$/.test(meta.slug))) {
    issues.push(`slug must be a valid lowercase slug (got ${JSON.stringify(meta.slug)})`);
  }

  if (meta.format !== undefined && (typeof meta.format !== 'string' || !FACTORY_FORMATS[meta.format])) {
    issues.push(`unsupported format "${meta.format}" (allowed: ${Object.keys(FACTORY_FORMATS).join(', ')})`);
  }

  return {
    status: issues.length ? 'FAIL' : warns.length ? 'WARN' : 'PASS',
    issues: [...new Set([...issues, ...warns])],
  };
}

/**
 * Full QA inspection of a single wallpaper file.
 */
export async function inspectFactoryWallpaper(filePath, options = {}) {
  const absPath = path.resolve(filePath);
  const fileName = path.basename(absPath);
  const metaEntry = options.metaEntry || null;
  const expectedFormat = options.format || metaEntry?.format || null;
  const requireAmoled =
    Boolean(options.amoled) ||
    Boolean(metaEntry?.is_amoled) ||
    /(^|[^a-z])amoled([^a-z]|$)/i.test(fileName);

  const fileBytes = await fs.readFile(absPath);
  const sha256 = crypto.createHash('sha256').update(fileBytes).digest('hex');

  const { data: grayBuf, info: nativeInfo } = await sharp(fileBytes, { limitInputPixels: 300_000_000 })
    .rotate()
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const dimensions = classifyFactoryDimensions(nativeInfo.width, nativeInfo.height, {
    expectedFormat,
    pilot: Boolean(options.pilot),
  });
  const sharpness = analyzeSharpness(grayBuf, nativeInfo.width, nativeInfo.height);

  // Normalized sRGB buffer (up to 640px wide so 32:9 / 48:9 keep crisp vertical samples)
  const { data: smallRgb, info: smallInfo } = await sharp(fileBytes, { limitInputPixels: 300_000_000 })
    .rotate()
    .resize({ width: 640, height: 640, fit: 'inside' })
    .removeAlpha()
    .toColourspace('srgb')
    .raw()
    .toBuffer({ resolveWithObject: true });

  const composition = analyzeFactoryComposition(smallRgb, smallInfo.width, smallInfo.height, dimensions.format);
  const amoled = measureFactoryAmoled(smallRgb, {
    requireAmoled,
    minAmoledPct: options.minAmoledPct ?? THRESHOLDS.amoled.failPct,
  });
  const tonal = analyzeTonalDepth(smallRgb, smallInfo.width, smallInfo.height);
  const colorQuality = analyzeColorQuality(smallRgb, smallInfo.width, smallInfo.height);
  const borders = analyzeFactoryBorders(smallRgb, smallInfo.width, smallInfo.height);

  const { dominant } = await sharp(fileBytes).rotate().resize(64).stats();
  const dominantHex = toHex(dominant);
  const palette = await extractPalette(fileBytes, dominantHex);
  const family = await colorFamily(fileBytes);
  const signature = await computeSignature(fileBytes);

  const slug = metaEntry?.slug || fileName.replace(/\.[^.]+$/, '');
  const deduplication = checkManifestDeduplication(
    { sha256, slug, conceptId: metaEntry?.concept_id || null, signature },
    options.manifestRecords || [],
  );

  let catalogSimilarity = null;
  if (options.checkCatalog) {
    catalogSimilarity = await checkSimilarity(fileBytes, {
      candidateName: fileName,
      catalog: options.catalogSignatures,
    });
  }

  const metadataCheck = validateMetadataEntry(metaEntry);

  const reasons = [
    dimensions.reason,
    sharpness.reason,
    composition.reason,
    amoled.reason,
    tonal.reason,
    colorQuality.reason,
    borders.reason,
    deduplication.reason,
    catalogSimilarity?.reason,
    ...metadataCheck.issues.map((m) => `metadata: ${m}`),
  ].filter(Boolean);

  const status = worstStatus(
    dimensions.status,
    sharpness.status,
    composition.status,
    amoled.status,
    tonal.status,
    colorQuality.status,
    borders.status,
    deduplication.status,
    catalogSimilarity?.status || 'PASS',
    metadataCheck.status,
  );

  return {
    file: absPath,
    name: fileName,
    slug,
    concept_id: metaEntry?.concept_id || null,
    bytes: fileBytes.length,
    sha256,
    status,
    dimensions,
    sharpness,
    composition,
    amoled,
    tonal,
    colorQuality,
    borders,
    deduplication,
    catalogSimilarity: catalogSimilarity
      ? {
          status: catalogSimilarity.status,
          closest: catalogSimilarity.closest,
          reason: catalogSimilarity.reason,
        }
      : null,
    metadataCheck,
    dominantHex,
    colorFamily: family,
    palette,
    reasons,
    _signature: signature,
  };
}

export function buildManifestRecord(result) {
  return {
    recorded_at: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
    slug: result.slug,
    concept_id: result.concept_id,
    file: result.name,
    format: result.dimensions.format,
    width: result.dimensions.width,
    height: result.dimensions.height,
    bytes: result.bytes,
    sha256: result.sha256,
    qa_status: result.status,
    sharpness_lap: result.sharpness.topLap,
    sharpness_hf: result.sharpness.hfRatio,
    amoled_exact_zero_pct: result.amoled.exactZeroBlackPct,
    amoled_oled_black_pct: result.amoled.oledBlackPct,
    color_family: result.colorFamily,
    dominant_hex: result.dominantHex,
    signature: result._signature,
  };
}

async function collectFiles(targets) {
  const out = [];
  for (const t of targets) {
    const stat = await fs.stat(t);
    if (stat.isFile()) {
      if (IMAGE_EXT.test(t)) out.push(path.resolve(t));
    } else if (stat.isDirectory()) {
      const entries = (await fs.readdir(t, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name));
      for (const e of entries) {
        if (e.isFile() && IMAGE_EXT.test(e.name)) out.push(path.resolve(t, e.name));
      }
    }
  }
  return [...new Set(out)];
}

function formatTerminalReport(results) {
  const lines = [];
  for (const r of results) {
    const tag = r.status.padEnd(4);
    const dim = `${r.dimensions.width}x${r.dimensions.height} (${r.dimensions.format})`;
    const sharpStr = `Lap:${r.sharpness.topLap} HF:${r.sharpness.hfRatio}`;
    const amoledStr = `AMOLED:#000=${r.amoled.exactZeroBlackPct}%/OLED=${r.amoled.oledBlackPct}%${r.amoled.required ? '*' : ''}`;
    const dedupStr = `Dedup:${r.deduplication.matchType}${r.deduplication.closest ? `(${r.deduplication.closest.distance})` : ''}`;
    const compStr =
      r.composition.zone === 'lockscreen-top-30%'
        ? `Clock30:g${r.composition.edgeGrad}/e${r.composition.strongEdgePct}%`
        : r.composition.zone === 'dual-center-bezel-46-54%'
          ? `Bezel50:r${r.composition.seamToFlankRatio}x(g${r.composition.centerSeam.edgeGrad})`
          : r.composition.zone === 'triple-dual-bezels-33-67%'
            ? `Bezels33/67:r${r.composition.seamToCenterRatio}x`
            : `Left25:g${r.composition.edgeGrad}`;
    const reasonStr = r.reasons.length ? ` | ${r.reasons.join('; ')}` : '';
    lines.push(`[${tag}] ${r.name} | ${dim} | ${sharpStr} | ${compStr} | ${amoledStr} | ${dedupStr}${reasonStr}`);
  }
  const pass = results.filter((r) => r.status === 'PASS').length;
  const warn = results.filter((r) => r.status === 'WARN').length;
  const fail = results.filter((r) => r.status === 'FAIL').length;
  lines.push(`--- Factory QA Summary: ${results.length} checked | PASS: ${pass} | WARN: ${warn} | FAIL: ${fail} ---`);
  return lines.join('\n');
}

async function runCli(argv) {
  const targets = [];
  let format = null;
  let amoled = false;
  let minAmoledPct;
  let manifestPath = DEFAULT_MANIFEST_PATH;
  let record = false;
  let resetManifest = false;
  let metadataPath = null;
  let checkCatalog = false;
  let pilot = false;
  let strict = false;
  let jsonOut = false;

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') {
      console.log('Usage: node scripts/wallpaper-factory/qa_check.mjs <file-or-dir> [--format <code>] [--amoled] [--manifest <path>] [--record] [--reset-manifest] [--metadata <path>] [--check-catalog] [--pilot] [--strict] [--json]');
      return 0;
    } else if (a === '--format') format = argv[++i];
    else if (a === '--amoled') amoled = true;
    else if (a === '--min-amoled') {
      minAmoledPct = Number(argv[++i]);
      if (!Number.isFinite(minAmoledPct) || minAmoledPct < 0 || minAmoledPct > 100) {
        console.error('Invalid --min-amoled percentage (expected 0..100).');
        return 1;
      }
      amoled = true;
    } else if (a === '--manifest') manifestPath = path.resolve(argv[++i]);
    else if (a === '--record') record = true;
    else if (a === '--reset-manifest') resetManifest = true;
    else if (a === '--metadata') metadataPath = path.resolve(argv[++i]);
    else if (a === '--check-catalog') checkCatalog = true;
    else if (a === '--pilot') pilot = true;
    else if (a === '--strict') strict = true;
    else if (a === '--json') jsonOut = true;
    else if (a.startsWith('-')) {
      console.error(`Unknown flag: ${a}`);
      return 1;
    } else {
      targets.push(a);
    }
  }

  if (!targets.length) {
    console.error('Provide at least one image file or directory.');
    return 1;
  }

  let metaByFile = new Map();
  if (metadataPath) {
    const metaJson = JSON.parse(await fs.readFile(metadataPath, 'utf8'));
    const list = Array.isArray(metaJson) ? metaJson : metaJson.wallpapers || [];
    for (const item of list) {
      if (item.file) metaByFile.set(path.basename(item.file), item);
    }
  }

  const files = await collectFiles(targets);
  if (!files.length) {
    console.error('No supported image files found.');
    return 1;
  }

  const manifestRecords = resetManifest ? [] : await loadManifest(manifestPath);
  const catalogSignatures = checkCatalog ? await loadCatalogSignatures() : null;

  const results = [];
  const toAppend = [];

  for (const f of files) {
    const metaEntry = metaByFile.get(path.basename(f)) || null;
    try {
      const res = await inspectFactoryWallpaper(f, {
        format,
        amoled,
        minAmoledPct,
        metaEntry,
        manifestRecords: [...manifestRecords, ...toAppend],
        checkCatalog,
        catalogSignatures,
        pilot,
      });
      results.push(res);
      if (res.status !== 'FAIL') {
        toAppend.push(buildManifestRecord(res));
      }
    } catch (err) {
      results.push({
        file: path.resolve(f),
        name: path.basename(f),
        slug: metaEntry?.slug || path.basename(f).replace(/\.[^.]+$/, ''),
        concept_id: metaEntry?.concept_id || null,
        bytes: 0,
        sha256: null,
        status: 'FAIL',
        dimensions: { status: 'FAIL', format: 'ERROR', label: 'Unreadable image', orientation: 'unknown', width: 0, height: 0, ratio: 0, reason: err.message },
        sharpness: { status: 'FAIL', topLap: 0, medianLap: 0, hfRatio: 0, activeTiles: 0, reason: null },
        composition: { zone: 'unknown', status: 'FAIL', edgeGrad: 0, strongEdgePct: 0, reason: null },
        amoled: { status: 'FAIL', required: amoled, exactZeroBlackPct: 0, oledBlackPct: 0, nearBlackPct: 0, reason: null },
        tonal: { status: 'FAIL', range96: 0, range99: 0, std: 0, meanLuma: 0, trueBlackPct: 0, reason: null },
        colorQuality: { status: 'FAIL', neonSlopPct: 0, extSatPct: 0, meanSat: 0, channelClipPct: 0, clipHiPct: 0, clipLoPct: 0, reason: null },
        borders: { status: 'FAIL', kind: 'none', detectedSides: [], hasLetterbox: false, hasPillarbox: false, hasFullFrame: false, sides: {}, reason: null },
        deduplication: { status: 'FAIL', duplicateOf: null, matchType: 'error', closest: null, reason: null },
        catalogSimilarity: null,
        metadataCheck: validateMetadataEntry(metaEntry),
        dominantHex: null,
        colorFamily: 'unknown',
        palette: [],
        reasons: [`failed to read image: ${err.message}`],
        _signature: null,
      });
    }
  }

  if (record) {
    await appendManifestRecords(manifestPath, toAppend, { reset: resetManifest });
  }

  const publicResults = results.map(({ _signature, ...clean }) => clean);
  if (jsonOut) {
    console.log(JSON.stringify({ results: publicResults }, null, 2));
  } else {
    console.log(formatTerminalReport(publicResults));
    if (record) {
      console.log(`Recorded ${toAppend.length} validated item(s) to ${path.relative(process.cwd(), manifestPath)}`);
    }
  }

  const hasFail = results.some((r) => r.status === 'FAIL');
  const hasWarn = results.some((r) => r.status === 'WARN');
  return hasFail || (strict && hasWarn) ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await runCli(process.argv.slice(2));
}
