/**
 * Perceptual CIELAB (Delta E 76) color matcher for "Match Desk LED / HEX" filtering.
 * Zero external dependencies — runs identically in browser bundles and Node tests.
 */

export interface DeskLedPreset {
  id: string;
  label: string;
  hex: string;
}

export const DESK_LED_PRESETS: readonly DeskLedPreset[] = [
  { id: 'warm-2700k', label: 'Warm 2700K', hex: '#ff9e44' },
  { id: 'cyber-cyan', label: 'Cyber Cyan', hex: '#00e5ff' },
  { id: 'emerald', label: 'Emerald', hex: '#10b981' },
  { id: 'synth-violet', label: 'Synth Violet', hex: '#a855f7' },
  { id: 'crimson', label: 'Crimson', hex: '#ef4444' },
  { id: 'ice-blue', label: 'Ice Blue', hex: '#3b82f6' },
  { id: 'sakura', label: 'Sakura', hex: '#f472b6' },
  { id: 'oled-black', label: 'OLED Black', hex: '#080808' },
];

export const DEFAULT_HEX_MAX_DELTA_E = 36;

export function normalizeHex(input: string | null | undefined): string | null {
  if (!input) return null;
  const clean = String(input).trim().replace(/^#/, '').toLowerCase();
  if (/^[0-9a-f]{6}$/.test(clean)) return `#${clean}`;
  if (/^[0-9a-f]{3}$/.test(clean)) {
    return `#${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}`;
  }
  return null;
}

export function hexToRgb(hex: string): [number, number, number] | null {
  const norm = normalizeHex(hex);
  if (!norm) return null;
  return [
    parseInt(norm.slice(1, 3), 16),
    parseInt(norm.slice(3, 5), 16),
    parseInt(norm.slice(5, 7), 16),
  ];
}

function srgbToLinear(c: number): number {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

function labF(t: number): number {
  return t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
}

export function hexToLab(hex: string): [number, number, number] | null {
  const rgb = hexToRgb(hex);
  if (!rgb) return null;
  const r = srgbToLinear(rgb[0]);
  const g = srgbToLinear(rgb[1]);
  const b = srgbToLinear(rgb[2]);

  // sRGB -> XYZ (D65 reference white)
  const x = (r * 0.4124564 + g * 0.3575761 + b * 0.1804375) / 0.95047;
  const y = (r * 0.2126729 + g * 0.7151522 + b * 0.072175) / 1.0;
  const z = (r * 0.0193339 + g * 0.119192 + b * 0.9503041) / 1.08883;

  const fx = labF(x);
  const fy = labF(y);
  const fz = labF(z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

export function labDeltaE(a: [number, number, number], b: [number, number, number]): number {
  const dL = a[0] - b[0];
  const da = a[1] - b[1];
  const db = a[2] - b[2];
  return Math.sqrt(dL * dL + da * da + db * db);
}

export function hexDeltaE(hexA: string, hexB: string): number {
  const labA = hexToLab(hexA);
  const labB = hexToLab(hexB);
  if (!labA || !labB) return 999;
  return labDeltaE(labA, labB);
}

/**
 * Returns the closest perceptual distance between targetHex and any color in a wallpaper's palette.
 * Index 0 (dominant color) gets a small tie-breaker bonus (-3) so primary-tone matches rank ahead of minor accents.
 */
export function bestPaletteDeltaE(targetHex: string, hexList: readonly string[]): number {
  const targetLab = hexToLab(targetHex);
  if (!targetLab || !hexList.length) return 999;
  let best = 999;
  for (let i = 0; i < hexList.length; i++) {
    const lab = hexToLab(hexList[i]);
    if (!lab) continue;
    const dist = Math.max(0, labDeltaE(targetLab, lab) - (i === 0 ? 3 : 0));
    if (dist < best) best = dist;
  }
  return best;
}

export function matchPercentFromDeltaE(dE: number): number {
  if (!Number.isFinite(dE) || dE >= 100) return 0;
  return Math.max(0, Math.min(100, Math.round(100 - dE * 1.35)));
}
