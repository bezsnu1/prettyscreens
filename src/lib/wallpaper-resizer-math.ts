import { LOCK_SCREEN_PRESETS } from './lock-screen-math.ts';
import {
  analyzeScreenMetrics,
  formatAspectRatio,
  SPLITTER_PRESETS,
  type ScreenInput,
} from './tools-math.ts';
import {
  MAX_IMAGE_EDGE_PX,
  MAX_LOCAL_IMAGE_BYTES,
  validateDecodedImageDimensions,
  validateLocalImageFile,
  type FileLike,
} from './tool-hardening.ts';

export const RESIZER_MAX_SOURCE_EDGE = MAX_IMAGE_EDGE_PX; // 16,384 px
export const RESIZER_MAX_SOURCE_PIXELS = 50_000_000; // 50 MP (covers 8064x6048)
export const RESIZER_MAX_SOURCE_BYTES = MAX_LOCAL_IMAGE_BYTES; // 25 MiB
export const RESIZER_MIN_CUSTOM_DIM = 320;
export const RESIZER_MAX_CUSTOM_DIM = 8192;
export const RESIZER_MAX_OUTPUT_PIXELS = 12_000_000; // 12 MP inclusive
export const RESIZER_MAX_PREVIEW_EDGE = 1280;
export const RESIZER_MAX_PREVIEW_PIXELS = 1_000_000; // 1 MP
export const RESIZER_MAX_EXPORT_BUFFER_BYTES = 128 * 1024 * 1024; // 128 MiB
export const RESIZER_MAX_ZIP_COMBINED_BYTES = 32 * 1024 * 1024; // 32 MiB
export const RESIZER_FALLBACK_NO_RESIZE_MAX_PIXELS = 12_000_000; // 12 MP when createImageBitmap resize unavailable

export type ResizerFillMode = 'edge-gradient' | 'blur-backdrop' | 'solid-color' | 'gallery-frame';
export type ResizerGuideMode = 'off' | 'lock' | 'home' | 'desktop';
export type ResizerFrameOpening = 'auto' | '1:1' | '4:5' | '3:2' | '16:9';
export type ResizerMatColor = '#F7F6F2' | '#171717';
export type ResizerFormat = 'png' | 'jpg';

export interface ResizerPreset {
  id: string;
  label: string;
  width: number;
  height: number;
  group: 'phone' | 'tablet' | 'desktop';
}

export interface ResizerPresetGroup {
  id: 'phone' | 'tablet' | 'desktop';
  label: string;
  presets: readonly ResizerPreset[];
}

// Reuse desktop dimension pairs from tools-math.ts where present, without copying multi-monitor layouts.
const findSplitterSingleDim = (presetId: string, fallbackW: number, fallbackH: number): [number, number] => {
  const m = SPLITTER_PRESETS.find((p) => p.id === presetId)?.monitors[0];
  return m ? [m.width, m.height] : [fallbackW, fallbackH];
};

const [FHD_W, FHD_H] = findSplitterSingleDim('dual-1080p', 1920, 1080);
const [UHD_W, UHD_H] = findSplitterSingleDim('dual-4k', 3840, 2160);

export const RESIZER_PRESET_GROUPS: readonly ResizerPresetGroup[] = [
  {
    id: 'phone',
    label: 'Phone',
    presets: [
      ...LOCK_SCREEN_PRESETS.map((p) => ({
        id: p.id,
        label: `${p.label} (${p.width}×${p.height})`,
        width: p.width,
        height: p.height,
        group: 'phone' as const,
      })),
      {
        id: 'phone-1080x1920',
        label: 'Phone (1080×1920)',
        width: 1080,
        height: 1920,
        group: 'phone',
      },
    ],
  },
  {
    id: 'tablet',
    label: 'Tablet / handheld',
    presets: [
      {
        id: 'ipad-pro-12-9',
        label: 'iPad Pro 12.9-inch (2048×2732)',
        width: 2048,
        height: 2732,
        group: 'tablet',
      },
      {
        id: 'steam-deck',
        label: 'Steam Deck (1280×800)',
        width: 1280,
        height: 800,
        group: 'tablet',
      },
    ],
  },
  {
    id: 'desktop',
    label: 'Desktop',
    presets: [
      {
        id: 'desktop-fhd',
        label: `Full HD (${FHD_W}×${FHD_H})`,
        width: FHD_W,
        height: FHD_H,
        group: 'desktop',
      },
      {
        id: 'desktop-4k',
        label: `4K UHD (16:9) (${UHD_W}×${UHD_H})`,
        width: UHD_W,
        height: UHD_H,
        group: 'desktop',
      },
      {
        id: 'desktop-ultrawide',
        label: 'Ultrawide (21:9 class) (3440×1440)',
        width: 3440,
        height: 1440,
        group: 'desktop',
      },
      {
        id: 'desktop-super-ultrawide',
        label: 'Super ultrawide (32:9) (5120×1440)',
        width: 5120,
        height: 1440,
        group: 'desktop',
      },
    ],
  },
];

export const ALL_RESIZER_PRESETS: readonly ResizerPreset[] = RESIZER_PRESET_GROUPS.flatMap((g) => g.presets);

export function findResizerPreset(id: string): ResizerPreset | undefined {
  return ALL_RESIZER_PRESETS.find((p) => p.id === id);
}

export interface CustomDimsValidation {
  ok: boolean;
  width?: number;
  height?: number;
  error?: string;
}

export function validateCustomDimensions(rawWidth: unknown, rawHeight: unknown): CustomDimsValidation {
  const wStr = String(rawWidth ?? '').trim();
  const hStr = String(rawHeight ?? '').trim();
  if (!/^\d+$/.test(wStr) || !/^\d+$/.test(hStr)) {
    return { ok: false, error: 'Enter whole numbers from 320 to 8,192 pixels.' };
  }
  const width = Number(wStr);
  const height = Number(hStr);
  if (
    !Number.isSafeInteger(width) ||
    !Number.isSafeInteger(height) ||
    width < RESIZER_MIN_CUSTOM_DIM ||
    width > RESIZER_MAX_CUSTOM_DIM ||
    height < RESIZER_MIN_CUSTOM_DIM ||
    height > RESIZER_MAX_CUSTOM_DIM
  ) {
    return { ok: false, error: 'Enter whole numbers from 320 to 8,192 pixels.' };
  }
  if (width * height > RESIZER_MAX_OUTPUT_PIXELS) {
    return {
      ok: false,
      error: 'Keep the output at or below 12 megapixels. Reduce the width or height.',
    };
  }
  return { ok: true, width, height };
}

export interface DetectedScreenResult {
  detected: boolean;
  presetId: string;
  width: number;
  height: number;
  note: string;
  aspectRatio: string;
}

export function resolveDetectedScreen(input: Partial<ScreenInput> | null | undefined): DetectedScreenResult {
  const sw = Number(input?.screenWidth);
  const sh = Number(input?.screenHeight);
  const vw = Number(input?.viewportWidth);
  const vh = Number(input?.viewportHeight);
  const dpr = Number(input?.dpr);

  const fallbackPortrait = Number.isFinite(vh) && Number.isFinite(vw) && vh > vw;
  const fallbackPresetId = fallbackPortrait ? 'phone-1080x1920' : 'desktop-fhd';
  const fallbackW = fallbackPortrait ? 1080 : 1920;
  const fallbackH = fallbackPortrait ? 1920 : 1080;

  if (
    !Number.isFinite(sw) ||
    !Number.isFinite(sh) ||
    sw < 200 ||
    sh < 200 ||
    !Number.isFinite(dpr) ||
    dpr <= 0 ||
    dpr > 6
  ) {
    return {
      detected: false,
      presetId: fallbackPresetId,
      width: fallbackW,
      height: fallbackH,
      note: 'Screen size unavailable. Choose a size below.',
      aspectRatio: formatAspectRatio(fallbackW, fallbackH),
    };
  }

  const metrics = analyzeScreenMetrics({
    screenWidth: sw,
    screenHeight: sh,
    viewportWidth: Number.isFinite(vw) && vw > 0 ? vw : sw,
    viewportHeight: Number.isFinite(vh) && vh > 0 ? vh : sh,
    dpr,
  });

  const valid = validateCustomDimensions(metrics.physicalW, metrics.physicalH);
  if (!valid.ok || !valid.width || !valid.height) {
    return {
      detected: false,
      presetId: fallbackPresetId,
      width: fallbackW,
      height: fallbackH,
      note: 'Screen size unavailable. Choose a size below.',
      aspectRatio: formatAspectRatio(fallbackW, fallbackH),
    };
  }

  return {
    detected: true,
    presetId: 'detected',
    width: valid.width,
    height: valid.height,
    note: 'Estimated from your browser. Check your display settings if you use zoom or scaling.',
    aspectRatio: formatAspectRatio(valid.width, valid.height),
  };
}

export interface ResizerRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ResizerLayoutInput {
  sourceW: number;
  sourceH: number;
  targetW: number;
  targetH: number;
  scalePct?: number;
  posXPct?: number;
  posYPct?: number;
  fillMode?: ResizerFillMode;
  frameMarginPct?: number;
  frameOpening?: ResizerFrameOpening;
}

export interface ResizerLayoutSuccess {
  ok: true;
  targetW: number;
  targetH: number;
  shortSide: number;
  marginPx: number;
  available: ResizerRect;
  frame: ResizerRect;
  dx: number;
  dy: number;
  scalePct: number;
  posXPct: number;
  posYPct: number;
  hasHorizontalSlack: boolean;
  hasVerticalSlack: boolean;
  hasAnyGap: boolean;
}

export interface ResizerLayoutError {
  ok: false;
  error: string;
}

export type ResizerLayoutResult = ResizerLayoutSuccess | ResizerLayoutError;

export const clampScalePct = (n: number | undefined): number => {
  if (n === undefined || !Number.isFinite(n)) return 100;
  return Math.max(50, Math.min(100, Math.round(n)));
};

export const clampPosPct = (n: number | undefined): number => {
  if (n === undefined || !Number.isFinite(n)) return 50;
  return Math.max(0, Math.min(100, Math.round(n)));
};

export const clampFrameMarginPct = (n: number | undefined): number => {
  if (n === undefined || !Number.isFinite(n)) return 6;
  return Math.max(2, Math.min(20, Math.round(n)));
};

export const clampBlurPct = (n: number | undefined): number => {
  if (n === undefined || !Number.isFinite(n)) return 3;
  return Math.max(0, Math.min(8, Math.round(n * 2) / 2));
};

export const clampDimPct = (n: number | undefined): number => {
  if (n === undefined || !Number.isFinite(n)) return 25;
  return Math.max(0, Math.min(70, Math.round(n / 5) * 5));
};

const OPENING_RATIOS: Readonly<Record<Exclude<ResizerFrameOpening, 'auto'>, number>> = {
  '1:1': 1,
  '4:5': 4 / 5,
  '3:2': 3 / 2,
  '16:9': 16 / 9,
};

/**
 * Pure contain-fit frame invariant. Rounds in export pixel space so preview and export match exactly.
 * Never crops or distorts the source image.
 */
export function computeResizerLayout(input: ResizerLayoutInput): ResizerLayoutResult {
  const w = Number(input.sourceW);
  const h = Number(input.sourceH);
  const W = Math.round(Number(input.targetW));
  const H = Math.round(Number(input.targetH));

  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0 || !Number.isFinite(W) || !Number.isFinite(H) || W <= 0 || H <= 0) {
    return {
      ok: false,
      error: 'This photo is too narrow for this layout. Increase Photo size or change the screen dimensions.',
    };
  }

  const scalePct = clampScalePct(input.scalePct);
  const posXPct = clampPosPct(input.posXPct);
  const posYPct = clampPosPct(input.posYPct);
  const fillMode = input.fillMode ?? 'edge-gradient';
  const S = Math.min(W, H);
  const marginPx = fillMode === 'gallery-frame' ? Math.round((S * clampFrameMarginPct(input.frameMarginPct)) / 100) : 0;

  let ax = marginPx;
  let ay = marginPx;
  let aw = Math.max(1, W - 2 * marginPx);
  let ah = Math.max(1, H - 2 * marginPx);

  if (fillMode === 'gallery-frame' && input.frameOpening && input.frameOpening !== 'auto') {
    const targetRatio = OPENING_RATIOS[input.frameOpening];
    if (targetRatio) {
      let ow: number;
      let oh: number;
      if (aw / ah > targetRatio) {
        oh = ah;
        ow = Math.min(aw, Math.max(1, Math.round(oh * targetRatio)));
      } else {
        ow = aw;
        oh = Math.min(ah, Math.max(1, Math.round(ow / targetRatio)));
      }
      ax += Math.round((aw - ow) / 2);
      ay += Math.round((ah - oh) / 2);
      aw = ow;
      ah = oh;
    }
  }

  const s = Math.min(aw / w, ah / h) * (scalePct / 100);
  const rawFw = w * s;
  const rawFh = h * s;
  if (rawFw < 1 || rawFh < 1) {
    return {
      ok: false,
      error: 'This photo is too narrow for this layout. Increase Photo size or change the screen dimensions.',
    };
  }

  const Fw = Math.min(aw, Math.max(1, Math.round(rawFw)));
  const Fh = Math.min(ah, Math.max(1, Math.round(rawFh)));
  const dx = Math.max(0, aw - Fw);
  const dy = Math.max(0, ah - Fh);
  const X = ax + Math.round((dx * posXPct) / 100);
  const Y = ay + Math.round((dy * posYPct) / 100);

  return {
    ok: true,
    targetW: W,
    targetH: H,
    shortSide: S,
    marginPx,
    available: { x: ax, y: ay, w: aw, h: ah },
    frame: { x: X, y: Y, w: Fw, h: Fh },
    dx,
    dy,
    scalePct,
    posXPct,
    posYPct,
    hasHorizontalSlack: dx > 0,
    hasVerticalSlack: dy > 0,
    hasAnyGap: W - Fw > 0 || H - Fh > 0,
  };
}

export interface MoveBelowClockResult {
  ok: boolean;
  changed: boolean;
  scalePct: number;
  posYPct: number;
  clockBottomY: number;
  layout?: ResizerLayoutSuccess;
  error?: string;
}

/**
 * Computes the minimal adjustment (first increasing vertical position y, then reducing scale down to 50%)
 * so that frame.y >= ceil(0.30 * H) while remaining within target bounds.
 */
export function computeMoveBelowClock(input: ResizerLayoutInput): MoveBelowClockResult {
  const H = Math.round(Number(input.targetH));
  const clockBottomY = Math.ceil(0.3 * H);
  const curScale = clampScalePct(input.scalePct);
  const curY = clampPosPct(input.posYPct);

  const initial = computeResizerLayout({ ...input, scalePct: curScale, posYPct: curY });
  if (!initial.ok) {
    return {
      ok: false,
      changed: false,
      scalePct: curScale,
      posYPct: curY,
      clockBottomY,
      error: 'There isn’t enough room below the clock. Try a taller screen or a smaller frame margin.',
    };
  }

  if (initial.frame.y >= clockBottomY) {
    return {
      ok: true,
      changed: false,
      scalePct: curScale,
      posYPct: curY,
      clockBottomY,
      layout: initial,
    };
  }

  for (let candScale = curScale; candScale >= 50; candScale--) {
    const base = computeResizerLayout({ ...input, scalePct: candScale, posYPct: 100 });
    if (!base.ok) continue;
    if (base.frame.y < clockBottomY) continue;
    // Find smallest integer y in [0..100] achieving frame.y >= clockBottomY
    for (let y = 0; y <= 100; y++) {
      const check = computeResizerLayout({ ...input, scalePct: candScale, posYPct: y });
      if (check.ok && check.frame.y >= clockBottomY && check.frame.y + check.frame.h <= H) {
        return {
          ok: true,
          changed: true,
          scalePct: candScale,
          posYPct: y,
          clockBottomY,
          layout: check,
        };
      }
    }
  }

  return {
    ok: false,
    changed: false,
    scalePct: curScale,
    posYPct: curY,
    clockBottomY,
    error: 'There isn’t enough room below the clock. Try a taller screen or a smaller frame margin.',
  };
}

export interface ResizerSharpnessResult {
  level: 'ok' | 'soft' | 'severe';
  ratio: number;
  message: string;
  linkHref: '/phone/' | '/4k/' | null;
  linkLabel: 'Browse phone wallpapers' | 'Browse 4K wallpapers' | null;
}

/**
 * Honest enlargement notice against actual photo rect F (never against fill bands or thumbnails).
 * Uses exact integer cross-multiplication 5w < 3Fw || 5h < 3Fh for the 60% threshold.
 */
export function assessResizerSharpness(
  sourceW: number,
  sourceH: number,
  frameW: number,
  frameH: number,
  targetW: number,
  targetH: number,
): ResizerSharpnessResult {
  const w = Math.max(1, Math.round(sourceW));
  const h = Math.max(1, Math.round(sourceH));
  const Fw = Math.max(1, Math.round(frameW));
  const Fh = Math.max(1, Math.round(frameH));
  const ratio = Math.min(w / Fw, h / Fh);

  if (w >= Fw && h >= Fh) {
    return {
      level: 'ok',
      ratio,
      message: 'No enlargement needed.',
      linkHref: null,
      linkLabel: null,
    };
  }

  const isSevere = 5 * w < 3 * Fw || 5 * h < 3 * Fh;
  if (!isSevere) {
    return {
      level: 'soft',
      ratio,
      message: `Your photo will be enlarged from ${w} × ${h} to ${Fw} × ${Fh} px. It may look softer.`,
      linkHref: null,
      linkLabel: null,
    };
  }

  const isPortraitTarget = targetH > targetW;
  return {
    level: 'severe',
    ratio,
    message: `This photo is small for your layout. Enlarging it from ${w} × ${h} to ${Fw} × ${Fh} px won’t add detail. Reduce Photo size or choose a larger image.`,
    linkHref: isPortraitTarget ? '/phone/' : '/4k/',
    linkLabel: isPortraitTarget ? 'Browse phone wallpapers' : 'Browse 4K wallpapers',
  };
}

export interface PreviewDimResult {
  width: number;
  height: number;
}

/**
 * Computes bounded working/preview dimensions: longer side <= maxEdge, total pixels <= maxPixels, floored.
 */
export function computeBoundedDimensions(
  w: number,
  h: number,
  maxEdge = RESIZER_MAX_PREVIEW_EDGE,
  maxPixels = RESIZER_MAX_PREVIEW_PIXELS,
): PreviewDimResult {
  const sw = Math.max(1, Math.round(w));
  const sh = Math.max(1, Math.round(h));
  let scale = 1;
  const longSide = Math.max(sw, sh);
  if (longSide > maxEdge) scale = Math.min(scale, maxEdge / longSide);
  const pixels = sw * sh;
  if (pixels > maxPixels) scale = Math.min(scale, Math.sqrt(maxPixels / pixels));
  return {
    width: Math.max(1, Math.floor(sw * scale)),
    height: Math.max(1, Math.floor(sh * scale)),
  };
}

/**
 * Computes the largest source decode dimensions needed for export frame F without ever upscaling the source.
 */
export function computeExportDecodeDimensions(
  sourceW: number,
  sourceH: number,
  frameW: number,
  frameH: number,
): PreviewDimResult {
  const sw = Math.max(1, Math.round(sourceW));
  const sh = Math.max(1, Math.round(sourceH));
  const fw = Math.max(1, Math.round(frameW));
  const fh = Math.max(1, Math.round(frameH));
  if (sw <= fw && sh <= fh) {
    return { width: sw, height: sh };
  }
  const scale = Math.min(1, fw / sw, fh / sh);
  return {
    width: Math.max(1, Math.min(sw, Math.ceil(sw * scale))),
    height: Math.max(1, Math.min(sh, Math.ceil(sh * scale))),
  };
}

export interface MemoryBudgetAssessment {
  ok: boolean;
  estimatedBytes: number;
  limitBytes: number;
}

export function estimateExportMemoryBytes(opts: {
  previewW: number;
  previewH: number;
  sourceThumbW: number;
  sourceThumbH: number;
  scratchW: number;
  scratchH: number;
  exportSourceW: number;
  exportSourceH: number;
  targetW: number;
  targetH: number;
}): MemoryBudgetAssessment {
  const rgba = (w: number, h: number) => Math.max(0, Math.round(w)) * Math.max(0, Math.round(h)) * 4;
  const estimatedBytes =
    rgba(opts.previewW, opts.previewH) +
    rgba(opts.sourceThumbW, opts.sourceThumbH) +
    rgba(opts.scratchW, opts.scratchH) +
    rgba(opts.exportSourceW, opts.exportSourceH) +
    rgba(opts.targetW, opts.targetH);
  return {
    ok: estimatedBytes <= RESIZER_MAX_EXPORT_BUFFER_BYTES,
    estimatedBytes,
    limitBytes: RESIZER_MAX_EXPORT_BUFFER_BYTES,
  };
}

export function checkZipCompressedBudget(lockBytes: number, homeBytes: number): MemoryBudgetAssessment {
  const combined = Math.max(0, lockBytes) + Math.max(0, homeBytes);
  const reserved = combined * 3;
  const ok = combined <= RESIZER_MAX_ZIP_COMBINED_BYTES && reserved <= RESIZER_MAX_EXPORT_BUFFER_BYTES;
  return {
    ok,
    estimatedBytes: reserved,
    limitBytes: RESIZER_MAX_EXPORT_BUFFER_BYTES,
  };
}

export type DetectedImageKind = 'jpeg' | 'png' | 'webp';

export interface ImageHeaderSuccess {
  ok: true;
  kind: DetectedImageKind;
  mime: 'image/jpeg' | 'image/png' | 'image/webp';
  rawWidth: number;
  rawHeight: number;
  orientedWidth: number;
  orientedHeight: number;
  orientation: number;
}

export interface ImageHeaderFailure {
  ok: false;
  code: 'format' | 'animated' | 'too_large' | 'dimensions' | 'corrupt';
  error: string;
}

export type ImageHeaderResult = ImageHeaderSuccess | ImageHeaderFailure;

const FORMAT_ERROR = 'Choose a still JPG, PNG, or WebP image. For HEIC, export a JPG first.';
const SIZE_ERROR = 'This file is over 25 MiB. Choose a smaller file.';
const DIMS_ERROR = 'Choose a photo up to 50 megapixels and 16,384 pixels per side.';
const CORRUPT_ERROR = 'We couldn’t read this photo. Try saving a new copy as JPG or PNG.';

const ALLOWED_RESIZER_MIMES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const ALLOWED_RESIZER_EXT = /\.(jpe?g|png|webp)$/i;

/**
 * First-stage file metadata check using shared validateLocalImageFile plus MVP still JPG/PNG/WebP guard.
 */
export function validateResizerFileMeta(file: FileLike | null | undefined): { ok: true } | { ok: false; code: 'format' | 'too_large' | 'corrupt'; error: string } {
  if (!file) return { ok: false, code: 'corrupt', error: CORRUPT_ERROR };
  if (Number.isFinite(file.size) && file.size > RESIZER_MAX_SOURCE_BYTES) {
    return { ok: false, code: 'too_large', error: SIZE_ERROR };
  }
  const shared = validateLocalImageFile(file, RESIZER_MAX_SOURCE_BYTES);
  if (!shared.ok) {
    if (shared.code === 'too_large') return { ok: false, code: 'too_large', error: SIZE_ERROR };
    if (shared.code === 'empty' || shared.code === 'missing') return { ok: false, code: 'corrupt', error: CORRUPT_ERROR };
    return { ok: false, code: 'format', error: FORMAT_ERROR };
  }
  const mime = String(file.type || '').trim().toLowerCase();
  const name = String(file.name || '').trim();
  if (mime && !ALLOWED_RESIZER_MIMES.has(mime)) {
    return { ok: false, code: 'format', error: FORMAT_ERROR };
  }
  if (!mime && name && !ALLOWED_RESIZER_EXT.test(name)) {
    return { ok: false, code: 'format', error: FORMAT_ERROR };
  }
  return { ok: true };
}

function readU16BE(b: Uint8Array, o: number): number {
  return (b[o] << 8) | b[o + 1];
}

function readU16LE(b: Uint8Array, o: number): number {
  return b[o] | (b[o + 1] << 8);
}

function readU32BE(b: Uint8Array, o: number): number {
  return ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
}

function readU32LE(b: Uint8Array, o: number): number {
  return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
}

function readAscii(b: Uint8Array, o: number, len: number): string {
  let out = '';
  for (let i = 0; i < len && o + i < b.length; i++) out += String.fromCharCode(b[o + i]);
  return out;
}

function parseTiffOrientation(bytes: Uint8Array, tiffStart: number, limitEnd: number): number {
  if (tiffStart + 8 > limitEnd) return 1;
  const endian = readAscii(bytes, tiffStart, 2);
  const le = endian === 'II';
  if (!le && endian !== 'MM') return 1;
  const u16 = (pos: number) => (le ? readU16LE(bytes, pos) : readU16BE(bytes, pos));
  const u32 = (pos: number) => (le ? readU32LE(bytes, pos) : readU32BE(bytes, pos));
  if (u16(tiffStart + 2) !== 42) return 1;
  const ifd0Off = u32(tiffStart + 4);
  const ifd0 = tiffStart + ifd0Off;
  if (ifd0 + 2 > limitEnd) return 1;
  const count = u16(ifd0);
  for (let i = 0; i < count; i++) {
    const entry = ifd0 + 2 + i * 12;
    if (entry + 12 > limitEnd) break;
    const tag = u16(entry);
    if (tag === 0x0112) {
      const val = u16(entry + 8);
      return val >= 1 && val <= 8 ? val : 1;
    }
  }
  return 1;
}

function parseJpegHeader(bytes: Uint8Array): { width: number; height: number; orientation: number } | null {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  let offset = 2;
  let orientation = 1;
  let width = 0;
  let height = 0;
  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset++;
      continue;
    }
    while (offset < bytes.length && bytes[offset] === 0xff) offset++;
    if (offset >= bytes.length) break;
    const marker = bytes[offset++];
    if (marker === 0xd9 || marker === 0xda) break; // EOI or SOS
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (offset + 2 > bytes.length) break;
    const segLen = readU16BE(bytes, offset);
    if (segLen < 2 || offset + segLen > bytes.length) break;

    if (marker === 0xe1 && segLen >= 16 && readAscii(bytes, offset + 2, 6) === 'Exif\0\0') {
      orientation = parseTiffOrientation(bytes, offset + 8, offset + segLen);
    } else if (
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb) ||
      (marker >= 0xcd && marker <= 0xcf)
    ) {
      if (segLen >= 7) {
        height = readU16BE(bytes, offset + 3);
        width = readU16BE(bytes, offset + 5);
        if (width > 0 && height > 0) break;
      }
    }
    offset += segLen;
  }
  if (width <= 0 || height <= 0) return null;
  return { width, height, orientation };
}

function parsePngHeader(bytes: Uint8Array): { width: number; height: number; orientation: number; animated: boolean } | null {
  if (
    bytes.length < 24 ||
    bytes[0] !== 0x89 ||
    bytes[1] !== 0x50 ||
    bytes[2] !== 0x4e ||
    bytes[3] !== 0x47 ||
    bytes[4] !== 0x0d ||
    bytes[5] !== 0x0a ||
    bytes[6] !== 0x1a ||
    bytes[7] !== 0x0a
  ) {
    return null;
  }
  if (readAscii(bytes, 12, 4) !== 'IHDR') return null;
  const width = readU32BE(bytes, 16);
  const height = readU32BE(bytes, 20);
  if (width <= 0 || height <= 0) return null;

  let offset = 8;
  let animated = false;
  let orientation = 1;
  while (offset + 12 <= bytes.length) {
    const chunkLen = readU32BE(bytes, offset);
    const type = readAscii(bytes, offset + 4, 4);
    const dataStart = offset + 8;
    const dataEnd = dataStart + chunkLen;
    if (type === 'acTL') {
      animated = true;
      break;
    }
    if (type === 'eXIf' && dataEnd <= bytes.length) {
      orientation = parseTiffOrientation(bytes, dataStart, dataEnd);
    }
    if (type === 'IDAT' || type === 'IEND') break;
    if (chunkLen > bytes.length || dataEnd + 4 > bytes.length) break;
    offset = dataEnd + 4;
  }
  return { width, height, orientation, animated };
}

function parseWebpHeader(bytes: Uint8Array): { width: number; height: number; orientation: number; animated: boolean } | null {
  if (bytes.length < 30 || readAscii(bytes, 0, 4) !== 'RIFF' || readAscii(bytes, 8, 4) !== 'WEBP') {
    return null;
  }
  let offset = 12;
  let width = 0;
  let height = 0;
  let animated = false;
  let orientation = 1;

  while (offset + 8 <= bytes.length) {
    const fourcc = readAscii(bytes, offset, 4);
    const chunkSize = readU32LE(bytes, offset + 4);
    const dataStart = offset + 8;
    const paddedSize = chunkSize + (chunkSize & 1);

    if (fourcc === 'VP8X' && dataStart + 10 <= bytes.length) {
      const flags = bytes[dataStart];
      if ((flags & 0x02) !== 0) animated = true;
      width = 1 + (bytes[dataStart + 4] | (bytes[dataStart + 5] << 8) | (bytes[dataStart + 6] << 16));
      height = 1 + (bytes[dataStart + 7] | (bytes[dataStart + 8] << 8) | (bytes[dataStart + 9] << 16));
    } else if (fourcc === 'ANIM') {
      animated = true;
    } else if (fourcc === 'EXIF' && dataStart + chunkSize <= bytes.length) {
      const exifStart = readAscii(bytes, dataStart, 6) === 'Exif\0\0' ? dataStart + 6 : dataStart;
      orientation = parseTiffOrientation(bytes, exifStart, dataStart + chunkSize);
    } else if (fourcc === 'VP8 ' && !width && dataStart + 10 <= bytes.length) {
      if (bytes[dataStart + 3] === 0x9d && bytes[dataStart + 4] === 0x01 && bytes[dataStart + 5] === 0x2a) {
        width = readU16LE(bytes, dataStart + 6) & 0x3fff;
        height = readU16LE(bytes, dataStart + 8) & 0x3fff;
      }
    } else if (fourcc === 'VP8L' && !width && dataStart + 5 <= bytes.length) {
      if (bytes[dataStart] === 0x2f) {
        const bits = readU32LE(bytes, dataStart + 1);
        width = (bits & 0x3fff) + 1;
        height = ((bits >>> 14) & 0x3fff) + 1;
      }
    }

    if (animated) break;
    if (paddedSize <= 0 || dataStart + paddedSize > bytes.length) break;
    offset = dataStart + paddedSize;
  }

  if (animated) return { width: width || 1, height: height || 1, orientation, animated: true };
  if (width <= 0 || height <= 0) return null;
  return { width, height, orientation, animated: false };
}

/**
 * Inspects image magic bytes, rejects SVG/GIF/HEIC/AVIF/APNG/animated WebP and mismatched MIME types,
 * validates dimensions against shared + PS-16 50 MP limits, and computes EXIF-oriented dimensions.
 */
export function inspectImageHeader(bytes: Uint8Array, declaredMime = ''): ImageHeaderResult {
  if (!bytes || bytes.length < 12) {
    return { ok: false, code: 'corrupt', error: CORRUPT_ERROR };
  }

  const headText = readAscii(bytes, 0, Math.min(256, bytes.length)).trimStart().toLowerCase();
  if (headText.startsWith('<svg') || (headText.startsWith('<?xml') && headText.includes('<svg'))) {
    return { ok: false, code: 'format', error: FORMAT_ERROR };
  }
  const sig4 = readAscii(bytes, 0, 4);
  if (sig4 === 'GIF8') {
    return { ok: false, code: 'format', error: FORMAT_ERROR };
  }
  if (bytes.length >= 12 && readAscii(bytes, 4, 4) === 'ftyp') {
    // HEIC, HEIF, AVIF, MP4, etc.
    return { ok: false, code: 'format', error: FORMAT_ERROR };
  }

  const normMime = declaredMime.trim().toLowerCase();
  let kind: DetectedImageKind | null = null;
  let mime: 'image/jpeg' | 'image/png' | 'image/webp' | null = null;
  let rawWidth = 0;
  let rawHeight = 0;
  let orientation = 1;

  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    kind = 'jpeg';
    mime = 'image/jpeg';
    if (normMime && normMime !== 'image/jpeg' && normMime !== 'image/jpg') {
      return { ok: false, code: 'format', error: FORMAT_ERROR };
    }
    const parsed = parseJpegHeader(bytes);
    if (!parsed) return { ok: false, code: 'corrupt', error: CORRUPT_ERROR };
    rawWidth = parsed.width;
    rawHeight = parsed.height;
    orientation = parsed.orientation;
  } else if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    kind = 'png';
    mime = 'image/png';
    if (normMime && normMime !== 'image/png') {
      return { ok: false, code: 'format', error: FORMAT_ERROR };
    }
    const parsed = parsePngHeader(bytes);
    if (!parsed) return { ok: false, code: 'corrupt', error: CORRUPT_ERROR };
    if (parsed.animated) return { ok: false, code: 'animated', error: FORMAT_ERROR };
    rawWidth = parsed.width;
    rawHeight = parsed.height;
    orientation = parsed.orientation;
  } else if (sig4 === 'RIFF' && readAscii(bytes, 8, 4) === 'WEBP') {
    kind = 'webp';
    mime = 'image/webp';
    if (normMime && normMime !== 'image/webp') {
      return { ok: false, code: 'format', error: FORMAT_ERROR };
    }
    const parsed = parseWebpHeader(bytes);
    if (!parsed) return { ok: false, code: 'corrupt', error: CORRUPT_ERROR };
    if (parsed.animated) return { ok: false, code: 'animated', error: FORMAT_ERROR };
    rawWidth = parsed.width;
    rawHeight = parsed.height;
    orientation = parsed.orientation;
  } else {
    return { ok: false, code: 'format', error: FORMAT_ERROR };
  }

  const swap = orientation >= 5 && orientation <= 8;
  const orientedWidth = swap ? rawHeight : rawWidth;
  const orientedHeight = swap ? rawWidth : rawHeight;

  const sharedDims = validateDecodedImageDimensions(orientedWidth, orientedHeight);
  if (!sharedDims.ok) {
    return { ok: false, code: 'dimensions', error: DIMS_ERROR };
  }
  const resizerDims = validateDecodedImageDimensions(
    orientedWidth,
    orientedHeight,
    RESIZER_MAX_SOURCE_EDGE,
    RESIZER_MAX_SOURCE_PIXELS,
  );
  if (!resizerDims.ok) {
    return { ok: false, code: 'dimensions', error: DIMS_ERROR };
  }

  return {
    ok: true,
    kind,
    mime,
    rawWidth,
    rawHeight,
    orientedWidth,
    orientedHeight,
    orientation,
  };
}

/** Enough for the header of almost every photo, so most files are never read twice. */
export const RESIZER_HEADER_SLICE_BYTES = 262_144;

/**
 * Inspects the start of a file, without decoding it. A JPG can carry more than 256 KB of valid metadata
 * (Photoshop blocks, color profiles) before its dimensions, so an unreadable start is checked once more
 * against the whole file, never past the 25 MiB source limit. Every other rejection is final.
 */
export async function inspectImageBlobHeader(blob: Blob, declaredMime = blob.type): Promise<ImageHeaderResult> {
  const readStart = async (limit: number) =>
    inspectImageHeader(new Uint8Array(await blob.slice(0, Math.min(blob.size, limit)).arrayBuffer()), declaredMime);

  const header = await readStart(RESIZER_HEADER_SLICE_BYTES);
  if (header.ok || header.code !== 'corrupt' || blob.size <= RESIZER_HEADER_SLICE_BYTES) return header;
  return readStart(RESIZER_MAX_SOURCE_BYTES);
}

export function smoothstep(t: number): number {
  const c = t <= 0 ? 0 : t >= 1 ? 1 : t;
  return c * c * (3 - 2 * c);
}

/**
 * Extracts up to 5 unique dominant hex colors from an RGBA sample (e.g. 64x64 already flattened on #000000).
 * Quantizes 4 bits per channel, sorts descending by count with deterministic key tie-break, averages bucket RGB.
 */
export function extractDominantColors(rgba: Uint8ClampedArray, maxColors = 5): string[] {
  const buckets = new Map<number, { count: number; r: number; g: number; b: number }>();
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    const r = rgba[i];
    const g = rgba[i + 1];
    const b = rgba[i + 2];
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const prev = buckets.get(key);
    if (prev) {
      prev.count++;
      prev.r += r;
      prev.g += g;
      prev.b += b;
    } else {
      buckets.set(key, { count: 1, r, g, b });
    }
  }

  const sorted = [...buckets.entries()].sort((a, b) => b[1].count - a[1].count || a[0] - b[0]);
  const out: string[] = [];
  const seen = new Set<string>(['#000000']);
  const toHex = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0').toUpperCase();

  for (const [, bucket] of sorted) {
    const hex = `#${toHex(bucket.r / bucket.count)}${toHex(bucket.g / bucket.count)}${toHex(bucket.b / bucket.count)}`;
    if (seen.has(hex)) continue;
    seen.add(hex);
    out.push(hex);
    if (out.length >= maxColors) break;
  }
  return out;
}

export interface ResizerFilenames {
  single: string;
  lock: string;
  home: string;
  zip: string;
}

export function buildResizerFilenames(targetW: number, targetH: number, format: ResizerFormat): ResizerFilenames {
  const W = Math.round(targetW);
  const H = Math.round(targetH);
  const ext = format === 'jpg' ? 'jpg' : 'png';
  return {
    single: `prettyscreens-${W}x${H}.${ext}`,
    lock: `prettyscreens-${W}x${H}-lock.${ext}`,
    home: `prettyscreens-${W}x${H}-home.${ext}`,
    zip: `prettyscreens-${W}x${H}-pair.zip`,
  };
}

/**
 * Strips `bg` from both search and hash of a URL while preserving `qa` and any other parameters.
 */
export function stripBgParamsFromUrl(href: string): string {
  const url = new URL(href);
  if (url.searchParams.has('bg')) {
    url.searchParams.delete('bg');
  }
  if (url.hash && url.hash.includes('=')) {
    const hp = new URLSearchParams(url.hash.slice(1));
    if (hp.has('bg')) {
      hp.delete('bg');
      const next = hp.toString();
      url.hash = next ? `#${next}` : '';
    }
  }
  return `${url.pathname}${url.search}${url.hash}`;
}
