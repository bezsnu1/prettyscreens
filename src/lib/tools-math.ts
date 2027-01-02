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
  return Math.max(100, Math.min(250, Math.round(n)));
};

export const clampPanPct = (n: number): number => {
  if (!Number.isFinite(n)) return 0;
  return Math.max(-100, Math.min(100, Math.round(n)));
};

export const clampDiagonalIn = (n: number | undefined): number => {
  if (n === undefined || !Number.isFinite(n) || n <= 0) return 0;
  return Math.max(10, Math.min(65, Math.round(n * 10) / 10));
};

export const clampMonitorOffset = (n: number | undefined): number => {
  if (n === undefined || !Number.isFinite(n)) return 0;
  return Math.max(-1200, Math.min(1200, Math.round(n)));
};

export const clampDimPct = (n: number | undefined): number => {
  if (n === undefined || !Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(30, Math.round(n)));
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

export type ScreenProfile = 'phone' | 'desktop' | 'ultrawide' | 'dual' | 'triple';

export const isValidScreen = (v: string | null | undefined): v is ScreenProfile =>
  v === 'desktop' || v === 'phone' || v === 'ultrawide' || v === 'dual' || v === 'triple';

export function classifyScreenProfile(width: number, height: number): ScreenProfile {
  const sw = Math.max(1, Number(width) || 1920);
  const sh = Math.max(1, Number(height) || 1080);
  const ratio = sw / sh;
  if (ratio < 0.95) return 'phone';
  if (ratio >= 4.4) return 'triple';
  if (ratio >= 2.85) return 'dual';
  if (ratio >= 2.05) return 'ultrawide';
  return 'desktop';
}

export interface BrowserZoomHint {
  suspected: boolean;
  note: string;
  commonSizes: string[];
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
  profile: ScreenProfile;
  idealW: number;
  idealH: number;
  advice: string;
  ctaHref: string;
  ctaLabel: string;
  zoomHint: BrowserZoomHint;
}

const STANDARD_GRIDS: ReadonlyArray<[number, number]> = [
  [11520, 2160],
  [7680, 1440],
  [5760, 1080],
  [5120, 1440],
  [5120, 2880],
  [3840, 2160],
  [3840, 1600],
  [3840, 1080],
  [3472, 2266],
  [3456, 2234],
  [3440, 1440],
  [3024, 1986],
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
  [1206, 2622],
  [1179, 2556],
  [1170, 2532],
  [1080, 2400],
  [1080, 2340],
];

/**
 * Screens that sit close to a size above or to another real screen (1360x768, 1080x2436).
 * They match only within the few pixels browsers lose when they round CSS pixels.
 */
const CLOSE_GRIDS: ReadonlyArray<[number, number]> = [
  [2064, 2752], // iPad Pro 13"
  [1440, 3088], // Galaxy S22 / S23 Ultra, QHD+
  [1344, 2992], // Pixel Pro XL
  [1280, 2856], // Pixel Pro
  [1080, 2424], // Pixel 9, 10, 11
  [1080, 2316], // Galaxy S22 / S23 Ultra, FHD+
  [1366, 768],
];
const CLOSE_GRID_TOLERANCE = 4;

/** Screens whose own /resolution/ page is a better next step than a general gallery (tested against RESOLUTIONS). */
export const EXACT_SIZE_PAGES: ReadonlySet<string> = new Set([
  '1170x2532',
  '1179x2556',
  '1206x2622',
  '1290x2796',
  '1080x2340',
  '1080x2400',
  '1440x3120',
  '1440x3200',
  '1366x768',
  '1920x1080',
  '2560x1440',
  '3840x2160',
  '1920x1200',
  '2560x1600',
  '2880x1800',
]);

const POPULAR_DESKTOP_SIZES = ['1920×1080', '2560×1440', '3840×2160'] as const;
const KNOWN_STANDARD_GRIDS = new Set([...STANDARD_GRIDS, ...CLOSE_GRIDS].map(([w, h]) => `${w}x${h}`));

/**
 * Detects non-standard reported pixel dimensions (e.g. 2400×1350, 2880×1620) or fractional DPR
 * values (e.g. 1.25×, 1.5×, 1.75×) that commonly signal browser page zoom or OS display scaling.
 */
export function detectBrowserZoomHint(physicalW: number, physicalH: number, dpr: number): BrowserZoomHint {
  const w = Math.max(1, Math.round(physicalW));
  const h = Math.max(1, Math.round(physicalH));
  const cleanDpr = Math.max(0.5, Math.min(4, Number(dpr) || 1));
  const isLandscapeDesktop = w > h && w >= 1200;
  if (!isLandscapeDesktop) return { suspected: false, note: '', commonSizes: [] };

  const isFractionalDpr = Math.abs(cleanDpr - Math.round(cleanDpr)) > 0.02;
  const isStandard = KNOWN_STANDARD_GRIDS.has(`${w}x${h}`);
  if (!isStandard) {
    return {
      suspected: true,
      note: `Detected ${w}×${h} (may reflect browser zoom or OS scaling). If that looks off, try ${POPULAR_DESKTOP_SIZES.join(', ')} in More sizes.`,
      commonSizes: [...POPULAR_DESKTOP_SIZES],
    };
  }
  if (isFractionalDpr) {
    return {
      suspected: true,
      note: `Browser reports ${Math.round(cleanDpr * 100)}% zoom/scaling (${w}×${h}). Check More sizes for ${POPULAR_DESKTOP_SIZES.join(', ')} if your panel differs.`,
      commonSizes: [...POPULAR_DESKTOP_SIZES],
    };
  }
  return { suspected: false, note: '', commonSizes: [] };
}

function snapStandardGrid(rawW: number, rawH: number): [number, number] {
  // Closest match wins: some panels differ by only about 20 px (3024x1964 and 3024x1986).
  for (const [cw, ch] of CLOSE_GRIDS) {
    if (Math.abs(rawW - cw) <= CLOSE_GRID_TOLERANCE && Math.abs(rawH - ch) <= CLOSE_GRID_TOLERANCE) return [cw, ch];
  }
  let best: [number, number] = [rawW, rawH];
  let bestOff = Infinity;
  for (const [sw, sh] of STANDARD_GRIDS) {
    const dw = Math.abs(rawW - sw);
    const dh = Math.abs(rawH - sh);
    if (dw > Math.max(16, sw * 0.012) || dh > Math.max(16, sh * 0.012)) continue;
    if (dw + dh < bestOff) {
      best = [sw, sh];
      bestOff = dw + dh;
    }
  }
  return best;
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
    [48 / 9, 0.14, '48:9', '9:48'],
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
  if (clean >= 2.75) return `${mult}× (${pct}% scaling)`;
  if (clean >= 1.95) return `${mult}× (${pct}% Retina / HiDPI)`;
  if (clean > 1.05) return `${mult}× (${pct}% HiDPI scaling)`;
  return `1× (100% native)`;
}

/** Our 16:10 pages, smallest first: the first one that covers a screen is the right page for it. */
const LAPTOP_PAGES: ReadonlyArray<[number, number]> = [
  [1920, 1200],
  [2560, 1600],
  [2880, 1800],
];

/** Our 16:9 pages, smallest first, with the name people know. */
const WIDE_PAGES: ReadonlyArray<[number, number, string]> = [
  [1920, 1080, 'Full HD'],
  [2560, 1440, 'QHD'],
  [3840, 2160, '4K'],
];

const GALAXY_ULTRA_PAGE = { maker: 'Galaxy Ultra', href: '/devices/samsung-galaxy-ultra/', label: 'Browse Galaxy Ultra Wallpapers' };
const PIXEL_PAGE = { maker: 'Google Pixel', href: '/devices/google-pixel/', label: 'Browse Google Pixel Wallpapers' };

/** Android screens with the shape of an iPhone Pro Max: their own device page is the right next step. */
const ANDROID_PAGES: ReadonlyMap<string, typeof PIXEL_PAGE> = new Map([
  ['1440x3088', GALAXY_ULTRA_PAGE],
  ['1080x2316', GALAXY_ULTRA_PAGE],
  ['1344x2992', PIXEL_PAGE],
  ['1280x2856', PIXEL_PAGE],
  ['1080x2424', PIXEL_PAGE],
]);

/** The next step for a screen without a page of its own: what to download, in plain words, and where. */
function screenAdvice(w: number, h: number, dpr: number): { advice: string; ctaHref: string; ctaLabel: string } {
  const size = `${w}×${h}`;
  const ratio = w / h;

  if (h > w * 1.05) {
    if (ratio >= 0.65) {
      return {
        advice: `Your screen is almost as wide as it is tall, like a tablet. A 4K picture (3840×2160) works well. Held upright, the screen shows only the middle of it, so pick one with the subject near the center.`,
        ctaHref: '/devices/ipad-pro/',
        ctaLabel: 'Browse iPad & Tablet Wallpapers',
      };
    }
    const android = ANDROID_PAGES.get(`${w}x${h}`);
    if (android) {
      return {
        advice: `Your phone screen is ${size}, a size used by ${android.maker} phones. Any tall picture with at least that many pixels stays sharp, and our 1440×3120 pictures are large enough.`,
        ctaHref: android.href,
        ctaLabel: android.label,
      };
    }
    if (Math.abs(h / w - 19.5 / 9) <= 0.08 && dpr >= 2.5) {
      return {
        advice: `Your phone screen is ${size}. Any tall picture with at least that many pixels stays sharp, and 1320×2868 or 1440×3120 fits this shape.`,
        ctaHref: '/devices/iphone-pro-max/',
        ctaLabel: 'Browse iPhone Pro Max Wallpapers',
      };
    }
    return {
      advice: `Your screen is ${size}. Pick a tall picture with at least that many pixels. Our 1440×3120 phone pictures are large enough for most phones.`,
      ctaHref: '/phone/',
      ctaLabel: 'Browse Vertical Phone Wallpapers',
    };
  }

  if (ratio >= 4.4) {
    return {
      advice: `Your canvas spans three monitors side by side (48:9, ${size}). Pick a native 48:9 panorama (5760×1080, 7680×1440, or 11520×2160) or trim both bezel gaps in our Triple-Monitor Splitter.`,
      ctaHref: '/devices/triple-monitor/',
      ctaLabel: 'Browse 48:9 Triple-Monitor Wallpapers',
    };
  }

  if (ratio >= 2.85) {
    return {
      advice: `Your screen is as wide as two monitors side by side. Pick a 32:9 picture (5120×1440). An ordinary 16:9 picture would lose half of the scene.`,
      ctaHref: '/devices/odyssey-g9/',
      ctaLabel: 'Browse 5120×1440 (32:9) Wallpapers',
    };
  }

  if (ratio >= 2.05) {
    return {
      advice: `Your screen is an ultrawide. Pick a 21:9 picture (3440×1440 or larger), so nothing is cut from the top and bottom.`,
      ctaHref: '/resolution/3440x1440/',
      ctaLabel: 'Browse 3440×1440 Ultrawide Wallpapers',
    };
  }

  // Taller than 16:9: 16:10, 3:2 and 4:3 screens lose a little on both sides of an ordinary 16:9 picture.
  if (ratio < 1.7) {
    const taller = `Your screen is a little taller than an ordinary 16:9 picture, so a ready ${size} cut fits best.`;
    if (dpr >= 1.9 && ratio >= 1.49) {
      return {
        advice: `${taller} A 4K picture has enough pixels, and only a little is trimmed on the left and right.`,
        ctaHref: '/devices/macbook-pro/',
        ctaLabel: 'Browse MacBook Wallpapers',
      };
    }
    const page = LAPTOP_PAGES.find(([pw, ph]) => pw >= w && ph >= h);
    if (page && ratio >= 1.49) {
      return {
        advice: `${taller} Our ${page[0]}×${page[1]} pictures come closest to this shape and have enough pixels.`,
        ctaHref: `/resolution/${page[0]}x${page[1]}/`,
        ctaLabel: `Browse ${page[0]}×${page[1]} Wallpapers`,
      };
    }
    return {
      advice: `${taller} A 4K picture has enough pixels for it, but some of the left and right side is trimmed.`,
      ctaHref: '/resolution/3840x2160/',
      ctaLabel: 'Browse 4K (3840×2160) Wallpapers',
    };
  }

  const [pw, ph, name] = WIDE_PAGES.find(([x, y]) => x >= w && y >= h) ?? WIDE_PAGES[WIDE_PAGES.length - 1];
  return {
    advice:
      pw >= w && ph >= h
        ? `Your screen has the usual 16:9 shape. A ${pw}×${ph} picture covers it completely and stays sharp.`
        : `Your screen has more pixels than 4K. Pick the largest file you can: 3840×2160 still looks good on it.`,
    ctaHref: `/resolution/${pw}x${ph}/`,
    ctaLabel: `Browse ${pw}×${ph} ${name} Wallpapers`,
  };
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
  const own = `${physicalW}×${physicalH}`;
  const next = EXACT_SIZE_PAGES.has(`${physicalW}x${physicalH}`)
    ? {
        advice: `We have a page for exactly this screen. Open any picture there and ${own} is already selected for the download.`,
        ctaHref: `/resolution/${physicalW}x${physicalH}/`,
        ctaLabel: `Browse ${own} Wallpapers`,
      }
    : screenAdvice(physicalW, physicalH, dpr);

  const zoomHint = detectBrowserZoomHint(physicalW, physicalH, dpr);

  return {
    physicalW,
    physicalH,
    rawPhysicalW,
    rawPhysicalH,
    viewportW,
    viewportH,
    dpr,
    dprLabel: formatDprLabel(dpr),
    aspectRatio: formatAspectRatio(physicalW, physicalH),
    orientation,
    profile: classifyScreenProfile(physicalW, physicalH),
    // The best wallpaper has exactly the pixels of the screen.
    idealW: physicalW,
    idealH: physicalH,
    ...next,
    zoomHint,
  };
}

// ---- Multi-Monitor Wallpaper Splitter 2.0 (2–3 monitors, PPI scaling, stacked, ZIP) ---------

export type SplitArrangement = 'horizontal' | 'stacked';

export interface MonitorSpec {
  id: string;
  label: string;
  width: number;
  height: number;
  diagonalIn?: number;
  offsetY?: number;
  /** Optional explicit 2D virtual coordinates (for freeform Arrange Screens mode). */
  posX?: number;
  posY?: number;
}

export interface SnapGuide {
  axis: 'x' | 'y';
  pos: number;
}

export const clampPos2D = (n: number | undefined): number | undefined => {
  if (n === undefined || !Number.isFinite(n)) return undefined;
  return Math.max(-12000, Math.min(12000, Math.round(n)));
};

/**
 * Resolves a 2D monitor drag with magnetic edge/center/bezel snapping, hard anti-overlap push-out,
 * and a maximum gap clamp so monitors cannot drift into empty space and blur the wallpaper.
 */
export function resolveMonitorDrag2D(
  rects: ReadonlyArray<Rect>,
  activeIdx: number,
  proposedX: number,
  proposedY: number,
  bezelGap = 0,
): { x: number; y: number; guides: SnapGuide[] } {
  const active = rects[activeIdx];
  if (!active || rects.length <= 1) {
    return { x: Math.round(proposedX), y: Math.round(proposedY), guides: [] };
  }
  const gap = clampBezelGap(bezelGap);
  const others = rects.filter((_, i) => i !== activeIdx);

  let x = Math.round(proposedX);
  let y = Math.round(proposedY);
  const w = active.w;
  const h = active.h;

  // 1. Magnetic snapping to other monitors' edges, centers, and bezel-spaced edges
  const snapTol = Math.max(48, Math.round(Math.min(w, h) * 0.05));
  let bestDx = snapTol + 1;
  let snapX: number | null = null;
  let guideX: number | null = null;

  let bestDy = snapTol + 1;
  let snapY: number | null = null;
  let guideY: number | null = null;

  for (const o of others) {
    const xCandidates: Array<[number, number]> = [
      [o.x, o.x],                           // left to left
      [o.x + o.w - w, o.x + o.w],           // right to right
      [o.x + Math.round((o.w - w) / 2), o.x + Math.round(o.w / 2)], // center X
      [o.x + o.w + gap, o.x + o.w + gap],   // place right of neighbor with bezelGap
      [o.x - gap - w, o.x - gap],           // place left of neighbor with bezelGap
    ];
    for (const [tx, gx] of xCandidates) {
      const d = Math.abs(x - tx);
      if (d < bestDx) {
        bestDx = d;
        snapX = tx;
        guideX = gx;
      }
    }

    const yCandidates: Array<[number, number]> = [
      [o.y, o.y],                           // top to top
      [o.y + o.h - h, o.y + o.h],           // bottom to bottom
      [o.y + Math.round((o.h - h) / 2), o.y + Math.round(o.h / 2)], // center Y
      [o.y + o.h + gap, o.y + o.h + gap],   // place below neighbor with bezelGap
      [o.y - gap - h, o.y - gap],           // place above neighbor with bezelGap
    ];
    for (const [ty, gy] of yCandidates) {
      const d = Math.abs(y - ty);
      if (d < bestDy) {
        bestDy = d;
        snapY = ty;
        guideY = gy;
      }
    }
  }

  const guides: SnapGuide[] = [];
  if (snapX !== null && guideX !== null) {
    x = snapX;
    guides.push({ axis: 'x', pos: guideX });
  }
  if (snapY !== null && guideY !== null) {
    y = snapY;
    guides.push({ axis: 'y', pos: guideY });
  }

  // 2. Hard anti-overlap guard: push active rect out along minimum penetration axis preserving bezelGap
  for (let pass = 0; pass < 4; pass++) {
    let moved = false;
    for (const o of others) {
      const overlapX = Math.min(x + w, o.x + o.w + gap) - Math.max(x, o.x - gap);
      const overlapY = Math.min(y + h, o.y + o.h + gap) - Math.max(y, o.y - gap);
      if (overlapX > 0 && overlapY > 0) {
        const pushLeft = o.x - gap - w;
        const pushRight = o.x + o.w + gap;
        const pushUp = o.y - gap - h;
        const pushDown = o.y + o.h + gap;
        const options = [
          { nx: pushLeft, ny: y, dist: Math.abs(x - pushLeft) },
          { nx: pushRight, ny: y, dist: Math.abs(x - pushRight) },
          { nx: x, ny: pushUp, dist: Math.abs(y - pushUp) },
          { nx: x, ny: pushDown, dist: Math.abs(y - pushDown) },
        ].sort((a, b) => a.dist - b.dist);
        x = Math.round(options[0].nx);
        y = Math.round(options[0].ny);
        moved = true;
      }
    }
    if (!moved) break;
  }

  // 3. Reasonable gap limit: keep active monitor within maxGap of its nearest neighbor
  const maxGap = Math.max(gap + 420, Math.round(Math.min(w, h) * 0.45));
  let nearest = others[0];
  let bestDistSq = Infinity;
  for (const o of others) {
    const gx = Math.max(0, o.x - (x + w), x - (o.x + o.w));
    const gy = Math.max(0, o.y - (y + h), y - (o.y + o.h));
    const d2 = gx * gx + gy * gy;
    if (d2 < bestDistSq) {
      bestDistSq = d2;
      nearest = o;
    }
  }
  if (nearest) {
    if (x > nearest.x + nearest.w + maxGap) x = nearest.x + nearest.w + maxGap;
    else if (x + w < nearest.x - maxGap) x = nearest.x - maxGap - w;
    if (y > nearest.y + nearest.h + maxGap) y = nearest.y + nearest.h + maxGap;
    else if (y + h < nearest.y - maxGap) y = nearest.y - maxGap - h;
  }

  return { x: Math.round(x), y: Math.round(y), guides };
}

export interface MultiSplitInput {
  imgW: number;
  imgH: number;
  monitors: MonitorSpec[];
  arrangement?: SplitArrangement;
  bezelGap?: number;
  zoom?: number;
  panX?: number;
  panY?: number;
  align?: VerticalAlign;
  usePhysicalScale?: boolean;
  flipH?: boolean;
  dimPct?: number;
}

export interface MultiSplitMonitorLayout {
  id: string;
  label: string;
  width: number;
  height: number;
  diagonalIn: number;
  ppi: number;
  physScale: number;
  offsetY: number;
  virt: Rect;
  src: SourceCrop;
  /** Source x coordinate to draw from when flipH is applied (before mirror transform). */
  drawSx: number;
}

export interface SharpnessAssessment {
  level: 'sharp' | 'good' | 'soft';
  label: string;
  ratio: number;
}

export interface MultiSplitLayout {
  arrangement: SplitArrangement;
  totalW: number;
  totalH: number;
  bezelGap: number;
  zoom: number;
  panX: number;
  panY: number;
  align: VerticalAlign;
  usePhysicalScale: boolean;
  flipH: boolean;
  dimPct: number;
  monitors: MultiSplitMonitorLayout[];
  sharpness: SharpnessAssessment;
}

export interface SplitterPreset {
  id: string;
  label: string;
  arrangement: SplitArrangement;
  usePhysicalScale: boolean;
  bezelGap?: number;
  monitors: ReadonlyArray<{ label: string; width: number; height: number; diagonalIn: number; offsetY?: number }>;
}

export const SPLITTER_PRESETS: ReadonlyArray<SplitterPreset> = [
  {
    id: 'dual-1080p',
    label: 'Dual 1080p',
    arrangement: 'horizontal',
    usePhysicalScale: false,
    bezelGap: 40,
    monitors: [
      { label: 'Left', width: 1920, height: 1080, diagonalIn: 24 },
      { label: 'Right', width: 1920, height: 1080, diagonalIn: 24 },
    ],
  },
  {
    id: 'dual-1440p',
    label: 'Dual 1440p',
    arrangement: 'horizontal',
    usePhysicalScale: false,
    bezelGap: 0,
    monitors: [
      { label: 'Left', width: 2560, height: 1440, diagonalIn: 27 },
      { label: 'Right', width: 2560, height: 1440, diagonalIn: 27 },
    ],
  },
  {
    id: 'dual-4k',
    label: 'Dual 4K',
    arrangement: 'horizontal',
    usePhysicalScale: false,
    bezelGap: 48,
    monitors: [
      { label: 'Left', width: 3840, height: 2160, diagonalIn: 27 },
      { label: 'Right', width: 3840, height: 2160, diagonalIn: 27 },
    ],
  },
  {
    id: 'triple-1080p',
    label: 'Triple 1080p',
    arrangement: 'horizontal',
    usePhysicalScale: false,
    bezelGap: 0,
    monitors: [
      { label: 'Left', width: 1920, height: 1080, diagonalIn: 24 },
      { label: 'Center', width: 1920, height: 1080, diagonalIn: 24 },
      { label: 'Right', width: 1920, height: 1080, diagonalIn: 24 },
    ],
  },
  {
    id: 'triple-1440p',
    label: 'Triple 1440p',
    arrangement: 'horizontal',
    usePhysicalScale: false,
    bezelGap: 0,
    monitors: [
      { label: 'Left', width: 2560, height: 1440, diagonalIn: 27 },
      { label: 'Center', width: 2560, height: 1440, diagonalIn: 27 },
      { label: 'Right', width: 2560, height: 1440, diagonalIn: 27 },
    ],
  },
  {
    id: 'triple-4k',
    label: 'Triple 4K',
    arrangement: 'horizontal',
    usePhysicalScale: false,
    bezelGap: 0,
    monitors: [
      { label: 'Left', width: 3840, height: 2160, diagonalIn: 27 },
      { label: 'Center', width: 3840, height: 2160, diagonalIn: 27 },
      { label: 'Right', width: 3840, height: 2160, diagonalIn: 27 },
    ],
  },
  {
    id: 'triple-plp',
    label: 'PLP Triple (Vertical Wings)',
    arrangement: 'horizontal',
    usePhysicalScale: true,
    bezelGap: 48,
    monitors: [
      { label: 'Left Vertical', width: 1080, height: 1920, diagonalIn: 24 },
      { label: 'Center 27"', width: 2560, height: 1440, diagonalIn: 27 },
      { label: 'Right Vertical', width: 1080, height: 1920, diagonalIn: 24 },
    ],
  },
  {
    id: 'dual-1440p-1080p',
    label: '27" 1440p + 24" 1080p',
    arrangement: 'horizontal',
    usePhysicalScale: true,
    bezelGap: 44,
    monitors: [
      { label: 'Main 27"', width: 2560, height: 1440, diagonalIn: 27 },
      { label: 'Side 24"', width: 1920, height: 1080, diagonalIn: 24 },
    ],
  },
  {
    id: 'macbook-air-4k',
    label: 'MacBook Air + 4K',
    arrangement: 'horizontal',
    usePhysicalScale: true,
    bezelGap: 52,
    monitors: [
      { label: 'MacBook Air', width: 2560, height: 1664, diagonalIn: 13.6, offsetY: 160 },
      { label: 'External 4K', width: 3840, height: 2160, diagonalIn: 27 },
    ],
  },
  {
    id: 'odyssey-g9-32x9',
    label: 'Samsung Odyssey G9 32:9',
    arrangement: 'horizontal',
    usePhysicalScale: false,
    bezelGap: 0,
    monitors: [
      { label: 'G9 Left Half', width: 2560, height: 1440, diagonalIn: 27 },
      { label: 'G9 Right Half', width: 2560, height: 1440, diagonalIn: 27 },
    ],
  },
  {
    id: 'vh-1440-1080',
    label: '27" 1440p + 24" Vertical',
    arrangement: 'horizontal',
    usePhysicalScale: true,
    bezelGap: 48,
    monitors: [
      { label: 'Main', width: 2560, height: 1440, diagonalIn: 27 },
      { label: 'Vertical', width: 1080, height: 1920, diagonalIn: 24 },
    ],
  },
  {
    id: 'mac-14-4k',
    label: 'MacBook 14" + 27" 4K',
    arrangement: 'horizontal',
    usePhysicalScale: true,
    bezelGap: 56,
    monitors: [
      { label: 'MacBook 14"', width: 3024, height: 1964, diagonalIn: 14.2, offsetY: 160 },
      { label: 'External 4K', width: 3840, height: 2160, diagonalIn: 27 },
    ],
  },
  {
    id: 'stacked-dual-1440p',
    label: 'Stacked 1440p',
    arrangement: 'stacked',
    usePhysicalScale: false,
    bezelGap: 40,
    monitors: [
      { label: 'Top Monitor', width: 2560, height: 1440, diagonalIn: 27 },
      { label: 'Bottom Monitor', width: 2560, height: 1440, diagonalIn: 27 },
    ],
  },
  {
    id: 'stacked-laptop',
    label: 'Stacked Monitor + Laptop',
    arrangement: 'stacked',
    usePhysicalScale: true,
    bezelGap: 48,
    monitors: [
      { label: 'Top Monitor', width: 2560, height: 1440, diagonalIn: 27 },
      { label: 'Laptop', width: 1920, height: 1080, diagonalIn: 15.6 },
    ],
  },
];

const PRESET_ALIASES: Record<string, string> = {
  'vh-27-1440p-24-1080p-vertical': 'vh-1440-1080',
  'macbook-14-plus-27-4k': 'mac-14-4k',
};

export function resolveSplitterPreset(id: string | undefined): SplitterPreset {
  const mapped = (id && PRESET_ALIASES[id]) || id;
  return SPLITTER_PRESETS.find((p) => p.id === mapped) || SPLITTER_PRESETS[1];
}

export function evaluateSplitSharpness(
  monitors: ReadonlyArray<{ width: number; height: number; src: SourceCrop }>,
): SharpnessAssessment {
  if (!monitors.length) {
    return { level: 'sharp', label: 'Sharp (Native 1:1)', ratio: 1 };
  }
  let minRatio = Infinity;
  for (const m of monitors) {
    const rw = m.src.sw / Math.max(1, m.width);
    const rh = m.src.sh / Math.max(1, m.height);
    minRatio = Math.min(minRatio, rw, rh);
  }
  const cleanRatio = Math.round(minRatio * 100) / 100;
  if (minRatio >= 0.95) {
    return { level: 'sharp', label: 'Sharp (Native 1:1)', ratio: cleanRatio };
  }
  if (minRatio >= 0.72) {
    return { level: 'good', label: `Good (${Math.round(minRatio * 100)}% source detail)`, ratio: cleanRatio };
  }
  return { level: 'soft', label: `Upscaled (${Math.round(minRatio * 100)}% — may look softer)`, ratio: cleanRatio };
}

/**
 * Computes exact virtual monitor positions and source crops for 2–3 monitors in horizontal
 * (dual, triple, vertical+horizontal) or stacked (top & bottom) layouts, with optional physical
 * inch/PPI horizon matching, per-monitor vertical offset, bezel gap, zoom, pan, flip, and dim.
 */
export function computeMultiSplitLayout(input: MultiSplitInput): MultiSplitLayout {
  const imgW = Math.max(1, Number(input.imgW) || 1);
  const imgH = Math.max(1, Number(input.imgH) || 1);
  const arrangement: SplitArrangement = input.arrangement === 'stacked' ? 'stacked' : 'horizontal';
  const bezelGap = clampBezelGap(input.bezelGap ?? 0);
  const zoom = clampZoomPct(input.zoom ?? 100);
  const panX = clampPanPct(input.panX ?? 0);
  const panY = clampPanPct(input.panY ?? 0);
  const align: VerticalAlign = input.align === 'top' || input.align === 'bottom' ? input.align : 'center';
  const flipH = Boolean(input.flipH);
  const dimPct = clampDimPct(input.dimPct ?? 0);

  const rawList = input.monitors.length ? input.monitors.slice(0, 3) : [
    { id: 'm1', label: 'Left', width: 2560, height: 1440 },
    { id: 'm2', label: 'Right', width: 2560, height: 1440 },
  ];

  const normalized = rawList.map((m, idx) => {
    const width = clampToolDim(m.width, 2560);
    const height = clampToolDim(m.height, 1440);
    const diagonalIn = clampDiagonalIn(m.diagonalIn);
    const offsetY = clampMonitorOffset(m.offsetY);
    const ppi = diagonalIn > 0 ? Math.hypot(width, height) / diagonalIn : 0;
    return {
      id: m.id || `m${idx + 1}`,
      label: m.label || `Monitor ${idx + 1}`,
      width,
      height,
      diagonalIn,
      ppi,
      offsetY,
      posX: clampPos2D(m.posX),
      posY: clampPos2D(m.posY),
    };
  });

  const canPhysical = Boolean(input.usePhysicalScale) && normalized.every((m) => m.ppi > 0);
  const refPpi = canPhysical ? Math.max(...normalized.map((m) => m.ppi)) : 0;

  const sized = normalized.map((m) => {
    const physScale = canPhysical && m.ppi > 0 ? refPpi / m.ppi : 1;
    return {
      ...m,
      physScale,
      virtW: Math.round(m.width * physScale),
      virtH: Math.round(m.height * physScale),
    };
  });

  const hasExplicit2D = sized.every((m) => m.posX !== undefined && m.posY !== undefined);
  let rawRects: Rect[] = [];
  if (hasExplicit2D) {
    rawRects = sized.map((m) => ({ x: m.posX!, y: m.posY!, w: m.virtW, h: m.virtH }));
  } else if (arrangement === 'horizontal') {
    const maxH = Math.max(...sized.map((m) => m.virtH));
    let cursorX = 0;
    rawRects = sized.map((m) => {
      const baseY =
        align === 'top' ? 0 : align === 'bottom' ? maxH - m.virtH : Math.round((maxH - m.virtH) / 2);
      const y = baseY + Math.round(m.offsetY * m.physScale);
      const rect: Rect = { x: cursorX, y, w: m.virtW, h: m.virtH };
      cursorX += m.virtW + bezelGap;
      return rect;
    });
  } else {
    const maxW = Math.max(...sized.map((m) => m.virtW));
    let cursorY = 0;
    rawRects = sized.map((m) => {
      const baseX =
        align === 'top' ? 0 : align === 'bottom' ? maxW - m.virtW : Math.round((maxW - m.virtW) / 2);
      const x = baseX + Math.round(m.offsetY * m.physScale);
      const rect: Rect = { x, y: cursorY, w: m.virtW, h: m.virtH };
      cursorY += m.virtH + bezelGap;
      return rect;
    });
  }

  const minX = Math.min(...rawRects.map((r) => r.x));
  const minY = Math.min(...rawRects.map((r) => r.y));
  const shiftedRects = rawRects.map((r) => ({ x: r.x - minX, y: r.y - minY, w: r.w, h: r.h }));
  const totalW = Math.max(1, ...shiftedRects.map((r) => r.x + r.w));
  const totalH = Math.max(1, ...shiftedRects.map((r) => r.y + r.h));

  const baseScale = Math.max(totalW / imgW, totalH / imgH);
  const scale = baseScale * (zoom / 100);

  const viewSrcW = totalW / scale;
  const viewSrcH = totalH / scale;
  const slackX = Math.max(0, imgW - viewSrcW);
  const slackY = Math.max(0, imgH - viewSrcH);

  const originX = ((panX + 100) / 200) * slackX;
  const originY = ((panY + 100) / 200) * slackY;

  const monitors: MultiSplitMonitorLayout[] = sized.map((m, i) => {
    const virt = shiftedRects[i];
    const sx = Math.max(0, Math.min(imgW, originX + virt.x / scale));
    const sy = Math.max(0, Math.min(imgH, originY + virt.y / scale));
    const sw = Math.min(imgW - sx, virt.w / scale);
    const sh = Math.min(imgH - sy, virt.h / scale);
    const src: SourceCrop = { sx, sy, sw, sh };
    const drawSx = flipH ? Math.max(0, imgW - (sx + sw)) : sx;
    return {
      id: m.id,
      label: m.label,
      width: m.width,
      height: m.height,
      diagonalIn: m.diagonalIn,
      ppi: Math.round(m.ppi * 10) / 10,
      physScale: Math.round(m.physScale * 1000) / 1000,
      offsetY: m.offsetY,
      virt,
      src,
      drawSx,
    };
  });

  return {
    arrangement,
    totalW,
    totalH,
    bezelGap,
    zoom,
    panX,
    panY,
    align,
    usePhysicalScale: canPhysical,
    flipH,
    dimPct,
    monitors,
    sharpness: evaluateSplitSharpness(monitors),
  };
}

export interface SplitterUrlState {
  preset?: string;
  bg?: string;
  arrangement?: SplitArrangement;
  bezelGap?: number;
  zoom?: number;
  panX?: number;
  panY?: number;
  align?: VerticalAlign;
  usePhysicalScale?: boolean;
  flipH?: boolean;
  dimPct?: number;
  monitors?: Array<{ width: number; height: number; diagonalIn?: number; offsetY?: number; posX?: number; posY?: number }>;
  positions?: Array<{ x: number; y: number }>;
}

/** A preset id only describes the setup while the monitors are still the preset's own. */
const isPresetUntouched = (id: string, monitors: SplitterUrlState['monitors']): boolean => {
  if (!monitors?.length) return true;
  const own = resolveSplitterPreset(id).monitors;
  return (
    own.length === monitors.length &&
    own.every((m, i) => {
      const now = monitors[i];
      return (
        m.width === now.width &&
        m.height === now.height &&
        m.diagonalIn === clampDiagonalIn(now.diagonalIn) &&
        (m.offsetY ?? 0) === clampMonitorOffset(now.offsetY)
      );
    })
  );
};

/**
 * Arrangement, bezel and PPI are written even when they are 0 or off: a missing value makes the
 * receiving page fall back to its own preset, which may have a bezel gap or PPI matching.
 */
export function serializeSplitterState(state: SplitterUrlState): string {
  const p = new URLSearchParams();
  if (state.bg) p.set('bg', state.bg);
  if (state.preset && state.preset !== 'custom' && isPresetUntouched(state.preset, state.monitors)) {
    p.set('preset', state.preset);
  } else if (state.monitors?.length) {
    const encoded = state.monitors
      .slice(0, 3)
      .map((m) => {
        const parts = [String(clampToolDim(m.width, 2560)), String(clampToolDim(m.height, 1440))];
        const diag = clampDiagonalIn(m.diagonalIn);
        const off = clampMonitorOffset(m.offsetY);
        if (diag > 0 || off !== 0) parts.push(String(diag));
        if (off !== 0) parts.push(String(off));
        return parts.join('x');
      })
      .join(',');
    p.set('m', encoded);
  }
  const posList =
    state.positions?.length
      ? state.positions
      : state.monitors?.every((m) => m.posX !== undefined && m.posY !== undefined)
        ? state.monitors.map((m) => ({ x: m.posX!, y: m.posY! }))
        : undefined;
  if (posList && posList.length >= 2) {
    const posStr = posList
      .slice(0, 3)
      .map((pt) => `${clampPos2D(pt.x) ?? 0},${clampPos2D(pt.y) ?? 0}`)
      .join(';');
    p.set('pos', posStr);
  }
  if (state.arrangement) p.set('arr', state.arrangement);
  if (state.bezelGap !== undefined) p.set('bezel', String(clampBezelGap(state.bezelGap)));
  if (state.zoom && state.zoom !== 100) p.set('zoom', String(clampZoomPct(state.zoom)));
  if (state.panX) p.set('px', String(clampPanPct(state.panX)));
  if (state.panY) p.set('py', String(clampPanPct(state.panY)));
  if (state.align && state.align !== 'center') p.set('align', state.align);
  if (state.usePhysicalScale !== undefined) p.set('ppi', state.usePhysicalScale ? '1' : '0');
  if (state.flipH) p.set('flip', '1');
  if (state.dimPct) p.set('dim', String(clampDimPct(state.dimPct)));
  return p.toString();
}

export function parseSplitterState(search: string, hash = ''): SplitterUrlState {
  const cleanSearch = search.startsWith('?') || search.startsWith('#') ? search.slice(1) : search;
  const p = new URLSearchParams(cleanSearch);
  const cleanHash = hash.startsWith('#') ? hash.slice(1) : hash;
  if (cleanHash && cleanHash.includes('=')) {
    const hp = new URLSearchParams(cleanHash);
    for (const [k, v] of hp.entries()) p.set(k, v);
  }
  const out: SplitterUrlState = {};
  const bg = p.get('bg')?.trim();
  if (bg && /^[a-z0-9-]{2,120}$/i.test(bg)) out.bg = bg;
  const rawPreset = p.get('preset')?.trim();
  const mappedPreset = rawPreset ? PRESET_ALIASES[rawPreset] || rawPreset : '';
  if (mappedPreset && SPLITTER_PRESETS.some((pr) => pr.id === mappedPreset)) out.preset = mappedPreset;
  const arr = p.get('arr');
  if (arr === 'stacked' || arr === 'horizontal') out.arrangement = arr;
  if (p.has('bezel')) out.bezelGap = clampBezelGap(Number(p.get('bezel')));
  if (p.has('zoom')) out.zoom = clampZoomPct(Number(p.get('zoom')));
  if (p.has('px')) out.panX = clampPanPct(Number(p.get('px')));
  if (p.has('py')) out.panY = clampPanPct(Number(p.get('py')));
  const align = p.get('align');
  if (align === 'top' || align === 'center' || align === 'bottom') out.align = align;
  if (p.has('ppi')) out.usePhysicalScale = p.get('ppi') === '1';
  if (p.has('flip')) out.flipH = p.get('flip') === '1';
  if (p.has('dim')) out.dimPct = clampDimPct(Number(p.get('dim')));
  const rawM = p.get('m');
  if (rawM) {
    const parsed = rawM
      .split(',')
      .slice(0, 3)
      .map((token) => {
        const [w, h, diag, off] = token.split('x').map(Number);
        if (!Number.isFinite(w) || !Number.isFinite(h)) return null;
        return {
          width: clampToolDim(w, 2560),
          height: clampToolDim(h, 1440),
          diagonalIn: diag ? clampDiagonalIn(diag) : 0,
          offsetY: off ? clampMonitorOffset(off) : 0,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
    if (parsed.length >= 2) out.monitors = parsed;
  }
  const rawPos = p.get('pos');
  if (rawPos) {
    const pts = rawPos
      .split(';')
      .slice(0, 3)
      .map((pair) => {
        const [x, y] = pair.split(',').map(Number);
        const cx = clampPos2D(x);
        const cy = clampPos2D(y);
        return cx !== undefined && cy !== undefined ? { x: cx, y: cy } : null;
      })
      .filter((x): x is { x: number; y: number } => Boolean(x));
    if (pts.length >= 2) {
      out.positions = pts;
      if (out.monitors && out.monitors.length === pts.length) {
        out.monitors.forEach((m, i) => {
          m.posX = pts[i].x;
          m.posY = pts[i].y;
        });
      }
    }
  }
  return out;
}

// ---- Zero-dependency local ZIP (STORE) archive encoder --------------------------------------

export interface ZipEntryInput {
  name: string;
  data: Uint8Array;
}

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[i] = c >>> 0;
  }
  return table;
})();

export function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC32_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function sanitizeZipEntryName(raw: string, index: number): string {
  const cleaned = String(raw ?? '')
    .replace(/\\/g, '/')
    .split('/')
    .filter((seg) => seg.length > 0 && seg !== '.' && seg !== '..')
    .join('/');
  return cleaned || `file-${index + 1}.bin`;
}

/**
 * Builds standard uncompressed (STORE, method 0) ZIP archive chunks with valid CRC-32 checksums,
 * local headers, central directory, and EOCD record. Returns zero-copy Uint8Array parts suitable
 * for `new Blob(parts, { type: 'application/zip' })` without duplicating large image buffers in RAM.
 */
export function buildZipParts(entries: ReadonlyArray<ZipEntryInput>): Uint8Array[] {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    const safeName = sanitizeZipEntryName(entry.name, i);
    const nameBytes = encoder.encode(safeName);
    const data = entry.data;
    const crc = crc32(data);
    const size = data.length;

    const local = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true); // Local file header signature
    lv.setUint16(4, 20, true);         // Version needed (2.0)
    lv.setUint16(6, 0x0800, true);     // UTF-8 filename flag
    lv.setUint16(8, 0, true);          // Compression: STORE (0)
    lv.setUint16(10, 0, true);         // Mod time
    lv.setUint16(12, 0x5821, true);    // Mod date
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    local.set(nameBytes, 30);

    const central = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true); // Central directory signature
    cv.setUint16(4, 20, true);         // Version made by
    cv.setUint16(6, 20, true);         // Version needed
    cv.setUint16(8, 0x0800, true);     // UTF-8 filename flag
    cv.setUint16(10, 0, true);         // Compression: STORE (0)
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5821, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    central.set(nameBytes, 46);

    localParts.push(local, data);
    centralParts.push(central);
    offset += local.length + data.length;
  }

  const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true); // EOCD signature
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  return [...localParts, ...centralParts, eocd];
}

/**
 * Packs files into a standard uncompressed (STORE, method 0) ZIP archive with valid CRC-32
 * checksums, local headers, central directory, and EOCD record. Zero external dependencies.
 */
export function buildZipArchive(entries: ReadonlyArray<ZipEntryInput>): Uint8Array {
  const parts = buildZipParts(entries);
  const totalLen = parts.reduce((sum, p) => sum + p.byteLength, 0);
  const out = new Uint8Array(totalLen);
  let pos = 0;
  for (const part of parts) {
    out.set(part, pos);
    pos += part.byteLength;
  }
  return out;
}

export function buildHowToSetWallpaperTxt(fileNames: ReadonlyArray<string>): string {
  const list = fileNames.map((n, i) => `  ${i + 1}. ${n}`).join('\n');
  return [
    'PrettyScreens Multi-Monitor Wallpaper Pack',
    '==========================================',
    '',
    'Included files:',
    list,
    '',
    'Windows 11 (separate file per monitor):',
    '  1. Extract this ZIP folder first.',
    '  2. Open Settings -> Personalization -> Background -> Picture.',
    '  3. Browse each extracted file so it appears in Recent images.',
    '  4. Right-click each thumbnail -> Set for monitor 1 / monitor 2 / monitor 3.',
    '  5. Keep "Choose a fit for your desktop image" set to Fill.',
    '',
    'macOS (Sequoia / Sonoma / Ventura):',
    '  1. Extract this ZIP folder first.',
    '  2. Open System Settings -> Wallpaper.',
    '  3. Turn OFF "Show on all Spaces".',
    '  4. Pick each display preview at the top and assign its matching file.',
    '',
    'Adjust framing or split another wallpaper anytime (free, nothing is uploaded):',
    'https://prettyscreens.com/tools/dual-monitor-splitter/',
    '',
  ].join('\n');
}
