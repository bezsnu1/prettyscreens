#!/usr/bin/env node
// Automated vertical 2:3 (1000x1500) Pinterest Pin generator with realistic phone / desk monitor
// mockups, extracted HEX palette chips, AMOLED battery-saver badges, and clean editorial typography.
//
// Usage:
//   node scripts/generate-pinterest-pins.mjs <slug...> [--style auto|phone|desk] [--out <dir>] [--force] [--remote]
//   node scripts/generate-pinterest-pins.mjs --limit 10 --out ./scratch-pins --remote
//   npm run pins:generate -- grand-canyon-horseshoe-bend-colorado-sunset-triple-48x9 --out ./tmp-pins --remote
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { CONTENT_DIR, PUBLIC_DIR, ROOT, exists } from './lib.mjs';
import { SITE } from '../src/site.config.mjs';

export const PIN_WIDTH = 1000;
export const PIN_HEIGHT = 1500;
const FONT_STACK = 'Liberation Sans, DejaVu Sans, Inter, Segoe UI, Arial, sans-serif';
const MONO_STACK = 'Liberation Mono, DejaVu Sans Mono, monospace';

const esc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const safeHex = (hex, fallback = '#18181c') =>
  typeof hex === 'string' && /^#[0-9a-f]{6}$/i.test(hex.trim()) ? hex.trim().toLowerCase() : fallback;

/**
 * Picks the optimal pin mockup style from wallpaper dimensions.
 */
export function resolvePinStyle(meta, requestedStyle = 'auto') {
  if (requestedStyle === 'phone' || requestedStyle === 'desk') return requestedStyle;
  if (meta.orientation === 'portrait' || meta.height > meta.width) return 'phone';
  return 'desk';
}

/**
 * Classifies display format badge text from wallpaper dimensions & metadata.
 */
export function resolvePinFormatBadge(meta, amoledScore = null) {
  const w = Number(meta.width) || 3840;
  const h = Number(meta.height) || 2160;
  const ratio = w / Math.max(1, h);
  let base;
  if (meta.orientation === 'portrait' || h > w) {
    base = `QHD+ PHONE · ${w}×${h}`;
  } else if (ratio >= 4.4) {
    base = `TRIPLE MONITOR 48:9 · ${w}×${h}`;
  } else if (ratio >= 2.85) {
    base = `DUAL MONITOR 32:9 · ${w}×${h}`;
  } else if (ratio >= 2.0) {
    base = `ULTRAWIDE 21:9 · ${w}×${h}`;
  } else if (w >= 3840) {
    base = `TRUE 4K DESKTOP · ${w}×${h}`;
  } else {
    base = `HD DESKTOP · ${w}×${h}`;
  }
  if (amoledScore && amoledScore.tb >= 45) {
    return `${base} · ${amoledScore.tb}% OLED`;
  }
  return base;
}

/**
 * Word-wraps a wallpaper title cleanly into at most `maxLines` balanced lines.
 */
export function wrapPinTitle(title, maxCharsPerLine = 28, maxLines = 2) {
  const words = String(title || 'Wallpaper').trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  let idx = 0;
  for (; idx < words.length; idx++) {
    const word = words[idx];
    const candidate = cur ? `${cur} ${word}` : word;
    if (candidate.length <= maxCharsPerLine || !cur) {
      cur = candidate;
    } else if (lines.length < maxLines - 1) {
      lines.push(cur);
      cur = word;
    } else {
      break;
    }
  }
  if (cur && lines.length < maxLines) {
    lines.push(cur);
  }
  if (idx < words.length && lines.length > 0) {
    const last = lines[lines.length - 1];
    lines[lines.length - 1] =
      last.length > maxCharsPerLine - 1 ? `${last.slice(0, maxCharsPerLine - 1).trimEnd()}…` : `${last}…`;
  }
  return lines;
}

function pickHighContrastAccent(palette) {
  let best = '#e2e8f0';
  let bestLuma = 0;
  for (const raw of palette) {
    const hex = safeHex(raw, '');
    if (!hex) continue;
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    if (luma >= 120 && luma > bestLuma) {
      bestLuma = luma;
      best = hex;
    }
  }
  return best;
}

async function roundedImageBuffer(srcBuffer, width, height, radius, position = 'centre') {
  const resized = await sharp(srcBuffer, { limitInputPixels: 300_000_000 })
    .resize(width, height, { fit: 'cover', position })
    .png()
    .toBuffer();
  const mask = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
      <rect x="0" y="0" width="${width}" height="${height}" rx="${radius}" ry="${radius}" fill="#fff"/>
    </svg>`,
  );
  return sharp(resized)
    .composite([{ input: mask, blend: 'dest-in' }])
    .png()
    .toBuffer();
}

function buildPaletteRowSvg(palette, yCenter, withLabels = false) {
  const colors = (Array.isArray(palette) && palette.length ? palette : ['#18181c'])
    .slice(0, 5)
    .map((c) => safeHex(c));
  const step = withLabels ? 156 : 54;
  const totalW = (colors.length - 1) * step;
  const startX = Math.round(PIN_WIDTH / 2 - totalW / 2);

  if (withLabels) {
    return colors
      .map((hex, i) => {
        const cx = startX + i * step;
        return `
          <g>
            <rect x="${cx - 66}" y="${yCenter - 22}" width="132" height="44" rx="22" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.18)" stroke-width="1.5"/>
            <circle cx="${cx - 42}" cy="${yCenter}" r="12" fill="${hex}" stroke="rgba(255,255,255,0.45)" stroke-width="1.5"/>
            <text x="${cx + 12}" y="${yCenter + 6}" text-anchor="middle" font-family="${MONO_STACK}" font-size="16" font-weight="600" fill="#f1f5f9">${esc(hex.toUpperCase())}</text>
          </g>
        `;
      })
      .join('');
  }

  return colors
    .map((hex, i) => {
      const cx = startX + i * step;
      return `<circle cx="${cx}" cy="${yCenter}" r="14" fill="${hex}" stroke="rgba(255,255,255,0.55)" stroke-width="2"/>`;
    })
    .join('');
}

/**
 * Builds the vector SVG chrome & typography overlay for either Phone or Desk Monitor pin style.
 */
export function buildPinOverlaySvg({ style, meta, amoledScore = null }) {
  const titleLines = wrapPinTitle(meta.title, style === 'phone' ? 28 : 30, 2);
  const badgeText = resolvePinFormatBadge(meta, amoledScore);
  const categoryLabel = String(meta.category || 'wallpaper')
    .replace(/-/g, ' ')
    .replace(/\b\w/g, (m) => m.toUpperCase());
  const palette = Array.isArray(meta.palette) && meta.palette.length ? meta.palette : [meta.color || '#18181c'];
  const accent = pickHighContrastAccent(palette);
  const ratio = (Number(meta.width) || 3840) / Math.max(1, Number(meta.height) || 2160);

  if (style === 'phone') {
    const titleSvg = titleLines
      .map(
        (line, idx) =>
          `<text x="500" y="${1202 + idx * 54}" text-anchor="middle" font-family="${FONT_STACK}" font-size="44" font-weight="700" fill="#ffffff">${esc(line)}</text>`,
      )
      .join('');
    const subY = titleLines.length > 1 ? 1304 : 1262;
    const palY = subY + 48;
    const badgeW = Math.min(860, Math.max(360, badgeText.length * 14 + 68));

    return `<svg xmlns="http://www.w3.org/2000/svg" width="${PIN_WIDTH}" height="${PIN_HEIGHT}">
      <defs>
        <linearGradient id="bgShade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#050608" stop-opacity="0.58"/>
          <stop offset="52%" stop-color="#050608" stop-opacity="0.28"/>
          <stop offset="76%" stop-color="#050608" stop-opacity="0.86"/>
          <stop offset="100%" stop-color="#050608" stop-opacity="0.97"/>
        </linearGradient>
      </defs>
      <rect width="1000" height="1500" fill="url(#bgShade)"/>

      <!-- Top format badge -->
      <rect x="${Math.round(500 - badgeW / 2)}" y="44" width="${badgeW}" height="46" rx="23" fill="rgba(12,14,18,0.72)" stroke="rgba(255,255,255,0.22)" stroke-width="1.5"/>
      <text x="500" y="74" text-anchor="middle" font-family="${FONT_STACK}" font-size="20" font-weight="700" letter-spacing="1.4" fill="#f8fafc">${esc(badgeText)}</text>

      <!-- Phone titanium outer bezel + drop shadow -->
      <rect x="254" y="122" width="492" height="994" rx="70" fill="rgba(0,0,0,0.45)"/>
      <rect x="262" y="116" width="476" height="986" rx="64" fill="#14151a" stroke="rgba(255,255,255,0.28)" stroke-width="3"/>

      <!-- Lock screen overlay (placed on top of composited phone screen in a second pass? No, rendered in foreground SVG!) -->
      <!-- Bottom typography block -->
      ${titleSvg}
      <text x="500" y="${subY}" text-anchor="middle" font-family="${FONT_STACK}" font-size="23" font-weight="500" fill="#cbd5e1">${esc(categoryLabel)} · Free Full-Res Download · Zero Watermarks</text>
      ${buildPaletteRowSvg(palette, palY, false)}

      <!-- Brand footer bar -->
      <line x1="72" y1="1406" x2="928" y2="1406" stroke="rgba(255,255,255,0.14)" stroke-width="1.5"/>
      <text x="72" y="1456" font-family="${FONT_STACK}" font-size="26" font-weight="700" letter-spacing="1" fill="#ffffff">${esc(SITE.name.toUpperCase())}</text>
      <rect x="698" y="1424" width="230" height="46" rx="23" fill="${accent}"/>
      <text x="813" y="1454" text-anchor="middle" font-family="${FONT_STACK}" font-size="20" font-weight="700" fill="#090a0d">prettyscreens.com</text>
    </svg>`;
  }

  // Desk Monitor style (supports Single 4K / 21:9, Dual 32:9, and Triple 48:9)
  const isTriple = ratio >= 4.4;
  const isDual = !isTriple && ratio >= 2.85;
  const titleSvg = titleLines
    .map(
      (line, idx) =>
        `<text x="500" y="${178 + idx * 58}" text-anchor="middle" font-family="${FONT_STACK}" font-size="46" font-weight="700" fill="#ffffff">${esc(line)}</text>`,
    )
    .join('');
  const badgeW = Math.min(880, Math.max(400, badgeText.length * 14 + 68));

  let monitorFrameSvg = '';
  if (isTriple) {
    // Triple 48:9 monitor housing (920x200 at x=40, y=322) + 3 monitor stands + detail card frame (840x360 at x=80, y=630)
    monitorFrameSvg = `
      <rect x="34" y="318" width="932" height="218" rx="18" fill="#121318" stroke="rgba(255,255,255,0.24)" stroke-width="2.5"/>
      <rect x="180" y="536" width="26" height="44" rx="4" fill="#1e2028"/>
      <rect x="148" y="576" width="90" height="10" rx="5" fill="#2b2e3a"/>
      <rect x="487" y="536" width="26" height="44" rx="4" fill="#1e2028"/>
      <rect x="455" y="576" width="90" height="10" rx="5" fill="#2b2e3a"/>
      <rect x="794" y="536" width="26" height="44" rx="4" fill="#1e2028"/>
      <rect x="762" y="576" width="90" height="10" rx="5" fill="#2b2e3a"/>
      <text x="500" y="622" text-anchor="middle" font-family="${FONT_STACK}" font-size="18" font-weight="700" letter-spacing="1.6" fill="#94a3b8">100% ZOOM ARTWORK DETAIL · 48:9 PANORAMA</text>
      <rect x="74" y="644" width="852" height="392" rx="22" fill="#121318" stroke="rgba(255,255,255,0.2)" stroke-width="2"/>
    `;
  } else if (isDual) {
    // Dual 32:9 monitor housing (900x268 at x=50, y=316) + 2 stands + detail card (840x340 at x=80, y=682)
    monitorFrameSvg = `
      <rect x="44" y="310" width="912" height="284" rx="18" fill="#121318" stroke="rgba(255,255,255,0.24)" stroke-width="2.5"/>
      <rect x="275" y="594" width="30" height="44" rx="4" fill="#1e2028"/>
      <rect x="235" y="634" width="110" height="10" rx="5" fill="#2b2e3a"/>
      <rect x="695" y="594" width="30" height="44" rx="4" fill="#1e2028"/>
      <rect x="655" y="634" width="110" height="10" rx="5" fill="#2b2e3a"/>
      <text x="500" y="676" text-anchor="middle" font-family="${FONT_STACK}" font-size="18" font-weight="700" letter-spacing="1.6" fill="#94a3b8">100% ZOOM DETAIL · DUAL 32:9 PANORAMA</text>
      <rect x="74" y="698" width="852" height="340" rx="22" fill="#121318" stroke="rgba(255,255,255,0.2)" stroke-width="2"/>
    `;
  } else {
    // Standard 4K / 21:9 studio monitor (880x506 at x=60, y=346) + aluminum stand
    monitorFrameSvg = `
      <ellipse cx="500" cy="968" rx="240" ry="18" fill="rgba(0,0,0,0.52)"/>
      <rect x="448" y="870" width="104" height="84" rx="8" fill="#22252e"/>
      <rect x="360" y="948" width="280" height="16" rx="8" fill="#323644"/>
      <rect x="50" y="336" width="900" height="538" rx="24" fill="#121318" stroke="rgba(255,255,255,0.26)" stroke-width="3"/>
    `;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${PIN_WIDTH}" height="${PIN_HEIGHT}">
    <defs>
      <linearGradient id="deskBg" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#06070a" stop-opacity="0.86"/>
        <stop offset="35%" stop-color="#06070a" stop-opacity="0.45"/>
        <stop offset="72%" stop-color="#06070a" stop-opacity="0.72"/>
        <stop offset="100%" stop-color="#06070a" stop-opacity="0.96"/>
      </linearGradient>
    </defs>
    <rect width="1000" height="1500" fill="url(#deskBg)"/>

    <!-- Top badge & editorial title -->
    <rect x="${Math.round(500 - badgeW / 2)}" y="52" width="${badgeW}" height="46" rx="23" fill="rgba(12,14,18,0.78)" stroke="rgba(255,255,255,0.24)" stroke-width="1.5"/>
    <text x="500" y="82" text-anchor="middle" font-family="${FONT_STACK}" font-size="20" font-weight="700" letter-spacing="1.4" fill="#f8fafc">${esc(badgeText)}</text>
    ${titleSvg}
    <text x="500" y="${titleLines.length > 1 ? 286 : 238}" text-anchor="middle" font-family="${FONT_STACK}" font-size="23" font-weight="500" fill="#cbd5e1">${esc(categoryLabel)} · Crisp at 100% Zoom · Zero Watermarks</text>

    <!-- Studio Monitor Mockup Frame -->
    ${monitorFrameSvg}

    <!-- Extracted Desk LED Color Palette Section -->
    <text x="500" y="1142" text-anchor="middle" font-family="${FONT_STACK}" font-size="18" font-weight="700" letter-spacing="2" fill="#94a3b8">MATCHING DESK LED HEX PALETTE</text>
    ${buildPaletteRowSvg(palette, 1200, true)}

    <!-- Sub-caption + Brand Footer -->
    <text x="500" y="1312" text-anchor="middle" font-family="${FONT_STACK}" font-size="24" font-weight="600" fill="#e2e8f0">Free Full-Resolution Download · No Account Needed</text>
    <line x1="68" y1="1386" x2="932" y2="1386" stroke="rgba(255,255,255,0.14)" stroke-width="1.5"/>
    <text x="68" y="1444" font-family="${FONT_STACK}" font-size="28" font-weight="700" letter-spacing="1.2" fill="#ffffff">${esc(SITE.name.toUpperCase())}</text>
    <rect x="692" y="1410" width="240" height="48" rx="24" fill="${accent}"/>
    <text x="812" y="1442" text-anchor="middle" font-family="${FONT_STACK}" font-size="21" font-weight="700" fill="#090a0d">prettyscreens.com</text>
  </svg>`;
}

function buildForegroundChromeSvg(style, ratio) {
  if (style === 'phone') {
    // Realistic iPhone Lock Screen clock, widgets, Dynamic Island & bottom buttons on top of the screen
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${PIN_WIDTH}" height="${PIN_HEIGHT}">
      <rect x="438" y="152" width="124" height="32" rx="16" fill="#050507"/>
      <text x="500" y="232" text-anchor="middle" font-family="${FONT_STACK}" font-size="24" font-weight="600" fill="#ffffff" fill-opacity="0.92">Friday, December 25</text>
      <text x="500" y="328" text-anchor="middle" font-family="${FONT_STACK}" font-size="108" font-weight="700" letter-spacing="-3" fill="#ffffff">09:41</text>
      <rect x="336" y="352" width="102" height="36" rx="18" fill="rgba(10,12,16,0.44)" stroke="rgba(255,255,255,0.26)" stroke-width="1.5"/>
      <text x="387" y="376" text-anchor="middle" font-family="${FONT_STACK}" font-size="17" font-weight="600" fill="#ffffff">21° Clear</text>
      <rect x="450" y="352" width="96" height="36" rx="18" fill="rgba(10,12,16,0.44)" stroke="rgba(255,255,255,0.26)" stroke-width="1.5"/>
      <text x="498" y="376" text-anchor="middle" font-family="${FONT_STACK}" font-size="17" font-weight="600" fill="#ffffff">94% OLED</text>
      <rect x="558" y="352" width="104" height="36" rx="18" fill="rgba(10,12,16,0.44)" stroke="rgba(255,255,255,0.26)" stroke-width="1.5"/>
      <text x="610" y="376" text-anchor="middle" font-family="${FONT_STACK}" font-size="17" font-weight="600" fill="#ffffff">3 Events</text>
      <circle cx="332" cy="1028" r="26" fill="rgba(10,12,16,0.48)" stroke="rgba(255,255,255,0.26)" stroke-width="1.5"/>
      <circle cx="668" cy="1028" r="26" fill="rgba(10,12,16,0.48)" stroke="rgba(255,255,255,0.26)" stroke-width="1.5"/>
      <rect x="424" y="1062" width="152" height="6" rx="3" fill="rgba(255,255,255,0.85)"/>
    </svg>`;
  }

  if (ratio >= 4.4) {
    // Two crisp physical monitor bezel dividers for Triple 48:9
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${PIN_WIDTH}" height="${PIN_HEIGHT}">
      <rect x="346" y="328" width="9" height="196" fill="#0d0e12"/>
      <rect x="645" y="328" width="9" height="196" fill="#0d0e12"/>
    </svg>`;
  }

  if (ratio >= 2.85) {
    // Crisp physical center bezel divider for Dual 32:9
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${PIN_WIDTH}" height="${PIN_HEIGHT}">
      <rect x="495" y="320" width="10" height="264" fill="#0d0e12"/>
    </svg>`;
  }

  // Clean macOS top bar + floating dock over 16:9 / 21:9 studio monitor
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${PIN_WIDTH}" height="${PIN_HEIGHT}">
    <rect x="64" y="350" width="872" height="30" rx="12" fill="rgba(10,12,16,0.52)"/>
    <circle cx="88" cy="365" r="5" fill="#ff5f56"/>
    <circle cx="105" cy="365" r="5" fill="#ffbd2e"/>
    <circle cx="122" cy="365" r="5" fill="#27c93f"/>
    <text x="916" y="370" text-anchor="end" font-family="${MONO_STACK}" font-size="14" font-weight="600" fill="#f8fafc">09:41</text>
    <rect x="352" y="800" width="296" height="44" rx="14" fill="rgba(16,18,24,0.62)" stroke="rgba(255,255,255,0.2)" stroke-width="1.5"/>
    <rect x="368" y="810" width="24" height="24" rx="6" fill="rgba(255,255,255,0.34)"/>
    <rect x="404" y="810" width="24" height="24" rx="6" fill="rgba(255,255,255,0.28)"/>
    <rect x="440" y="810" width="24" height="24" rx="6" fill="rgba(255,255,255,0.34)"/>
    <rect x="476" y="810" width="24" height="24" rx="6" fill="rgba(255,255,255,0.28)"/>
    <rect x="512" y="810" width="24" height="24" rx="6" fill="rgba(255,255,255,0.34)"/>
    <rect x="548" y="810" width="24" height="24" rx="6" fill="rgba(255,255,255,0.28)"/>
    <rect x="584" y="810" width="24" height="24" rx="6" fill="rgba(255,255,255,0.34)"/>
    <rect x="614" y="810" width="20" height="24" rx="6" fill="rgba(56,189,248,0.62)"/>
  </svg>`;
}

async function loadSourceBuffer(slug, meta, allowRemote) {
  const biggest = [...(meta.downloads || [])].sort((a, b) => b.width * b.height - a.width * a.height)[0];
  const localCandidates = [
    biggest ? path.join(PUBLIC_DIR, '..', biggest.file.replace(/^\/+/, '')) : null,
    path.join(PUBLIC_DIR, slug, 'preview.webp'),
    path.join(PUBLIC_DIR, slug, 'thumb.webp'),
  ].filter(Boolean);

  for (const candidate of localCandidates) {
    if (await exists(candidate)) {
      return fs.readFile(candidate);
    }
  }

  if (!allowRemote) {
    throw new Error(`Local source missing for ${slug} (pass --remote to fetch from ${SITE.imageBase})`);
  }

  const base = (process.env.PUBLIC_IMAGE_BASE || SITE.imageBase || '').replace(/\/$/, '');
  const rel = (meta.preview || `/wallpapers/${slug}/preview.webp`).replace(/^\/+/, '');
  const res = await fetch(`${base}/${rel}`);
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${base}/${rel}`);
  return Buffer.from(await res.arrayBuffer());
}

/**
 * Generates a single 1000x1500 (2:3) Pinterest Pin JPEG buffer from raw source image + wallpaper metadata.
 */
export async function renderPinterestPinBuffer({
  sourceBuffer,
  meta,
  style = 'auto',
  amoledScore = null,
  maxBytes = 240 * 1024,
}) {
  const resolvedStyle = resolvePinStyle(meta, style);
  const ratio = (Number(meta.width) || 3840) / Math.max(1, Number(meta.height) || 2160);

  // 1. Atmospheric blurred backdrop derived directly from the wallpaper
  const backdrop = await sharp(sourceBuffer, { limitInputPixels: 300_000_000 })
    .resize(PIN_WIDTH, PIN_HEIGHT, { fit: 'cover', position: 'centre' })
    .blur(26)
    .modulate({ brightness: 0.65, saturation: 1.15 })
    .png()
    .toBuffer();

  const overlaySvg = Buffer.from(buildPinOverlaySvg({ style: resolvedStyle, meta, amoledScore }));
  const fgChromeSvg = Buffer.from(buildForegroundChromeSvg(resolvedStyle, ratio));

  const layers = [{ input: overlaySvg, top: 0, left: 0 }];

  if (resolvedStyle === 'phone') {
    const phoneScreen = await roundedImageBuffer(sourceBuffer, 444, 954, 52, sharp.strategy.attention);
    layers.push({ input: phoneScreen, top: 132, left: 278 });
    layers.push({ input: fgChromeSvg, top: 0, left: 0 });
  } else if (ratio >= 4.4) {
    // Triple 48:9 panorama strip + crisp 1:1 center detail inset
    const pano = await roundedImageBuffer(sourceBuffer, 912, 196, 10, 'centre');
    const detail = await roundedImageBuffer(sourceBuffer, 832, 372, 16, sharp.strategy.attention);
    layers.push({ input: pano, top: 328, left: 44 });
    layers.push({ input: detail, top: 654, left: 84 });
    layers.push({ input: fgChromeSvg, top: 0, left: 0 });
  } else if (ratio >= 2.85) {
    // Dual 32:9 panorama strip + crisp detail inset
    const pano = await roundedImageBuffer(sourceBuffer, 892, 264, 10, 'centre');
    const detail = await roundedImageBuffer(sourceBuffer, 832, 320, 16, sharp.strategy.attention);
    layers.push({ input: pano, top: 320, left: 54 });
    layers.push({ input: detail, top: 708, left: 84 });
    layers.push({ input: fgChromeSvg, top: 0, left: 0 });
  } else {
    // 16:9 / 21:9 studio desktop screen
    const screen = await roundedImageBuffer(sourceBuffer, 872, 510, 14, sharp.strategy.attention);
    layers.push({ input: screen, top: 350, left: 64 });
    layers.push({ input: fgChromeSvg, top: 0, left: 0 });
  }

  const composed = await sharp(backdrop).composite(layers).png().toBuffer();

  // Step mozjpeg quality down cleanly to stay crisp and lightweight for Pinterest
  let jpg;
  for (const quality of [86, 80, 74, 66]) {
    jpg = await sharp(composed).jpeg({ quality, mozjpeg: true, chromaSubsampling: '4:2:0' }).toBuffer();
    if (jpg.length <= maxBytes) break;
  }
  return { buffer: jpg, style: resolvedStyle, width: PIN_WIDTH, height: PIN_HEIGHT };
}

export async function generatePinterestPin(slug, opts = {}) {
  const {
    style = 'auto',
    outDir = null,
    force = false,
    allowRemote = false,
    amoledScores = {},
  } = opts;
  const metaPath = path.join(CONTENT_DIR, `${slug}.json`);
  const meta = JSON.parse(await fs.readFile(metaPath, 'utf8'));
  const targetDir = outDir ? path.resolve(outDir) : path.join(PUBLIC_DIR, slug);
  const outPath = outDir ? path.join(targetDir, `${slug}-pin.jpg`) : path.join(targetDir, 'pin-mockup.jpg');

  if (!force && (await exists(outPath))) {
    return { slug, outPath, skipped: true };
  }

  const sourceBuffer = await loadSourceBuffer(slug, meta, allowRemote);
  const rendered = await renderPinterestPinBuffer({
    sourceBuffer,
    meta,
    style,
    amoledScore: amoledScores[slug] || null,
  });
  await fs.mkdir(targetDir, { recursive: true });
  await fs.writeFile(outPath, rendered.buffer);
  return {
    slug,
    outPath,
    style: rendered.style,
    bytes: rendered.buffer.length,
    width: rendered.width,
    height: rendered.height,
    skipped: false,
  };
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) ===
    path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));

if (isMain) {
  const args = process.argv.slice(2);
  const flagValue = (name) => {
    const idx = args.indexOf(name);
    return idx >= 0 ? args[idx + 1] : null;
  };
  const style = flagValue('--style') || 'auto';
  const outDir = flagValue('--out');
  const limit = Number(flagValue('--limit') || 0);
  const force = args.includes('--force');
  const allowRemote = args.includes('--remote');

  const skipValFlags = new Set(['--style', '--out', '--limit']);
  const slugs = [];
  for (let i = 0; i < args.length; i++) {
    if (skipValFlags.has(args[i])) {
      i++;
      continue;
    }
    if (args[i].startsWith('--')) continue;
    slugs.push(args[i]);
  }

  const amoledPath = path.join(ROOT, 'src', 'data', 'amoled-scores.json');
  const amoledScores = (await exists(amoledPath))
    ? JSON.parse(await fs.readFile(amoledPath, 'utf8'))
    : {};
  const retiredPath = path.join(ROOT, 'src', 'data', 'retired.json');
  const retired = new Set(JSON.parse(await fs.readFile(retiredPath, 'utf8')));

  let targets = slugs;
  if (!targets.length) {
    const all = (await fs.readdir(CONTENT_DIR))
      .filter((f) => f.endsWith('.json'))
      .map((f) => f.replace(/\.json$/, ''))
      .filter((s) => !retired.has(s))
      .sort();
    targets = limit > 0 ? all.slice(0, limit) : all;
  }

  let created = 0;
  let skipped = 0;
  for (const slug of targets) {
    try {
      const res = await generatePinterestPin(slug, { style, outDir, force, allowRemote, amoledScores });
      if (res.skipped) skipped++;
      else {
        created++;
        console.log(`✓ ${res.slug} [${res.style}] → ${res.outPath} (${Math.round(res.bytes / 1024)} KB)`);
      }
    } catch (err) {
      console.warn(`skip ${slug}: ${err.message}`);
    }
  }
  console.log(`Done: ${created} pin(s) generated, ${skipped} skipped.`);
}
