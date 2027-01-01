#!/usr/bin/env node
// Finds wallpapers that look too similar (128-bit H+V dHash + horizontal mirror + 4x4 RGB + OLED luma calibration).
// Usage:
//   npm run similar                 – list the closest pairs in the whole catalog
//   npm run similar -- <image|slug> – compare one new image (or slug) with the catalog + local queues;
//                                     exits with code 1 if it is too close to an existing wallpaper
import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { ROOT, CONTENT_DIR, IMAGE_EXT } from './lib.mjs';

export const DEFAULT_SIMILAR_LIMIT = 0.075; // calibrated FAIL threshold (with structure <= 0.16)
export const SIMILAR_THRESHOLDS = Object.freeze({
  failDist: DEFAULT_SIMILAR_LIMIT,
  failStructMax: 0.16,
  rejectedFailDist: 0.095,
  rejectedFailStructMax: 0.22,
  hybridFailDist: 0.125,
  hybridMinTokens: 2,
  paletteLayoutFailDist: 0.25,
  paletteLayoutFailPalette: 0.24,
  paletteLayoutFailBand: 0.075,
  paletteLayoutWarnDist: 0.29,
  paletteLayoutWarnPalette: 0.26,
  paletteLayoutWarnBand: 0.115,
  warnDist: 0.11,
  warnStructMax: 0.2,
  darkLumaThreshold: 32,
});

const DEFAULT_PUBLIC_ROOT = path.join(ROOT, 'public');
const DEFAULT_RETIRED_PATH = path.join(ROOT, 'src', 'data', 'retired.json');
const TEAM_SENTINELS = Object.freeze(['r2-thumbs', 'do-akceptacji', 'inbox-tapety', 'odrzucone', 'scripts']);
const DISABLE_TEAM_RE = /^(0|false|none|off)$/i;

/**
 * Checks whether a candidate path is a real `prettyscreens-team` directory
 * (directory exists and contains at least one expected sentinel subfolder).
 * @param {string|null|undefined} candidate
 */
export function isValidTeamRoot(candidate) {
  if (!candidate) return false;
  try {
    if (!fsSync.statSync(candidate).isDirectory()) return false;
    return TEAM_SENTINELS.some((name) => fsSync.existsSync(path.join(candidate, name)));
  } catch {
    return false;
  }
}

/**
 * Resolves the local `prettyscreens-team` directory cleanly across:
 *   - main repo:   Shared/Studio-WWW/PrettyScreens/site             (depth 3 -> Shared/prettyscreens-team)
 *   - worktrees:   Shared/Studio-WWW/PrettyScreens/<task>/site      (depth 4 -> Shared/prettyscreens-team)
 *   - flat layout: <parent>/site + <parent>/prettyscreens-team      (depth 1)
 *   - CI / GitHub: not present -> returns null cleanly (no error, no dir creation)
 * @param {{ startDir?: string, env?: NodeJS.ProcessEnv, maxDepth?: number }} [opts]
 */
export function resolveTeamRoot({ startDir = ROOT, env = process.env, maxDepth = 5 } = {}) {
  const envRaw = env?.PRETTYSCREENS_TEAM_DIR;
  if (typeof envRaw === 'string') {
    const trimmed = envRaw.trim();
    if (!trimmed || DISABLE_TEAM_RE.test(trimmed)) return null;
    const resolved = path.resolve(trimmed);
    return isValidTeamRoot(resolved) ? resolved : null;
  }

  let cur = path.resolve(startDir);
  for (let depth = 1; depth <= maxDepth; depth++) {
    const parent = path.dirname(cur);
    if (parent === cur) break;
    const candidate = path.join(parent, 'prettyscreens-team');
    if (isValidTeamRoot(candidate)) return candidate;
    cur = parent;
  }
  return null;
}

/**
 * Returns local team queue folders for similarity deduplication.
 * @param {string|null|undefined} teamRoot
 */
export function getLocalQueueDirs(teamRoot) {
  if (!teamRoot) return [];
  return [
    { dir: path.join(teamRoot, 'do-akceptacji'), source: 'pending' },
    { dir: path.join(teamRoot, 'inbox-tapety'), source: 'inbox' },
    { dir: path.join(teamRoot, 'odrzucone'), source: 'rejected' },
  ];
}

/**
 * Resolves default signature cache file inside an existing team cache directory (never creates dirs in CI).
 * @param {string|null|undefined} teamRoot
 */
export function resolveDefaultCachePath(teamRoot) {
  if (!teamRoot) return null;
  const panelCacheDir = path.join(teamRoot, 'panel-akceptacji', '.thumb-cache');
  if (fsSync.existsSync(panelCacheDir)) {
    return path.join(panelCacheDir, 'qa-sig-cache-v2.json');
  }
  const scriptsCacheDir = path.join(teamRoot, 'scripts', '.cache');
  if (fsSync.existsSync(scriptsCacheDir)) {
    return path.join(scriptsCacheDir, 'qa-sig-cache-v2.json');
  }
  return null;
}

export const DEFAULT_LOCAL_QUEUE_DIRS = Object.freeze(getLocalQueueDirs(resolveTeamRoot()));

const GENERIC_SLUG_TOKENS = new Set([
  '4k', '8k', 'uhd', 'qhd', 'hd', 'phone', 'desktop', 'mobile', 'lockscreen', 'screen',
  'wallpaper', 'wallpapers', 'amoled', 'oled', 'dark', 'black', 'minimal', 'minimalist',
  'dual', 'triple', '48x9', '32x9', '21x9', '16x9', 'ultrawide', 'wide', 'morning', 'night', 'sunset',
  'sunrise', 'dawn', 'dusk', 'twilight', 'evening', 'calm', 'soft', 'clean', 'pure',
  'deep', 'blue', 'red', 'green', 'gold', 'golden', 'silver', 'white', 'gray', 'grey',
  'warm', 'cool', 'light', 'glow', 'mist', 'fog', 'rain', 'snow', 'sky', 'clouds',
  'view', 'scene', 'aesthetic', 'modern', 'luxury', 'quiet', 'art', 'style', 'portrait',
  'landscape', 'vertical', 'horizontal', 'monitor', 'iphone', 'android', 'macbook',
  'ipad', 'copy', 'final', 'new', 'img', 'png', 'jpg', 'jpeg', 'webp', 'avif',
]);

export function getSimilarLimit(override) {
  if (override !== undefined && override !== null) return Number(override);
  const envVal = process.env.SIMILAR_LIMIT;
  return envVal ? Number(envVal) : DEFAULT_SIMILAR_LIMIT;
}

export function extractSpecificTokens(nameOrSlug) {
  if (!nameOrSlug) return [];
  const base = path.basename(String(nameOrSlug)).replace(/\.[^.]+$/, '').toLowerCase();
  const raw = base.split(/[^a-z0-9]+/).filter((t) => t.length >= 3 && !GENERIC_SLUG_TOKENS.has(t));
  return [...new Set(raw)];
}

export function countSharedSpecificTokens(aName, bName) {
  const aTokens = extractSpecificTokens(aName);
  if (!aTokens.length) return [];
  const bSet = new Set(extractSpecificTokens(bName));
  return aTokens.filter((t) => bSet.has(t));
}

function isValidCachedSignature(sig) {
  return (
    sig &&
    Array.isArray(sig.bits) &&
    sig.bits.length === 128 &&
    Array.isArray(sig.bitsFlip) &&
    sig.bitsFlip.length === 128 &&
    Array.isArray(sig.colors) &&
    sig.colors.length === 48 &&
    Array.isArray(sig.colorsFlip) &&
    sig.colorsFlip.length === 48 &&
    Array.isArray(sig.bandColors) &&
    sig.bandColors.length === 27 &&
    Array.isArray(sig.bandColorsFlip) &&
    sig.bandColorsFlip.length === 27 &&
    Array.isArray(sig.hsvHist) &&
    sig.hsvHist.length === 18 &&
    typeof sig.meanLuma === 'number'
  );
}

/**
 * Computes a 128-bit dHash (64-bit horizontal 9x8 + 64-bit vertical 8x9), its horizontal mirror,
 * 4x4 RGB colour layout + mirror, 3-band (3x3) RGB layout + mirror, 18-bin HSV/luma palette
 * histogram (12 saturated hue bins + 6 achromatic luma bins, sum = 1.0), and mean luma (0..255).
 * @param {string|Buffer} input
 */
export async function computeSignature(input) {
  const base = sharp(input, { limitInputPixels: 300_000_000 }).rotate();
  const [gH, gV, c, b3, hBuf] = await Promise.all([
    base.clone().resize(9, 8, { fit: 'fill' }).greyscale().raw().toBuffer(),
    base.clone().resize(8, 9, { fit: 'fill' }).greyscale().raw().toBuffer(),
    base.clone().removeAlpha().resize(4, 4, { fit: 'fill' }).toColourspace('srgb').raw().toBuffer(),
    base.clone().removeAlpha().resize(3, 3, { fit: 'fill' }).toColourspace('srgb').raw().toBuffer(),
    base.clone().removeAlpha().resize(48, 32, { fit: 'fill' }).toColourspace('srgb').raw().toBuffer(),
  ]);

  const bits = [];
  const bitsFlip = [];

  // 64-bit horizontal gradients (9x8) + horizontal mirror
  for (let y = 0; y < 8; y++) {
    const row = y * 9;
    for (let x = 0; x < 8; x++) {
      bits.push(gH[row + x] > gH[row + x + 1] ? 1 : 0);
      bitsFlip.push(gH[row + (8 - x)] > gH[row + (7 - x)] ? 1 : 0);
    }
  }

  // 64-bit vertical gradients (8x9) + horizontal mirror
  for (let y = 0; y < 8; y++) {
    const row = y * 8;
    const nextRow = (y + 1) * 8;
    for (let x = 0; x < 8; x++) {
      bits.push(gV[row + x] > gV[nextRow + x] ? 1 : 0);
      const fx = 7 - x;
      bitsFlip.push(gV[row + fx] > gV[nextRow + fx] ? 1 : 0);
    }
  }

  const colors = [...c];
  const colorsFlip = new Array(48);
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      const src = (y * 4 + (3 - x)) * 3;
      const dst = (y * 4 + x) * 3;
      colorsFlip[dst] = c[src];
      colorsFlip[dst + 1] = c[src + 1];
      colorsFlip[dst + 2] = c[src + 2];
    }
  }

  // 3 horizontal bands (top/middle/bottom 1/3) x 3 RGB samples + horizontal mirror
  const bandColors = [...b3];
  const bandColorsFlip = new Array(27);
  for (let y = 0; y < 3; y++) {
    for (let x = 0; x < 3; x++) {
      const src = (y * 3 + (2 - x)) * 3;
      const dst = (y * 3 + x) * 3;
      bandColorsFlip[dst] = b3[src];
      bandColorsFlip[dst + 1] = b3[src + 1];
      bandColorsFlip[dst + 2] = b3[src + 2];
    }
  }

  // 18-bin palette histogram: 12 Hue bins (saturated pixels) + 6 achromatic luma bins (AMOLED black -> white)
  const bins = new Float64Array(18);
  const pxCount = Math.max(1, Math.floor(hBuf.length / 3));
  for (let i = 0; i < hBuf.length; i += 3) {
    const r = hBuf[i] / 255;
    const g = hBuf[i + 1] / 255;
    const b = hBuf[i + 2] / 255;
    const max = r > g ? (r > b ? r : b) : (g > b ? g : b);
    const min = r < g ? (r < b ? r : b) : (g < b ? g : b);
    const d = max - min;
    const s = max > 0 ? d / max : 0;
    if (s >= 0.18 && max >= 0.12 && d > 0) {
      let h;
      if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
      else if (max === g) h = ((b - r) / d + 2) * 60;
      else h = ((r - g) / d + 4) * 60;
      bins[Math.floor(h / 30) % 12] += 1;
    } else {
      bins[12 + Math.min(5, Math.floor(max * 6))] += 1;
    }
  }
  const hsvHist = Array.from(bins, (v) => +(v / pxCount).toFixed(4));

  let lumaSum = 0;
  for (let i = 0; i < gH.length; i++) lumaSum += gH[i];
  const meanLuma = +(lumaSum / Math.max(1, gH.length)).toFixed(1);

  return { bits, bitsFlip, colors, colorsFlip, bandColors, bandColorsFlip, hsvHist, meanLuma };
}

function measurePair(bitsA, colorsA, bitsB, colorsB, isDarkPair) {
  const bitLen = Math.min(bitsA.length, bitsB.length) || 1;
  let ham = 0;
  for (let i = 0; i < bitLen; i++) ham += bitsA[i] !== bitsB[i] ? 1 : 0;

  const colLen = Math.min(colorsA.length, colorsB.length) || 1;
  let col = 0;
  for (let i = 0; i < colLen; i++) col += Math.abs(colorsA[i] - colorsB[i]);

  const structure = ham / bitLen; // 0..1
  const colour = col / (colLen * 255); // 0..1
  const wStruct = isDarkPair ? 0.78 : 0.55;
  const wCol = isDarkPair ? 0.22 : 0.45;
  return {
    distance: +(wStruct * structure + wCol * colour).toFixed(3),
    structure: +structure.toFixed(3),
    colour: +colour.toFixed(3),
  };
}

function measureBandDistance(a, b) {
  if (!Array.isArray(a.bandColors) || !Array.isArray(b.bandColors) || !a.bandColors.length || !b.bandColors.length) {
    return 1;
  }
  const len = Math.min(a.bandColors.length, b.bandColors.length);
  let sumNormal = 0;
  for (let i = 0; i < len; i++) sumNormal += Math.abs(a.bandColors[i] - b.bandColors[i]);
  let best = sumNormal / (len * 255);
  if (Array.isArray(a.bandColorsFlip) && a.bandColorsFlip.length >= len) {
    let sumFlip = 0;
    for (let i = 0; i < len; i++) sumFlip += Math.abs(a.bandColorsFlip[i] - b.bandColors[i]);
    const flipped = sumFlip / (len * 255);
    if (flipped < best) best = flipped;
  }
  return +best.toFixed(3);
}

function measurePaletteDistance(a, b) {
  if (!Array.isArray(a.hsvHist) || !Array.isArray(b.hsvHist) || !a.hsvHist.length || !b.hsvHist.length) {
    return 1;
  }
  const len = Math.min(a.hsvHist.length, b.hsvHist.length);
  let l1 = 0;
  for (let i = 0; i < len; i++) l1 += Math.abs(a.hsvHist[i] - b.hsvHist[i]);
  return +Math.min(1, l1 / 2).toFixed(3);
}

/**
 * Computes detailed perceptual distance accounting for horizontal mirror, dark-AMOLED calibration,
 * 3-band layout colour similarity (bandDist), and 18-bin HSV/luma palette histogram (paletteDist).
 */
export function signatureDistanceDetail(a, b) {
  const darkPair =
    (a.meanLuma ?? 128) < SIMILAR_THRESHOLDS.darkLumaThreshold &&
    (b.meanLuma ?? 128) < SIMILAR_THRESHOLDS.darkLumaThreshold;

  const paletteDist = measurePaletteDistance(a, b);
  const bandDist = measureBandDistance(a, b);

  const normal = measurePair(a.bits, a.colors, b.bits, b.colors, darkPair);
  if (Array.isArray(a.bitsFlip) && Array.isArray(a.colorsFlip)) {
    const flipped = measurePair(a.bitsFlip, a.colorsFlip, b.bits, b.colors, darkPair);
    if (flipped.distance < normal.distance) {
      return { ...flipped, flipped: true, paletteDist, bandDist };
    }
  }
  return { ...normal, flipped: false, paletteDist, bandDist };
}

/**
 * Computes combined perceptual distance (0 = identical, 1 = completely different).
 * Uses best match across normal and horizontally mirrored orientation with OLED luma calibration.
 */
export function signatureDistance(a, b) {
  return signatureDistanceDetail(a, b).distance;
}

async function loadRetiredSet(retiredPath) {
  try {
    const raw = JSON.parse(await fs.readFile(retiredPath, 'utf8'));
    if (Array.isArray(raw)) return new Set(raw.map(String));
    if (raw && Array.isArray(raw.slugs)) return new Set(raw.slugs.map(String));
  } catch {
    /* missing or unreadable retired.json */
  }
  return new Set();
}

async function readSigCache(cachePath) {
  if (!cachePath) return {};
  try {
    const raw = JSON.parse(await fs.readFile(cachePath, 'utf8'));
    return raw && typeof raw === 'object' ? raw : {};
  } catch {
    return {};
  }
}

async function writeSigCache(cachePath, cacheObj) {
  if (!cachePath) return;
  try {
    const dir = path.dirname(cachePath);
    const stat = await fs.stat(dir).catch(() => null);
    if (!stat || !stat.isDirectory()) return; // Never create missing local directories in CI
    const tmp = `${cachePath}.tmp-${process.pid}`;
    await fs.writeFile(tmp, JSON.stringify(cacheObj), 'utf8');
    await fs.rename(tmp, cachePath);
  } catch {
    /* best-effort cache persistence */
  }
}

/**
 * Loads perceptual signatures for active catalog wallpapers (excluding retired.json by default)
 * plus optional local team queue folders (do-akceptacji, inbox-tapety, odrzucone) with fast disk caching.
 * @param {{
 *   contentDir?: string,
 *   publicRoot?: string,
 *   retiredPath?: string,
 *   includeRetired?: boolean,
 *   includeLocalFolders?: boolean,
 *   extraDirs?: ReadonlyArray<{ dir: string, source: string }>,
 *   cachePath?: string|null,
 *   concurrency?: number,
 * }} [opts]
 */
export async function loadCatalogSignatures(opts = {}) {
  const customContentDir = Boolean(opts.contentDir);
  const contentDir = opts.contentDir || CONTENT_DIR;
  const publicRoot = opts.publicRoot || DEFAULT_PUBLIC_ROOT;
  const teamRoot = opts.teamRoot !== undefined ? opts.teamRoot : resolveTeamRoot();
  const r2ThumbsDir =
    opts.r2ThumbsDir !== undefined
      ? opts.r2ThumbsDir
      : process.env.R2_THUMBS_DIR || (teamRoot ? path.join(teamRoot, 'r2-thumbs') : null);
  const retiredPath = opts.retiredPath || DEFAULT_RETIRED_PATH;
  const includeRetired = Boolean(opts.includeRetired);
  const includeLocalFolders =
    opts.includeLocalFolders !== undefined
      ? Boolean(opts.includeLocalFolders)
      : !customContentDir || Boolean(opts.extraDirs);
  const extraDirs = opts.extraDirs ?? (includeLocalFolders ? getLocalQueueDirs(teamRoot) : []);
  const cachePath =
    opts.cachePath !== undefined ? opts.cachePath : customContentDir ? null : resolveDefaultCachePath(teamRoot);
  const concurrency = Math.max(1, opts.concurrency || 16);

  const retiredSet = includeRetired ? new Set() : await loadRetiredSet(retiredPath);
  const cache = await readSigCache(cachePath);
  let cacheDirty = false;

  const getCachedOrCompute = async (filePath) => {
    const absFile = path.resolve(filePath);
    const st = await fs.stat(absFile);
    const key = `${absFile}:${Math.round(st.mtimeMs)}:${st.size}`;
    const hit = cache[key];
    if (isValidCachedSignature(hit)) return hit;
    const sig = await computeSignature(absFile);
    if (cachePath) {
      cache[key] = sig;
      cacheDirty = true;
    }
    return sig;
  };

  const out = [];

  // 1. Live catalog wallpapers (from src/content/wallpapers/*.json)
  let files = [];
  try {
    files = (await fs.readdir(contentDir)).filter((f) => f.endsWith('.json'));
  } catch {
    files = [];
  }

  let cursor = 0;
  const worker = async () => {
    while (cursor < files.length) {
      const f = files[cursor++];
      const slug = f.slice(0, -5);
      if (!includeRetired && retiredSet.has(slug)) continue;
      try {
        const data = JSON.parse(await fs.readFile(path.join(contentDir, f), 'utf8'));
        const thumbRel = (data.thumb || `/wallpapers/${slug}/thumb.webp`).replace(/^\/+/, '');
        let thumb = path.join(publicRoot, thumbRel);
        const hasLocal = await fs.stat(thumb).then((s) => s.isFile()).catch(() => false);
        if (!hasLocal && r2ThumbsDir) {
          const fallbackThumb = path.join(r2ThumbsDir, slug, path.basename(thumbRel));
          if (await fs.stat(fallbackThumb).then((s) => s.isFile()).catch(() => false)) {
            thumb = fallbackThumb;
          }
        }
        const sig = await getCachedOrCompute(thumb);
        out.push({ slug, source: 'live', orientation: data.orientation, filePath: path.resolve(thumb), sig });
      } catch {
        /* missing thumb or unreadable JSON */
      }
    }
  };
  if (files.length) {
    await Promise.all(Array.from({ length: Math.min(concurrency, files.length) }, worker));
  }

  // 2. Optional local team folders (pending / inbox / rejected); silently skipped when absent (e.g. CI)
  for (const entry of extraDirs) {
    if (!entry?.dir) continue;
    let dirFiles = [];
    try {
      dirFiles = (await fs.readdir(entry.dir)).filter((f) => IMAGE_EXT.test(f));
    } catch {
      continue; // Folder does not exist (e.g. GitHub Actions CI)
    }
    let idx = 0;
    const dirWorker = async () => {
      while (idx < dirFiles.length) {
        const name = dirFiles[idx++];
        const fullPath = path.resolve(entry.dir, name);
        const slug = name.replace(/\.[^.]+$/, '');
        try {
          const sig = await getCachedOrCompute(fullPath);
          out.push({ slug, source: entry.source || 'local', orientation: null, filePath: fullPath, sig });
        } catch {
          /* unreadable image */
        }
      }
    };
    if (dirFiles.length) {
      await Promise.all(Array.from({ length: Math.min(concurrency, dirFiles.length) }, dirWorker));
    }
  }

  if (cacheDirty && cachePath) {
    await writeSigCache(cachePath, cache);
  }

  return out;
}

/**
 * Evaluates a candidate image (path, Buffer, or existing slug) against the catalog + local queues
 * using calibrated 2-tier thresholds (FAIL / WARN) with rejected-folder and hybrid-slug guards.
 * @param {string|Buffer} input
 * @param {{
 *   limit?: number,
 *   candidateName?: string,
 *   excludeSlug?: string|null,
 *   excludePath?: string|null,
 *   catalog?: Awaited<ReturnType<typeof loadCatalogSignatures>>|null,
 *   contentDir?: string,
 *   publicRoot?: string,
 *   includeRetired?: boolean,
 *   top?: number,
 * }} [opts]
 */
export async function checkSimilarity(input, opts = {}) {
  const limit = getSimilarLimit(opts.limit);
  const top = opts.top ?? 5;
  const items =
    opts.catalog ??
    (await loadCatalogSignatures({
      contentDir: opts.contentDir,
      publicRoot: opts.publicRoot,
      teamRoot: opts.teamRoot,
      r2ThumbsDir: opts.r2ThumbsDir,
      retiredPath: opts.retiredPath,
      includeRetired: opts.includeRetired,
      includeLocalFolders: opts.includeLocalFolders,
      extraDirs: opts.extraDirs,
      cachePath: opts.cachePath,
    }));

  let candidateSig;
  let candidateSlug = opts.excludeSlug || null;
  let candidateName = opts.candidateName || opts.excludeSlug || '';
  let resolvedInputPath = opts.excludePath ? path.resolve(opts.excludePath) : null;

  if (Buffer.isBuffer(input)) {
    candidateSig = await computeSignature(input);
  } else {
    const isFile = await fs.stat(input).then((s) => s.isFile()).catch(() => false);
    if (isFile) {
      candidateSig = await computeSignature(input);
      resolvedInputPath ??= path.resolve(input);
      if (!candidateName) candidateName = path.basename(input);
    } else {
      const existing = items.find((i) => i.slug === input);
      if (!existing) throw new Error(`Not found: ${input}`);
      candidateSig = existing.sig;
      candidateSlug = existing.slug;
      candidateName = existing.slug;
    }
  }

  const scored = items
    .filter((i) => {
      if (candidateSlug && i.slug === candidateSlug) return false;
      if (resolvedInputPath && i.filePath && path.resolve(i.filePath) === resolvedInputPath) return false;
      return true;
    })
    .map((i) => {
      const detail = signatureDistanceDetail(candidateSig, i.sig);
      const sharedTokens = candidateName ? countSharedSpecificTokens(candidateName, i.slug) : [];
      const source = i.source || 'live';

      const visualFail = detail.distance < limit && detail.structure <= SIMILAR_THRESHOLDS.failStructMax;
      const rejectedFail =
        source === 'rejected' &&
        detail.distance < SIMILAR_THRESHOLDS.rejectedFailDist &&
        detail.structure <= SIMILAR_THRESHOLDS.rejectedFailStructMax;
      const hybridFail =
        detail.distance < SIMILAR_THRESHOLDS.hybridFailDist &&
        sharedTokens.length >= SIMILAR_THRESHOLDS.hybridMinTokens;
      const isQueueSource = source === 'pending' || source === 'inbox' || source === 'rejected';
      const isAmoledBg = (sig) =>
        (sig.meanLuma ?? 128) < SIMILAR_THRESHOLDS.darkLumaThreshold ||
        (Array.isArray(sig.hsvHist) && (sig.hsvHist[12] ?? 0) >= 0.5);
      const isDarkPair = isAmoledBg(candidateSig) && isAmoledBg(i.sig);
      const paletteLayoutFail =
        isQueueSource &&
        !isDarkPair &&
        detail.distance < SIMILAR_THRESHOLDS.paletteLayoutFailDist &&
        detail.paletteDist < SIMILAR_THRESHOLDS.paletteLayoutFailPalette &&
        detail.bandDist < SIMILAR_THRESHOLDS.paletteLayoutFailBand;
      const paletteLayoutWarn =
        isQueueSource &&
        !isDarkPair &&
        !paletteLayoutFail &&
        detail.distance < SIMILAR_THRESHOLDS.paletteLayoutWarnDist &&
        detail.paletteDist < SIMILAR_THRESHOLDS.paletteLayoutWarnPalette &&
        detail.bandDist < SIMILAR_THRESHOLDS.paletteLayoutWarnBand;
      const isFail = visualFail || rejectedFail || hybridFail || paletteLayoutFail;
      const isWarn =
        !isFail &&
        ((detail.distance < SIMILAR_THRESHOLDS.warnDist && detail.structure <= SIMILAR_THRESHOLDS.warnStructMax) ||
          paletteLayoutWarn);

      return {
        slug: i.slug,
        source,
        distance: detail.distance,
        structure: detail.structure,
        colour: detail.colour,
        paletteDist: detail.paletteDist,
        bandDist: detail.bandDist,
        flipped: detail.flipped,
        sharedTokens,
        tier: isFail ? 'FAIL' : isWarn ? 'WARN' : 'PASS',
        failKind: visualFail
          ? 'visual'
          : rejectedFail
            ? 'rejected'
            : hybridFail
              ? 'hybrid'
              : paletteLayoutFail
                ? 'palette-layout'
                : paletteLayoutWarn
                  ? 'palette-layout-warn'
                  : null,
      };
    });

  const ranked = [...scored].sort((a, b) => a.distance - b.distance).slice(0, top);
  const failMatch = scored.filter((m) => m.tier === 'FAIL').sort((a, b) => a.distance - b.distance)[0] || null;
  const warnMatch = scored.filter((m) => m.tier === 'WARN').sort((a, b) => a.distance - b.distance)[0] || null;
  const closest = failMatch || warnMatch || ranked[0] || null;
  const tooSimilar = Boolean(failMatch);
  const status = failMatch ? 'FAIL' : warnMatch ? 'WARN' : 'PASS';

  const fmtMatch = (m) => {
    const flipTag = m.flipped ? ', flipped' : '';
    const tokenTag = m.failKind === 'hybrid' && m.sharedTokens.length ? `, shared: ${m.sharedTokens.join('+')}` : '';
    const paletteTag =
      m.failKind === 'palette-layout' || m.failKind === 'palette-layout-warn'
        ? `, palette ${m.paletteDist.toFixed(3)}, band ${m.bandDist.toFixed(3)}`
        : '';
    return `"${m.slug}" [${m.source}] (distance ${m.distance.toFixed(3)}, h ${m.structure.toFixed(2)}${paletteTag}${flipTag}${tokenTag})`;
  };

  let reason = null;
  if (failMatch) {
    reason =
      failMatch.failKind === 'rejected'
        ? `too similar to rejected ${fmtMatch(failMatch)} (< ${SIMILAR_THRESHOLDS.rejectedFailDist})`
        : failMatch.failKind === 'palette-layout'
          ? `same mood & layout as ${fmtMatch(failMatch)}`
          : `too similar to existing ${fmtMatch(failMatch)}`;
  } else if (warnMatch) {
    reason =
      warnMatch.failKind === 'palette-layout-warn'
        ? `similar mood & layout to ${fmtMatch(warnMatch)}`
        : `visually close to ${fmtMatch(warnMatch)}`;
  }

  return {
    status,
    limit,
    tooSimilar,
    catalogSize: items.length,
    closest,
    matches: ranked,
    signature: candidateSig,
    reason,
  };
}

async function runCli(argv) {
  const arg = argv[0];
  const limit = getSimilarLimit();
  const items = await loadCatalogSignatures();

  if (!arg) {
    const liveOnly = items.filter((i) => i.source === 'live');
    const pairs = [];
    for (let i = 0; i < liveOnly.length; i++)
      for (let j = i + 1; j < liveOnly.length; j++)
        if (liveOnly[i].orientation === liveOnly[j].orientation) {
          const d = signatureDistanceDetail(liveOnly[i].sig, liveOnly[j].sig);
          pairs.push([d.distance, d.flipped, liveOnly[i].slug, liveOnly[j].slug]);
        }
    pairs.sort((a, b) => a[0] - b[0]);
    console.log(`Closest active pairs (score < ${limit} = too similar; retired.json excluded):`);
    for (const [d, flipped, a, b] of pairs.slice(0, Number(process.env.SIMILAR_TOP || 25)))
      console.log(`${d < limit ? '✗' : ' '} ${d.toFixed(3)}  ${a}  ↔  ${b}${flipped ? ' (flipped)' : ''}`);
    return 0;
  }

  let res;
  try {
    res = await checkSimilarity(arg, { catalog: items, limit });
  } catch (err) {
    console.error(err.message);
    return 2;
  }

  const label = typeof arg === 'string' ? path.basename(arg) : '<buffer>';
  console.log(`Most similar to ${label}:`);
  for (const r of res.matches) {
    const mark = r.tier === 'FAIL' ? '✗' : r.tier === 'WARN' ? '!' : ' ';
    console.log(`${mark} ${r.distance.toFixed(3)}  [${r.source}] ${r.slug}${r.flipped ? ' (flipped)' : ''}`);
  }
  if (res.tooSimilar) {
    console.error(`✗ ${res.reason}. Change the idea, composition or palette.`);
    return 1;
  }
  if (res.status === 'WARN') {
    console.warn(`! ${res.reason}.`);
    return 0;
  }
  console.log('✓ Different enough from the whole catalog.');
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await runCli(process.argv.slice(2));
}
