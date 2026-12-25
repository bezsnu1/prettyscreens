// Pure color science, RGB LED ecosystem, OS accent, WCAG 2.1 contrast, theme snippet,
// and matching phone wallpaper recommendation engine. Zero DOM or Astro imports.
import {
  extractDominantPalette,
  formatRgb,
  relativeLuminance,
  rgbToHex,
  rgbToHsl,
  type PaletteSwatch,
} from './color-palette-math.ts';

export type RgbTuple = [number, number, number];
export type LedMoodMode = 'balanced' | 'vibrant' | 'warm-cinema';
export type RoomLightingMode = 'dark-bias' | 'dim-studio' | 'bright-office';
export type AmbientComfortGrade = 'optimal' | 'good' | 'caution';
export type WcagGrade = 'AAA' | 'AA' | 'AA Large' | 'Fail';

export interface AmbientLightingProfile {
  roomMode: RoomLightingMode;
  biasLedOn: boolean;
  label: string;
  wallTopHex: string;
  wallMidHex: string;
  wallBottomHex: string;
  deskTopHex: string;
  deskBottomHex: string;
  matFillHex: string;
  standHex: string;
  standFootHex: string;
  chassisHex: string;
  kbFillHex: string;
  ledGlowAlpha: number;
  deskEdgeAlpha: number;
  keyGlowAlpha: number;
  screenGlareAlpha: number;
  daylightBeamAlpha: number;
  shadowAlpha: number;
  weightedLuminance: number;
  recommendedMonitorBrightnessPct: number;
  recommendedBiasLedPct: number;
  comfortGrade: AmbientComfortGrade;
  comfortBadge: string;
  verdict: string;
}

export interface WcagContrastResult {
  ratio: number;
  grade: WcagGrade;
  passesAA: boolean;
  passesAAA: boolean;
}

export interface MacOsAccentMatch {
  name: 'Blue' | 'Purple' | 'Pink' | 'Red' | 'Orange' | 'Yellow' | 'Green' | 'Graphite';
  systemHex: string;
}

export interface DeskLedEcosystems {
  mood: LedMoodMode;
  recommendedBrightnessPct: number;
  ambientBias: { hex: string; rgb: RgbTuple; rgbLabel: string; hslLabel: string };
  keyAccent: { hex: string; rgb: RgbTuple; rgbLabel: string; hslLabel: string };
  deepFill: { hex: string; rgb: RgbTuple; rgbLabel: string; hslLabel: string };
  goveeCode: string;
  philipsHue: { xy: [number, number]; hex: string; rgbLabel: string; summary: string };
  wledJson: string;
  razerChroma: { primaryHex: string; secondaryHex: string; rgbLabel: string; summary: string };
}

export interface OsThemeRecommendation {
  recommendedOsMode: 'dark' | 'light';
  windows11AccentHex: string;
  windows11AccentRgb: string;
  windowsContrastOnDark: WcagContrastResult;
  windowsContrastOnLight: WcagContrastResult;
  macOsClosestAccent: MacOsAccentMatch;
  customUiAccentHex: string;
  inkOnAccent: '#0A0A0C' | '#FFFFFF';
  inkContrast: WcagContrastResult;
}

export interface DeskThemeBundle {
  swatches: PaletteSwatch[];
  accentSwatch: PaletteSwatch;
  osTheme: OsThemeRecommendation;
  led: DeskLedEcosystems;
  cssSnippet: string;
  vsCodeSnippet: string;
}

export interface PhoneWallpaperCandidate {
  slug: string;
  title: string;
  thumb: string;
  color: string;
  palette?: string[];
  category?: string;
  tags?: string[];
  width?: number;
  height?: number;
}

export interface RankedPhoneMatch {
  slug: string;
  title: string;
  thumb: string;
  color: string;
  matchPct: number;
  distance: number;
  reason: string;
}

const clampByte = (v: number): number => Math.max(0, Math.min(255, Math.round(v)));
const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

export function hexToRgb(hex: string): RgbTuple | null {
  const clean = String(hex || '').trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

/**
 * Converts HSL (h: 0..360, s: 0..100, l: 0..100) back to exact sRGB [0..255].
 */
export function hslToRgb(h: number, sPct: number, lPct: number): RgbTuple {
  const hue = ((h % 360) + 360) % 360;
  const s = clamp(sPct, 0, 100) / 100;
  const l = clamp(lPct, 0, 100) / 100;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = l - c / 2;

  let r1 = 0;
  let g1 = 0;
  let b1 = 0;
  if (hue < 60) [r1, g1, b1] = [c, x, 0];
  else if (hue < 120) [r1, g1, b1] = [x, c, 0];
  else if (hue < 180) [r1, g1, b1] = [0, c, x];
  else if (hue < 240) [r1, g1, b1] = [0, x, c];
  else if (hue < 300) [r1, g1, b1] = [x, 0, c];
  else [r1, g1, b1] = [c, 0, x];

  return [clampByte((r1 + m) * 255), clampByte((g1 + m) * 255), clampByte((b1 + m) * 255)];
}

/**
 * Computes WCAG 2.1 contrast ratio (1.00 .. 21.00) and accessibility grade between two sRGB tuples.
 */
export function wcagContrastRatio(rgbA: RgbTuple, rgbB: RgbTuple): WcagContrastResult {
  const l1 = relativeLuminance(rgbA[0], rgbA[1], rgbA[2]);
  const l2 = relativeLuminance(rgbB[0], rgbB[1], rgbB[2]);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  const ratio = Math.round(((lighter + 0.05) / (darker + 0.05)) * 100) / 100;
  const grade: WcagGrade = ratio >= 7 ? 'AAA' : ratio >= 4.5 ? 'AA' : ratio >= 3 ? 'AA Large' : 'Fail';
  return {
    ratio,
    grade,
    passesAA: ratio >= 4.5,
    passesAAA: ratio >= 7,
  };
}

/**
 * Picks optimal readable text ink (#FFFFFF or #0A0A0C) for a given background color with WCAG proof.
 */
export function pickAccessibleInk(bgRgb: RgbTuple): { ink: '#0A0A0C' | '#FFFFFF'; contrast: WcagContrastResult } {
  const whiteContrast = wcagContrastRatio(bgRgb, [255, 255, 255]);
  const darkContrast = wcagContrastRatio(bgRgb, [10, 10, 12]);
  if (whiteContrast.ratio >= darkContrast.ratio) {
    return { ink: '#FFFFFF', contrast: whiteContrast };
  }
  return { ink: '#0A0A0C', contrast: darkContrast };
}

/**
 * Converts sRGB [0..255] to CIE 1931 xy chromaticity coordinates used by Philips Hue / Zigbee lamps.
 */
export function rgbToPhilipsHueXy(r: number, g: number, b: number): [number, number] {
  const gamma = (v: number) => {
    const c = clampByte(v) / 255;
    return c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92;
  };
  const R = gamma(r);
  const G = gamma(g);
  const B = gamma(b);
  // Wide RGB D65 conversion matrix (Philips Hue official SDK formula)
  const X = R * 0.664511 + G * 0.154324 + B * 0.162028;
  const Y = R * 0.283881 + G * 0.668433 + B * 0.047685;
  const Z = R * 0.000088 + G * 0.07231 + B * 0.986039;
  const sum = X + Y + Z;
  if (sum <= 0.00001) return [0.3127, 0.329]; // D65 neutral white fallback for pure black
  return [Math.round((X / sum) * 10000) / 10000, Math.round((Y / sum) * 10000) / 10000];
}

/**
 * Maps an RGB color to the closest native macOS Sonoma / Sequoia System Accent Color.
 */
export function matchMacOsSystemAccent(rgb: RgbTuple): MacOsAccentMatch {
  const hsl = rgbToHsl(rgb[0], rgb[1], rgb[2]);
  if (hsl.s < 16 || hsl.l < 10 || hsl.l > 92) {
    return { name: 'Graphite', systemHex: '#8E8E93' };
  }
  const h = hsl.h;
  if (h < 18 || h >= 342) return { name: 'Red', systemHex: '#FF3B30' };
  if (h < 46) return { name: 'Orange', systemHex: '#FF9500' };
  if (h < 72) return { name: 'Yellow', systemHex: '#FFCC00' };
  if (h < 168) return { name: 'Green', systemHex: '#34C759' };
  if (h < 252) return { name: 'Blue', systemHex: '#007AFF' };
  if (h < 306) return { name: 'Purple', systemHex: '#AF52DE' };
  return { name: 'Pink', systemHex: '#FF2D55' };
}

/**
 * Tunes a raw extracted accent swatch so it reaches crisp WCAG visibility on dark desktop chrome
 * while preserving the wallpaper's authentic hue.
 */
export function tuneOsAccentRgb(rgb: RgbTuple, darkMode: boolean): RgbTuple {
  const hsl = rgbToHsl(rgb[0], rgb[1], rgb[2]);
  const targetS = hsl.s < 14 ? hsl.s : clamp(hsl.s, 42, 82);
  let targetL = darkMode ? clamp(hsl.l, 52, 68) : clamp(hsl.l, 32, 46);
  const bg: RgbTuple = darkMode ? [15, 17, 23] : [255, 255, 255];

  let best = hslToRgb(hsl.h, targetS, targetL);
  // Step lightness slightly until WCAG AA (4.5:1) is reached whenever possible
  for (let step = 0; step < 12; step++) {
    if (wcagContrastRatio(best, bg).ratio >= 4.5) break;
    targetL = darkMode ? Math.min(84, targetL + 3) : Math.max(18, targetL - 3);
    best = hslToRgb(hsl.h, targetS, targetL);
  }
  return best;
}

function tuneLedColor(rgb: RgbTuple, mood: LedMoodMode, role: 'ambient' | 'accent' | 'deep'): RgbTuple {
  const hsl = rgbToHsl(rgb[0], rgb[1], rgb[2]);
  if (mood === 'vibrant') {
    const s = role === 'deep' ? clamp(hsl.s + 14, 30, 88) : clamp(hsl.s + 22, 58, 96);
    const l = role === 'accent' ? clamp(hsl.l, 48, 60) : role === 'ambient' ? clamp(hsl.l, 38, 52) : clamp(hsl.l, 22, 36);
    return hslToRgb(hsl.h, s, l);
  }
  if (mood === 'warm-cinema') {
    // Shift slightly warmer & lower blue glare for evening bias lighting
    const warmedH = hsl.h >= 180 && hsl.h <= 265 ? Math.round((hsl.h * 0.7 + 32 * 0.3) % 360) : hsl.h;
    const s = clamp(hsl.s * 0.78, 18, 65);
    const l = role === 'accent' ? clamp(hsl.l, 42, 56) : clamp(hsl.l, 28, 44);
    const [r, g, b] = hslToRgb(warmedH, s, l);
    return [clampByte(r * 1.04), clampByte(g * 0.96), clampByte(b * 0.82)];
  }
  // Balanced bias lighting: comfortable saturation, no washed-out white or dead black LEDs
  const s = hsl.s < 10 ? 8 : clamp(hsl.s, 32, 78);
  const l = role === 'accent' ? clamp(hsl.l, 44, 58) : role === 'ambient' ? clamp(hsl.l, 34, 48) : clamp(hsl.l, 18, 30);
  return hslToRgb(hsl.h, s, l);
}

function packColorInfo(rgb: RgbTuple) {
  const hsl = rgbToHsl(rgb[0], rgb[1], rgb[2]);
  return {
    hex: rgbToHex(rgb[0], rgb[1], rgb[2]),
    rgb,
    rgbLabel: formatRgb(rgb[0], rgb[1], rgb[2]),
    hslLabel: hsl.label,
  };
}

/**
 * Generates full Desk Setup Theme Bundle from an already-extracted 5-swatch palette:
 * OS accents (Windows 11 + macOS), WCAG contrast proofs, Govee / Philips Hue / WLED / Razer Chroma codes,
 * CSS custom properties, and a VS Code workbench.colorCustomizations JSON snippet.
 */
export function buildDeskThemeBundle(
  swatches: ReadonlyArray<PaletteSwatch>,
  options: { mood?: LedMoodMode; title?: string } = {},
): DeskThemeBundle {
  const list = swatches.length
    ? [...swatches]
    : [
        {
          r: 18,
          g: 24,
          b: 38,
          hex: '#121826',
          rgbLabel: '18, 24, 38',
          hsl: { h: 222, s: 36, l: 11 },
          hslLabel: '222°, 36%, 11%',
          textColor: '#ffffff',
          sharePct: 100,
          luminance: 0.008,
          role: 'Shadow / OLED Base',
          family: 'blue',
        } as PaletteSwatch,
      ];

  const mood: LedMoodMode = options.mood === 'vibrant' || options.mood === 'warm-cinema' ? options.mood : 'balanced';
  const accentSwatch = list.find((s) => s.role === 'Primary Accent') || list[Math.min(2, list.length - 1)];
  const ambientSwatch = list.find((s) => s.role === 'Ambient / Wall Wash') || list[Math.min(1, list.length - 1)];
  const shadowSwatch = list.find((s) => s.role === 'Shadow / OLED Base') || list[0];
  const highlightSwatch = list.find((s) => s.role === 'Highlight') || list[list.length - 1];

  const weightedLum = list.reduce((acc, s) => acc + s.luminance * (s.sharePct / 100), 0);
  const recommendedOsMode: 'dark' | 'light' = weightedLum > 0.38 ? 'light' : 'dark';

  const tunedAccentRgb = tuneOsAccentRgb([accentSwatch.r, accentSwatch.g, accentSwatch.b], recommendedOsMode === 'dark');
  const winHex = rgbToHex(tunedAccentRgb[0], tunedAccentRgb[1], tunedAccentRgb[2]);
  const winRgb = formatRgb(tunedAccentRgb[0], tunedAccentRgb[1], tunedAccentRgb[2]);
  const darkSurface: RgbTuple = [15, 17, 23];
  const lightSurface: RgbTuple = [255, 255, 255];
  const { ink: inkOnAccent, contrast: inkContrast } = pickAccessibleInk(tunedAccentRgb);

  const osTheme: OsThemeRecommendation = {
    recommendedOsMode,
    windows11AccentHex: winHex,
    windows11AccentRgb: winRgb,
    windowsContrastOnDark: wcagContrastRatio(tunedAccentRgb, darkSurface),
    windowsContrastOnLight: wcagContrastRatio(tunedAccentRgb, lightSurface),
    macOsClosestAccent: matchMacOsSystemAccent(tunedAccentRgb),
    customUiAccentHex: winHex,
    inkOnAccent,
    inkContrast,
  };

  // LED ecosystem outputs
  const ambientLed = packColorInfo(tuneLedColor([ambientSwatch.r, ambientSwatch.g, ambientSwatch.b], mood, 'ambient'));
  const accentLed = packColorInfo(tuneLedColor([accentSwatch.r, accentSwatch.g, accentSwatch.b], mood, 'accent'));
  const deepLed = packColorInfo(tuneLedColor([shadowSwatch.r, shadowSwatch.g, shadowSwatch.b], mood, 'deep'));
  const recommendedBrightnessPct = mood === 'warm-cinema' ? 42 : mood === 'vibrant' ? 78 : 58;
  const wledBri = Math.round((recommendedBrightnessPct / 100) * 255);

  const hueXy = rgbToPhilipsHueXy(ambientLed.rgb[0], ambientLed.rgb[1], ambientLed.rgb[2]);
  const wledPayload = {
    on: true,
    bri: wledBri,
    seg: [
      {
        id: 0,
        col: [ambientLed.rgb, accentLed.rgb, deepLed.rgb],
        fx: 0,
      },
    ],
  };

  const led: DeskLedEcosystems = {
    mood,
    recommendedBrightnessPct,
    ambientBias: ambientLed,
    keyAccent: accentLed,
    deepFill: deepLed,
    goveeCode: `Govee RGB: (${ambientLed.rgbLabel}) | HEX: ${ambientLed.hex} | Accent: ${accentLed.hex} | Brightness: ${recommendedBrightnessPct}%`,
    philipsHue: {
      xy: hueXy,
      hex: ambientLed.hex,
      rgbLabel: ambientLed.rgbLabel,
      summary: `Philips Hue CIE xy: [${hueXy[0]}, ${hueXy[1]}] | HEX: ${ambientLed.hex} | RGB: (${ambientLed.rgbLabel})`,
    },
    wledJson: JSON.stringify(wledPayload),
    razerChroma: {
      primaryHex: accentLed.hex,
      secondaryHex: ambientLed.hex,
      rgbLabel: accentLed.rgbLabel,
      summary: `Razer Chroma / OpenRGB — Keycap Accent: ${accentLed.hex} (${accentLed.rgbLabel}) | Desk Pad Glow: ${ambientLed.hex} (${ambientLed.rgbLabel})`,
    },
  };

  // Clean CSS Custom Properties snippet
  const bgBaseHex = recommendedOsMode === 'dark' ? rgbToHex(Math.min(26, shadowSwatch.r), Math.min(28, shadowSwatch.g), Math.min(34, shadowSwatch.b)) : '#F6F7F9';
  const surfaceHex = recommendedOsMode === 'dark' ? rgbToHex(clampByte(shadowSwatch.r * 0.65 + 18), clampByte(shadowSwatch.g * 0.65 + 20), clampByte(shadowSwatch.b * 0.65 + 24)) : '#FFFFFF';
  const textHex = recommendedOsMode === 'dark' ? '#F3F4F6' : '#111827';
  const label = (options.title || 'PrettyScreens Desk Theme').replace(/\*\//g, '');

  const cssSnippet = [
    `/* ${label} — Desk & UI Color Tokens */`,
    ':root {',
    `  --desk-bg: ${bgBaseHex};`,
    `  --desk-surface: ${surfaceHex};`,
    `  --desk-text: ${textHex};`,
    `  --desk-accent: ${winHex};`,
    `  --desk-accent-ink: ${inkOnAccent};`,
    `  --desk-led-ambient: ${ambientLed.hex};`,
    `  --desk-led-key: ${accentLed.hex};`,
    `  --desk-highlight: ${highlightSwatch.hex};`,
    '}',
  ].join('\n');

  // VS Code workbench.colorCustomizations JSON snippet
  const vsThemeObj = {
    'workbench.colorCustomizations': {
      'titleBar.activeBackground': bgBaseHex,
      'titleBar.activeForeground': textHex,
      'activityBar.background': bgBaseHex,
      'activityBar.activeBorder': winHex,
      'statusBar.background': winHex,
      'statusBar.foreground': inkOnAccent,
      focusBorder: winHex,
      'button.background': winHex,
      'button.foreground': inkOnAccent,
      'editor.selectionBackground': `${winHex}3D`,
    },
  };
  const vsCodeSnippet = JSON.stringify(vsThemeObj, null, 2);

  return {
    swatches: list,
    accentSwatch,
    osTheme,
    led,
    cssSnippet,
    vsCodeSnippet,
  };
}

/**
 * Convenience helper: extract 5 dominant colors from RGBA pixels and build full DeskThemeBundle.
 */
export function analyzeRgbaForDeskTheme(
  rgba: Uint8ClampedArray,
  options: { mood?: LedMoodMode; title?: string; count?: number } = {},
): DeskThemeBundle {
  const swatches = extractDominantPalette(rgba, options.count ?? 5);
  return buildDeskThemeBundle(swatches, options);
}

/**
 * Ranks portrait/phone wallpapers from the PrettyScreens gallery against an extracted desktop palette
 * using weighted color-distance + hue harmony + dark/light mood coherence.
 */
export function rankMatchingPhoneWallpapers(
  swatches: ReadonlyArray<PaletteSwatch>,
  phoneCandidates: ReadonlyArray<PhoneWallpaperCandidate>,
  { excludeSlug = '', limit = 4 } = {},
): RankedPhoneMatch[] {
  if (!swatches.length || !phoneCandidates.length) return [];

  const accent = swatches.find((s) => s.role === 'Primary Accent') || swatches[0];
  const shadow = swatches.find((s) => s.role === 'Shadow / OLED Base') || swatches[0];
  const ambient = swatches.find((s) => s.role === 'Ambient / Wall Wash') || swatches[Math.min(1, swatches.length - 1)];
  const targetIsDark = swatches.reduce((acc, s) => acc + s.luminance * (s.sharePct / 100), 0) < 0.25;

  const targetPoints: { rgb: RgbTuple; weight: number }[] = [
    { rgb: [accent.r, accent.g, accent.b], weight: 0.45 },
    { rgb: [ambient.r, ambient.g, ambient.b], weight: 0.35 },
    { rgb: [shadow.r, shadow.g, shadow.b], weight: 0.2 },
  ];

  const scored: RankedPhoneMatch[] = [];
  for (const cand of phoneCandidates) {
    if (!cand.slug || cand.slug === excludeSlug) continue;
    const candHexes = [cand.color, ...(cand.palette || [])].filter(Boolean);
    const candRgbs = candHexes.map(hexToRgb).filter((x): x is RgbTuple => Boolean(x));
    if (!candRgbs.length) continue;

    // Best weighted RGB distance from target key roles to candidate's palette
    let weightedDist = 0;
    for (const tp of targetPoints) {
      let bestD = Infinity;
      for (const cr of candRgbs) {
        const d = Math.hypot(tp.rgb[0] - cr[0], tp.rgb[1] - cr[1], tp.rgb[2] - cr[2]);
        if (d < bestD) bestD = d;
      }
      weightedDist += bestD * tp.weight;
    }

    // Hue & dark/light mood bonus
    const primaryCandRgb = candRgbs[0];
    const candLum = relativeLuminance(primaryCandRgb[0], primaryCandRgb[1], primaryCandRgb[2]);
    const candIsDark = candLum < 0.22 || (cand.tags || []).some((t) => /amoled|oled|dark/i.test(t));
    const moodPenalty = targetIsDark === candIsDark ? 0 : 28;

    const totalDist = weightedDist + moodPenalty;
    const matchPct = Math.round(clamp(100 - (totalDist / 260) * 100, 38, 99));
    const reason =
      targetIsDark && candIsDark
        ? 'Matched dark OLED mood & accent tone'
        : !targetIsDark && !candIsDark
          ? 'Matched airy palette & highlight warmth'
          : 'Harmonized accent hue';

    scored.push({
      slug: cand.slug,
      title: cand.title,
      thumb: cand.thumb,
      color: cand.color,
      matchPct,
      distance: Math.round(totalDist * 10) / 10,
      reason,
    });
  }

  return scored.sort((a, b) => a.distance - b.distance || a.slug.localeCompare(b.slug)).slice(0, limit);
}

/**
 * Computes realistic room surfaces, rear bias LED visibility, daytime window glare,
 * and an eye-comfort verdict for simulating how a wallpaper reads in:
 *  - Dark Room + Bias LED (on or off)
 *  - Dim Evening Studio
 *  - Bright Daylight Office
 */
export function evaluateAmbientLighting(
  swatches: ReadonlyArray<PaletteSwatch>,
  roomMode: RoomLightingMode = 'dark-bias',
  options: { biasLedOn?: boolean; mood?: LedMoodMode } = {},
): AmbientLightingProfile {
  const mode: RoomLightingMode =
    roomMode === 'bright-office' || roomMode === 'dim-studio' ? roomMode : 'dark-bias';
  const biasLedOn = options.biasLedOn !== false;
  const mood: LedMoodMode =
    options.mood === 'vibrant' || options.mood === 'warm-cinema' ? options.mood : 'balanced';

  const weightedLuminance =
    swatches.length > 0
      ? Math.round(
          clamp(
            swatches.reduce((acc, s) => acc + s.luminance * (s.sharePct / 100), 0),
            0,
            1,
          ) * 1000,
        ) / 1000
      : 0.12;

  const isDarkWallpaper = weightedLuminance < 0.2;
  const isBrightWallpaper = weightedLuminance > 0.42;
  const moodBoost = mood === 'vibrant' ? 1.18 : mood === 'warm-cinema' ? 0.84 : 1.0;

  if (mode === 'bright-office') {
    const ledGlowAlpha = biasLedOn ? Math.round(clamp(0.11 * moodBoost, 0.07, 0.15) * 100) / 100 : 0;
    const screenGlareAlpha = isDarkWallpaper ? 0.23 : isBrightWallpaper ? 0.11 : 0.16;
    const recommendedMonitorBrightnessPct = isDarkWallpaper ? 90 : isBrightWallpaper ? 75 : 85;
    const comfortGrade: AmbientComfortGrade = isDarkWallpaper ? 'caution' : isBrightWallpaper ? 'optimal' : 'good';
    const comfortBadge =
      comfortGrade === 'optimal'
        ? 'Daylight Optimal'
        : comfortGrade === 'good'
          ? 'Daylight Ready'
          : 'Glare Alert';
    const verdict = isDarkWallpaper
      ? 'Dark scenes show window reflection in sunlit rooms — use matte glass or boost brightness to ~90%.'
      : isBrightWallpaper
        ? 'Airy luminance stays crisp against bright office windows with minimal perceived glare.'
        : 'Midtone balance holds up well in daylight; rear RGB LEDs wash out so save power during the day.';

    return {
      roomMode: mode,
      biasLedOn,
      label: 'Bright Daylight Office',
      wallTopHex: '#E5ECF4',
      wallMidHex: '#D7E0EC',
      wallBottomHex: '#C4D0DF',
      deskTopHex: '#D8CFC2',
      deskBottomHex: '#C2B7A6',
      matFillHex: '#3A414E',
      standHex: '#94A3B8',
      standFootHex: '#7B8AA0',
      chassisHex: '#181C24',
      kbFillHex: '#2A303C',
      ledGlowAlpha,
      deskEdgeAlpha: biasLedOn ? 0.16 : 0,
      keyGlowAlpha: biasLedOn ? 0.22 : 0.08,
      screenGlareAlpha,
      daylightBeamAlpha: 0.34,
      shadowAlpha: 0.28,
      weightedLuminance,
      recommendedMonitorBrightnessPct,
      recommendedBiasLedPct: 0,
      comfortGrade,
      comfortBadge,
      verdict,
    };
  }

  if (mode === 'dim-studio') {
    const baseLed = biasLedOn ? clamp(0.36 * moodBoost, 0.24, 0.48) : 0;
    const recommendedMonitorBrightnessPct = isDarkWallpaper ? 58 : isBrightWallpaper ? 45 : 52;
    const recommendedBiasLedPct = biasLedOn ? (mood === 'warm-cinema' ? 38 : 48) : 0;
    const comfortGrade: AmbientComfortGrade = biasLedOn ? 'optimal' : 'good';
    const comfortBadge = biasLedOn ? 'Evening Optimal' : 'Evening Balanced';
    const verdict = biasLedOn
      ? 'Soft warm room fill + rear bias lighting keeps OLED shadows rich without pupil fatigue.'
      : 'Dim room stays comfortable for midtones; enabling rear bias LEDs deepens perceived screen contrast.';

    return {
      roomMode: mode,
      biasLedOn,
      label: biasLedOn ? 'Dim Evening Studio' : 'Dim Studio (LED Off)',
      wallTopHex: '#1B1E28',
      wallMidHex: '#232430',
      wallBottomHex: '#2C2A35',
      deskTopHex: '#332C28',
      deskBottomHex: '#1F1B19',
      matFillHex: '#13161E',
      standHex: '#333A48',
      standFootHex: '#3D4556',
      chassisHex: '#0C0E13',
      kbFillHex: '#1A1F2A',
      ledGlowAlpha: Math.round(baseLed * 100) / 100,
      deskEdgeAlpha: biasLedOn ? 0.38 : 0,
      keyGlowAlpha: biasLedOn ? 0.52 : 0.18,
      screenGlareAlpha: 0.04,
      daylightBeamAlpha: 0.08,
      shadowAlpha: 0.52,
      weightedLuminance,
      recommendedMonitorBrightnessPct,
      recommendedBiasLedPct,
      comfortGrade,
      comfortBadge,
      verdict,
    };
  }

  // Dark Room + Bias LED (default)
  const baseLed = biasLedOn ? clamp(0.58 * moodBoost, 0.36, 0.72) : 0;
  const recommendedMonitorBrightnessPct = isDarkWallpaper ? 36 : isBrightWallpaper ? 24 : 30;
  const recommendedBiasLedPct = biasLedOn ? (mood === 'warm-cinema' ? 42 : mood === 'vibrant' ? 68 : 55) : 0;

  let comfortGrade: AmbientComfortGrade;
  let comfortBadge: string;
  let verdict: string;

  if (!biasLedOn) {
    comfortGrade = 'caution';
    comfortBadge = 'Eye-Strain Risk';
    verdict = isBrightWallpaper
      ? 'Harsh bright monitor against pitch-dark wall — turn on rear Bias LED or switch to a dark wallpaper.'
      : 'Pitch-dark room spikes screen-to-wall contrast; enable rear Bias LED at 40–55% to relax eye strain.';
  } else if (isBrightWallpaper) {
    comfortGrade = 'caution';
    comfortBadge = 'High Screen Glare';
    verdict = 'Bright wallpaper in a dark room feels intense — dim monitor to ~25% or pick a dark OLED scene.';
  } else {
    comfortGrade = 'optimal';
    comfortBadge = 'Night Eye-Comfort';
    verdict = isDarkWallpaper
      ? 'Ideal dark-room OLED pairing — rear bias LED softens eye strain while pure blacks stay ink-deep.'
      : 'Balanced dark-room framing — rear bias glow anchors peripheral vision and sharpens perceived contrast.';
  }

  return {
    roomMode: mode,
    biasLedOn,
    label: biasLedOn ? 'Dark Room + Bias LED' : 'Dark Room (LED Off)',
    wallTopHex: '#080A0F',
    wallMidHex: '#0D1017',
    wallBottomHex: '#131722',
    deskTopHex: '#171B24',
    deskBottomHex: '#0B0D13',
    matFillHex: '#0A0C12',
    standHex: '#1E232F',
    standFootHex: '#252B39',
    chassisHex: '#090B0F',
    kbFillHex: '#151922',
    ledGlowAlpha: Math.round(baseLed * 100) / 100,
    deskEdgeAlpha: biasLedOn ? 0.55 : 0,
    keyGlowAlpha: biasLedOn ? 0.68 : 0.24,
    screenGlareAlpha: 0,
    daylightBeamAlpha: 0,
    shadowAlpha: 0.74,
    weightedLuminance,
    recommendedMonitorBrightnessPct,
    recommendedBiasLedPct,
    comfortGrade,
    comfortBadge,
    verdict,
  };
}

