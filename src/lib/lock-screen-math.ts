export type LockScreenCutout = 'dynamic-island' | 'punch-hole';
export type LockScreenOs = 'ios' | 'android';
export type LockScreenPreviewMode = 'lock' | 'home' | 'clean';

export interface LockScreenPreset {
  id: string;
  label: string;
  shortLabel: string;
  width: number;
  height: number;
  cutout: LockScreenCutout;
  os: LockScreenOs;
}

export const LOCK_SCREEN_PRESETS: readonly LockScreenPreset[] = [
  {
    id: 'iphone-16-pro-max',
    label: 'iPhone 16/17 Pro Max',
    shortLabel: 'iPhone 16/17 Pro Max',
    width: 1320,
    height: 2868,
    cutout: 'dynamic-island',
    os: 'ios',
  },
  {
    id: 'iphone-16-pro',
    label: 'iPhone 16/17 Pro',
    shortLabel: 'iPhone 16/17 Pro',
    width: 1206,
    height: 2622,
    cutout: 'dynamic-island',
    os: 'ios',
  },
  {
    id: 'iphone-15-pro-max',
    label: 'iPhone 15 Pro Max / Plus',
    shortLabel: 'iPhone 15 Pro Max',
    width: 1290,
    height: 2796,
    cutout: 'dynamic-island',
    os: 'ios',
  },
  {
    id: 'galaxy-s25-ultra',
    label: 'Galaxy S25/S26 Ultra',
    shortLabel: 'Galaxy S25/S26 Ultra',
    width: 1440,
    height: 3120,
    cutout: 'punch-hole',
    os: 'android',
  },
  {
    id: 'pixel-9-pro-xl',
    label: 'Pixel 9/10 Pro XL',
    shortLabel: 'Pixel 9/10 Pro XL',
    width: 1344,
    height: 2992,
    cutout: 'punch-hole',
    os: 'android',
  },
];

export const CLOCK_ZONE_START_Y = 0.12;
export const CLOCK_ZONE_END_Y = 0.34;
export const CLOCK_CONTRAST_THRESHOLD = 125;

export interface CoverCropRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

export interface ClockContrastMetrics {
  meanLuminance: number;
  level: 'crisp' | 'bright';
  label: string;
  recommendedDimmerPct: number;
}

export interface LockScreenBgIndexItem {
  slug: string;
  title?: string;
  category?: string;
  tags?: string[];
  thumb?: string;
  color?: string;
  dl?: string;
}

export interface ResolvedLockScreenBg {
  slug: string;
  title: string;
  thumb: string;
  full: string;
  color: string;
}

export const getLockScreenPreset = (id: string): LockScreenPreset =>
  LOCK_SCREEN_PRESETS.find((p) => p.id === id) ?? LOCK_SCREEN_PRESETS[0];

export const clampLockZoomPct = (n: number): number => {
  if (!Number.isFinite(n)) return 100;
  return Math.max(100, Math.min(220, Math.round(n)));
};

export const clampLockPanPct = (n: number): number => {
  if (!Number.isFinite(n)) return 0;
  return Math.max(-100, Math.min(100, Math.round(n)));
};

export const clampTopDimmerPct = (n: number): number => {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(75, Math.round(n)));
};

export const clampHomeBlurPx = (n: number): number => {
  if (!Number.isFinite(n)) return 12;
  return Math.max(0, Math.min(24, Math.round(n)));
};

export const clampHomeDimPct = (n: number): number => {
  if (!Number.isFinite(n)) return 15;
  return Math.max(0, Math.min(45, Math.round(n)));
};

/**
 * Compute an aspect-fill (cover) source crop rectangle for placing an image onto a phone canvas
 * with optional zoom (100-220%) and normalized pan (-100..100).
 */
export function computeCoverCrop(
  imgW: number,
  imgH: number,
  targetW: number,
  targetH: number,
  zoomPct = 100,
  panX = 0,
  panY = 0,
): CoverCropRect {
  const srcW = Math.max(1, Number(imgW) || 1);
  const srcH = Math.max(1, Number(imgH) || 1);
  const dstW = Math.max(1, Number(targetW) || 1);
  const dstH = Math.max(1, Number(targetH) || 1);

  const zoom = clampLockZoomPct(zoomPct) / 100;
  const px = clampLockPanPct(panX);
  const py = clampLockPanPct(panY);

  const baseScale = Math.max(dstW / srcW, dstH / srcH);
  const scale = baseScale * zoom;

  const sw = Math.min(srcW, dstW / scale);
  const sh = Math.min(srcH, dstH / scale);
  const slackX = Math.max(0, srcW - sw);
  const slackY = Math.max(0, srcH - sh);

  const sx = ((px + 100) / 200) * slackX;
  const sy = ((py + 100) / 200) * slackY;

  return {
    sx: Math.max(0, Math.min(srcW - sw, sx)),
    sy: Math.max(0, Math.min(srcH - sh, sy)),
    sw,
    sh,
  };
}

/**
 * A picture with the same shape as the screen has no spare edge at 100% zoom, so dragging it would do
 * nothing. Return the zoom that leaves room to move along the dragged axis (never less than now).
 */
export function zoomForDrag(
  imgW: number,
  imgH: number,
  targetW: number,
  targetH: number,
  zoomPct: number,
  axis: 'x' | 'y',
): number {
  const crop = computeCoverCrop(imgW, imgH, targetW, targetH, zoomPct);
  const room = axis === 'x' ? (imgW - crop.sw) / crop.sw : (imgH - crop.sh) / crop.sh;
  return room < 0.04 ? Math.max(clampLockZoomPct(zoomPct), 120) : clampLockZoomPct(zoomPct);
}

/** Pan value after the finger moved by `moved` (share of the preview), so the picture follows the finger. */
export function panAfterDrag(startPan: number, moved: number, imgSize: number, cropSize: number): number {
  const slack = imgSize - cropSize;
  return slack <= 0 ? clampLockPanPct(startPan) : clampLockPanPct(startPan - (moved * cropSize * 200) / slack);
}

/**
 * Measure average perceptual luminance in the lock-screen clock zone (12%–34% height, 15%–85% width).
 * Returns a crisp/bright verdict and a recommended Top Clock Dimmer percentage when the sky/top is bright.
 */
export function analyzeClockZoneLuminance(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
): ClockContrastMetrics {
  const w = Math.max(1, Math.floor(width));
  const h = Math.max(1, Math.floor(height));
  const y0 = Math.max(0, Math.floor(h * CLOCK_ZONE_START_Y));
  const y1 = Math.min(h, Math.max(y0 + 1, Math.ceil(h * CLOCK_ZONE_END_Y)));
  const x0 = Math.max(0, Math.floor(w * 0.15));
  const x1 = Math.min(w, Math.max(x0 + 1, Math.ceil(w * 0.85)));

  let sum = 0;
  let count = 0;
  for (let y = y0; y < y1; y++) {
    const row = y * w * 4;
    for (let x = x0; x < x1; x++) {
      const i = row + x * 4;
      if (i + 2 >= rgba.length) break;
      const lum = 0.2126 * rgba[i] + 0.7152 * rgba[i + 1] + 0.0722 * rgba[i + 2];
      sum += lum;
      count++;
    }
  }

  const meanLuminance = count > 0 ? Math.round((sum / count) * 10) / 10 : 0;
  const isBright = meanLuminance > CLOCK_CONTRAST_THRESHOLD;

  // Approximate effective alpha in the 12%–34% zone (~0.72 of top dimmer strength).
  let recommendedDimmerPct = 0;
  if (isBright) {
    const targetLum = 108;
    const neededAttenuation = 1 - targetLum / Math.max(1, meanLuminance);
    const rawPct = (neededAttenuation / 0.72) * 100;
    recommendedDimmerPct = clampTopDimmerPct(Math.ceil(rawPct / 5) * 5);
    if (recommendedDimmerPct < 15) recommendedDimmerPct = 15;
  }

  return {
    meanLuminance,
    level: isBright ? 'bright' : 'crisp',
    label: isBright ? 'Bright sky: darken the top a little' : 'The clock is easy to read',
    recommendedDimmerPct,
  };
}

export function isMotivationLockBgItem(item: Pick<LockScreenBgIndexItem, 'slug' | 'category' | 'tags'>): boolean {
  if ((item.category || '').toLowerCase() === 'motivation') return true;
  if ((item.slug || '').toLowerCase().includes('-quote-')) return true;
  return Array.isArray(item.tags) && item.tags.some((t) => String(t).toLowerCase() === 'motivation');
}

export function resolveLockScreenBgFromIndex(
  slug: string,
  items: readonly LockScreenBgIndexItem[],
): ResolvedLockScreenBg | null {
  const clean = (slug || '').trim();
  if (!clean) return null;
  const match = items.find((w) => w.slug === clean);
  if (!match || isMotivationLockBgItem(match) || !match.thumb) return null;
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

export function buildLockScreenHowToTxt(preset: LockScreenPreset): string {
  return [
    'PrettyScreens Lock & Home Screen Wallpaper Pair',
    '===============================================',
    '',
    `Target device: ${preset.label} (${preset.width}x${preset.height} px)`,
    '',
    'Included files:',
    '  1. 01-lock-screen.png      — Crisp Lock Screen wallpaper (exact aspect ratio)',
    '  2. 02-home-screen-blur.png — Calm blurred companion for Home Screen app icons',
    '',
    'How to set on iPhone (iOS 16 / 17 / 18+):',
    '  1. Unzip both images and save them to Photos (never take a screenshot).',
    '  2. Open 01-lock-screen.png -> Share -> Use as Wallpaper.',
    '  3. Tap the (...) menu -> make sure "Extend Wallpaper" is OFF (exact fit).',
    '  4. Tap Add -> choose "Customize Home Screen" -> tap Photo -> pick 02-home-screen-blur.png.',
    '',
    'How to set on Android (Samsung Galaxy / Google Pixel):',
    '  1. Extract both PNGs into your Gallery or Pictures folder.',
    '  2. Set 01-lock-screen.png as Lock screen wallpaper.',
    '  3. Set 02-home-screen-blur.png as Home screen wallpaper.',
    '',
    'Preview or adjust another phone wallpaper anytime (free, nothing is uploaded):',
    'https://prettyscreens.com/tools/lock-screen-preview/',
    '',
  ].join('\n');
}
