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
export function computeCenterCoverCrop(srcW: number, srcH: number, dstW: number, dstH: number): CropRect {
  const safeSrcW = Math.max(1, srcW);
  const safeSrcH = Math.max(1, srcH);
  const safeDstW = Math.max(1, dstW);
  const safeDstH = Math.max(1, dstH);

  const srcRatio = safeSrcW / safeSrcH;
  const dstRatio = safeDstW / safeDstH;

  let sx = 0;
  let sy = 0;
  let sw = safeSrcW;
  let sh = safeSrcH;

  if (srcRatio > dstRatio) {
    sw = Math.round(safeSrcH * dstRatio);
    sx = Math.round((safeSrcW - sw) / 2);
  } else if (srcRatio < dstRatio) {
    sh = Math.round(safeSrcW / dstRatio);
    sy = Math.round((safeSrcH - sh) / 2);
  }

  return { sx, sy, sw, sh };
}
