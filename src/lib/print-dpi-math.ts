// Pure print & poster DPI mathematics, crop-loss calculation, viewing-distance optics,
// and standard international (ISO A-series) + US poster sizing. Zero DOM or Astro imports.

export type PrintFitMode = 'cover' | 'fit';
export type PrintOrientationPref = 'auto' | 'landscape' | 'portrait';
export type PrintUnit = 'in' | 'cm';
export type PrintQualityGrade = 'gallery-300' | 'crisp-200' | 'poster-150' | 'viewing-100' | 'pixelated';

export interface PrintSizePreset {
  id: string;
  label: string;
  group: 'photo' | 'art' | 'poster' | 'panorama';
  /** Short edge in inches (orientation is normalized automatically unless locked). */
  shortIn: number;
  /** Long edge in inches. */
  longIn: number;
  note: string;
}

export interface PrintEvaluation {
  id: string;
  label: string;
  group: PrintSizePreset['group'] | 'custom';
  widthIn: number;
  heightIn: number;
  widthCm: number;
  heightCm: number;
  fitMode: PrintFitMode;
  effectiveDpi: number;
  /** Exact image pixels used inside the print area after cover-crop (or full image on fit). */
  usedPxW: number;
  usedPxH: number;
  /** Percentage of source pixels trimmed off edges when matching paper ratio in cover mode. */
  cropLossPct: number;
  /** True when borderless print has > 12% aspect ratio crop. */
  heavyCrop: boolean;
  grade: PrintQualityGrade;
  gradeLabel: string;
  /** Minimum distance where pixels disappear for 20/20 vision (3438 / DPI inches). */
  minViewingDistanceIn: number;
  minViewingDistanceCm: number;
  /** Exact source pixel dimensions required for lossless 300 DPI gallery print at this size. */
  required300W: number;
  required300H: number;
  /** Exact source pixel dimensions required for crisp 150 DPI wall poster at this size. */
  required150W: number;
  required150H: number;
  /** Linear upscale factor needed to hit 300 DPI (1.0 = already >= 300 DPI). */
  upscaleTo300: number;
  /** Linear upscale factor needed to hit 150 DPI (1.0 = already >= 150 DPI). */
  upscaleTo150: number;
  passes300: boolean;
  passes150: boolean;
  note: string;
}

export interface MaxPrintSummary {
  widthPx: number;
  heightPx: number;
  megapixels: number;
  aspectLabel: string;
  orientation: 'landscape' | 'portrait' | 'square';
  maxAt300: { widthIn: number; heightIn: number; widthCm: number; heightCm: number };
  maxAt200: { widthIn: number; heightIn: number; widthCm: number; heightCm: number };
  maxAt150: { widthIn: number; heightIn: number; widthCm: number; heightCm: number };
  best300Preset: PrintEvaluation | null;
  best150Preset: PrintEvaluation | null;
  resolutionTier: '8k-plus' | '5k-6k' | '4k' | 'qhd-phone' | 'hd-low';
  tierSummary: string;
}

export const INCH_TO_CM = 2.54;

export const IMAGE_RES_PRESETS: ReadonlyArray<{ id: string; label: string; w: number; h: number }> = [
  { id: '4k-uhd', label: '4K UHD (3840×2160)', w: 3840, h: 2160 },
  { id: '8k-uhd', label: '8K UHD (7680×4320)', w: 7680, h: 4320 },
  { id: '5k-retina', label: '5K Retina (5120×2880)', w: 5120, h: 2880 },
  { id: 'dual-32x9', label: 'Dual 32:9 (5120×1440)', w: 5120, h: 1440 },
  { id: 'triple-48x9', label: 'Triple 48:9 (7680×1440)', w: 7680, h: 1440 },
  { id: 'ultrawide-21x9', label: 'Ultrawide 21:9 (3840×1600)', w: 3840, h: 1600 },
  { id: 'phone-qhd', label: 'Phone QHD+ (1440×3120)', w: 1440, h: 3120 },
  { id: 'fhd-1080p', label: 'Full HD (1920×1080)', w: 1920, h: 1080 },
];

export const PRINT_SIZES: ReadonlyArray<PrintSizePreset> = [
  { id: '5x7', label: '5×7″ Photo', group: 'photo', shortIn: 5, longIn: 7, note: 'Desk frame & greeting print' },
  { id: '8x10', label: '8×10″ Frame', group: 'photo', shortIn: 8, longIn: 10, note: 'Classic bookshelf & desk frame' },
  { id: 'a4', label: 'A4 (21×29.7 cm)', group: 'photo', shortIn: 8.27, longIn: 11.69, note: 'Standard ISO desk art print' },
  { id: 'a3', label: 'A3 (29.7×42 cm)', group: 'art', shortIn: 11.69, longIn: 16.54, note: 'Popular gallery & studio wall print' },
  { id: '12x18', label: '12×18″ Print', group: 'art', shortIn: 12, longIn: 18, note: 'Exact 2:3 photography print' },
  { id: '16x20', label: '16×20″ Art Print', group: 'art', shortIn: 16, longIn: 20, note: 'Framed living-room statement print' },
  { id: 'a2', label: 'A2 (42×59.4 cm)', group: 'poster', shortIn: 16.54, longIn: 23.39, note: 'Medium European wall poster' },
  { id: '18x24', label: '18×24″ Poster', group: 'poster', shortIn: 18, longIn: 24, note: 'Standard studio & concert poster' },
  { id: '24x36', label: '24×36″ Poster', group: 'poster', shortIn: 24, longIn: 36, note: 'Full-size bedroom / movie poster' },
  { id: 'a1', label: 'A1 (59.4×84.1 cm)', group: 'poster', shortIn: 23.39, longIn: 33.11, note: 'Large architectural ISO wall poster' },
  { id: '12x36-pano', label: '12×36″ Panorama', group: 'panorama', shortIn: 12, longIn: 36, note: '3:1 panoramic canvas for 21:9 / 32:9' },
];

const round1 = (n: number): number => Math.round(n * 10) / 10;
const round2 = (n: number): number => Math.round(n * 100) / 100;
const clampDim = (n: number, min = 1, max = 32768): number =>
  Math.max(min, Math.min(max, Math.round(Number.isFinite(n) ? n : min)));

/** Unlike a canvas fallback, a manually entered pixel count must be usable as written. */
export function isPrintPixelDimension(value: number): boolean {
  return Number.isInteger(value) && value >= 64 && value <= 32768;
}

export function inchesToCm(inches: number): number {
  return round1(inches * INCH_TO_CM);
}

export function cmToInches(cm: number): number {
  return round2(cm / INCH_TO_CM);
}

export function classifyPrintGrade(dpi: number): { grade: PrintQualityGrade; label: string } {
  if (dpi >= 300) return { grade: 'gallery-300', label: 'Gallery Sharp (300+ DPI)' };
  if (dpi >= 200) return { grade: 'crisp-200', label: 'Crisp Art Print (200+ DPI)' };
  if (dpi >= 150) return { grade: 'poster-150', label: 'Wall Poster Sharp (150+ DPI)' };
  if (dpi >= 100) return { grade: 'viewing-100', label: 'Distance Poster (100+ DPI)' };
  return { grade: 'pixelated', label: 'Pixelated (<100 DPI)' };
}

export function formatAspectRatioLabel(w: number, h: number): string {
  const ratio = w / Math.max(1, h);
  if (ratio >= 4.5) return '48:9 Triple';
  if (ratio >= 3.0) return '32:9 Dual';
  if (ratio >= 2.15) return '21:9 Ultrawide';
  if (Math.abs(ratio - 16 / 9) < 0.08) return '16:9 Widescreen';
  if (Math.abs(ratio - 16 / 10) < 0.06) return '16:10 Laptop';
  if (Math.abs(ratio - 3 / 2) < 0.06) return '3:2 Photo';
  if (Math.abs(ratio - 4 / 3) < 0.06) return '4:3 Classic';
  if (Math.abs(ratio - 1) < 0.06) return '1:1 Square';
  if (ratio < 0.52) return '9:19.5 Phone';
  if (ratio < 0.62) return '9:16 Portrait';
  if (ratio < 0.72) return '2:3 Portrait';
  return `${round2(ratio)}:1`;
}

/**
 * Resolve oriented paper dimensions in inches given an image and orientation preference.
 */
export function resolvePrintOrientation(
  imgW: number,
  imgH: number,
  shortIn: number,
  longIn: number,
  pref: PrintOrientationPref = 'auto',
): { widthIn: number; heightIn: number } {
  const s = Math.max(0.5, Math.min(shortIn, longIn));
  const l = Math.max(s, Math.max(shortIn, longIn));
  if (pref === 'landscape') return { widthIn: l, heightIn: s };
  if (pref === 'portrait') return { widthIn: s, heightIn: l };
  return imgW >= imgH ? { widthIn: l, heightIn: s } : { widthIn: s, heightIn: l };
}

/**
 * Evaluate exact print sharpness (DPI), crop loss, viewing distance, and 300/150 DPI pixel targets
 * for an image printed onto a given physical size in inches.
 */
export function evaluatePrintSize(
  imgW: number,
  imgH: number,
  spec: {
    id: string;
    label: string;
    group: PrintEvaluation['group'];
    widthIn: number;
    heightIn: number;
    note?: string;
  },
  options: { fitMode?: PrintFitMode } = {},
): PrintEvaluation {
  const w = clampDim(imgW, 64, 32768);
  const h = clampDim(imgH, 64, 32768);
  const widthIn = Math.max(1, Math.min(200, Number(spec.widthIn) || 8));
  const heightIn = Math.max(1, Math.min(200, Number(spec.heightIn) || 10));
  const fitMode: PrintFitMode = options.fitMode === 'fit' ? 'fit' : 'cover';

  const imgRatio = w / h;
  const paperRatio = widthIn / heightIn;

  let usedPxW = w;
  let usedPxH = h;
  let effectiveDpi: number;
  let cropLossPct = 0;

  if (fitMode === 'cover') {
    // Borderless cover print crops the excess axis to fill the paper edge-to-edge
    if (imgRatio > paperRatio) {
      usedPxW = h * paperRatio;
      usedPxH = h;
    } else {
      usedPxW = w;
      usedPxH = w / paperRatio;
    }
    effectiveDpi = Math.min(usedPxW / widthIn, usedPxH / heightIn);
    cropLossPct = Math.max(0, Math.min(95, (1 - (usedPxW * usedPxH) / (w * h)) * 100));
  } else {
    // Letterboxed / white-mat fit preserves 100% of image inside paper bounds
    const scaleIn = Math.min(widthIn / imgRatio, heightIn);
    const printedWIn = scaleIn * imgRatio;
    const printedHIn = scaleIn;
    effectiveDpi = Math.min(w / printedWIn, h / printedHIn);
    cropLossPct = 0;
  }

  const roundedDpi = Math.round(effectiveDpi);
  const { grade, label: gradeLabel } = classifyPrintGrade(roundedDpi);
  const minViewingDistanceIn = roundedDpi > 0 ? round1(3438 / roundedDpi) : 999;
  const minViewingDistanceCm = round1(minViewingDistanceIn * INCH_TO_CM);

  const required300W = Math.round(widthIn * 300);
  const required300H = Math.round(heightIn * 300);
  const required150W = Math.round(widthIn * 150);
  const required150H = Math.round(heightIn * 150);

  const upscaleTo300 = effectiveDpi >= 300 ? 1 : round2(300 / Math.max(1, effectiveDpi));
  const upscaleTo150 = effectiveDpi >= 150 ? 1 : round2(150 / Math.max(1, effectiveDpi));

  return {
    id: spec.id,
    label: spec.label,
    group: spec.group,
    widthIn: round2(widthIn),
    heightIn: round2(heightIn),
    widthCm: inchesToCm(widthIn),
    heightCm: inchesToCm(heightIn),
    fitMode,
    effectiveDpi: roundedDpi,
    usedPxW: Math.round(usedPxW),
    usedPxH: Math.round(usedPxH),
    cropLossPct: round1(cropLossPct),
    heavyCrop: fitMode === 'cover' && cropLossPct > 12,
    grade,
    gradeLabel,
    minViewingDistanceIn,
    minViewingDistanceCm,
    required300W,
    required300H,
    required150W,
    required150H,
    upscaleTo300,
    upscaleTo150,
    passes300: roundedDpi >= 300,
    passes150: roundedDpi >= 150,
    note: spec.note || '',
  };
}

/**
 * Evaluate all standard photo, ISO A-series, poster, and panoramic sizes for an image.
 */
export function evaluateAllPrintSizes(
  imgW: number,
  imgH: number,
  options: { fitMode?: PrintFitMode; orientationPref?: PrintOrientationPref } = {},
): PrintEvaluation[] {
  const pref = options.orientationPref || 'auto';
  return PRINT_SIZES.map((preset) => {
    const dims = resolvePrintOrientation(imgW, imgH, preset.shortIn, preset.longIn, pref);
    return evaluatePrintSize(
      imgW,
      imgH,
      {
        id: preset.id,
        label: preset.label,
        group: preset.group,
        widthIn: dims.widthIn,
        heightIn: dims.heightIn,
        note: preset.note,
      },
      { fitMode: options.fitMode },
    );
  });
}

/**
 * Evaluate a user-entered custom physical print size in inches or centimeters.
 */
export function evaluateCustomPrintSize(
  imgW: number,
  imgH: number,
  customW: number,
  customH: number,
  unit: PrintUnit = 'in',
  options: { fitMode?: PrintFitMode } = {},
): PrintEvaluation {
  const rawW = Number.isFinite(customW) && customW > 0 ? customW : unit === 'cm' ? 42 : 16;
  const rawH = Number.isFinite(customH) && customH > 0 ? customH : unit === 'cm' ? 59.4 : 20;
  const widthIn = unit === 'cm' ? cmToInches(rawW) : rawW;
  const heightIn = unit === 'cm' ? cmToInches(rawH) : rawH;
  const clampedWIn = Math.max(1, Math.min(200, widthIn));
  const clampedHIn = Math.max(1, Math.min(200, heightIn));
  const label =
    unit === 'cm'
      ? `Custom ${round1(rawW)}×${round1(rawH)} cm`
      : `Custom ${round1(clampedWIn)}×${round1(clampedHIn)}″`;

  return evaluatePrintSize(
    imgW,
    imgH,
    {
      id: 'custom',
      label,
      group: 'custom',
      widthIn: clampedWIn,
      heightIn: clampedHIn,
      note: 'Custom physical print frame',
    },
    options,
  );
}

/**
 * Compute maximum crisp physical dimensions at 300 / 200 / 150 DPI plus largest passing standard presets.
 */
export function computeMaxPrintSummary(
  imgW: number,
  imgH: number,
  options: { fitMode?: PrintFitMode; orientationPref?: PrintOrientationPref } = {},
): MaxPrintSummary {
  const w = clampDim(imgW, 64, 32768);
  const h = clampDim(imgH, 64, 32768);
  const megapixels = round2((w * h) / 1_000_000);
  const orientation: MaxPrintSummary['orientation'] =
    Math.abs(w - h) <= 4 ? 'square' : w > h ? 'landscape' : 'portrait';

  const makeBox = (dpi: number) => {
    const widthIn = round1(w / dpi);
    const heightIn = round1(h / dpi);
    return { widthIn, heightIn, widthCm: inchesToCm(widthIn), heightCm: inchesToCm(heightIn) };
  };

  const all = evaluateAllPrintSizes(w, h, options);
  const area = (e: PrintEvaluation) => e.widthIn * e.heightIn;
  const best300Preset =
    all
      .filter((e) => e.passes300 && !e.heavyCrop)
      .sort((a, b) => area(b) - area(a))[0] ||
    all.filter((e) => e.passes300).sort((a, b) => area(b) - area(a))[0] ||
    null;
  const best150Preset =
    all
      .filter((e) => e.passes150 && !e.heavyCrop)
      .sort((a, b) => area(b) - area(a))[0] ||
    all.filter((e) => e.passes150).sort((a, b) => area(b) - area(a))[0] ||
    null;

  const maxAt300 = makeBox(300);
  const maxAt200 = makeBox(200);
  const maxAt150 = makeBox(150);
  const modeLabel = options.fitMode === 'fit' ? 'White Mat Fit' : 'Fill page';
  const sharp300Clause = best300Preset
    ? `up to ${best300Preset.label} at 300 DPI`
    : `up to ${maxAt300.widthIn}×${maxAt300.heightIn}″ at 300 DPI`;
  const poster150Clause = best150Preset
    ? `and ${best150Preset.label} wall prints at 150+ DPI`
    : `and ${maxAt150.widthIn}×${maxAt150.heightIn}″ prints at 150 DPI`;
  const fitTip = options.fitMode === 'fit' ? '' : ' Switch to White Mat Fit for higher DPI on mismatched paper ratios.';

  let resolutionTier: MaxPrintSummary['resolutionTier'];
  let tierSummary: string;
  if (megapixels >= 28) {
    resolutionTier = '8k-plus';
    tierSummary = `8K+ gallery master (${modeLabel}) — sharp ${sharp300Clause} (${maxAt300.widthIn}×${maxAt300.heightIn}″ native max) ${poster150Clause}.`;
  } else if (megapixels >= 13) {
    resolutionTier = '5k-6k';
    tierSummary = `5K–6K studio master (${modeLabel}) — sharp ${sharp300Clause} (${maxAt300.widthIn}×${maxAt300.heightIn}″ native max) ${poster150Clause}.`;
  } else if (megapixels >= 7.5) {
    resolutionTier = '4k';
    tierSummary = `True 4K UHD master (${modeLabel}) — sharp ${sharp300Clause} (${maxAt300.widthIn}×${maxAt300.heightIn}″ native max) ${poster150Clause}.${fitTip}`;
  } else if (megapixels >= 3.5) {
    resolutionTier = 'qhd-phone';
    tierSummary = `QHD / Phone master (${modeLabel}) — sharp ${sharp300Clause} (${maxAt300.widthIn}×${maxAt300.heightIn}″ native max) ${poster150Clause}.`;
  } else {
    resolutionTier = 'hd-low';
    tierSummary = `HD web image (${modeLabel}) — sharp ${sharp300Clause} (${maxAt300.widthIn}×${maxAt300.heightIn}″ native max); switch to a 4K or 8K source for larger framed wall prints.`;
  }

  return {
    widthPx: w,
    heightPx: h,
    megapixels,
    aspectLabel: formatAspectRatioLabel(w, h),
    orientation,
    maxAt300,
    maxAt200,
    maxAt150,
    best300Preset,
    best150Preset,
    resolutionTier,
    tierSummary,
  };
}
