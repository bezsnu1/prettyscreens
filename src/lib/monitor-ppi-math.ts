// Pure Display PPI, Retina/HiDPI wallpaper resolution recommendation, dual-monitor PPI parity,
// and Day/Night wallpaper pair builder math engine. Zero DOM or Astro imports.
import { relativeLuminance } from './color-palette-math.ts';
import { hexToRgb } from './desk-rgb-math.ts';

export type DisplayCategory = 'desktop' | 'ultrawide' | 'laptop' | 'phone';
export type DisplayKind = 'desktop' | 'phone';
export type SharpnessTier = 'Standard' | 'Crisp QHD / 4K' | 'Retina / HiDPI' | 'Super Retina Mobile';

export interface DisplayPreset {
  id: string;
  name: string;
  shortLabel: string;
  category: DisplayCategory;
  kind: DisplayKind;
  width: number;
  height: number;
  diagonalInches: number;
  defaultScalePct: number;
  typicalViewingInches: number;
  panelNote: string;
}

export interface GalleryHubTarget {
  href: string;
  label: string;
  filterKey: 'all' | '4k' | 'ultrawide' | 'dual' | 'phone';
}

export interface DisplayMetricsResult {
  width: number;
  height: number;
  diagonalInches: number;
  scalePct: number;
  viewingInches: number;
  orientation: 'landscape' | 'portrait' | 'square';
  kind: DisplayKind;
  totalMegapixels: number;
  ppi: number;
  pixelPitchMm: number;
  physicalWidthIn: number;
  physicalHeightIn: number;
  physicalWidthCm: number;
  physicalHeightCm: number;
  aspectDecimal: number;
  aspectLabel: string;
  logicalWidth: number;
  logicalHeight: number;
  retinaDistanceInches: number;
  retinaDistanceCm: number;
  isRetinaAtViewingDistance: boolean;
  sharpnessTier: SharpnessTier;
  minWallpaperWidth: number;
  minWallpaperHeight: number;
  idealWallpaperWidth: number;
  idealWallpaperHeight: number;
  idealWallpaperNote: string;
  hidpiAdvice: string;
  galleryHub: GalleryHubTarget;
  cropperHref: string;
}

export interface DualPpiComparison {
  ppiA: number;
  ppiB: number;
  ppiRatio: number;
  percentDiff: number;
  matchedPhysically: boolean;
  advice: string;
}

export interface DayNightCandidate {
  slug: string;
  title: string;
  thumb: string;
  full: string;
  color: string;
  width: number;
  height: number;
  orientation: 'landscape' | 'portrait' | 'square';
  category: string;
  tags: string[];
}

export interface DayNightPair {
  id: string;
  day: DayNightCandidate;
  night: DayNightCandidate;
  vibeLabel: string;
  harmonyScore: number;
  dayLuminance: number;
  nightLuminance: number;
  oledNightNote: string;
}

export const DISPLAY_PRESETS: DisplayPreset[] = [
  {
    id: '24-1080p',
    name: '24" Full HD Monitor (1080p)',
    shortLabel: '24" 1080p',
    category: 'desktop',
    kind: 'desktop',
    width: 1920,
    height: 1080,
    diagonalInches: 24,
    defaultScalePct: 100,
    typicalViewingInches: 24,
    panelNote: 'Office & esports 16:9 standard — 4K files downscale smoothly to remove jagged edges.',
  },
  {
    id: '27-1440p',
    name: '27" QHD Monitor (1440p)',
    shortLabel: '27" 1440p',
    category: 'desktop',
    kind: 'desktop',
    width: 2560,
    height: 1440,
    diagonalInches: 27,
    defaultScalePct: 100,
    typicalViewingInches: 26,
    panelNote: '109 PPI sweet spot at 100% scaling — avoid 1080p files which visibly soften by 33%.',
  },
  {
    id: '27-4k',
    name: '27" 4K UHD Monitor (2160p)',
    shortLabel: '27" 4K',
    category: 'desktop',
    kind: 'desktop',
    width: 3840,
    height: 2160,
    diagonalInches: 27,
    defaultScalePct: 150,
    typicalViewingInches: 24,
    panelNote: '163 PPI HiDPI density — demands true 3840×2160 (or 5K on macOS scaled modes).',
  },
  {
    id: '27-5k',
    name: '27" 5K Studio Display (Retina)',
    shortLabel: '27" 5K Retina',
    category: 'desktop',
    kind: 'desktop',
    width: 5120,
    height: 2880,
    diagonalInches: 27,
    defaultScalePct: 200,
    typicalViewingInches: 24,
    panelNote: '218 PPI true 2× Retina — 5K files map 1:1, a 4K file is enlarged by a third.',
  },
  {
    id: '32-4k',
    name: '32" 4K UHD / QD-OLED Monitor',
    shortLabel: '32" 4K OLED',
    category: 'desktop',
    kind: 'desktop',
    width: 3840,
    height: 2160,
    diagonalInches: 32,
    defaultScalePct: 125,
    typicalViewingInches: 28,
    panelNote: '138 PPI flagship work & OLED gaming size — pair with dark low-APL night wallpapers.',
  },
  {
    id: '34-uw',
    name: '34" Ultrawide 21:9 (UWQHD)',
    shortLabel: '34" Ultrawide',
    category: 'ultrawide',
    kind: 'desktop',
    width: 3440,
    height: 1440,
    diagonalInches: 34,
    defaultScalePct: 100,
    typicalViewingInches: 28,
    panelNote: '110 PPI panoramic 21:9 — use true 3440×1440 or 3840×1600 files so 16:9 art is not cropped.',
  },
  {
    id: '49-suw',
    name: '49" Super-Ultrawide 32:9 (Odyssey G9)',
    shortLabel: '49" 32:9 G9',
    category: 'ultrawide',
    kind: 'desktop',
    width: 5120,
    height: 1440,
    diagonalInches: 49,
    defaultScalePct: 100,
    typicalViewingInches: 30,
    panelNote: 'Equal to two 27" 1440p screens seamless side by side — requires native 5120×1440 panoramas.',
  },
  {
    id: 'mbp-14',
    name: 'MacBook Pro 14" Liquid Retina XDR',
    shortLabel: 'MacBook 14"',
    category: 'laptop',
    kind: 'desktop',
    width: 3024,
    height: 1964,
    diagonalInches: 14.2,
    defaultScalePct: 200,
    typicalViewingInches: 20,
    panelNote: '254 PPI 16:10 Mini-LED — browsers report 1512×982 logical px, but wallpaper needs 3024×1964+.',
  },
  {
    id: 'mbp-16',
    name: 'MacBook Pro 16" Liquid Retina XDR',
    shortLabel: 'MacBook 16"',
    category: 'laptop',
    kind: 'desktop',
    width: 3456,
    height: 2234,
    diagonalInches: 16.2,
    defaultScalePct: 200,
    typicalViewingInches: 22,
    panelNote: '254 PPI 16:10 Retina — 3840×2160 is 74 px short in height, so Fill Screen enlarges it about 3%.',
  },
  {
    id: 'iphone-16-pm',
    name: 'iPhone 16 / 17 Pro Max',
    shortLabel: 'iPhone Pro Max',
    category: 'phone',
    kind: 'phone',
    width: 1320,
    height: 2868,
    diagonalInches: 6.9,
    defaultScalePct: 300,
    typicalViewingInches: 12,
    panelNote: '458 PPI Super Retina XDR OLED — 1320×2868 or 1440×3120 prevents iOS top Extend blur.',
  },
  {
    id: 'pixel-pro-xl',
    name: 'Google Pixel 9 / 10 Pro XL',
    shortLabel: 'Pixel Pro XL',
    category: 'phone',
    kind: 'phone',
    width: 1344,
    height: 2992,
    diagonalInches: 6.8,
    defaultScalePct: 300,
    typicalViewingInches: 12,
    panelNote: '482 PPI Super Actua OLED — tall 20:9 frame pairs cleanly with 1440×3120 QHD+ files.',
  },
  {
    id: 'galaxy-ultra',
    name: 'Samsung Galaxy S25 / S26 Ultra',
    shortLabel: 'Galaxy Ultra',
    category: 'phone',
    kind: 'phone',
    width: 1440,
    height: 3120,
    diagonalInches: 6.9,
    defaultScalePct: 300,
    typicalViewingInches: 12,
    panelNote: '498 PPI Dynamic AMOLED 2X — enable QHD+ in Display Settings and use native 1440×3120.',
  },
];

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
const round1 = (v: number): number => Math.round(v * 10) / 10;
const round2 = (v: number): number => Math.round(v * 100) / 100;
const round3 = (v: number): number => Math.round(v * 1000) / 1000;

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export function resolveDisplayPreset(id?: string | null): DisplayPreset {
  return DISPLAY_PRESETS.find((p) => p.id === id) || DISPLAY_PRESETS[1]; // default 27" 1440p
}

/**
 * Formats an exact or canonical display aspect ratio label (e.g., 16:9, 21:9, 32:9, 19.5:9).
 */
export function formatAspectRatioLabel(width: number, height: number): string {
  if (width <= 0 || height <= 0) return '16:9';
  const r = width / height;
  const known: [number, string][] = [
    [16 / 9, '16:9'],
    [16 / 10, '16:10'],
    [3 / 2, '3:2'],
    [4 / 3, '4:3'],
    [21 / 9, '21:9'],
    [3440 / 1440, '21:9 (43:18)'],
    [3840 / 1600, '21:9 (12:5)'],
    [32 / 9, '32:9'],
    [48 / 9, '48:9'],
    [9 / 16, '9:16'],
    [9 / 19.5, '9:19.5'],
    [9 / 20, '9:20'],
    [3 / 4, '3:4'],
    [1, '1:1'],
  ];
  let bestLabel: string | null = null;
  let bestRelErr = Infinity;
  for (const [target, label] of known) {
    const relErr = Math.abs(r / target - 1);
    if (relErr <= 0.015 && relErr < bestRelErr) {
      bestRelErr = relErr;
      bestLabel = label;
    }
  }
  if (bestLabel) return bestLabel;
  const d = gcd(width, height);
  const rw = Math.round(width / d);
  const rh = Math.round(height / d);
  if (rw <= 50 && rh <= 50) return `${rw}:${rh}`;
  return `${round2(r)}:1`;
}

/**
 * Maps any display pixel size to the closest built PrettyScreens gallery page.
 */
export function resolveMatchingGalleryHub(width: number, height: number): GalleryHubTarget {
  const ratio = width / Math.max(1, height);
  if (height > width) {
    if (ratio >= 0.65) {
      return { href: '/ipad/', label: 'iPad & Tablet Wallpapers', filterKey: 'phone' };
    }
    if (width <= 1120 && height <= 2000) {
      return { href: '/resolution/1080x1920/', label: '1080×1920 Vertical 9:16 Wallpapers', filterKey: 'phone' };
    }
    if (width >= 1380 || height >= 3050) {
      return { href: '/resolution/1440x3120/', label: '1440×3120 QHD+ Phone Wallpapers', filterKey: 'phone' };
    }
    if (width >= 1260 || height >= 2750) {
      return { href: '/resolution/1320x2868/', label: '1320×2868 Pro Max Wallpapers', filterKey: 'phone' };
    }
    if (width >= 1190 || height >= 2600) {
      return { href: '/resolution/1206x2622/', label: '1206×2622 iPhone Pro Wallpapers', filterKey: 'phone' };
    }
    return { href: '/resolution/1080x2400/', label: '1080×2400 Android FHD+ Wallpapers', filterKey: 'phone' };
  }

  if (ratio >= 4.4) {
    return { href: '/devices/triple-monitor/', label: 'Triple Monitor 48:9 Wallpapers', filterKey: 'dual' };
  }
  if (ratio >= 3.0) {
    return width >= 4400
      ? { href: '/resolution/5120x1440/', label: '5120×1440 Dual / 32:9 Wallpapers', filterKey: 'dual' }
      : { href: '/resolution/3840x1080/', label: '3840×1080 Dual 1080p Wallpapers', filterKey: 'dual' };
  }
  if (ratio >= 2.05) {
    return width >= 3000
      ? { href: '/resolution/3440x1440/', label: '3440×1440 Ultrawide 21:9 Wallpapers', filterKey: 'ultrawide' }
      : { href: '/resolution/2560x1080/', label: '2560×1080 Ultrawide 21:9 Wallpapers', filterKey: 'ultrawide' };
  }
  if (ratio <= 1.66) {
    if (width >= 2750) return { href: '/resolution/2880x1800/', label: '2880×1800 16:10 Retina Wallpapers', filterKey: '4k' };
    if (width >= 2200) return { href: '/resolution/2560x1600/', label: '2560×1600 16:10 Wallpapers', filterKey: '4k' };
    return { href: '/resolution/1920x1200/', label: '1920×1200 16:10 Laptop Wallpapers', filterKey: '4k' };
  }
  if (width >= 3200) {
    return { href: '/resolution/3840x2160/', label: '3840×2160 True 4K Wallpapers', filterKey: '4k' };
  }
  if (width >= 2300) {
    return { href: '/resolution/2560x1440/', label: '2560×1440 QHD 1440p Wallpapers', filterKey: '4k' };
  }
  return { href: '/resolution/1920x1080/', label: '1920×1080 Full HD Wallpapers', filterKey: 'all' };
}

/**
 * Computes exact PPI, Retina viewing distance, physical panel size, HiDPI wallpaper target,
 * gallery hub link, and Multi-Monitor Cropper deep-link for any monitor, laptop, or phone.
 */
export function analyzeDisplayMetrics(input: {
  width: number;
  height: number;
  diagonalInches: number;
  scalePct?: number;
  viewingInches?: number;
  label?: string;
}): DisplayMetricsResult {
  const width = Math.round(clamp(Number(input.width) || 2560, 320, 15360));
  const height = Math.round(clamp(Number(input.height) || 1440, 320, 8640));
  const diagonalInches = round1(clamp(Number(input.diagonalInches) || 27, 4, 98));
  const scalePct = Math.round(clamp(Number(input.scalePct) || 100, 100, 400));
  const orientation: 'landscape' | 'portrait' | 'square' =
    width > height ? 'landscape' : height > width ? 'portrait' : 'square';
  const kind: DisplayKind = orientation === 'portrait' && diagonalInches <= 9.5 ? 'phone' : 'desktop';
  const defaultView = kind === 'phone' ? 12 : diagonalInches <= 17 ? 20 : diagonalInches >= 40 ? 30 : 26;
  const viewingInches = round1(clamp(Number(input.viewingInches) || defaultView, 6, 160));

  const diagPx = Math.hypot(width, height);
  const ppi = round1(diagPx / diagonalInches);
  const pixelPitchMm = round3(25.4 / Math.max(1, ppi));
  const physicalWidthIn = round2(width / Math.max(1, ppi));
  const physicalHeightIn = round2(height / Math.max(1, ppi));
  const physicalWidthCm = round1(physicalWidthIn * 2.54);
  const physicalHeightCm = round1(physicalHeightIn * 2.54);
  const totalMegapixels = round2((width * height) / 1_000_000);

  const aspectDecimal = round2(width / Math.max(1, height));
  const aspectLabel = formatAspectRatioLabel(width, height);
  const logicalWidth = Math.round(width / (scalePct / 100));
  const logicalHeight = Math.round(height / (scalePct / 100));

  // Apple Retina 1-arcminute threshold: distance (inches) >= 3438 / PPI
  const retinaDistanceInches = round1(3438 / Math.max(1, ppi));
  const retinaDistanceCm = Math.round(retinaDistanceInches * 2.54);
  const isRetinaAtViewingDistance = viewingInches >= retinaDistanceInches;

  const sharpnessTier: SharpnessTier =
    ppi >= 260
      ? 'Super Retina Mobile'
      : ppi >= 170
        ? 'Retina / HiDPI'
        : ppi >= 115
          ? 'Crisp QHD / 4K'
          : 'Standard';

  // Blur-free minimum is ALWAYS exact physical pixels; ideal target recommends clean downscale master.
  // A branch below may only name a standard file size when the whole screen fits inside it. Larger
  // screens (7680×2160, 5120×2160, 11520×2160…) keep the native advice set here.
  const minWallpaperWidth = width;
  const minWallpaperHeight = height;
  let idealWallpaperWidth = width;
  let idealWallpaperHeight = height;
  let idealWallpaperNote = `Use native ${width}×${height} or higher with matching ${aspectLabel} aspect ratio.`;

  if (orientation === 'portrait') {
    if (width <= 1440 && height <= 3120 && ratioClose(width / height, 9 / 19.5, 0.14)) {
      idealWallpaperWidth = Math.max(width, 1440);
      idealWallpaperHeight = Math.max(height, 3120);
      idealWallpaperNote =
        '1440×3120 QHD+ scales down cleanly across modern 19.5:9 and 20:9 OLED phones with zero top blur.';
    }
  } else if (width / height >= 4.4 && width <= 7680 && height <= 1440) {
    idealWallpaperWidth = 7680;
    idealWallpaperHeight = 1440;
    idealWallpaperNote = 'True 48:9 panoramas (7680×1440) keep triple-monitor detail sharp at 1:1 zoom.';
  } else if (width / height >= 3.0 && width <= 5120 && height <= 1440) {
    idealWallpaperWidth = 5120;
    idealWallpaperHeight = 1440;
    idealWallpaperNote = 'Native 5120×1440 (32:9) prevents stretching and preserves center bezel framing.';
  } else if (width / height >= 2.05 && width <= 3840 && height <= 1600) {
    idealWallpaperWidth = 3840;
    idealWallpaperHeight = 1600;
    idealWallpaperNote = '3840×1600 (21:9) downscales cleanly to 3440×1440 or 2560×1080 with smooth gradients.';
  } else if (width <= 2560 && height <= 1600) {
    idealWallpaperWidth = 3840;
    idealWallpaperHeight = height / width > 0.6 ? 2400 : 2160;
    idealWallpaperNote = `Native ${width}×${height} is crisp, and a true 4K (${idealWallpaperWidth}×${idealWallpaperHeight}) master downscales even smoother.`;
  } else if (width === 3840 && height === 2160 && scalePct === 150) {
    idealWallpaperWidth = 3840;
    idealWallpaperHeight = 2160;
    idealWallpaperNote =
      'True 3840×2160 (4K) maps 1:1 on Windows 150% scaling; macOS "Looks like 2560×1440" renders a 5K backing store so 4K/5K PNGs look sharpest.';
  } else if (width > 2560 && width < 3840) {
    idealWallpaperWidth = 3840;
    idealWallpaperHeight = Math.round(3840 / (width / height));
    idealWallpaperNote = `Choose a 4K (${idealWallpaperWidth}×${idealWallpaperHeight}) or native ${width}×${height} master so Retina scaling never upscales.`;
  }

  const hidpiAdvice =
    scalePct > 100
      ? `At ${scalePct}% OS scaling your UI looks like ${logicalWidth}×${logicalHeight}, but the display still draws wallpapers at full ${width}×${height} physical pixels.`
      : `At 100% scaling every wallpaper pixel maps 1:1 to physical pixels (${width}×${height}). Downloading anything smaller than ${width}×${height} causes immediate blur.`;

  const galleryHub = resolveMatchingGalleryHub(width, height);
  const cleanLabel = (input.label || `${diagonalInches}" ${width}×${height}`).trim().slice(0, 28);
  const cropperHref = `/tools/multi-monitor-cropper/?w=${width}&h=${height}&label=${encodeURIComponent(cleanLabel)}&kind=${kind}`;

  return {
    width,
    height,
    diagonalInches,
    scalePct,
    viewingInches,
    orientation,
    kind,
    totalMegapixels,
    ppi,
    pixelPitchMm,
    physicalWidthIn,
    physicalHeightIn,
    physicalWidthCm,
    physicalHeightCm,
    aspectDecimal,
    aspectLabel,
    logicalWidth,
    logicalHeight,
    retinaDistanceInches,
    retinaDistanceCm,
    isRetinaAtViewingDistance,
    sharpnessTier,
    minWallpaperWidth,
    minWallpaperHeight,
    idealWallpaperWidth,
    idealWallpaperHeight,
    idealWallpaperNote,
    hidpiAdvice,
    galleryHub,
    cropperHref,
  };
}

function ratioClose(a: number, b: number, tol: number): boolean {
  return Math.abs(a / Math.max(0.01, b) - 1) <= tol;
}

/**
 * Compares physical PPI between two mismatched monitors to calculate alignment scaling disparity.
 */
export function compareDualMonitorPpi(
  a: { width: number; height: number; diagonalInches: number },
  b: { width: number; height: number; diagonalInches: number },
): DualPpiComparison {
  const mA = analyzeDisplayMetrics(a);
  const mB = analyzeDisplayMetrics(b);
  const hi = Math.max(mA.ppi, mB.ppi);
  const lo = Math.max(1, Math.min(mA.ppi, mB.ppi));
  const ppiRatio = round2(hi / lo);
  const percentDiff = Math.round((ppiRatio - 1) * 100);
  const matchedPhysically = percentDiff <= 8;

  const advice = matchedPhysically
    ? `Both displays share nearly identical pixel density (${mA.ppi} vs ${mB.ppi} PPI, ${percentDiff}% diff)—a single horizon aligns naturally across the bezel.`
    : `Pixel density differs by ${percentDiff}% (${mA.ppi} vs ${mB.ppi} PPI, ${ppiRatio}× ratio). Do not use raw Windows Span—split the picture in Dual-Monitor Splitter with “Match physical screen size” turned on to keep horizons level.`;

  return {
    ppiA: mA.ppi,
    ppiB: mB.ppi,
    ppiRatio,
    percentDiff,
    matchedPhysically,
    advice,
  };
}

function hexLuminance(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0.15;
  return relativeLuminance(rgb[0], rgb[1], rgb[2]);
}

function isDarkTagged(c: DayNightCandidate): boolean {
  const hay = `${c.category} ${(c.tags || []).join(' ')} ${c.slug}`.toLowerCase();
  return /\b(amoled|oled|dark|night|obsidian|black|midnight|noir)\b/.test(hay);
}

function isBrightTagged(c: DayNightCandidate): boolean {
  const hay = `${c.category} ${(c.tags || []).join(' ')} ${c.slug}`.toLowerCase();
  return /\b(light|white|pastel|morning|dawn|day|bright|beige|linen|alabaster|ivory|sky|sunlit)\b/.test(hay);
}

/**
 * Builds curated Day (high-readability bright) + Night (low-glare OLED dark) wallpaper pairs
 * tailored to the user's selected screen orientation & aspect ratio.
 */
export function buildDayNightPairs(
  pool: ReadonlyArray<DayNightCandidate>,
  target: { width: number; height: number },
  limit = 4,
): DayNightPair[] {
  if (!pool.length) return [];
  const targetRatio = Math.max(0.2, target.width / Math.max(1, target.height));
  const wantPortrait = target.height > target.width;

  const matchingOrientation = pool.filter((c) =>
    wantPortrait ? c.orientation === 'portrait' : c.orientation === 'landscape',
  );
  const source = matchingOrientation.length >= 2 ? matchingOrientation : [...pool];

  // Score by aspect closeness + resolution sufficiency
  const rankedByFit = source
    .map((c) => {
      const r = c.width / Math.max(1, c.height);
      const ratioErr = Math.abs(r / targetRatio - 1);
      const lum = hexLuminance(c.color);
      return { c, ratioErr, lum };
    })
    .sort((a, b) => a.ratioErr - b.ratioErr || b.c.width * b.c.height - a.c.width * a.c.height);

  const dayPool = rankedByFit
    .filter((x) => (x.lum >= 0.16 || isBrightTagged(x.c)) && !isDarkTagged(x.c))
    .slice(0, 24);
  const nightPool = rankedByFit
    .filter((x) => x.lum <= 0.08 || isDarkTagged(x.c))
    .slice(0, 24);

  // Safe fallback if a small filtered test pool has few extreme bright/dark entries
  const safeDay = dayPool.length ? dayPool : [...rankedByFit].sort((a, b) => b.lum - a.lum).slice(0, 12);
  const safeNight = nightPool.length ? nightPool : [...rankedByFit].sort((a, b) => a.lum - b.lum).slice(0, 12);

  const pairs: DayNightPair[] = [];
  const usedDay = new Set<string>();
  const usedNight = new Set<string>();

  for (const d of safeDay) {
    if (pairs.length >= limit) break;
    if (usedDay.has(d.c.slug)) continue;

    // Pick best-matching unused night wallpaper preferring same category or tag overlap
    let bestNight: (typeof safeNight)[number] | null = null;
    let bestScore = -Infinity;
    const dTags = new Set((d.c.tags || []).map((t) => t.toLowerCase()));

    for (const n of safeNight) {
      if (n.c.slug === d.c.slug || usedNight.has(n.c.slug)) continue;
      const sameCat = d.c.category === n.c.category ? 22 : 0;
      const sharedTags = (n.c.tags || []).filter((t) => dTags.has(t.toLowerCase())).length * 9;
      const contrastGap = Math.min(35, Math.max(0, (d.lum - n.lum) * 70));
      const fitBonus = Math.max(0, 24 - (d.ratioErr + n.ratioErr) * 30);
      const score = 45 + sameCat + sharedTags + contrastGap + fitBonus;
      if (score > bestScore) {
        bestScore = score;
        bestNight = n;
      }
    }

    if (!bestNight) continue;
    usedDay.add(d.c.slug);
    usedNight.add(bestNight.c.slug);

    const harmonyScore = Math.round(clamp(bestScore, 62, 99));
    const vibeLabel =
      d.c.category === bestNight.c.category
        ? `Matched ${d.c.category} Day → Night Shift`
        : 'Daylight Focus → OLED Night Comfort';
    const oledNightNote =
      bestNight.lum <= 0.025
        ? 'Ultra-low APL OLED Night pick (near-zero subpixel wear)'
        : 'Low-glare dark Night pick for evening eye comfort';

    pairs.push({
      id: `${d.c.slug}__${bestNight.c.slug}`,
      day: d.c,
      night: bestNight.c,
      vibeLabel,
      harmonyScore,
      dayLuminance: round3(d.lum),
      nightLuminance: round3(bestNight.lum),
      oledNightNote,
    });
  }

  return pairs;
}

export function buildAutoSwitchGuideText(
  os: 'windows' | 'macos' | 'phone',
  dayTitle: string,
  nightTitle: string,
): string {
  if (os === 'macos') {
    return [
      `macOS Day/Night Pair Setup:`,
      `1. Save Day ("${dayTitle}") and Night ("${nightTitle}") in ~/Pictures/Wallpapers/.`,
      `2. Open System Settings -> Appearance -> set Appearance to Auto.`,
      `3. Use Shortcuts (Automation -> Time of Day at Sunrise & Sunset) -> action "Set Wallpaper" to swap automatically without third-party apps.`,
    ].join('\n');
  }
  if (os === 'phone') {
    return [
      `iPhone & Android Auto Day/Night Setup:`,
      `1. Save Day ("${dayTitle}") and Night ("${nightTitle}") to Photos.`,
      `2. iPhone: Create two Lock Screens and link the Night one to Sleep/Evening Focus (Settings -> Focus -> Schedule).`,
      `3. Android / Samsung: Open Modes and Routines -> add Time Period (Sunset to Sunrise) -> Then -> Change Wallpaper.`,
    ].join('\n');
  }
  return [
    `Windows 11 Day/Night Auto-Switch Setup:`,
    `1. Download Day ("${dayTitle}") and Night ("${nightTitle}") at your native monitor resolution.`,
    `2. Install free open-source "Auto Dark Mode" (Microsoft Store / GitHub) -> Personalization -> enable Pick a Wallpaper -> assign Day for Light Mode & Night for Dark Mode.`,
    `3. On OLED monitors also enable Taskbar Auto-Hide and set screen sleep to 5 minutes.`,
  ].join('\n');
}
