export interface AmoledBlackMetrics {
  totalPixels: number;
  trueBlackPixels: number;
  nearBlackPixels: number;
  trueBlackPct: number;
  nearBlackPct: number;
  amoledReady: boolean;
  grade: 'True AMOLED' | 'OLED Friendly' | 'Dark' | 'Bright / Mixed';
}

export function clampBlackThreshold(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(24, Math.round(value)));
}

export function classifyOledGrade(trueBlackPct: number): AmoledBlackMetrics['grade'] {
  if (trueBlackPct >= 45) return 'True AMOLED';
  if (trueBlackPct >= 20) return 'OLED Friendly';
  if (trueBlackPct >= 5) return 'Dark';
  return 'Bright / Mixed';
}

export function analyzeRgbaBlackMetrics(rgba: Uint8ClampedArray): AmoledBlackMetrics {
  const totalPixels = Math.floor(rgba.length / 4);
  if (totalPixels <= 0) {
    return {
      totalPixels: 0,
      trueBlackPixels: 0,
      nearBlackPixels: 0,
      trueBlackPct: 0,
      nearBlackPct: 0,
      amoledReady: false,
      grade: 'Bright / Mixed',
    };
  }
  let trueBlackPixels = 0;
  let nearBlackPixels = 0;
  for (let i = 0; i < rgba.length; i += 4) {
    const r = rgba[i];
    const g = rgba[i + 1];
    const b = rgba[i + 2];
    if (r === 0 && g === 0 && b === 0) {
      trueBlackPixels++;
      nearBlackPixels++;
    } else if (r <= 16 && g <= 16 && b <= 16) {
      nearBlackPixels++;
    }
  }
  const trueBlackPct = Number(((trueBlackPixels / totalPixels) * 100).toFixed(2));
  const nearBlackPct = Number(((nearBlackPixels / totalPixels) * 100).toFixed(2));
  return {
    totalPixels,
    trueBlackPixels,
    nearBlackPixels,
    trueBlackPct,
    nearBlackPct,
    amoledReady: trueBlackPct >= 45,
    grade: classifyOledGrade(trueBlackPct),
  };
}

export function applyTrueBlackThreshold(
  srcRgba: Uint8ClampedArray,
  rawThreshold: number,
  softFeather = false,
): { outRgba: Uint8ClampedArray; metrics: AmoledBlackMetrics } {
  const threshold = clampBlackThreshold(rawThreshold);
  const out = new Uint8ClampedArray(srcRgba.length);
  const featherBand = 16;

  if (threshold === 0) {
    out.set(srcRgba);
    return { outRgba: out, metrics: analyzeRgbaBlackMetrics(out) };
  }

  let trueBlackPixels = 0;
  let nearBlackPixels = 0;
  const totalPixels = Math.floor(srcRgba.length / 4);

  for (let i = 0; i < srcRgba.length; i += 4) {
    let r = srcRgba[i];
    let g = srcRgba[i + 1];
    let b = srcRgba[i + 2];
    const a = srcRgba[i + 3];
    const maxCh = r >= g ? (r >= b ? r : b) : g >= b ? g : b;

    if (maxCh <= threshold) {
      r = 0;
      g = 0;
      b = 0;
      trueBlackPixels++;
      nearBlackPixels++;
    } else if (softFeather && maxCh <= threshold + featherBand) {
      const k = (maxCh - threshold) / featherBand;
      r = Math.round(r * k);
      g = Math.round(g * k);
      b = Math.round(b * k);
      if (r === 0 && g === 0 && b === 0) {
        trueBlackPixels++;
        nearBlackPixels++;
      } else if (r <= 16 && g <= 16 && b <= 16) {
        nearBlackPixels++;
      }
    } else if (maxCh <= 16) {
      nearBlackPixels++;
    }

    out[i] = r;
    out[i + 1] = g;
    out[i + 2] = b;
    out[i + 3] = a;
  }

  const trueBlackPct = totalPixels > 0 ? Number(((trueBlackPixels / totalPixels) * 100).toFixed(2)) : 0;
  const nearBlackPct = totalPixels > 0 ? Number(((nearBlackPixels / totalPixels) * 100).toFixed(2)) : 0;

  return {
    outRgba: out,
    metrics: {
      totalPixels,
      trueBlackPixels,
      nearBlackPixels,
      trueBlackPct,
      nearBlackPct,
      amoledReady: trueBlackPct >= 45,
      grade: classifyOledGrade(trueBlackPct),
    },
  };
}

export function buildOffPixelsMask(rgba: Uint8ClampedArray): Uint8ClampedArray {
  const out = new Uint8ClampedArray(rgba.length);
  for (let i = 0; i < rgba.length; i += 4) {
    const r = rgba[i];
    const g = rgba[i + 1];
    const b = rgba[i + 2];
    const a = rgba[i + 3];
    if (r === 0 && g === 0 && b === 0) {
      // Crisp emerald accent to visualize OLED pixels switched physically off
      out[i] = 16;
      out[i + 1] = 185;
      out[i + 2] = 129;
      out[i + 3] = a;
    } else {
      // Dim active pixels slightly so off-pixel regions stand out cleanly
      out[i] = Math.round(r * 0.72);
      out[i + 1] = Math.round(g * 0.72);
      out[i + 2] = Math.round(b * 0.72);
      out[i + 3] = a;
    }
  }
  return out;
}

export interface BlackVerdict {
  tone: 'ready' | 'good' | 'neutral';
  text: string;
}

/**
 * Plain-words summary of the measured black share. It never states a battery or power
 * percentage: that depends on brightness and screen time, not on the picture alone.
 */
export function buildBlackVerdict(trueBlackPct: number, convertiblePct: number, threshold = 0): BlackVerdict {
  const convHint =
    convertiblePct >= 4 && threshold === 0 ? ` · +${convertiblePct.toFixed(1)}% convertible near-black` : '';
  if (trueBlackPct >= 70) {
    return { tone: 'ready', text: 'Mostly pure black: on an OLED screen, most pixels stay off.' };
  }
  if (trueBlackPct >= 45) {
    return { tone: 'ready', text: `True AMOLED ready: a large part of the picture is pure black${convHint}.` };
  }
  if (trueBlackPct >= 20) {
    return { tone: 'good', text: `OLED friendly: part of the picture is pure black${convHint}.` };
  }
  if (trueBlackPct >= 5) {
    return {
      tone: 'neutral',
      text: `Only a little pure black${convHint || ' — try threshold 6–12 for deeper black'}.`,
    };
  }
  return {
    tone: 'neutral',
    text:
      convertiblePct >= 8
        ? `Mostly dark gray — slide threshold up to convert ${convertiblePct.toFixed(1)}% to #000000.`
        : 'Mostly lit pixels — ideal for vibrant highlights, with almost no pure black.',
  };
}
