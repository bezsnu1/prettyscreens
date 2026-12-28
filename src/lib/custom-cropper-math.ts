// Pure mathematical engine for Custom Multi-Monitor Wallpaper Studio & Exact Bezel Cropper.
// Zero DOM or Astro imports so both client scripts and Node unit tests share one source of truth.

export type ScreenKind = 'desktop' | 'phone';
export type VerticalAlignMode = 'top' | 'center' | 'bottom';
export type ExportMimeFormat = 'png' | 'webp';
export type TaskbarOsMode = 'windows' | 'macos';

export interface CropperScreenInput {
  id?: string;
  label: string;
  width: number;
  height: number;
  kind?: ScreenKind;
  /** Bezel width in virtual pixels between this screen's right edge and the next screen's left edge. */
  bezelRightPx?: number;
  /** Vertical pixel offset relative to the chosen baseline alignment (+ moves down, - moves up). */
  offsetY?: number;
}

export interface CropperPreset {
  id: string;
  name: string;
  shortLabel: string;
  /** Compact resolution and aspect badge rendered on Visual Desk Preset Cards. */
  badge: string;
  summary: string;
  /** Flagship desk layouts highlighted first in the Multi-Monitor Desk Configurator. */
  flagship?: boolean;
  defaultAlign: VerticalAlignMode;
  defaultBezelPx: number;
  screens: ReadonlyArray<CropperScreenInput>;
}

export interface PresetSchematicBox {
  index: number;
  kind: ScreenKind;
  x: number;
  y: number;
  w: number;
  h: number;
  isPortrait: boolean;
  bezelLineX?: number;
  bezelLineY1?: number;
  bezelLineY2?: number;
}

export interface PresetSchematicResult {
  viewW: number;
  viewH: number;
  horizonY: number;
  boxes: PresetSchematicBox[];
}

export interface CropperLayoutInput {
  imgW: number;
  imgH: number;
  screens: ReadonlyArray<CropperScreenInput>;
  /** Global bezel fallback (px) when an individual screen omits bezelRightPx. */
  globalBezelPx?: number;
  /** When true, bezel pixels are skipped from the source image so straight horizons align across physical frames. */
  compensateBezel?: boolean;
  /** Vertical baseline alignment across screens of different heights. */
  align?: VerticalAlignMode;
  /** Zoom percentage (100..300). 100 = tightest cover fit across the full virtual bounding box. */
  zoom?: number;
  /** Horizontal pan percentage (-100..+100) inside the available slack. */
  panX?: number;
  /** Vertical pan percentage (-100..+100) inside the available slack. */
  panY?: number;
  /** Mirror the source image horizontally before slicing. */
  flipH?: boolean;
}

export interface SourceCropRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

export interface VirtualRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ComputedScreenSlice {
  index: number;
  id: string;
  label: string;
  kind: ScreenKind;
  width: number;
  height: number;
  bezelRightPx: number;
  offsetY: number;
  /** Position in the bezel-compensated virtual desk space (origin 0,0 at top-left of bounding box). */
  virtual: VirtualRect;
  /** Position in the contiguous single-wide-span export canvas (bezel gaps removed). */
  spanDest: VirtualRect;
  /** Exact pixel crop rectangle in the source image (before optional horizontal flip). */
  src: SourceCropRect;
  /** Pixel detail ratio (min(sw/width, sh/height)): >= 0.95 native sharp, 0.72..0.95 good (slight upscale), < 0.72 upscaled. */
  detailRatio: number;
  sharpnessLevel: 'sharp' | 'good' | 'soft';
}

export interface BezelGapRect {
  afterIndex: number;
  bezelPx: number;
  virtual: VirtualRect;
}

export interface SpanExportSpec {
  width: number;
  height: number;
  totalBezelTrimmedPx: number;
}

export interface CropperLayoutResult {
  imgW: number;
  imgH: number;
  /** Total virtual bounding box INCLUDING physical bezel gaps (used for source sampling & canvas preview). */
  virtualWidth: number;
  virtualHeight: number;
  /** Scale factor mapping virtual pixels -> source image pixels (srcPx = virtualPx * srcPerVirt). */
  srcPerVirt: number;
  /** Available pan slack in source pixels along X and Y. */
  slackX: number;
  slackY: number;
  zoom: number;
  panX: number;
  panY: number;
  align: VerticalAlignMode;
  compensateBezel: boolean;
  flipH: boolean;
  screens: ComputedScreenSlice[];
  bezelGaps: BezelGapRect[];
  spanExport: SpanExportSpec;
  overallSharpness: {
    level: 'sharp' | 'good' | 'soft';
    minRatio: number;
    label: string;
  };
}

export interface OverlayZoneRect {
  id: string;
  label: string;
  /** Normalized 0..1 coordinates inside a single screen. */
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'clock' | 'notch' | 'taskbar' | 'menubar' | 'icons';
}

export const MIN_SCREEN_DIM = 320;
export const MAX_SCREEN_DIM = 11520;
export const MAX_BEZEL_PX = 300;
export const MAX_OFFSET_Y = 2400;
export const MAX_SCREENS = 4;

export const CROPPER_PRESETS: ReadonlyArray<CropperPreset> = [
  {
    id: 'dual-32x9-1440p',
    name: 'Dual 16:9 + 16:9 (2× 27" 1440p — 5120×1440)',
    shortLabel: 'Dual 16:9 + 16:9',
    badge: '5120×1440 · 2× 1440p',
    summary: 'Two 27-inch 2560×1440 (16:9) monitors side-by-side (5120×1440) with center bezel compensation.',
    flagship: true,
    defaultAlign: 'center',
    defaultBezelPx: 40,
    screens: [
      { id: 's1', label: 'Left 27" 1440p', width: 2560, height: 1440, kind: 'desktop', bezelRightPx: 40, offsetY: 0 },
      { id: 's2', label: 'Right 27" 1440p', width: 2560, height: 1440, kind: 'desktop', bezelRightPx: 0, offsetY: 0 },
    ],
  },
  {
    id: 'ultrawide-34-plus-vertical-27',
    name: 'Ultrawide 34″ + Vertical 27″ (3440×1440 + 1440×2560)',
    shortLabel: 'Ultrawide 34″ + Vertical 27″',
    badge: '3440×1440 + 1440×2560',
    summary: '34-inch 21:9 ultrawide main display (3440×1440) paired with a rotated 27-inch vertical 1440×2560 side monitor and 44px bezel cut.',
    flagship: true,
    defaultAlign: 'center',
    defaultBezelPx: 44,
    screens: [
      { id: 's1', label: 'Ultrawide 34"', width: 3440, height: 1440, kind: 'desktop', bezelRightPx: 44, offsetY: 0 },
      { id: 's2', label: 'Vertical 27" 1440p', width: 1440, height: 2560, kind: 'desktop', bezelRightPx: 0, offsetY: 0 },
    ],
  },
  {
    id: 'triple-48x9-1440p',
    name: 'Triple 48:9 (3× 27" 1440p — 7680×1440)',
    shortLabel: 'Triple 48:9',
    badge: '7680×1440 · 3× 1440p',
    summary: 'Three side-by-side 2560×1440 displays spanning 7680×1440 with dual physical bezel compensation.',
    flagship: true,
    defaultAlign: 'center',
    defaultBezelPx: 44,
    screens: [
      { id: 's1', label: 'Left 1440p', width: 2560, height: 1440, kind: 'desktop', bezelRightPx: 44, offsetY: 0 },
      { id: 's2', label: 'Center 1440p', width: 2560, height: 1440, kind: 'desktop', bezelRightPx: 44, offsetY: 0 },
      { id: 's3', label: 'Right 1440p', width: 2560, height: 1440, kind: 'desktop', bezelRightPx: 0, offsetY: 0 },
    ],
  },
  {
    id: 'iphone-16-pm-desktop-4k',
    name: 'iPhone 16 Pro Max + 4K Desktop (1320×2868 + 3840×2160)',
    shortLabel: 'iPhone 16 Pro Max + 4K',
    badge: '1320×2868 + 3840×2160',
    summary: 'Paired iPhone 16 Pro Max Lock Screen (1320×2868) matched directly with a 3840×2160 4K desktop display.',
    flagship: true,
    defaultAlign: 'center',
    defaultBezelPx: 32,
    screens: [
      { id: 's1', label: 'iPhone 16 Pro Max', width: 1320, height: 2868, kind: 'phone', bezelRightPx: 32, offsetY: 0 },
      { id: 's2', label: 'Desktop 4K UHD', width: 3840, height: 2160, kind: 'desktop', bezelRightPx: 0, offsetY: 0 },
    ],
  },
  {
    id: 'triple-48x9-1080p',
    name: 'Triple 1080p 48:9 (3× 24" 1080p — 5760×1080)',
    shortLabel: 'Triple 1080p (48:9)',
    badge: '5760×1080 · 3× 1080p',
    summary: 'Three side-by-side 1920×1080 Full HD monitors spanning 5760×1080 with dual physical bezel compensation.',
    defaultAlign: 'center',
    defaultBezelPx: 40,
    screens: [
      { id: 's1', label: 'Left 1080p', width: 1920, height: 1080, kind: 'desktop', bezelRightPx: 40, offsetY: 0 },
      { id: 's2', label: 'Center 1080p', width: 1920, height: 1080, kind: 'desktop', bezelRightPx: 40, offsetY: 0 },
      { id: 's3', label: 'Right 1080p', width: 1920, height: 1080, kind: 'desktop', bezelRightPx: 0, offsetY: 0 },
    ],
  },
  {
    id: 'dual-1440p-vertical-1080p',
    name: 'Dual 27" 1440p + Vertical 1080p',
    shortLabel: 'Dual 1440p + Vertical',
    badge: '2× 1440p + 1080×1920',
    summary: 'Two horizontal 2560×1440 monitors paired with a rotated 1080×1920 side coding display.',
    defaultAlign: 'center',
    defaultBezelPx: 44,
    screens: [
      { id: 's1', label: 'Left 27" 1440p', width: 2560, height: 1440, kind: 'desktop', bezelRightPx: 44, offsetY: 0 },
      { id: 's2', label: 'Main 27" 1440p', width: 2560, height: 1440, kind: 'desktop', bezelRightPx: 44, offsetY: 0 },
      { id: 's3', label: 'Side Vertical 1080p', width: 1080, height: 1920, kind: 'desktop', bezelRightPx: 0, offsetY: 0 },
    ],
  },
  {
    id: 'ultrawide-3440x1440',
    name: 'Ultrawide 21:9 (3440×1440)',
    shortLabel: 'Ultrawide 21:9',
    badge: '3440×1440 · 21:9',
    summary: 'Single 34-inch curved or QD-OLED 3440×1440 monitor with live taskbar & icon zone preview.',
    defaultAlign: 'center',
    defaultBezelPx: 0,
    screens: [
      { id: 's1', label: 'Ultrawide 3440×1440', width: 3440, height: 1440, kind: 'desktop', bezelRightPx: 0, offsetY: 0 },
    ],
  },
  {
    id: '4k-plus-vertical-1080p',
    name: '4K Main + Vertical 1080p Coding Desk',
    shortLabel: '4K + Vertical 1080p',
    badge: '3840×2160 + 1080×1920',
    summary: '3840×2160 primary monitor alongside a 1080×1920 vertical terminal and documentation screen.',
    defaultAlign: 'center',
    defaultBezelPx: 48,
    screens: [
      { id: 's1', label: 'Main 4K UHD', width: 3840, height: 2160, kind: 'desktop', bezelRightPx: 48, offsetY: 0 },
      { id: 's2', label: 'Vertical 1080p', width: 1080, height: 1920, kind: 'desktop', bezelRightPx: 0, offsetY: 0 },
    ],
  },
  {
    id: 'macbook-14-plus-4k',
    name: 'MacBook Pro 14" + External 27" 4K',
    shortLabel: 'MacBook 14″ + 27″ 4K',
    badge: '3024×1964 + 3840×2160',
    summary: 'Bottom-aligned 3024×1964 Retina laptop screen next to a 3840×2160 external studio monitor.',
    defaultAlign: 'bottom',
    defaultBezelPx: 52,
    screens: [
      { id: 's1', label: 'MacBook Pro 14"', width: 3024, height: 1964, kind: 'desktop', bezelRightPx: 52, offsetY: 0 },
      { id: 's2', label: 'External 27" 4K', width: 3840, height: 2160, kind: 'desktop', bezelRightPx: 0, offsetY: 0 },
    ],
  },
];

/** Backward-compatible preset definitions retained for existing deep-links and unit tests. */
export const LEGACY_CROPPER_PRESETS: ReadonlyArray<CropperPreset> = [
  {
    id: 'iphone-16-pm-desktop-1440p',
    name: 'iPhone 16 Pro Max + Desktop 2560×1440',
    shortLabel: 'iPhone 16 PM + 1440p',
    badge: '1320×2868 + 2560×1440',
    summary: 'Paired lock-screen phone slice (1320×2868) matched directly with a 2560×1440 QHD desktop.',
    defaultAlign: 'center',
    defaultBezelPx: 32,
    screens: [
      { id: 's1', label: 'iPhone 16 Pro Max', width: 1320, height: 2868, kind: 'phone', bezelRightPx: 32, offsetY: 0 },
      { id: 's2', label: 'Desktop 2560×1440', width: 2560, height: 1440, kind: 'desktop', bezelRightPx: 0, offsetY: 0 },
    ],
  },
];

export function clampScreenDim(val: number, fallback = 2560): number {
  const n = Math.round(Number(val));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(MIN_SCREEN_DIM, Math.min(MAX_SCREEN_DIM, n));
}

export function clampBezelPx(val: number): number {
  const n = Math.round(Number(val));
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(MAX_BEZEL_PX, n));
}

export function clampOffsetY(val: number): number {
  const n = Math.round(Number(val));
  if (!Number.isFinite(n)) return 0;
  return Math.max(-MAX_OFFSET_Y, Math.min(MAX_OFFSET_Y, n));
}

export function clampZoom(val: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return 100;
  return Math.max(100, Math.min(300, Math.round(n)));
}

export function clampPan(val: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return 0;
  return Math.max(-100, Math.min(100, Math.round(n * 10) / 10));
}

/**
 * Converts physical bezel width in millimeters to virtual pixels using monitor resolution and diagonal inches.
 * Formula: PPI = sqrt(width^2 + height^2) / diagonalInches; bezelPx = round((bezelMm / 25.4) * PPI).
 */
export function bezelMmToPixels(bezelMm: number, widthPx: number, heightPx: number, diagonalInches: number): number {
  const mm = Math.max(0, Number(bezelMm) || 0);
  const diag = Math.max(1, Number(diagonalInches) || 27);
  const ppi = Math.hypot(Math.max(1, widthPx), Math.max(1, heightPx)) / diag;
  return clampBezelPx(Math.round((mm / 25.4) * ppi));
}

export function isKnownCropperPreset(id: string | undefined): boolean {
  if (!id) return false;
  return CROPPER_PRESETS.some((p) => p.id === id) || LEGACY_CROPPER_PRESETS.some((p) => p.id === id);
}

export function resolveCropperPreset(id: string | undefined): CropperPreset {
  return (
    CROPPER_PRESETS.find((p) => p.id === id) ||
    LEGACY_CROPPER_PRESETS.find((p) => p.id === id) ||
    CROPPER_PRESETS[0]
  );
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Computes proportional inline SVG mini-schematic coordinates for a Visual Desk Preset Card.
 * Preserves exact screen aspect ratios, vertical alignment, phone vs monitor form factor, and bezel seams.
 */
export function computePresetSchematicBoxes(
  preset: Pick<CropperPreset, 'screens' | 'defaultAlign'>,
  viewW = 112,
  viewH = 46,
): PresetSchematicResult {
  const list = (preset.screens.length ? preset.screens : CROPPER_PRESETS[0].screens).slice(0, MAX_SCREENS);
  const padX = 6;
  const padTop = 4;
  const padBottom = 7;
  const innerW = Math.max(20, viewW - padX * 2);
  const innerH = Math.max(16, viewH - padTop - padBottom);
  const gapPx = list.length > 1 ? 4 : 0;
  const totalGaps = Math.max(0, list.length - 1) * gapPx;

  const rawTotalW = list.reduce((acc, s) => acc + clampScreenDim(s.width, 2560), 0);
  const rawMaxH = Math.max(...list.map((s) => clampScreenDim(s.height, 1440)));
  const scale = Math.min((innerW - totalGaps) / Math.max(1, rawTotalW), innerH / Math.max(1, rawMaxH));

  const scaledTotalW = rawTotalW * scale + totalGaps;
  const scaledMaxH = rawMaxH * scale;
  const startX = (viewW - scaledTotalW) / 2;
  const startY = padTop + (innerH - scaledMaxH) / 2;

  let curX = startX;
  const rawBoxes = list.map((s, index) => {
    const sw = clampScreenDim(s.width, 2560);
    const sh = clampScreenDim(s.height, 1440);
    const w = Math.max(6, sw * scale);
    const h = Math.max(8, sh * scale);
    const kind: ScreenKind =
      s.kind === 'phone' || s.kind === 'desktop' ? s.kind : sh > sw * 1.55 ? 'phone' : 'desktop';
    const yOffset =
      preset.defaultAlign === 'top'
        ? 0
        : preset.defaultAlign === 'bottom'
          ? scaledMaxH - h
          : (scaledMaxH - h) / 2;
    const x = curX;
    const y = startY + yOffset;
    curX += w + gapPx;
    return {
      index,
      kind,
      x,
      y,
      w,
      h,
      isPortrait: sh > sw,
      hasBezelAfter: index < list.length - 1 && (s.bezelRightPx ?? 0) > 0,
    };
  });

  const boxes: PresetSchematicBox[] = rawBoxes.map((b, i) => {
    const next = rawBoxes[i + 1];
    const hasBezel = b.hasBezelAfter && next !== undefined;
    return {
      index: b.index,
      kind: b.kind,
      x: round2(b.x),
      y: round2(b.y),
      w: round2(b.w),
      h: round2(b.h),
      isPortrait: b.isPortrait,
      ...(hasBezel
        ? {
            bezelLineX: round2(b.x + b.w + gapPx / 2),
            bezelLineY1: round2(Math.min(b.y, next.y)),
            bezelLineY2: round2(Math.max(b.y + b.h, next.y + next.h)),
          }
        : {}),
    };
  });

  return {
    viewW,
    viewH,
    horizonY: round2(startY + scaledMaxH * 0.56),
    boxes,
  };
}

function classifySharpness(ratio: number): 'sharp' | 'good' | 'soft' {
  if (ratio >= 0.95) return 'sharp';
  if (ratio >= 0.72) return 'good';
  return 'soft';
}

/**
 * Computes exact virtual desk coordinates, bezel gap rectangles, source image crop slices,
 * and contiguous single-wide-span export targets for 1 to 4 arbitrary screens.
 *
 * Key invariant: When `compensateBezel` is true and two screens share height & offsetY,
 * a horizontal line in the source image crosses both screens at the exact same pixel row
 * while skipping `bezelPx * srcPerVirt` horizontal source pixels behind the physical monitor frames.
 */
export function computeMultiScreenCropLayout(input: CropperLayoutInput): CropperLayoutResult {
  const imgW = Math.max(1, Number(input.imgW) || 1);
  const imgH = Math.max(1, Number(input.imgH) || 1);
  const align: VerticalAlignMode =
    input.align === 'top' || input.align === 'bottom' ? input.align : 'center';
  const compensateBezel = input.compensateBezel !== false;
  const globalBezel = clampBezelPx(input.globalBezelPx ?? 0);
  const zoom = clampZoom(input.zoom ?? 100);
  const panX = clampPan(input.panX ?? 0);
  const panY = clampPan(input.panY ?? 0);
  const flipH = Boolean(input.flipH);

  const rawList = (input.screens && input.screens.length ? input.screens : CROPPER_PRESETS[0].screens).slice(
    0,
    MAX_SCREENS,
  );

  const normalized = rawList.map((s, idx) => {
    const width = clampScreenDim(s.width, 2560);
    const height = clampScreenDim(s.height, 1440);
    const kind: ScreenKind = s.kind === 'phone' || s.kind === 'desktop' ? s.kind : height > width * 1.55 ? 'phone' : 'desktop';
    const isLast = idx === rawList.length - 1;
    const bezelRightPx = isLast
      ? 0
      : clampBezelPx(s.bezelRightPx !== undefined ? s.bezelRightPx : globalBezel);
    const offsetY = clampOffsetY(s.offsetY ?? 0);
    return {
      index: idx,
      id: s.id || `s${idx + 1}`,
      label: (s.label || `Screen ${idx + 1}`).trim(),
      kind,
      width,
      height,
      bezelRightPx,
      offsetY,
    };
  });

  // 1. Place screens horizontally in virtual desk space (with bezel gaps) and contiguous span space (without bezel gaps)
  const maxScreenH = Math.max(...normalized.map((s) => s.height));
  let curVirtX = 0;
  let curSpanX = 0;

  const placed = normalized.map((s) => {
    const baseY =
      align === 'top'
        ? 0
        : align === 'bottom'
          ? maxScreenH - s.height
          : Math.round((maxScreenH - s.height) / 2);
    const rawY = baseY + s.offsetY;
    const vx = curVirtX;
    const sx = curSpanX;
    const activeGap = compensateBezel ? s.bezelRightPx : 0;
    curVirtX += s.width + activeGap;
    curSpanX += s.width;
    return { ...s, rawX: vx, rawSpanX: sx, rawY, activeGap };
  });

  // Shift vertically so topmost screen edge starts at y = 0
  const minY = Math.min(...placed.map((p) => p.rawY));
  const maxY = Math.max(...placed.map((p) => p.rawY + p.height));
  const virtualWidth = Math.max(1, curVirtX);
  const virtualHeight = Math.max(1, maxY - minY);
  const spanWidth = Math.max(1, curSpanX);
  const spanHeight = virtualHeight;
  const totalBezelTrimmedPx = virtualWidth - spanWidth;

  // 2. Cover-fit virtual bounding box inside source image (imgW x imgH) at requested zoom & pan
  const coverSrcPerVirt = Math.min(imgW / virtualWidth, imgH / virtualHeight);
  const srcPerVirt = coverSrcPerVirt / (zoom / 100);
  const cropBoxW = virtualWidth * srcPerVirt;
  const cropBoxH = virtualHeight * srcPerVirt;
  const slackX = Math.max(0, imgW - cropBoxW);
  const slackY = Math.max(0, imgH - cropBoxH);

  // panX = 0 -> centered; panX = -100 -> far left (originX = 0); panX = +100 -> far right (originX = slackX)
  const originX = (slackX * (panX + 100)) / 200;
  const originY = (slackY * (panY + 100)) / 200;

  // 3. Project every screen rectangle into source image coordinates
  const screens: ComputedScreenSlice[] = [];
  const bezelGaps: BezelGapRect[] = [];
  let worstRatio = Infinity;

  for (let i = 0; i < placed.length; i++) {
    const p = placed[i];
    const vy = p.rawY - minY;
    const virtual: VirtualRect = { x: p.rawX, y: vy, w: p.width, h: p.height };
    const spanDest: VirtualRect = { x: p.rawSpanX, y: vy, w: p.width, h: p.height };

    const rawSx = originX + virtual.x * srcPerVirt;
    const rawSy = originY + virtual.y * srcPerVirt;
    const sw = Math.min(imgW, virtual.w * srcPerVirt);
    const sh = Math.min(imgH, virtual.h * srcPerVirt);
    const clampedSx = Math.max(0, Math.min(imgW - sw, rawSx));
    const clampedSy = Math.max(0, Math.min(imgH - sh, rawSy));

    // When flipped horizontally, mirror sx inside the source image width
    const finalSx = flipH ? Math.max(0, imgW - clampedSx - sw) : clampedSx;

    const detailRatio = Math.round(Math.min(sw / p.width, sh / p.height) * 1000) / 1000;
    if (detailRatio < worstRatio) worstRatio = detailRatio;

    const roundedSx = Math.max(0, Math.min(imgW, Math.round(finalSx * 100) / 100));
    const roundedSy = Math.max(0, Math.min(imgH, Math.round(clampedSy * 100) / 100));
    const roundedSw = Math.max(0, Math.min(imgW - roundedSx, Math.round(sw * 100) / 100));
    const roundedSh = Math.max(0, Math.min(imgH - roundedSy, Math.round(sh * 100) / 100));

    screens.push({
      index: p.index,
      id: p.id,
      label: p.label,
      kind: p.kind,
      width: p.width,
      height: p.height,
      bezelRightPx: p.bezelRightPx,
      offsetY: p.offsetY,
      virtual,
      spanDest,
      src: {
        sx: roundedSx,
        sy: roundedSy,
        sw: roundedSw,
        sh: roundedSh,
      },
      detailRatio,
      sharpnessLevel: classifySharpness(detailRatio),
    });

    if (p.activeGap > 0 && i < placed.length - 1) {
      const next = placed[i + 1];
      const nextVy = next.rawY - minY;
      const gapTop = Math.min(vy, nextVy);
      const gapBottom = Math.max(vy + p.height, nextVy + next.height);
      bezelGaps.push({
        afterIndex: i,
        bezelPx: p.activeGap,
        virtual: {
          x: p.rawX + p.width,
          y: gapTop,
          w: p.activeGap,
          h: gapBottom - gapTop,
        },
      });
    }
  }

  const minRatio = Number.isFinite(worstRatio) ? Math.round(worstRatio * 100) / 100 : 1;
  const overallLevel = classifySharpness(minRatio);
  const layoutRatio = virtualWidth / Math.max(1, virtualHeight);
  const recommendedSource =
    layoutRatio >= 4.2 ? '48:9 triple-monitor' : layoutRatio >= 2.7 ? '32:9 or 48:9' : '4K/32:9';
  const overallLabel =
    overallLevel === 'sharp'
      ? `Native 1:1 Sharp (${Math.round(minRatio * 100)}%)`
      : overallLevel === 'good'
        ? `Good (${Math.round(minRatio * 100)}% source detail · slight upscale)`
        : `Upscaled (${Math.round(minRatio * 100)}% — use a wider ${recommendedSource} source for peak clarity)`;

  return {
    imgW,
    imgH,
    virtualWidth,
    virtualHeight,
    srcPerVirt,
    slackX,
    slackY,
    zoom,
    panX,
    panY,
    align,
    compensateBezel,
    flipH,
    screens,
    bezelGaps,
    spanExport: {
      width: spanWidth,
      height: spanHeight,
      totalBezelTrimmedPx,
    },
    overallSharpness: {
      level: overallLevel,
      minRatio,
      label: overallLabel,
    },
  };
}

/**
 * Converts pointer drag delta in preview canvas pixels into updated panX / panY percentages.
 * Note: `originX` is in mirrored-viewport coordinates when `flipH` is enabled (the horizontal
 * mirror is applied afterwards via `imgW - clampedSx - sw`), so dragging right always moves
 * `panX` toward -100 to pull off-screen content from the left into view.
 */
export function applyDragDeltaToPan(
  layout: Pick<CropperLayoutResult, 'virtualWidth' | 'virtualHeight' | 'srcPerVirt' | 'slackX' | 'slackY' | 'panX' | 'panY' | 'flipH'>,
  deltaCanvasX: number,
  deltaCanvasY: number,
  previewScaleVirtPerCanvasPx: number,
): { panX: number; panY: number } {
  // Dragging image right moves crop window left (negative panX)
  const srcDx = -deltaCanvasX * previewScaleVirtPerCanvasPx * layout.srcPerVirt;
  const srcDy = -deltaCanvasY * previewScaleVirtPerCanvasPx * layout.srcPerVirt;
  const nextPanX = layout.slackX > 0.5 ? clampPan(layout.panX + (srcDx / layout.slackX) * 200) : layout.panX;
  const nextPanY = layout.slackY > 0.5 ? clampPan(layout.panY + (srcDy / layout.slackY) * 200) : layout.panY;
  return { panX: nextPanX, panY: nextPanY };
}

/**
 * Caps a combined single-span export canvas within browser-safe edge (16384 px) and pixel
 * (80 MP) budgets while preserving exact aspect ratio when 3–4 high-DPI screens exceed limits.
 */
export function computeSafeSpanCanvasSize(
  spanWidth: number,
  spanHeight: number,
  maxEdgePx = 16384,
  maxTotalPixels = 80_000_000,
): { width: number; height: number; scale: number; capped: boolean } {
  const safeW = Math.max(1, Math.round(Number(spanWidth) || 1));
  const safeH = Math.max(1, Math.round(Number(spanHeight) || 1));
  const edgeScale = Math.min(1, maxEdgePx / Math.max(safeW, safeH));
  const areaScale = safeW * safeH > maxTotalPixels ? Math.sqrt(maxTotalPixels / (safeW * safeH)) : 1;
  const scale = Math.min(edgeScale, areaScale);
  if (scale >= 1) {
    return { width: safeW, height: safeH, scale: 1, capped: false };
  }
  const width = Math.max(1, Math.min(maxEdgePx, Math.floor(safeW * scale)));
  const height = Math.max(1, Math.min(maxEdgePx, Math.floor(safeH * scale)));
  return { width, height, scale, capped: true };
}

/**
 * Computes normalized (0..1) UI safe-zone rectangles for live clock, taskbar, dock, and icon guides.
 */
export function computeScreenOverlays(
  screen: Pick<ComputedScreenSlice, 'kind' | 'width' | 'height'>,
  opts: { showClock?: boolean; showTaskbar?: boolean; showIcons?: boolean; taskbarOs?: TaskbarOsMode } = {},
): OverlayZoneRect[] {
  const zones: OverlayZoneRect[] = [];
  const isPortrait = screen.height > screen.width;
  const os: TaskbarOsMode = opts.taskbarOs === 'macos' ? 'macos' : 'windows';

  if (opts.showClock && (screen.kind === 'phone' || isPortrait)) {
    // Dynamic Island / status notch at top 3.5%
    zones.push({
      id: 'notch',
      label: 'Dynamic Island',
      x: 0.36,
      y: 0.016,
      w: 0.28,
      h: 0.028,
      kind: 'notch',
    });
    // Lock Screen clock + date safe zone (top 7%..29%)
    zones.push({
      id: 'clock',
      label: 'Lock Screen Clock Zone (Top 30%)',
      x: 0.1,
      y: 0.075,
      w: 0.8,
      h: 0.215,
      kind: 'clock',
    });
  }

  if (opts.showTaskbar && screen.kind === 'desktop') {
    if (os === 'macos') {
      const menuH = Math.min(0.06, Math.max(0.022, 32 / screen.height));
      const dockH = Math.min(0.11, Math.max(0.055, 86 / screen.height));
      zones.push({
        id: 'menubar',
        label: 'macOS Menu Bar',
        x: 0,
        y: 0,
        w: 1,
        h: menuH,
        kind: 'menubar',
      });
      zones.push({
        id: 'taskbar',
        label: 'macOS Dock',
        x: 0.16,
        y: 1 - dockH - 0.012,
        w: 0.68,
        h: dockH,
        kind: 'taskbar',
      });
    } else {
      const barH = Math.min(0.08, Math.max(0.032, 56 / screen.height));
      zones.push({
        id: 'taskbar',
        label: 'Windows 11 Taskbar',
        x: 0,
        y: 1 - barH,
        w: 1,
        h: barH,
        kind: 'taskbar',
      });
    }
  }

  if (opts.showIcons && screen.kind === 'desktop' && !isPortrait) {
    zones.push({
      id: 'icons',
      label: 'Desktop Icons Strip',
      x: 0.015,
      y: os === 'macos' ? 0.05 : 0.03,
      w: 0.18,
      h: 0.78,
      kind: 'icons',
    });
  }

  return zones;
}

function cleanSlugPart(str: string): string {
  return String(str || 'wallpaper')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 48) || 'wallpaper';
}

export function buildScreenExportFilename(
  baseName: string,
  screenIndex: number,
  screenLabel: string,
  width: number,
  height: number,
  format: ExportMimeFormat,
): string {
  const ext = format === 'webp' ? 'webp' : 'png';
  return `${cleanSlugPart(baseName)}-screen${screenIndex + 1}-${cleanSlugPart(screenLabel)}-${width}x${height}.${ext}`;
}

export function buildSpanExportFilename(
  baseName: string,
  spanWidth: number,
  spanHeight: number,
  format: ExportMimeFormat,
): string {
  const ext = format === 'webp' ? 'webp' : 'png';
  return `${cleanSlugPart(baseName)}-span-${spanWidth}x${spanHeight}.${ext}`;
}

/**
 * Fits a per-screen canvas header label cleanly inside `maxWidthPx` so adjacent monitor labels
 * never touch or overlap on narrow mobile viewports (e.g. 375px).
 */
export function fitCanvasScreenLabel(
  label: string,
  width: number,
  height: number,
  maxWidthPx: number,
  measureWidth: (text: string, fontSize: number) => number,
): { lines: string[]; fontSize: number } {
  const safeMax = Math.max(36, maxWidthPx);
  const cleanLabel = String(label || 'Screen').trim();
  const dims = `${width}×${height}`;
  const full = `${cleanLabel} (${dims})`;
  if (measureWidth(full, 11) <= safeMax) {
    return { lines: [full], fontSize: 11 };
  }
  const fontSize = safeMax < 84 ? 9.5 : 10;
  let line1 = cleanLabel;
  if (measureWidth(line1, fontSize) > safeMax) {
    while (line1.length > 2 && measureWidth(`${line1}…`, fontSize) > safeMax) {
      line1 = line1.slice(0, -1).trimEnd();
    }
    line1 = `${line1}…`;
  }
  return { lines: [line1, dims], fontSize };
}
