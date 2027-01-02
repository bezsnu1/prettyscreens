export type PreviewMode = 'original' | 'desktop' | 'phone' | 'ipad' | 'ultrawide' | 'dual' | 'triple' | 'crop';
export type PreviewTabMode = 'original' | 'desktop' | 'phone' | 'dual' | 'triple' | 'ipad' | 'ultrawide';

export interface SizePreviewInput {
  value: string;
  targetW: number;
  targetH: number;
  sourceW: number;
  sourceH: number;
  label?: string;
}

export interface SizePreviewResult {
  mode: PreviewMode;
  activeTab: PreviewTabMode | null;
  aspectRatio: string | null;
  orientation: 'portrait' | 'landscape';
}

export interface CropRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

export interface DownloadScaleAssessment {
  /** Cover-crop scale factor applied to source pixels (> 1 when enlarging). */
  scale: number;
  /** Percentage enlargement above 100% (0 when not enlarging). */
  enlargePct: number;
  /** True when output exceeds native source dimensions by > 2% (matching browsedSizeOption tolerance). */
  enlarged: boolean;
  /** True when output exceeds native source dimensions by > 15% (noticeably softer). */
  soft: boolean;
  /** Compact option suffix for "More sizes" and primary download labels. */
  badge: 'softer' | 'enlarged' | null;
}

export interface DownloadHintInput {
  selectedValue: string;
  initialValue: string;
  initialReason: 'browsed' | 'phone-crop' | 'best-fit' | 'none';
  initialHint: string;
  isCrop: boolean;
  sourceW: number;
  sourceH: number;
  targetW: number;
  targetH: number;
}

/**
 * Computes the exact center-cover upscale factor when cropping `sourceW×sourceH` to `targetW×targetH`.
 */
export function assessDownloadScale(
  sourceW: number,
  sourceH: number,
  targetW: number,
  targetH: number,
): DownloadScaleAssessment {
  if (
    !Number.isFinite(sourceW) ||
    !Number.isFinite(sourceH) ||
    !Number.isFinite(targetW) ||
    !Number.isFinite(targetH) ||
    sourceW <= 0 ||
    sourceH <= 0 ||
    targetW <= 0 ||
    targetH <= 0
  ) {
    return { scale: 1, enlargePct: 0, enlarged: false, soft: false, badge: null };
  }
  const scale = Math.max(targetW / sourceW, targetH / sourceH);
  const enlarged = scale > 1.02;
  const soft = scale > 1.15;
  const enlargePct = enlarged ? Math.max(1, Math.round((scale - 1) * 100)) : 0;
  const badge = soft ? 'softer' : enlarged ? 'enlarged' : null;
  return { scale, enlargePct, enlarged, soft, badge };
}

function formatScaleFactor(scale: number): string {
  if (scale >= 1.995) {
    const rounded = Math.round(scale * 10) / 10;
    return rounded.toFixed(1);
  }
  const fixed = scale.toFixed(2);
  return fixed.endsWith('0') ? fixed.slice(0, -1) : fixed;
}

/**
 * Returns the live `#best-screen-hint` text for the currently selected download size.
 * Clears stale preselected hints when the visitor picks a different native size, and always
 * surfaces honest enlargement warnings whenever a client-side crop upscales the source file.
 */
export function resolveDownloadHint(input: DownloadHintInput): string {
  const assessment = input.isCrop
    ? assessDownloadScale(input.sourceW, input.sourceH, input.targetW, input.targetH)
    : { scale: 1, enlargePct: 0, enlarged: false, soft: false, badge: null };

  if (assessment.enlarged) {
    const factor = formatScaleFactor(assessment.scale);
    if (input.selectedValue === input.initialValue && input.initialReason === 'phone-crop') {
      return `Cut upright for your phone (enlarged ${factor}× from ${input.sourceW}×${input.sourceH}${assessment.soft ? ', may look softer' : ''}). The full wide picture is in More sizes.`;
    }
    if (assessment.soft) {
      return `Enlarged ${factor}× from ${input.sourceW}×${input.sourceH} — may look softer than a native ${input.targetW}×${input.targetH} file.`;
    }
    return `Enlarged ${factor}× from ${input.sourceW}×${input.sourceH} to fit ${input.targetW}×${input.targetH}.`;
  }

  if (input.selectedValue === input.initialValue && input.initialHint) {
    return input.initialHint;
  }

  return '';
}

/**
 * Maps a "More sizes" selection (`dl:*`, `crop:WxH`, or `crop:auto`) to the exact live preview
 * frame mode, active segmented tab, and CSS aspect-ratio override.
 */
export function resolveSizePreview(input: SizePreviewInput): SizePreviewResult {
  const w = Math.max(1, Math.round(input.targetW || 1));
  const h = Math.max(1, Math.round(input.targetH || 1));
  const sw = Math.max(1, Math.round(input.sourceW || w));
  const sh = Math.max(1, Math.round(input.sourceH || h));

  const ratio = w / h;
  const origRatio = sw / sh;
  const orientation: 'portrait' | 'landscape' = h > w ? 'portrait' : 'landscape';
  const ar = `${w} / ${h}`;
  const lbl = (input.label || '').toLowerCase();
  const sameRatio = Math.abs(ratio - origRatio) / Math.max(ratio, origRatio) <= 0.04;

  // 1. "Fit my screen exactly" (crop:auto)
  if (input.value === 'crop:auto') {
    if (orientation === 'portrait') {
      if (ratio >= 0.65) return { mode: 'ipad', activeTab: 'ipad', aspectRatio: ar, orientation };
      return { mode: 'phone', activeTab: 'phone', aspectRatio: ar, orientation };
    }
    if (ratio >= 4.4) return { mode: 'triple', activeTab: 'triple', aspectRatio: ar, orientation };
    if (ratio >= 3.0) return { mode: 'dual', activeTab: 'dual', aspectRatio: ar, orientation };
    return { mode: 'crop', activeTab: null, aspectRatio: ar, orientation };
  }

  // 2. Triple-monitor 48:9 formats (5760x1080, 7680x1440, 11520x2160)
  if (/\bthree monitors\b|\btriple\b/.test(lbl) || ratio >= 4.4) {
    return { mode: 'triple', activeTab: 'triple', aspectRatio: ar, orientation: 'landscape' };
  }

  // 3. Dual-monitor 32:9 formats (3840x1080, 5120x1440)
  if (/\btwo monitors\b|\bdual\b/.test(lbl) || ratio >= 3.0) {
    return { mode: 'dual', activeTab: 'dual', aspectRatio: ar, orientation: 'landscape' };
  }

  // 4. Ultrawide 21:9 formats (3440x1440, 2560x1080, 3840x1600)
  if (/\bultrawide\b/.test(lbl) || (input.value.startsWith('crop:') && ratio >= 2.1)) {
    return { mode: 'ultrawide', activeTab: 'ultrawide', aspectRatio: ar, orientation: 'landscape' };
  }

  // 4. iPad / tablet formats (e.g. 2048x2732 portrait)
  if (/\bipad\b|\btablet\b/.test(lbl) || (input.value.startsWith('crop:') && orientation === 'portrait' && ratio >= 0.65)) {
    return { mode: 'ipad', activeTab: 'ipad', aspectRatio: ar, orientation };
  }

  // 5. iPhone / Android phone crops (1290x2796, 1440x3200)
  if (/\biphone\b|\bandroid\b/.test(lbl) || (input.value.startsWith('crop:') && orientation === 'portrait')) {
    return { mode: 'phone', activeTab: 'phone', aspectRatio: ar, orientation: 'portrait' };
  }

  // 6. MacBook / 16:10 laptop crop (2880x1800)
  if (/\bmacbook\b|\blaptop\b/.test(lbl)) {
    return { mode: 'desktop', activeTab: 'desktop', aspectRatio: ar, orientation: 'landscape' };
  }

  // 7. Original download variants (`dl:*`) such as 4K / 2K / Full HD / Phone QHD+
  if (input.value.startsWith('dl:')) {
    if (sameRatio) {
      return { mode: 'original', activeTab: 'original', aspectRatio: null, orientation };
    }
    if (orientation === 'portrait' && ratio < 0.65) {
      return { mode: 'phone', activeTab: 'phone', aspectRatio: ar, orientation };
    }
    return { mode: 'crop', activeTab: null, aspectRatio: ar, orientation };
  }

  return { mode: 'crop', activeTab: null, aspectRatio: ar, orientation };
}

/**
 * Computes the centered cover source rectangle matching CSS `object-fit: cover; object-position: center`.
 */
export function computeCenterCoverCrop(srcW: number, srcH: number, dstW: number, dstH: number, posX = 50): CropRect {
  const safeSrcW = Number.isFinite(srcW) && srcW > 0 ? Math.max(1, Math.round(srcW)) : 1;
  const safeSrcH = Number.isFinite(srcH) && srcH > 0 ? Math.max(1, Math.round(srcH)) : 1;
  const safeDstW = Number.isFinite(dstW) && dstW > 0 ? Math.max(1, Math.round(dstW)) : 1;
  const safeDstH = Number.isFinite(dstH) && dstH > 0 ? Math.max(1, Math.round(dstH)) : 1;

  const srcRatio = safeSrcW / safeSrcH;
  const dstRatio = safeDstW / safeDstH;

  let sx = 0;
  let sy = 0;
  let sw = safeSrcW;
  let sh = safeSrcH;

  if (srcRatio > dstRatio) {
    sw = Math.max(1, Math.min(safeSrcW, Math.round(safeSrcH * dstRatio)));
    sx = Math.max(0, Math.min(safeSrcW - sw, Math.round(((safeSrcW - sw) * posX) / 100)));
  } else if (srcRatio < dstRatio) {
    sh = Math.max(1, Math.min(safeSrcH, Math.round(safeSrcW / dstRatio)));
    sy = Math.max(0, Math.min(safeSrcH - sh, Math.round((safeSrcH - sh) / 2)));
  }

  return { sx, sy, sw, sh };
}

/**
 * Real pixels of a screen. Galaxy Ultra and Pixel Pro phones report a ratio of 3.5 to 3.75, so a
 * limit of 3 would make them look smaller than they are and pick a file that is too small.
 */
export function screenPixels(cssW: number, cssH: number, dpr: number): { w: number; h: number } {
  const ratio = Math.min(dpr || 1, 4);
  return {
    w: Math.max(320, Math.round(cssW * ratio)),
    h: Math.max(320, Math.round(cssH * ratio)),
  };
}

/**
 * Android swaps the sides of the screen when the phone is turned, but its wallpaper stays upright.
 * Returns the upright sides for a phone, and leaves tablets and computers as they are.
 */
export function uprightPhoneScreen(cssW: number, cssH: number, touch: boolean): [number, number] {
  return touch && cssW > cssH && cssH < 600 ? [cssH, cssW] : [cssW, cssH];
}

/**
 * Whether a wide picture is tall enough for an upright phone crop. Sharpness is judged at a ratio of
 * 3 at most: past that the pixels are too small to see, so the densest phones keep the upright crop.
 */
export function isTallEnoughForPhoneCrop(tallestFile: number, screenCssH: number, dpr: number): boolean {
  return screenCssH * Math.min(dpr || 1, 3) <= tallestFile * 1.35;
}

/**
 * The file to offer as best for a screen. A file covers the screen when neither side has to grow
 * (2% is allowed, as in assessDownloadScale). Among those, one close to the shape of the screen
 * wins, then the smallest. When nothing covers the screen, the least enlarged file wins.
 */
export function bestFileForScreen<T extends { width: number; height: number }>(
  files: readonly T[],
  screenW: number,
  screenH: number,
): T | undefined {
  const rank = (f: T) => {
    const scale = Math.max(screenW / f.width, screenH / f.height);
    const area = f.width * f.height;
    const shown = (screenW * screenH) / (scale * scale * area);
    return [scale > 1.02 ? Math.round(scale * 100) : 0, shown >= 0.85 ? 0 : 1, area];
  };
  return files
    .map((file) => ({ file, rank: rank(file) }))
    .sort((a, b) => a.rank[0] - b.rank[0] || a.rank[1] - b.rank[1] || a.rank[2] - b.rank[2])[0]?.file;
}
