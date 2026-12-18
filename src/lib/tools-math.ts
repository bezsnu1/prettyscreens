export type VerticalAlign = 'top' | 'center' | 'bottom';

export interface DualSplitInput {
  imgW: number;
  imgH: number;
  leftW: number;
  leftH: number;
  rightW: number;
  rightH: number;
  bezelGap?: number;
  zoom?: number;
  panX?: number;
  panY?: number;
  align?: VerticalAlign;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SourceCrop {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

export interface DualSplitLayout {
  totalW: number;
  totalH: number;
  bezelGap: number;
  zoom: number;
  panX: number;
  panY: number;
  align: VerticalAlign;
  leftVirt: Rect;
  rightVirt: Rect;
  leftSrc: SourceCrop;
  rightSrc: SourceCrop;
}

export const clampToolDim = (n: number, fallback: number): number => {
  if (!Number.isFinite(n)) return fallback;
  return Math.max(640, Math.min(7680, Math.round(n)));
};

export const clampBezelGap = (n: number): number => {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(200, Math.round(n)));
};

export const clampZoomPct = (n: number): number => {
  if (!Number.isFinite(n)) return 100;
  return Math.max(100, Math.min(200, Math.round(n)));
};

export const clampPanPct = (n: number): number => {
  if (!Number.isFinite(n)) return 0;
  return Math.max(-100, Math.min(100, Math.round(n)));
};

/**
 * Computes exact virtual monitor coordinates and centered-cover source crop rectangles for two
 * equal or mixed-resolution monitors with optional bezel gap compensation, zoom, pan, and vertical alignment.
 */
export function computeDualSplitLayout(input: DualSplitInput): DualSplitLayout {
  const imgW = Math.max(1, Number(input.imgW) || 1);
  const imgH = Math.max(1, Number(input.imgH) || 1);
  const leftW = clampToolDim(input.leftW, 2560);
  const leftH = clampToolDim(input.leftH, 1440);
  const rightW = clampToolDim(input.rightW, 2560);
  const rightH = clampToolDim(input.rightH, 1440);
  const bezelGap = clampBezelGap(input.bezelGap ?? 0);
  const zoom = clampZoomPct(input.zoom ?? 100);
  const panX = clampPanPct(input.panX ?? 0);
  const panY = clampPanPct(input.panY ?? 0);
  const align: VerticalAlign = input.align === 'top' || input.align === 'bottom' ? input.align : 'center';

  const totalW = leftW + bezelGap + rightW;
  const totalH = Math.max(leftH, rightH);

  const alignY = (h: number) => {
    if (align === 'top') return 0;
    if (align === 'bottom') return totalH - h;
    return Math.round((totalH - h) / 2);
  };

  const leftVirt: Rect = { x: 0, y: alignY(leftH), w: leftW, h: leftH };
  const rightVirt: Rect = { x: leftW + bezelGap, y: alignY(rightH), w: rightW, h: rightH };

  const baseScale = Math.max(totalW / imgW, totalH / imgH);
  const scale = baseScale * (zoom / 100);

  const viewSrcW = totalW / scale;
  const viewSrcH = totalH / scale;
  const slackX = Math.max(0, imgW - viewSrcW);
  const slackY = Math.max(0, imgH - viewSrcH);

  const originX = ((panX + 100) / 200) * slackX;
  const originY = ((panY + 100) / 200) * slackY;

  const project = (r: Rect): SourceCrop => ({
    sx: Math.max(0, Math.min(imgW, originX + r.x / scale)),
    sy: Math.max(0, Math.min(imgH, originY + r.y / scale)),
    sw: Math.min(imgW, r.w / scale),
    sh: Math.min(imgH, r.h / scale),
  });

  return {
    totalW,
    totalH,
    bezelGap,
    zoom,
    panX,
    panY,
    align,
    leftVirt,
    rightVirt,
    leftSrc: project(leftVirt),
    rightSrc: project(rightVirt),
  };
}

// ---- Screen Resolution & Wallpaper Size Finder ---------------------------------------------

export interface ScreenInput {
  screenWidth: number;
  screenHeight: number;
  viewportWidth: number;
  viewportHeight: number;
  dpr: number;
}

export interface ScreenAnalysis {
  physicalW: number;
  physicalH: number;
  rawPhysicalW: number;
  rawPhysicalH: number;
  viewportW: number;
  viewportH: number;
  dpr: number;
  dprLabel: string;
  aspectRatio: string;
  orientation: 'portrait' | 'landscape' | 'square';
  idealW: number;
  idealH: number;
  advice: string;
  ctaHref: string;
  ctaLabel: string;
}

const STANDARD_GRIDS: ReadonlyArray<[number, number]> = [
  [5120, 1440],
  [5120, 2880],
  [3840, 2160],
  [3840, 1600],
  [3840, 1080],
  [3456, 2234],
  [3440, 1440],
  [3024, 1964],
  [2880, 1800],
  [2560, 1600],
  [2560, 1440],
  [2560, 1080],
  [1920, 1200],
  [1920, 1080],
  [2048, 2732],
  [2732, 2048],
  [1440, 3200],
  [1440, 3120],
  [1320, 2868],
  [1290, 2796],
  [1284, 2778],
  [1179, 2556],
  [1170, 2532],
  [1080, 2400],
  [1080, 2340],
];

function snapStandardGrid(rawW: number, rawH: number): [number, number] {
  for (const [sw, sh] of STANDARD_GRIDS) {
    const dw = Math.abs(rawW - sw);
    const dh = Math.abs(rawH - sh);
    if (dw <= Math.max(16, sw * 0.012) && dh <= Math.max(16, sh * 0.012)) {
      return [sw, sh];
    }
  }
  return [rawW, rawH];
}

const gcd = (a: number, b: number): number => {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
};

export function formatAspectRatio(w: number, h: number): string {
  const safeW = Math.max(1, Math.round(w));
  const safeH = Math.max(1, Math.round(h));
  const portrait = safeH > safeW;
  const ratio = portrait ? safeH / safeW : safeW / safeH;

  const known: ReadonlyArray<[number, number, string, string]> = [
    [32 / 9, 0.08, '32:9', '9:32'],
    [21 / 9, 0.08, '21:9', '9:21'],
    [20 / 9, 0.055, '20:9', '9:20'],
    [19.5 / 9, 0.055, '19.5:9', '9:19.5'],
    [16 / 9, 0.05, '16:9', '9:16'],
    [16 / 10, 0.065, '16:10', '10:16'],
    [3 / 2, 0.032, '3:2', '2:3'],
    [4 / 3, 0.05, '4:3', '3:4'],
    [1, 0.04, '1:1', '1:1'],
  ];

  let best: { diff: number; land: string; port: string } | null = null;
  for (const [target, tol, land, port] of known) {
    const diff = Math.abs(ratio - target);
    if (diff <= tol && (!best || diff < best.diff)) {
      best = { diff, land, port };
    }
  }
  if (best) return portrait ? best.port : best.land;

  const g = gcd(safeW, safeH);
  const rw = Math.round(safeW / g);
  const rh = Math.round(safeH / g);
  if (rw <= 32 && rh <= 32) return `${rw}:${rh}`;
  return portrait ? `9:${(ratio * 9).toFixed(1).replace(/\.0$/, '')}` : `${(ratio * 9).toFixed(1).replace(/\.0$/, '')}:9`;
}

export function formatDprLabel(dpr: number): string {
  const clean = Math.max(1, Math.min(4, Number(dpr) || 1));
  const pct = Math.round(clean * 100);
  const mult = Number.isInteger(clean) ? String(clean) : clean.toFixed(2).replace(/0$/, '');
  if (clean >= 2.75) return `${mult}× (${pct}% Super Retina)`;
  if (clean >= 1.95) return `${mult}× (${pct}% Retina / HiDPI)`;
  if (clean > 1.05) return `${mult}× (${pct}% HiDPI scaling)`;
  return `1× (100% native)`;
}

export function analyzeScreenMetrics(input: ScreenInput): ScreenAnalysis {
  const dpr = Math.max(1, Math.min(4, Number(input.dpr) || 1));
  const sw = Math.max(320, Math.round(Number(input.screenWidth) || 1920));
  const sh = Math.max(320, Math.round(Number(input.screenHeight) || 1080));
  const viewportW = Math.max(320, Math.round(Number(input.viewportWidth) || sw));
  const viewportH = Math.max(320, Math.round(Number(input.viewportHeight) || sh));

  const rawPhysicalW = Math.round(sw * dpr);
  const rawPhysicalH = Math.round(sh * dpr);
  const [physicalW, physicalH] = snapStandardGrid(rawPhysicalW, rawPhysicalH);

  const orientation: 'portrait' | 'landscape' | 'square' =
    physicalH > physicalW * 1.05 ? 'portrait' : physicalW > physicalH * 1.05 ? 'landscape' : 'square';
  const aspectRatio = formatAspectRatio(physicalW, physicalH);
  const dprLabel = formatDprLabel(dpr);
  const ratio = physicalW / physicalH;

  if (orientation === 'portrait') {
    if (ratio >= 0.65) {
      return {
        physicalW,
        physicalH,
        rawPhysicalW,
        rawPhysicalH,
        viewportW,
        viewportH,
        dpr,
        dprLabel,
        aspectRatio,
        orientation,
        idealW: 2048,
        idealH: 2732,
        advice: 'Your tablet uses a tall 3:4 / 4:3 HiDPI panel — pick 2048×2732 or 4K files so both portrait and landscape orientations stay crisp.',
        ctaHref: '/devices/ipad-pro/',
        ctaLabel: 'Browse iPad & Tablet Wallpapers',
      };
    }
    const isIphoneRatio = Math.abs(physicalH / physicalW - 19.5 / 9) <= 0.08 && dpr >= 2.5;
    if (isIphoneRatio) {
      return {
        physicalW,
        physicalH,
        rawPhysicalW,
        rawPhysicalH,
        viewportW,
        viewportH,
        dpr,
        dprLabel,
        aspectRatio,
        orientation,
        idealW: Math.max(1320, physicalW),
        idealH: Math.max(2868, physicalH),
        advice: 'Your Super Retina phone needs tall 1320×2868 or 1440×3120 vertical wallpapers with clean top space for the lock-screen clock.',
        ctaHref: '/devices/iphone-pro-max/',
        ctaLabel: 'Browse iPhone Pro Max Wallpapers',
      };
    }
    return {
      physicalW,
      physicalH,
      rawPhysicalW,
      rawPhysicalH,
      viewportW,
      viewportH,
      dpr,
      dprLabel,
      aspectRatio,
      orientation,
      idealW: Math.max(1440, physicalW),
      idealH: Math.max(3120, physicalH),
      advice: 'Download native 1440×3120 QHD+ vertical wallpapers so edges stay sharp on high-density OLED phone screens without zooming.',
      ctaHref: '/phone/',
      ctaLabel: 'Browse Vertical Phone Wallpapers',
    };
  }

  // Landscape displays
  if (ratio >= 3.0) {
    return {
      physicalW,
      physicalH,
      rawPhysicalW,
      rawPhysicalH,
      viewportW,
      viewportH,
      dpr,
      dprLabel,
      aspectRatio,
      orientation,
      idealW: Math.max(5120, physicalW),
      idealH: Math.max(1440, physicalH),
      advice: 'Your super-ultrawide 32:9 display needs native 5120×1440 panoramas — standard 16:9 files get stretched or lose half the scene.',
      ctaHref: '/devices/odyssey-g9/',
      ctaLabel: 'Browse 5120×1440 (32:9) Wallpapers',
    };
  }

  if (ratio >= 2.1) {
    return {
      physicalW,
      physicalH,
      rawPhysicalW,
      rawPhysicalH,
      viewportW,
      viewportH,
      dpr,
      dprLabel,
      aspectRatio,
      orientation,
      idealW: Math.max(3440, physicalW),
      idealH: Math.max(1440, physicalH),
      advice: 'Your 21:9 ultrawide monitor looks sharpest with native 3440×1440 or 3840×1600 panoramas instead of cropped 16:9 images.',
      ctaHref: '/resolution/3440x1440/',
      ctaLabel: 'Browse 3440×1440 Ultrawide Wallpapers',
    };
  }

  if (aspectRatio === '16:10' && dpr >= 1.9) {
    return {
      physicalW,
      physicalH,
      rawPhysicalW,
      rawPhysicalH,
      viewportW,
      viewportH,
      dpr,
      dprLabel,
      aspectRatio,
      orientation,
      idealW: Math.max(3840, physicalW),
      idealH: Math.max(2160, physicalH),
      advice: 'Your Retina 16:10 display runs at 2× pixel density — download 4K (3840×2160+) wallpapers so fine textures stay crisp with zero upscaling.',
      ctaHref: '/devices/macbook-pro/',
      ctaLabel: 'Browse MacBook Retina Wallpapers',
    };
  }

  if (physicalW >= 3200 || (dpr > 1.05 && physicalW >= 2560)) {
    return {
      physicalW,
      physicalH,
      rawPhysicalW,
      rawPhysicalH,
      viewportW,
      viewportH,
      dpr,
      dprLabel,
      aspectRatio,
      orientation,
      idealW: Math.max(3840, physicalW),
      idealH: Math.max(2160, physicalH),
      advice: dpr > 1.05
        ? `Even at ${Math.round(dpr * 100)}% display scaling, your OS renders wallpapers on the full ${physicalW}×${physicalH} pixel grid — always download true 4K.`
        : 'Download native 4K UHD (3840×2160) wallpapers to match every physical pixel on your high-resolution monitor.',
      ctaHref: '/resolution/3840x2160/',
      ctaLabel: 'Browse 4K (3840×2160) Wallpapers',
    };
  }

  if (physicalW >= 2400) {
    return {
      physicalW,
      physicalH,
      rawPhysicalW,
      rawPhysicalH,
      viewportW,
      viewportH,
      dpr,
      dprLabel,
      aspectRatio,
      orientation,
      idealW: 2560,
      idealH: 1440,
      advice: 'Your 1440p QHD screen fits 2560×1440 wallpapers 1:1 — 4K files also downscale cleanly with zero softness.',
      ctaHref: '/resolution/2560x1440/',
      ctaLabel: 'Browse 2560×1440 QHD Wallpapers',
    };
  }

  return {
    physicalW,
    physicalH,
    rawPhysicalW,
    rawPhysicalH,
    viewportW,
    viewportH,
    dpr,
    dprLabel,
    aspectRatio,
    orientation,
    idealW: 1920,
    idealH: 1080,
    advice: 'A native 1920×1080 Full HD (or 4K downscaled) wallpaper fits your monitor 1:1 with sharp icons and zero cropping.',
    ctaHref: '/resolution/1920x1080/',
    ctaLabel: 'Browse 1920×1080 Full HD Wallpapers',
  };
}
