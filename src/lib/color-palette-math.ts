import { inferColorFamily } from './seo-hubs.ts';

export type PaletteRole =
  | 'Shadow / OLED Base'
  | 'Ambient / Wall Wash'
  | 'Midtone'
  | 'Primary Accent'
  | 'Highlight';

export interface PaletteSwatch {
  r: number;
  g: number;
  b: number;
  hex: string;
  rgbLabel: string;
  hsl: { h: number; s: number; l: number };
  hslLabel: string;
  textColor: '#0a0a0c' | '#ffffff';
  sharePct: number;
  luminance: number;
  role: PaletteRole;
  family: string;
}

export interface CatalogColorLink {
  href: string;
  label: string;
  kind: 'color' | '4k';
  family: string;
}

export interface DeskLedPreset {
  ambient: PaletteSwatch;
  accent: PaletteSwatch;
  shadow: PaletteSwatch;
  cssBlock: string;
  plainText: string;
}

export interface ColorPaletteBgIndexItem {
  slug: string;
  title?: string;
  category?: string;
  tags?: string[];
  thumb?: string;
  color?: string;
  dl?: string;
}

export interface ResolvedColorPaletteBg {
  slug: string;
  title: string;
  thumb: string;
  full: string;
  color: string;
}

export const ACTIVE_4K_COLOR_HUBS = new Set(['green', 'black', 'blue', 'white', 'pink', 'purple', 'red']);
const MIN_CLUSTER_RGB_DIST = 28;

const FAMILY_LABELS: Record<string, string> = {
  black: 'Black',
  blue: 'Blue',
  gray: 'Gray',
  green: 'Green',
  orange: 'Orange',
  pink: 'Pink',
  purple: 'Purple',
  red: 'Red',
  white: 'White',
};

const clampByte = (v: number): number => Math.max(0, Math.min(255, Math.round(v)));

export function rgbToHex(r: number, g: number, b: number): string {
  const h = (n: number) => clampByte(n).toString(16).padStart(2, '0').toUpperCase();
  return `#${h(r)}${h(g)}${h(b)}`;
}

export function formatRgb(r: number, g: number, b: number): string {
  return `${clampByte(r)}, ${clampByte(g)}, ${clampByte(b)}`;
}

export function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number; label: string } {
  const rn = clampByte(r) / 255;
  const gn = clampByte(g) / 255;
  const bn = clampByte(b) / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (d > 0) {
    s = d / (1 - Math.abs(2 * l - 1));
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h = Math.round(h * 60);
    if (h < 0) h += 360;
  }
  const sPct = Math.round(s * 100);
  const lPct = Math.round(l * 100);
  return { h, s: sPct, l: lPct, label: `${h}°, ${sPct}%, ${lPct}%` };
}

export function relativeLuminance(r: number, g: number, b: number): number {
  const lin = (v: number) => {
    const c = clampByte(v) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** Picks whichever ink reads better: both reach the same contrast (about 4.5:1) at luminance 0.186. */
export function contrastTextHex(r: number, g: number, b: number): '#0a0a0c' | '#ffffff' {
  return relativeLuminance(r, g, b) > 0.186 ? '#0a0a0c' : '#ffffff';
}

const rgbDistSq = (a: [number, number, number], b: [number, number, number]) =>
  (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

const rgbDist = (a: [number, number, number], b: [number, number, number]) => Math.sqrt(rgbDistSq(a, b));

function assignRoles(raw: Omit<PaletteSwatch, 'role'>[]): PaletteSwatch[] {
  const n = raw.length;
  if (n === 0) return [];
  const roles = new Array<PaletteRole | null>(n).fill(null);

  // 1. Primary Accent: highest saturation with comfortable visibility (l between 18% and 82%)
  let accentIdx = -1;
  let accentScore = -1;
  for (let i = 0; i < n; i++) {
    const { s, l } = raw[i].hsl;
    const visPenalty = l < 16 || l > 86 ? 0.45 : 1;
    const score = s * visPenalty + (raw[i].sharePct >= 6 ? 10 : 0);
    if (score > accentScore) {
      accentScore = score;
      accentIdx = i;
    }
  }
  if (accentIdx >= 0) roles[accentIdx] = 'Primary Accent';

  // 2. Shadow / OLED Base: darkest swatch (index 0 since sorted by luminance)
  if (roles[0] === null) roles[0] = 'Shadow / OLED Base';
  else if (n > 1 && roles[1] === null) roles[1] = 'Shadow / OLED Base';

  // 3. Ambient / Wall Wash: calm mid-dark / muted tone (not overly bright, balanced saturation)
  let ambientIdx = -1;
  let ambientScore = -Infinity;
  for (let i = 0; i < n; i++) {
    if (roles[i] !== null) continue;
    const { s, l } = raw[i].hsl;
    const lTarget = 1 - Math.abs(l - 34) / 60;
    const sTarget = 1 - Math.abs(s - 38) / 70;
    const score = lTarget * 55 + sTarget * 30 + raw[i].sharePct * 0.5;
    if (score > ambientScore) {
      ambientScore = score;
      ambientIdx = i;
    }
  }
  if (ambientIdx >= 0) roles[ambientIdx] = 'Ambient / Wall Wash';

  // 4. Highlight: brightest remaining swatch
  for (let i = n - 1; i >= 0; i--) {
    if (roles[i] === null) {
      roles[i] = 'Highlight';
      break;
    }
  }

  // 5. Remaining slots become Midtone
  return raw.map((item, i) => ({
    ...item,
    role: roles[i] ?? 'Midtone',
  }));
}

/**
 * Deterministically extract up to `count` distinct dominant colors (default 5) from an RGBA pixel buffer
 * using deterministic farthest-point seeding + k-means refinement + deduplication (RGB distance >= 28).
 * Sorted from darkest background to brightest highlight.
 */
export function extractDominantPalette(rgba: Uint8ClampedArray, count = 5): PaletteSwatch[] {
  const k = Math.max(1, Math.min(8, Math.round(count)));
  const totalPixels = Math.floor(rgba.length / 4);
  if (totalPixels === 0) return [];

  // Sample up to ~4000 opaque pixels deterministically for fast <15ms quantization
  const stride = Math.max(1, Math.floor(totalPixels / 4000));
  const samples: [number, number, number][] = [];
  for (let p = 0; p < totalPixels; p += stride) {
    const idx = p * 4;
    if (rgba[idx + 3] < 128) continue;
    samples.push([rgba[idx], rgba[idx + 1], rgba[idx + 2]]);
  }
  if (samples.length === 0) return [];

  // Deterministic farthest-point seeding (k-means++ style without Math.random)
  const centroids: [number, number, number][] = [];
  // Pick initial centroid as the pixel closest to the overall mean
  let mr = 0;
  let mg = 0;
  let mb = 0;
  for (const s of samples) {
    mr += s[0];
    mg += s[1];
    mb += s[2];
  }
  const meanPt: [number, number, number] = [mr / samples.length, mg / samples.length, mb / samples.length];
  let firstIdx = 0;
  let firstBest = Infinity;
  for (let i = 0; i < samples.length; i++) {
    const d = rgbDistSq(samples[i], meanPt);
    if (d < firstBest) {
      firstBest = d;
      firstIdx = i;
    }
  }
  centroids.push([...samples[firstIdx]]);

  const seedTarget = Math.min(k + 3, samples.length);
  while (centroids.length < seedTarget) {
    let bestIdx = -1;
    let bestMinDist = -1;
    for (let i = 0; i < samples.length; i++) {
      let minD = Infinity;
      for (const c of centroids) {
        const d = rgbDistSq(samples[i], c);
        if (d < minD) minD = d;
      }
      if (minD > bestMinDist) {
        bestMinDist = minD;
        bestIdx = i;
      }
    }
    if (bestIdx < 0 || bestMinDist < MIN_CLUSTER_RGB_DIST * MIN_CLUSTER_RGB_DIST * 0.25) break;
    centroids.push([...samples[bestIdx]]);
  }

  // K-means refinement (8 iterations)
  const cCount = centroids.length;
  const counts = new Int32Array(cCount);
  const sumR = new Float64Array(cCount);
  const sumG = new Float64Array(cCount);
  const sumB = new Float64Array(cCount);

  for (let iter = 0; iter < 8; iter++) {
    counts.fill(0);
    sumR.fill(0);
    sumG.fill(0);
    sumB.fill(0);

    for (const s of samples) {
      let bestC = 0;
      let bestD = Infinity;
      for (let c = 0; c < cCount; c++) {
        const d = rgbDistSq(s, centroids[c]);
        if (d < bestD) {
          bestD = d;
          bestC = c;
        }
      }
      counts[bestC]++;
      sumR[bestC] += s[0];
      sumG[bestC] += s[1];
      sumB[bestC] += s[2];
    }

    for (let c = 0; c < cCount; c++) {
      if (counts[c] > 0) {
        centroids[c][0] = sumR[c] / counts[c];
        centroids[c][1] = sumG[c] / counts[c];
        centroids[c][2] = sumB[c] / counts[c];
      }
    }
  }

  // Build weighted clusters and merge near-duplicates (RGB Euclidean distance < 28)
  const clusters = centroids
    .map((c, i) => ({
      rgb: [clampByte(c[0]), clampByte(c[1]), clampByte(c[2])] as [number, number, number],
      weight: counts[i],
    }))
    .filter((c) => c.weight > 0)
    .sort((a, b) => b.weight - a.weight);

  const distinct: { rgb: [number, number, number]; weight: number }[] = [];
  for (const cl of clusters) {
    const close = distinct.find((d) => rgbDist(d.rgb, cl.rgb) < MIN_CLUSTER_RGB_DIST);
    if (close) {
      close.weight += cl.weight;
    } else {
      distinct.push({ rgb: [...cl.rgb], weight: cl.weight });
    }
  }

  // Take top k by weight, then sort darkest -> brightest
  const selected = distinct.slice(0, k);
  const totalWeight = selected.reduce((s, c) => s + c.weight, 0) || 1;

  const rawSwatches = selected
    .map((c) => {
      const [r, g, b] = c.rgb;
      const hex = rgbToHex(r, g, b);
      const hsl = rgbToHsl(r, g, b);
      return {
        r,
        g,
        b,
        hex,
        rgbLabel: formatRgb(r, g, b),
        hsl: { h: hsl.h, s: hsl.s, l: hsl.l },
        hslLabel: hsl.label,
        textColor: contrastTextHex(r, g, b),
        sharePct: Math.max(1, Math.round((c.weight / totalWeight) * 100)),
        luminance: relativeLuminance(r, g, b),
        family: inferColorFamily(hex),
      };
    })
    .sort((a, b) => a.luminance - b.luminance);

  // Normalize sharePct to sum to 100%
  const pctSum = rawSwatches.reduce((s, x) => s + x.sharePct, 0);
  if (rawSwatches.length > 0 && pctSum !== 100) {
    let largestIdx = 0;
    for (let i = 1; i < rawSwatches.length; i++) {
      if (rawSwatches[i].sharePct > rawSwatches[largestIdx].sharePct) largestIdx = i;
    }
    rawSwatches[largestIdx].sharePct = Math.max(1, rawSwatches[largestIdx].sharePct + (100 - pctSum));
  }

  return assignRoles(rawSwatches);
}

export function buildCatalogColorLinks(swatches: readonly PaletteSwatch[]): CatalogColorLink[] {
  if (swatches.length === 0) return [];
  const primary = swatches.find((s) => s.role === 'Ambient / Wall Wash') ?? swatches[0];
  const accent = swatches.find((s) => s.role === 'Primary Accent') ?? swatches[swatches.length - 1];
  const families: string[] = [];
  for (const cand of [primary.family, accent.family, ...swatches.map((s) => s.family)]) {
    if (cand && !families.includes(cand)) families.push(cand);
    if (families.length >= 2) break;
  }

  const links: CatalogColorLink[] = [];
  for (const fam of families) {
    const label = FAMILY_LABELS[fam] ?? fam;
    links.push({
      href: `/color/${fam}/`,
      label: `Browse ${label} Wallpapers`,
      kind: 'color',
      family: fam,
    });
    if (ACTIVE_4K_COLOR_HUBS.has(fam)) {
      links.push({
        href: `/4k/${fam}/`,
        label: `True 4K ${label} Desktop`,
        kind: '4k',
        family: fam,
      });
    }
  }
  return links;
}

export function buildDeskLedPreset(swatches: readonly PaletteSwatch[]): DeskLedPreset | null {
  if (swatches.length === 0) return null;
  const ambient = swatches.find((s) => s.role === 'Ambient / Wall Wash') ?? swatches[Math.min(1, swatches.length - 1)];
  const accent = swatches.find((s) => s.role === 'Primary Accent') ?? swatches[swatches.length - 1];
  const shadow = swatches.find((s) => s.role === 'Shadow / OLED Base') ?? swatches[0];

  const cssBlock = [
    ':root {',
    ...swatches.map((s, i) => `  --wp-color-${i + 1}: ${s.hex}; /* ${s.role} · rgb(${s.rgbLabel}) */`),
    `  --desk-ambient-led: ${ambient.hex};`,
    `  --desk-accent: ${accent.hex};`,
    '}',
  ].join('\n');

  const plainText = swatches
    .map((s) => `${s.role}: ${s.hex} | RGB(${s.rgbLabel}) | HSL(${s.hslLabel}) (${s.sharePct}%)`)
    .join('\n');

  return { ambient, accent, shadow, cssBlock, plainText };
}

export function isMotivationColorBgItem(item: Pick<ColorPaletteBgIndexItem, 'slug' | 'category' | 'tags'>): boolean {
  if ((item.category || '').toLowerCase() === 'motivation') return true;
  if ((item.slug || '').toLowerCase().includes('-quote-')) return true;
  return Array.isArray(item.tags) && item.tags.some((t) => String(t).toLowerCase() === 'motivation');
}

export function resolveColorPaletteBgFromIndex(
  slug: string,
  items: readonly ColorPaletteBgIndexItem[],
): ResolvedColorPaletteBg | null {
  const clean = (slug || '').trim();
  if (!clean) return null;
  const match = items.find((w) => w.slug === clean);
  if (!match || isMotivationColorBgItem(match) || !match.thumb) return null;
  const full = match.dl
    ? match.thumb.replace(/\/[^/]+$/, `/${match.dl}`)
    : match.thumb.replace(/thumb\.webp$/, 'preview.webp');
  return {
    slug: match.slug,
    title: match.title || match.slug,
    thumb: match.thumb,
    full,
    color: match.color || '#111111',
  };
}
