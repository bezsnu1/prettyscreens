import amoledScoresData from '../data/amoled-scores.json' with { type: 'json' };

export type AmoledTier = 'Ultra Saver' | 'True AMOLED' | 'OLED Friendly' | 'Dark';

export interface AmoledScoreEntry {
  /** Percentage of pixels that are pure #000000 or relative luminance < 3% (0-100). */
  tb: number;
  /** Percentage of exact #000000 pixels (0-100). */
  pb: number;
  /** Estimated OLED panel power reduction vs a bright light wallpaper (0-60%). */
  save: number;
}

export interface AmoledPixelAnalysis {
  totalPixels: number;
  pureBlackPixels: number;
  trueBlackPixels: number;
  pureBlackPct: number;
  trueBlackPct: number;
  batterySaverPct: number;
  tier: AmoledTier;
}

/**
 * Relative 8-bit sRGB luminance threshold for "< 3% luminance" (BT.709 weights).
 * 0.03 * 255 = 7.65 — matches pure #000000 and near-zero deep black pixels that draw virtually zero OLED current.
 */
export const TRUE_BLACK_LUMA_THRESHOLD = 0.03 * 255;

export function classifyAmoledTier(trueBlackPct: number): AmoledTier {
  if (trueBlackPct >= 70) return 'Ultra Saver';
  if (trueBlackPct >= 45) return 'True AMOLED';
  if (trueBlackPct >= 20) return 'OLED Friendly';
  return 'Dark';
}

export function estimateOledBatterySaverPct(trueBlackPct: number): number {
  if (!Number.isFinite(trueBlackPct) || trueBlackPct <= 0) return 0;
  // Published OLED power studies show ~58-63% panel power reduction at 100% black vs full white.
  return Math.max(0, Math.min(60, Math.round(trueBlackPct * 0.6)));
}

/**
 * Analyzes raw RGB or RGBA pixel buffers to compute exact pure-black (#000000),
 * True Black (< 3% luminance), and estimated OLED battery saver score.
 */
export function computeTrueBlackFromPixels(
  data: Uint8Array | Uint8ClampedArray,
  channels: 3 | 4 = 4,
): AmoledPixelAnalysis {
  const step = channels === 3 ? 3 : 4;
  const totalPixels = Math.floor(data.length / step);
  if (totalPixels <= 0) {
    return {
      totalPixels: 0,
      pureBlackPixels: 0,
      trueBlackPixels: 0,
      pureBlackPct: 0,
      trueBlackPct: 0,
      batterySaverPct: 0,
      tier: 'Dark',
    };
  }

  let pureBlackPixels = 0;
  let trueBlackPixels = 0;
  for (let i = 0; i + 2 < data.length; i += step) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    if (r === 0 && g === 0 && b === 0) {
      pureBlackPixels++;
      trueBlackPixels++;
    } else if (0.2126 * r + 0.7152 * g + 0.0722 * b < TRUE_BLACK_LUMA_THRESHOLD) {
      trueBlackPixels++;
    }
  }

  const pureBlackPct = Math.round((pureBlackPixels / totalPixels) * 100);
  const trueBlackPct = Math.round((trueBlackPixels / totalPixels) * 100);
  return {
    totalPixels,
    pureBlackPixels,
    trueBlackPixels,
    pureBlackPct,
    trueBlackPct,
    batterySaverPct: estimateOledBatterySaverPct(trueBlackPct),
    tier: classifyAmoledTier(trueBlackPct),
  };
}

const SCORE_MAP = amoledScoresData as Record<string, AmoledScoreEntry>;

export function getAmoledScore(slug: string): (AmoledScoreEntry & { tier: AmoledTier }) | null {
  const entry = SCORE_MAP[slug];
  if (!entry || typeof entry.tb !== 'number' || entry.tb < 20) return null;
  return { ...entry, tier: classifyAmoledTier(entry.tb) };
}

export function getAllAmoledScores(): Record<string, AmoledScoreEntry> {
  return SCORE_MAP;
}
