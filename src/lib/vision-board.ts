export type VisionFormatId = 'iphone' | 'android' | 'story9x16' | 'desktop' | 'ipad';
export type VisionLayoutCount = 4 | 6 | 9;
export type VisionBgId = 'black' | 'paper' | 'charcoal';
export type VisionFontId = 'serif' | 'sans';

export interface VisionFormatSpec {
  id: VisionFormatId;
  label: string;
  shortLabel: string;
  width: number;
  height: number;
  orientation: 'portrait' | 'landscape';
}

export const VISION_FORMATS: readonly VisionFormatSpec[] = [
  { id: 'iphone', label: 'iPhone Lock Screen', shortLabel: 'iPhone', width: 1320, height: 2868, orientation: 'portrait' },
  { id: 'story9x16', label: 'Phone 9:16 Vertical', shortLabel: '9:16 Phone', width: 1080, height: 1920, orientation: 'portrait' },
  { id: 'android', label: 'Android QHD+', shortLabel: 'Android', width: 1440, height: 3120, orientation: 'portrait' },
  { id: 'desktop', label: 'MacBook / 4K 16:9', shortLabel: '16:9 4K', width: 3840, height: 2160, orientation: 'landscape' },
  { id: 'ipad', label: 'iPad Pro', shortLabel: 'iPad', width: 2732, height: 2048, orientation: 'landscape' },
];

export const VISION_BACKGROUNDS: Readonly<Record<VisionBgId, { id: VisionBgId; label: string; hex: string; ink: string; subtleInk: string }>> = {
  black: { id: 'black', label: 'Pure Black', hex: '#000000', ink: '#ffffff', subtleInk: 'rgba(255,255,255,0.72)' },
  paper: { id: 'paper', label: 'Warm Paper', hex: '#f5f2ec', ink: '#18181b', subtleInk: 'rgba(24,24,27,0.68)' },
  charcoal: { id: 'charcoal', label: 'Charcoal', hex: '#111214', ink: '#f5f5f7', subtleInk: 'rgba(245,245,247,0.72)' },
};

export interface VisionCellRect {
  index: number;
  row: number;
  col: number;
  x: number;
  y: number;
  w: number;
  h: number;
  radius: number;
}

export interface VisionLayoutGeometry {
  width: number;
  height: number;
  cols: number;
  rows: number;
  cells: VisionCellRect[];
  titleAnchor: { x: number; y: number; fontSize: number; hasBanner: boolean };
}

export function clampGapPx(value: number): number {
  if (!Number.isFinite(value)) return 12;
  return Math.max(0, Math.min(24, Math.round(value)));
}

export function clampRadiusPx(value: number): number {
  if (!Number.isFinite(value)) return 16;
  return Math.max(0, Math.min(28, Math.round(value)));
}

export function sanitizeYearTitle(raw: string): string {
  return String(raw ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 32);
}

export function resolveGridDimensions(count: VisionLayoutCount, orientation: 'portrait' | 'landscape'): { cols: number; rows: number } {
  if (count === 4) return { cols: 2, rows: 2 };
  if (count === 9) return { cols: 3, rows: 3 };
  return orientation === 'portrait' ? { cols: 2, rows: 3 } : { cols: 3, rows: 2 };
}

export function computeVisionGridCells(opts: {
  width: number;
  height: number;
  count: VisionLayoutCount;
  gapPx: number;
  radiusPx: number;
  hasTitle: boolean;
  clockSafePadding?: boolean;
}): VisionLayoutGeometry {
  const width = Math.max(320, Math.round(opts.width));
  const height = Math.max(320, Math.round(opts.height));
  const orientation: 'portrait' | 'landscape' = height >= width ? 'portrait' : 'landscape';
  const { cols, rows } = resolveGridDimensions(opts.count, orientation);

  const scale = Math.min(width, height) / 1080;
  const gap = Math.round(clampGapPx(opts.gapPx) * scale);
  const radius = Math.round(clampRadiusPx(opts.radiusPx) * scale);

  const outerX = Math.max(gap, Math.round(width * (orientation === 'portrait' ? 0.045 : 0.032)));
  const topClockPad =
    orientation === 'portrait' && opts.clockSafePadding !== false
      ? Math.round(height * 0.21)
      : Math.max(gap, Math.round(height * 0.055));
  const bottomPad =
    orientation === 'portrait' && opts.clockSafePadding !== false
      ? Math.round(height * 0.085)
      : Math.max(gap, Math.round(height * 0.055));

  const titleBandH = opts.hasTitle ? Math.round(Math.min(width, height) * (orientation === 'portrait' ? 0.075 : 0.07)) : 0;
  const gridTop = topClockPad + titleBandH;
  const gridW = Math.max(100, width - outerX * 2);
  const gridH = Math.max(100, height - gridTop - bottomPad);

  const cellW = (gridW - gap * (cols - 1)) / cols;
  const cellH = (gridH - gap * (rows - 1)) / rows;
  const cappedRadius = Math.min(radius, Math.floor(Math.min(cellW, cellH) * 0.35));

  const cells: VisionCellRect[] = [];
  let index = 0;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      cells.push({
        index: index++,
        row,
        col,
        x: outerX + col * (cellW + gap),
        y: gridTop + row * (cellH + gap),
        w: cellW,
        h: cellH,
        radius: cappedRadius,
      });
    }
  }

  const fontSize = Math.round(Math.min(width, height) * (orientation === 'portrait' ? 0.058 : 0.052));
  const titleY = opts.hasTitle ? topClockPad + titleBandH * 0.62 : topClockPad;

  return {
    width,
    height,
    cols,
    rows,
    cells,
    titleAnchor: {
      x: width / 2,
      y: titleY,
      fontSize,
      hasBanner: opts.hasTitle,
    },
  };
}

export function computeCoverCrop(imgW: number, imgH: number, cellW: number, cellH: number): { sx: number; sy: number; sw: number; sh: number } {
  const safeImgW = Math.max(1, imgW);
  const safeImgH = Math.max(1, imgH);
  const targetRatio = Math.max(0.01, cellW / Math.max(1, cellH));
  const imgRatio = safeImgW / safeImgH;

  if (imgRatio > targetRatio) {
    const sw = safeImgH * targetRatio;
    return { sx: (safeImgW - sw) / 2, sy: 0, sw, sh: safeImgH };
  }
  const sh = safeImgW / targetRatio;
  return { sx: 0, sy: (safeImgH - sh) / 2, sw: safeImgW, sh };
}
