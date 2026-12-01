export type SceneType =
  | 'mountains'
  | 'forest'
  | 'waves'
  | 'dunes'
  | 'ribbons'
  | 'bauhaus'
  | 'spheres'
  | 'topo'
  | 'gradient';

export type FocalType = 'none' | 'sun' | 'crescent' | 'eclipse' | 'planet' | 'prism';

export interface StudioPalette {
  id: string;
  name: string;
  bg: string;
  accent: string;
  deep: string;
  glow: string;
}

export interface StudioConfig {
  width: number;
  height: number;
  scene: SceneType;
  focal: FocalType;
  bg: string;
  accent: string;
  deep: string;
  glow: string;
  layers: number;
  seed: number;
  stars: number;
  mist: number;
  aurora: boolean;
  grain: number;
  focalX: number; // 15..85 (%)
  focalY: number; // 15..65 (%)
  focalScale: number; // 50..160 (%)
}

export const STUDIO_PALETTES: StudioPalette[] = [
  { id: 'nordic', name: 'Nordic Midnight', bg: '#0c1c38', accent: '#3a6ea5', deep: '#060c18', glow: '#e6f2ff' },
  { id: 'amoled-crimson', name: 'AMOLED Crimson', bg: '#050507', accent: '#e84855', deep: '#020203', glow: '#ff9b54' },
  { id: 'terracotta', name: 'Sunset Terracotta', bg: '#c8623b', accent: '#e89b5a', deep: '#4a1c14', glow: '#fff1cc' },
  { id: 'emerald', name: 'Emerald Taiga', bg: '#2f6353', accent: '#6fa892', deep: '#0a1f19', glow: '#ecf8f0' },
  { id: 'aegean', name: 'Aegean Cobalt', bg: '#164285', accent: '#3d8be0', deep: '#071b3d', glow: '#e8f4ff' },
  { id: 'cosmic', name: 'Cosmic Violet', bg: '#1f1242', accent: '#9854d8', deep: '#0d061f', glow: '#f2c8ff' },
  { id: 'alabaster', name: 'Alabaster Light', bg: '#f2eee7', accent: '#c96b45', deep: '#242220', glow: '#ffffff' },
  { id: 'obsidian-gold', name: 'Obsidian Gold', bg: '#0a0a0c', accent: '#d49a42', deep: '#030304', glow: '#ffe4a8' },
];

export const DEFAULT_CONFIG: StudioConfig = {
  width: 3840,
  height: 2160,
  scene: 'mountains',
  focal: 'crescent',
  bg: STUDIO_PALETTES[0].bg,
  accent: STUDIO_PALETTES[0].accent,
  deep: STUDIO_PALETTES[0].deep,
  glow: STUDIO_PALETTES[0].glow,
  layers: 5,
  seed: 42,
  stars: 110,
  mist: 45,
  aurora: false,
  grain: 6,
  focalX: 72,
  focalY: 26,
  focalScale: 100,
};

function seededRand(seed: number): () => number {
  let s = (Math.floor(seed) >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [16, 24, 40];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return '#' + [clamp(r), clamp(g), clamp(b)].map((v) => v.toString(16).padStart(2, '0')).join('');
}

export function mixHex(c1: string, c2: string, t: number): string {
  const [r1, g1, b1] = hexToRgb(c1);
  const [r2, g2, b2] = hexToRgb(c2);
  const k = Math.max(0, Math.min(1, t));
  return rgbToHex(r1 + (r2 - r1) * k, g1 + (g2 - g1) * k, b1 + (b2 - b1) * k);
}

function sanitizeHex(hex: string, fallback: string): string {
  return /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : fallback;
}

function renderStars(w: number, h: number, count: number, seed: number, color: string): string {
  if (count <= 0) return '';
  const rand = seededRand(seed * 31 + 7);
  const maxY = h * 0.72;
  const unit = Math.min(w, h) / 1000;
  let out = '<g id="stars">';
  for (let i = 0; i < count; i++) {
    const x = (rand() * w).toFixed(1);
    const y = (rand() * maxY).toFixed(1);
    const r = ((0.6 + rand() * 1.6) * unit).toFixed(2);
    const op = (0.2 + rand() * 0.75).toFixed(2);
    out += `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" opacity="${op}"/>`;
  }
  out += '</g>';
  return out;
}

function renderAurora(w: number, h: number, accent: string, glow: string, seed: number): string {
  const rand = seededRand(seed * 19 + 3);
  const c1 = mixHex(accent, '#2ee8b7', 0.55);
  const c2 = mixHex(glow, '#38bdf8', 0.55);
  let paths = `<defs>
    <linearGradient id="st-aur" x1="0" y1="0" x2="1" y2="0.4">
      <stop offset="0%" stop-color="${c1}" stop-opacity="0"/>
      <stop offset="30%" stop-color="${c1}" stop-opacity="0.62"/>
      <stop offset="68%" stop-color="${c2}" stop-opacity="0.52"/>
      <stop offset="100%" stop-color="${accent}" stop-opacity="0"/>
    </linearGradient>
  </defs><g id="aurora" opacity="0.72">`;
  const ribbons = 8;
  for (let i = 0; i < ribbons; i++) {
    const t = i / ribbons;
    const y1 = h * (0.14 + t * 0.14 + (rand() - 0.5) * 0.03);
    const y2 = h * (0.28 + t * 0.16);
    const cy1 = h * (0.04 + t * 0.1);
    const cy2 = h * (0.42 + t * 0.12);
    const sw = (h * (0.055 - t * 0.004)).toFixed(1);
    paths += `<path d="M ${(-w * 0.08).toFixed(0)} ${y1.toFixed(0)} C ${(w * 0.3).toFixed(0)} ${cy1.toFixed(0)}, ${(w * 0.65).toFixed(0)} ${cy2.toFixed(0)}, ${(w * 1.08).toFixed(0)} ${y2.toFixed(0)}" fill="none" stroke="url(#st-aur)" stroke-width="${sw}" opacity="${(0.45 - t * 0.04).toFixed(2)}"/>`;
  }
  paths += '</g>';
  return paths;
}

function renderFocal(cfg: StudioConfig): string {
  if (cfg.focal === 'none') return '';
  const { width: w, height: h, bg, accent, deep, glow } = cfg;
  const cx = (w * cfg.focalX) / 100;
  const cy = (h * cfg.focalY) / 100;
  const baseR = Math.min(w, h) * 0.11 * (cfg.focalScale / 100);

  if (cfg.focal === 'sun') {
    return `<g id="focal-sun">
      <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(baseR * 2.7).toFixed(1)}" fill="url(#st-focal-glow)" opacity="0.85"/>
      <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${baseR.toFixed(1)}" fill="${glow}" opacity="0.96"/>
    </g>`;
  }

  if (cfg.focal === 'crescent') {
    const maskId = 'st-crescent-mask';
    return `<g id="focal-crescent">
      <defs>
        <mask id="${maskId}">
          <rect width="${w}" height="${h}" fill="#ffffff"/>
          <circle cx="${(cx + baseR * 0.42).toFixed(1)}" cy="${(cy - baseR * 0.14).toFixed(1)}" r="${(baseR * 0.92).toFixed(1)}" fill="#000000"/>
        </mask>
      </defs>
      <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(baseR * 2.4).toFixed(1)}" fill="url(#st-focal-glow)" opacity="0.55"/>
      <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${baseR.toFixed(1)}" fill="${glow}" mask="url(#${maskId})" opacity="0.95"/>
    </g>`;
  }

  if (cfg.focal === 'eclipse') {
    const sw = Math.max(4, baseR * 0.045);
    return `<g id="focal-eclipse">
      <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(baseR * 2.9).toFixed(1)}" fill="url(#st-focal-glow)" opacity="0.8"/>
      <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(baseR * 1.03).toFixed(1)}" fill="none" stroke="${glow}" stroke-width="${sw.toFixed(1)}" opacity="0.95"/>
      <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${baseR.toFixed(1)}" fill="${deep}"/>
      <circle cx="${(cx + baseR * 0.72).toFixed(1)}" cy="${(cy - baseR * 0.68).toFixed(1)}" r="${(baseR * 0.11).toFixed(1)}" fill="#ffffff" opacity="0.95"/>
    </g>`;
  }

  if (cfg.focal === 'planet') {
    const r = baseR * 1.45;
    const rx = r * 2.25;
    const ry = r * 0.48;
    const sw = Math.max(8, r * 0.12);
    const clipId = 'st-planet-front';
    return `<g id="focal-planet">
      <defs>
        <radialGradient id="st-planet-body" cx="35%" cy="32%" r="68%">
          <stop offset="0%" stop-color="${glow}"/>
          <stop offset="40%" stop-color="${accent}"/>
          <stop offset="85%" stop-color="${bg}"/>
          <stop offset="100%" stop-color="${deep}"/>
        </radialGradient>
        <clipPath id="${clipId}">
          <rect x="0" y="${cy.toFixed(1)}" width="${w}" height="${(h - cy).toFixed(1)}"/>
        </clipPath>
      </defs>
      <g transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(-18)">
        <ellipse cx="0" cy="0" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" fill="none" stroke="${glow}" stroke-width="${sw.toFixed(1)}" opacity="0.5"/>
      </g>
      <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" fill="url(#st-planet-body)"/>
      <g clip-path="url(#${clipId})">
        <g transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(-18)">
          <ellipse cx="0" cy="0" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" fill="none" stroke="${glow}" stroke-width="${sw.toFixed(1)}" opacity="0.82"/>
        </g>
      </g>
    </g>`;
  }

  // Geometric isometric prism
  const r = baseR * 1.35;
  const pts = [
    [cx, cy - r],
    [cx + r * 0.88, cy - r * 0.35],
    [cx + r * 0.88, cy + r * 0.55],
    [cx, cy + r * 1.05],
    [cx - r * 0.88, cy + r * 0.55],
    [cx - r * 0.88, cy - r * 0.35],
  ];
  const sw = Math.max(3, r * 0.025);
  return `<g id="focal-prism">
    <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(r * 2.1).toFixed(1)}" fill="url(#st-focal-glow)" opacity="0.45"/>
    <polygon points="${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)} ${pts[1][0].toFixed(1)},${pts[1][1].toFixed(1)} ${cx.toFixed(1)},${(cy + r * 0.15).toFixed(1)} ${pts[5][0].toFixed(1)},${pts[5][1].toFixed(1)}" fill="${mixHex(accent, glow, 0.35)}" opacity="0.82"/>
    <polygon points="${pts[5][0].toFixed(1)},${pts[5][1].toFixed(1)} ${cx.toFixed(1)},${(cy + r * 0.15).toFixed(1)} ${pts[3][0].toFixed(1)},${pts[3][1].toFixed(1)} ${pts[4][0].toFixed(1)},${pts[4][1].toFixed(1)}" fill="${accent}" opacity="0.72"/>
    <polygon points="${pts[1][0].toFixed(1)},${pts[1][1].toFixed(1)} ${pts[2][0].toFixed(1)},${pts[2][1].toFixed(1)} ${pts[3][0].toFixed(1)},${pts[3][1].toFixed(1)} ${cx.toFixed(1)},${(cy + r * 0.15).toFixed(1)}" fill="${mixHex(bg, deep, 0.45)}" opacity="0.85"/>
    <polygon points="${pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')}" fill="none" stroke="${glow}" stroke-width="${sw.toFixed(1)}" opacity="0.85"/>
  </g>`;
}

function renderScene(cfg: StudioConfig): string {
  const { width: w, height: h, bg, accent, deep, glow, layers, seed, mist } = cfg;
  const count = Math.max(3, Math.min(8, Math.round(layers)));
  const mistOp = (mist / 100) * 0.55;

  if (cfg.scene === 'gradient') {
    return `<g id="scene-gradient">
      <circle cx="${(w * 0.25).toFixed(0)}" cy="${(h * 0.72).toFixed(0)}" r="${(Math.max(w, h) * 0.55).toFixed(0)}" fill="url(#st-orb-a)" opacity="0.65"/>
      <circle cx="${(w * 0.78).toFixed(0)}" cy="${(h * 0.28).toFixed(0)}" r="${(Math.max(w, h) * 0.45).toFixed(0)}" fill="url(#st-orb-b)" opacity="0.5"/>
    </g>`;
  }

  if (cfg.scene === 'mountains') {
    let out = '<g id="scene-mountains">';
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const baseY = h * (0.52 + t * 0.36);
      const amp = h * (0.14 - t * 0.045);
      const rand = seededRand(seed * 101 + i * 37);
      const steps = 42;
      const fill = mixHex(mixHex(accent, bg, 0.35), deep, Math.pow(t, 0.9));
      let d = `M 0 ${h} L 0 ${baseY.toFixed(1)}`;
      for (let s = 1; s <= steps; s++) {
        const u = s / steps;
        const x = u * w;
        const ridge =
          Math.sin(u * Math.PI * (2.2 + i * 0.55) + seed * 0.4 + i) * amp * 0.55 +
          Math.cos(u * Math.PI * (5.1 + i * 0.7) + i * 2.1) * amp * 0.28 +
          (rand() - 0.5) * amp * 0.38;
        d += ` L ${x.toFixed(1)} ${(baseY - Math.abs(ridge) * 0.75 - ridge * 0.35).toFixed(1)}`;
      }
      d += ` L ${w} ${h} Z`;
      out += `<path d="${d}" fill="${fill}"/>`;
      if (mistOp > 0.02 && i < count - 1) {
        out += `<rect x="0" y="${(baseY - h * 0.08).toFixed(0)}" width="${w}" height="${(h * 0.16).toFixed(0)}" fill="url(#st-mist)" opacity="${(mistOp * (1 - t * 0.4)).toFixed(2)}"/>`;
      }
    }
    out += '</g>';
    return out;
  }

  if (cfg.scene === 'forest') {
    let out = '<g id="scene-forest">';
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const baseY = h * (0.55 + t * 0.4);
      const treeCount = Math.round((w > h ? 58 : 28) - t * (w > h ? 22 : 10));
      const minH = h * (0.06 + t * 0.05);
      const maxH = h * (0.13 + t * 0.08);
      const rand = seededRand(seed * 73 + i * 53);
      const fill = mixHex(mixHex(accent, bg, 0.25), deep, Math.pow(t, 0.85));
      const step = w / treeCount;
      let d = `M 0 ${h} L 0 ${baseY.toFixed(1)}`;
      for (let k = 0; k <= treeCount; k++) {
        const cx = k * step + (rand() - 0.5) * step * 0.4;
        const th = minH + rand() * (maxH - minH);
        const tw = step * (0.45 + rand() * 0.35);
        d += ` L ${(cx - tw * 0.5).toFixed(1)} ${(baseY - th * 0.1).toFixed(1)}`;
        d += ` L ${(cx - tw * 0.25).toFixed(1)} ${(baseY - th * 0.52).toFixed(1)}`;
        d += ` L ${cx.toFixed(1)} ${(baseY - th).toFixed(1)}`;
        d += ` L ${(cx + tw * 0.25).toFixed(1)} ${(baseY - th * 0.52).toFixed(1)}`;
        d += ` L ${(cx + tw * 0.5).toFixed(1)} ${(baseY - th * 0.1).toFixed(1)}`;
      }
      d += ` L ${w} ${baseY.toFixed(1)} L ${w} ${h} Z`;
      out += `<path d="${d}" fill="${fill}"/>`;
      if (mistOp > 0.02 && i < count - 1) {
        out += `<rect x="0" y="${(baseY - h * 0.07).toFixed(0)}" width="${w}" height="${(h * 0.13).toFixed(0)}" fill="url(#st-mist)" opacity="${(mistOp * (1 - t * 0.35)).toFixed(2)}"/>`;
      }
    }
    out += '</g>';
    return out;
  }

  if (cfg.scene === 'waves') {
    let out = '<g id="scene-waves">';
    const sw = Math.max(2, Math.min(w, h) * 0.0022);
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const baseY = h * (0.45 + t * 0.46);
      const amp = h * (0.032 + t * 0.024);
      const freq = 2.0 + ((i + seed) % 3) * 0.45;
      const phase = seed * 0.7 + i * 1.35;
      const fill = mixHex(accent, deep, Math.pow(t, 0.85));
      const stroke = mixHex(glow, accent, t * 0.65);
      let topPath = '';
      const steps = 96;
      for (let s = 0; s <= steps; s++) {
        const u = s / steps;
        const x = u * w;
        const y =
          baseY +
          Math.sin(u * Math.PI * 2 * freq + phase) * amp +
          Math.cos(u * Math.PI * 4 * freq * 0.5 + phase) * amp * 0.28;
        topPath += s === 0 ? `M ${x.toFixed(1)} ${y.toFixed(1)}` : ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
      }
      out += `<path d="${topPath} L ${w} ${h} L 0 ${h} Z" fill="${fill}"/>`;
      out += `<path d="${topPath}" fill="none" stroke="${stroke}" stroke-width="${sw.toFixed(1)}" opacity="${(0.55 - t * 0.2).toFixed(2)}"/>`;
    }
    out += '</g>';
    return out;
  }

  if (cfg.scene === 'dunes') {
    let out = '<g id="scene-dunes">';
    const rand = seededRand(seed * 41 + 11);
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const yStart = h * (0.54 + t * 0.34);
      const yMid1 = yStart + (rand() - 0.5) * h * 0.14;
      const yMid2 = yStart + (rand() - 0.5) * h * 0.14;
      const yEnd = yStart + (rand() - 0.5) * h * 0.1;
      const fill = mixHex(mixHex(accent, glow, 0.18), deep, Math.pow(t, 0.92));
      out += `<path d="M 0 ${yStart.toFixed(1)} C ${(w * 0.3).toFixed(1)} ${yMid1.toFixed(1)}, ${(w * 0.68).toFixed(1)} ${yMid2.toFixed(1)}, ${w} ${yEnd.toFixed(1)} L ${w} ${h} L 0 ${h} Z" fill="${fill}"/>`;
    }
    out += '</g>';
    return out;
  }

  if (cfg.scene === 'ribbons') {
    let out = '<g id="scene-ribbons">';
    const strands = count * 4;
    const sw = Math.max(2.5, Math.min(w, h) * 0.0028);
    for (let i = 0; i < strands; i++) {
      const t = i / (strands - 1);
      const yBase = h * (0.36 + t * 0.38);
      const amp = h * (0.09 + Math.sin(t * Math.PI) * 0.08);
      const phase = seed * 0.5 + t * 2.4;
      const col = mixHex(accent, glow, Math.sin(t * Math.PI));
      const op = (0.16 + Math.sin(t * Math.PI) * 0.7).toFixed(2);
      let d = '';
      const steps = 80;
      for (let s = 0; s <= steps; s++) {
        const u = s / steps;
        const x = u * w;
        const y =
          yBase +
          Math.sin(u * Math.PI * 2.2 + phase) * amp +
          Math.cos(u * Math.PI * 1.4 - phase * 0.6) * amp * 0.45;
        d += s === 0 ? `M ${x.toFixed(1)} ${y.toFixed(1)}` : ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
      }
      out += `<path d="${d}" fill="none" stroke="${col}" stroke-width="${sw.toFixed(1)}" opacity="${op}"/>`;
    }
    out += '</g>';
    return out;
  }

  if (cfg.scene === 'bauhaus') {
    const rand = seededRand(seed * 59 + 5);
    let out = '<g id="scene-bauhaus">';
    const floorY = h * 0.86;
    out += `<rect x="0" y="${floorY.toFixed(0)}" width="${w}" height="${(h - floorY).toFixed(0)}" fill="${mixHex(bg, deep, 0.25)}"/>`;
    const cols = Math.min(5, Math.max(3, Math.round(count * 0.7)));
    const slotW = (w * 0.78) / cols;
    const startX = w * 0.11;
    for (let i = 0; i < cols; i++) {
      const x = startX + i * slotW + slotW * 0.12;
      const bw = slotW * 0.74;
      const bh = h * (0.36 + rand() * 0.28);
      const y = floorY - bh;
      const kind = (i + seed) % 3;
      const fill = i % 2 === 0 ? accent : mixHex(deep, bg, 0.15);
      const inner = i % 2 === 0 ? mixHex(glow, bg, 0.2) : accent;
      if (kind === 0) {
        out += `<rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="${bw.toFixed(0)}" height="${bh.toFixed(0)}" rx="${(bw / 2).toFixed(0)}" fill="${fill}"/>`;
        out += `<rect x="${(x + bw * 0.18).toFixed(0)}" y="${(y + bw * 0.18).toFixed(0)}" width="${(bw * 0.64).toFixed(0)}" height="${(bh - bw * 0.24).toFixed(0)}" rx="${(bw * 0.32).toFixed(0)}" fill="${inner}" opacity="0.88"/>`;
      } else if (kind === 1) {
        out += `<rect x="${x.toFixed(0)}" y="${(y + bw * 0.55).toFixed(0)}" width="${bw.toFixed(0)}" height="${(bh - bw * 0.55).toFixed(0)}" fill="${fill}"/>`;
        out += `<circle cx="${(x + bw / 2).toFixed(0)}" cy="${(y + bw * 0.15).toFixed(0)}" r="${(bw * 0.38).toFixed(0)}" fill="${inner}"/>`;
      } else {
        out += `<path d="M ${x.toFixed(0)} ${floorY.toFixed(0)} L ${x.toFixed(0)} ${(y + bw / 2).toFixed(0)} A ${(bw / 2).toFixed(0)} ${(bw / 2).toFixed(0)} 0 0 1 ${(x + bw).toFixed(0)} ${(y + bw / 2).toFixed(0)} L ${(x + bw).toFixed(0)} ${floorY.toFixed(0)} Z" fill="${fill}"/>`;
      }
    }
    out += '</g>';
    return out;
  }

  if (cfg.scene === 'spheres') {
    const rand = seededRand(seed * 89 + 13);
    let out = '<g id="scene-spheres">';
    const orbs = Math.min(6, count);
    for (let i = 0; i < orbs; i++) {
      const cx = w * (0.18 + rand() * 0.64);
      const cy = h * (0.26 + rand() * 0.52);
      const r = Math.min(w, h) * (0.12 + rand() * 0.19);
      const gradId = `st-sp-${i}`;
      const cTop = i % 2 === 0 ? glow : mixHex(accent, glow, 0.5);
      const cMid = i % 2 === 0 ? accent : mixHex(bg, accent, 0.55);
      out += `<defs><radialGradient id="${gradId}" cx="34%" cy="30%" r="68%">
        <stop offset="0%" stop-color="${cTop}"/>
        <stop offset="48%" stop-color="${cMid}"/>
        <stop offset="100%" stop-color="${deep}"/>
      </radialGradient></defs>`;
      out += `<circle cx="${cx.toFixed(0)}" cy="${cy.toFixed(0)}" r="${r.toFixed(0)}" fill="url(#${gradId})" opacity="0.92"/>`;
    }
    out += '</g>';
    return out;
  }

  // Topographic contour rings
  let out = '<g id="scene-topo">';
  const centers = [
    { x: w * 0.32, y: h * 0.44 },
    { x: w * 0.72, y: h * 0.62 },
  ];
  const rings = count * 3;
  const sw = Math.max(2, Math.min(w, h) * 0.0022);
  for (let cIdx = 0; cIdx < centers.length; cIdx++) {
    const ctr = centers[cIdx];
    for (let i = 1; i <= rings; i++) {
      const t = i / rings;
      const rx = Math.min(w, h) * (0.06 + t * 0.65);
      const ry = rx * (0.62 + ((seed + cIdx) % 3) * 0.08);
      const rot = (seed * 7 + cIdx * 24 - 18) % 60;
      const col = mixHex(glow, accent, t);
      const op = (0.58 - t * 0.42).toFixed(2);
      out += `<ellipse cx="${ctr.x.toFixed(0)}" cy="${ctr.y.toFixed(0)}" rx="${rx.toFixed(0)}" ry="${ry.toFixed(0)}" transform="rotate(${rot} ${ctr.x.toFixed(0)} ${ctr.y.toFixed(0)})" fill="none" stroke="${col}" stroke-width="${sw.toFixed(1)}" opacity="${op}"/>`;
    }
  }
  out += '</g>';
  return out;
}

export function renderStudioSvg(rawCfg: Partial<StudioConfig>): string {
  const cfg: StudioConfig = {
    ...DEFAULT_CONFIG,
    ...rawCfg,
    bg: sanitizeHex(rawCfg.bg ?? DEFAULT_CONFIG.bg, DEFAULT_CONFIG.bg),
    accent: sanitizeHex(rawCfg.accent ?? DEFAULT_CONFIG.accent, DEFAULT_CONFIG.accent),
    deep: sanitizeHex(rawCfg.deep ?? DEFAULT_CONFIG.deep, DEFAULT_CONFIG.deep),
    glow: sanitizeHex(rawCfg.glow ?? DEFAULT_CONFIG.glow, DEFAULT_CONFIG.glow),
  };

  const { width: w, height: h, bg, accent, deep, glow } = cfg;
  const skyMid = mixHex(bg, accent, 0.42);
  const skyBot = mixHex(bg, accent, 0.72);
  const grainOp = Math.max(0, Math.min(0.28, (cfg.grain / 100) * 0.9));

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice">
  <defs>
    <linearGradient id="st-sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${bg}"/>
      <stop offset="56%" stop-color="${skyMid}"/>
      <stop offset="100%" stop-color="${skyBot}"/>
    </linearGradient>
    <radialGradient id="st-focal-glow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${glow}" stop-opacity="0.88"/>
      <stop offset="35%" stop-color="${accent}" stop-opacity="0.34"/>
      <stop offset="100%" stop-color="${bg}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="st-orb-a" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${accent}" stop-opacity="0.85"/>
      <stop offset="100%" stop-color="${bg}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="st-orb-b" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${glow}" stop-opacity="0.72"/>
      <stop offset="100%" stop-color="${bg}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="st-mist" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${glow}" stop-opacity="0"/>
      <stop offset="50%" stop-color="${glow}" stop-opacity="0.78"/>
      <stop offset="100%" stop-color="${glow}" stop-opacity="0"/>
    </linearGradient>${
      grainOp > 0.005
        ? `
    <filter id="st-grain" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.72" numOctaves="2" stitchTiles="stitch"/>
      <feColorMatrix type="saturate" values="0"/>
    </filter>`
        : ''
    }
  </defs>
  <rect width="${w}" height="${h}" fill="url(#st-sky)"/>
  ${renderStars(w, h, cfg.stars, cfg.seed, glow)}
  ${cfg.aurora ? renderAurora(w, h, accent, glow, cfg.seed) : ''}
  ${renderFocal(cfg)}
  ${renderScene(cfg)}
  ${grainOp > 0.005 ? `<rect width="${w}" height="${h}" filter="url(#st-grain)" opacity="${grainOp.toFixed(2)}" style="mix-blend-mode:overlay"/>` : ''}
</svg>`;
}
