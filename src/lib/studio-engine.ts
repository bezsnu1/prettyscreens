export type LayerKind =
  | 'mountains'
  | 'forest'
  | 'waves'
  | 'dunes'
  | 'hills'
  | 'skyline'
  | 'canyon'
  | 'islands'
  | 'mesh'
  | 'ribbons'
  | 'grid'
  | 'bauhaus'
  | 'spheres'
  | 'topo'
  | 'blobs'
  | 'rings'
  | 'shards'
  | 'spiral'
  | 'stars'
  | 'meteors'
  | 'clouds'
  | 'nebula'
  | 'aurora'
  | 'sun'
  | 'crescent'
  | 'eclipse'
  | 'planet'
  | 'prism'
  | 'orb'
  | 'text'
  | 'frame'
  | 'glass'
  | 'dots';

export type BlendMode = 'normal' | 'screen' | 'overlay' | 'soft-light' | 'multiply' | 'color-dodge';
export type SkyStyle = 'linear' | 'radial' | 'mesh' | 'solid';
export type TextureKind = 'none' | 'grain' | 'scanlines' | 'dots' | 'grid';
export type SymmetryMode = 'none' | 'mirrorX' | 'mirrorY' | 'kaleidoscope';

export interface StudioLayer {
  id: string;
  kind: LayerKind;
  name: string;
  visible: boolean;
  locked?: boolean;
  symmetry?: SymmetryMode;
  opacity: number; // 0..100
  blend: BlendMode;
  color: string; // '' = inherit palette
  color2: string; // '' = inherit palette deep
  x: number; // 0..100 (%)
  y: number; // 0..100 (%)
  scale: number; // 30..200 (%)
  rotation: number; // -180..180 deg
  flipX: boolean;
  wireframe: boolean;
  count: number; // 1..12
  seed: number;
  blur: number; // 0..40
  mist: number; // 0..100
  text?: string;
  font?: 'sans' | 'mono' | 'serif';
  letterSpacing?: number; // 0..36
}

export interface StudioProject {
  width: number;
  height: number;
  skyStyle: SkyStyle;
  skyAngle: number; // 0..360
  bg: string;
  accent: string;
  deep: string;
  glow: string;
  vignette: number; // 0..100
  texture: TextureKind;
  textureStrength: number; // 0..25
  hue: number; // -180..180
  brightness: number; // 60..140
  contrast: number; // 60..150
  saturate: number; // 0..180
  layers: StudioLayer[];
}

export interface StudioPalette {
  id: string;
  name: string;
  bg: string;
  accent: string;
  deep: string;
  glow: string;
}

export interface StudioTemplate {
  id: string;
  name: string;
  tag: string;
  project: Omit<StudioProject, 'width' | 'height'>;
}

export const LAYER_CATALOG: {
  kind: LayerKind;
  label: string;
  group: 'Landscapes' | 'Geometry' | 'Sky & Space' | 'Typography & Frame';
}[] = [
  { kind: 'mountains', label: 'Mountains', group: 'Landscapes' },
  { kind: 'forest', label: 'Pine Forest', group: 'Landscapes' },
  { kind: 'waves', label: 'Ocean Waves', group: 'Landscapes' },
  { kind: 'dunes', label: 'Desert Dunes', group: 'Landscapes' },
  { kind: 'hills', label: 'Rolling Hills', group: 'Landscapes' },
  { kind: 'canyon', label: 'Canyon Mesas', group: 'Landscapes' },
  { kind: 'islands', label: 'Reflective Sea', group: 'Landscapes' },
  { kind: 'skyline', label: 'City Skyline', group: 'Landscapes' },
  { kind: 'mesh', label: 'Gradient Mesh', group: 'Geometry' },
  { kind: 'ribbons', label: 'Neon Ribbons', group: 'Geometry' },
  { kind: 'grid', label: 'Synth Grid', group: 'Geometry' },
  { kind: 'bauhaus', label: 'Bauhaus', group: 'Geometry' },
  { kind: 'spheres', label: '3D Spheres', group: 'Geometry' },
  { kind: 'blobs', label: 'Fluid Blobs', group: 'Geometry' },
  { kind: 'rings', label: 'Portal Rings', group: 'Geometry' },
  { kind: 'shards', label: 'Crystal Shards', group: 'Geometry' },
  { kind: 'topo', label: 'Topographic', group: 'Geometry' },
  { kind: 'spiral', label: 'Golden Spiral', group: 'Geometry' },
  { kind: 'glass', label: 'Glass Panel', group: 'Geometry' },
  { kind: 'dots', label: 'Dot Matrix', group: 'Geometry' },
  { kind: 'stars', label: 'Starfield', group: 'Sky & Space' },
  { kind: 'meteors', label: 'Shooting Stars', group: 'Sky & Space' },
  { kind: 'clouds', label: 'Soft Clouds', group: 'Sky & Space' },
  { kind: 'nebula', label: 'Nebula Glow', group: 'Sky & Space' },
  { kind: 'aurora', label: 'Aurora', group: 'Sky & Space' },
  { kind: 'sun', label: 'Glowing Sun', group: 'Sky & Space' },
  { kind: 'crescent', label: 'Moon Phase', group: 'Sky & Space' },
  { kind: 'eclipse', label: 'Solar Eclipse', group: 'Sky & Space' },
  { kind: 'planet', label: 'Ringed Planet', group: 'Sky & Space' },
  { kind: 'prism', label: 'Iso Prism', group: 'Sky & Space' },
  { kind: 'orb', label: 'Light Orb', group: 'Sky & Space' },
  { kind: 'text', label: 'Custom Text', group: 'Typography & Frame' },
  { kind: 'frame', label: 'Minimal Frame', group: 'Typography & Frame' },
];

export const STUDIO_PALETTES: StudioPalette[] = [
  { id: 'nordic', name: 'Nordic Night', bg: '#0c1c38', accent: '#3a6ea5', deep: '#060c18', glow: '#e6f2ff' },
  { id: 'amoled-crimson', name: 'AMOLED Red', bg: '#050508', accent: '#e84855', deep: '#020203', glow: '#ff9b54' },
  { id: 'cyberpunk', name: 'Cyber Neon', bg: '#0a061c', accent: '#00d9ff', deep: '#04020a', glow: '#ff3ea5' },
  { id: 'terracotta', name: 'Terracotta', bg: '#c8623b', accent: '#e89b5a', deep: '#4a1c14', glow: '#fff1cc' },
  { id: 'emerald', name: 'Emerald Taiga', bg: '#265949', accent: '#62a38a', deep: '#091c16', glow: '#ecf8f0' },
  { id: 'aegean', name: 'Aegean Blue', bg: '#153f80', accent: '#3d8be0', deep: '#071b3d', glow: '#e8f4ff' },
  { id: 'cosmic', name: 'Cosmic Violet', bg: '#1e1040', accent: '#9854d8', deep: '#0b051c', glow: '#f2c8ff' },
  { id: 'sakura', name: 'Sakura Dawn', bg: '#2d1e36', accent: '#e88aa8', deep: '#140c1a', glow: '#ffe8ef' },
  { id: 'matcha', name: 'Matcha Calm', bg: '#dce3d5', accent: '#5a7d5c', deep: '#1e2b20', glow: '#f7faf4' },
  { id: 'alabaster', name: 'Alabaster', bg: '#f2eee7', accent: '#c96b45', deep: '#242220', glow: '#ffffff' },
  { id: 'obsidian-gold', name: 'Obsidian Gold', bg: '#0a0a0c', accent: '#d49a42', deep: '#030304', glow: '#ffe4a8' },
  { id: 'deep-sea', name: 'Abyss Teal', bg: '#051e29', accent: '#1294a8', deep: '#020d14', glow: '#9ef5ff' },
];

export function createLayer(kind: LayerKind, overrides: Partial<StudioLayer> = {}): StudioLayer {
  const meta = LAYER_CATALOG.find((c) => c.kind === kind);
  const id = `ly-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const defaults: Record<LayerKind, Partial<StudioLayer>> = {
    mountains: { count: 5, mist: 45, y: 52, seed: 42 },
    forest: { count: 5, mist: 40, y: 56, seed: 108 },
    waves: { count: 6, mist: 32, y: 46, seed: 23 },
    dunes: { count: 5, mist: 36, y: 52, seed: 61 },
    hills: { count: 6, mist: 42, y: 48, seed: 54 },
    canyon: { count: 4, mist: 20, y: 55, seed: 84 },
    islands: { count: 3, mist: 15, y: 58, seed: 47 },
    skyline: { count: 3, mist: 25, y: 66, seed: 77 },
    mesh: { count: 6, mist: 0, x: 50, y: 50, scale: 112, blur: 18, seed: 42, opacity: 92 },
    ribbons: { count: 5, mist: 0, y: 50, seed: 19, blend: 'screen' },
    grid: { count: 6, mist: 0, y: 58, seed: 12, opacity: 75 },
    bauhaus: { count: 4, mist: 0, x: 50, y: 50, scale: 96, seed: 28 },
    spheres: { count: 4, mist: 0, y: 50, seed: 88 },
    blobs: { count: 4, mist: 0, x: 50, y: 50, seed: 51, opacity: 78, blur: 6 },
    rings: { count: 6, mist: 0, x: 50, y: 46, seed: 15, opacity: 72 },
    shards: { count: 6, mist: 0, x: 50, y: 50, seed: 73, opacity: 82 },
    topo: { count: 5, mist: 0, x: 50, y: 50, seed: 55, opacity: 70 },
    spiral: { count: 6, mist: 0, x: 50, y: 48, seed: 21, opacity: 75 },
    stars: { count: 5, mist: 0, seed: 17, opacity: 90 },
    meteors: { count: 4, mist: 0, y: 35, seed: 63, opacity: 85, blend: 'screen' },
    clouds: { count: 4, mist: 0, y: 34, seed: 38, opacity: 52, blur: 4 },
    nebula: { count: 4, mist: 0, x: 52, y: 42, seed: 94, opacity: 62, blend: 'screen', blur: 18 },
    aurora: { count: 6, mist: 0, y: 24, seed: 91, opacity: 78, blend: 'screen' },
    sun: { x: 68, y: 28, scale: 105 },
    crescent: { x: 72, y: 25, scale: 100, count: 2 },
    eclipse: { x: 50, y: 42, scale: 125 },
    planet: { x: 62, y: 40, scale: 115 },
    prism: { x: 50, y: 44, scale: 110 },
    orb: { x: 30, y: 36, scale: 140, opacity: 55, blend: 'screen', blur: 14 },
    text: { x: 50, y: 46, scale: 100, text: 'FOCUS', font: 'sans', letterSpacing: 14, opacity: 92 },
    frame: { x: 50, y: 50, scale: 90, opacity: 45 },
    glass: { x: 50, y: 50, scale: 100, opacity: 85, blur: 4 },
    dots: { x: 50, y: 50, scale: 100, count: 6, opacity: 70 },
  };
  return {
    id,
    kind,
    name: meta?.label ?? kind,
    visible: true,
    opacity: 100,
    blend: 'normal',
    color: '',
    color2: '',
    x: 50,
    y: 50,
    scale: 100,
    rotation: 0,
    flipX: false,
    wireframe: false,
    count: 5,
    seed: Math.floor(1 + Math.random() * 999),
    blur: 0,
    mist: 0,
    ...defaults[kind],
    ...overrides,
  };
}

export const STUDIO_TEMPLATES: StudioTemplate[] = [
  {
    id: 'alpine-moon',
    name: 'Alpine Moon',
    tag: 'Nature',
    project: {
      skyStyle: 'linear',
      skyAngle: 180,
      bg: '#0c1c38',
      accent: '#3a6ea5',
      deep: '#060c18',
      glow: '#e6f2ff',
      vignette: 25,
      texture: 'grain',
      textureStrength: 6,
      hue: 0,
      brightness: 100,
      contrast: 104,
      saturate: 105,
      layers: [
        createLayer('stars', { id: 't1-stars', count: 6, seed: 17 }),
        createLayer('crescent', { id: 't1-moon', x: 72, y: 25, scale: 105 }),
        createLayer('mountains', { id: 't1-mtn', count: 5, mist: 45, seed: 42 }),
      ],
    },
  },
  {
    id: 'cyber-grid',
    name: 'Synthwave',
    tag: 'AMOLED',
    project: {
      skyStyle: 'linear',
      skyAngle: 180,
      bg: '#070412',
      accent: '#e84855',
      deep: '#020205',
      glow: '#ff9b54',
      vignette: 32,
      texture: 'scanlines',
      textureStrength: 8,
      hue: 0,
      brightness: 100,
      contrast: 112,
      saturate: 118,
      layers: [
        createLayer('stars', { id: 't2-stars', count: 4, seed: 91 }),
        createLayer('sun', { id: 't2-sun', x: 50, y: 44, scale: 130 }),
        createLayer('ribbons', { id: 't2-rib', count: 4, y: 46, seed: 29, opacity: 65, blend: 'screen' }),
        createLayer('grid', { id: 't2-grid', count: 7, y: 58, opacity: 85 }),
      ],
    },
  },
  {
    id: 'cosmic-nebula',
    name: 'Deep Space',
    tag: 'Space',
    project: {
      skyStyle: 'radial',
      skyAngle: 135,
      bg: '#140a2e',
      accent: '#9854d8',
      deep: '#070312',
      glow: '#f2c8ff',
      vignette: 38,
      texture: 'grain',
      textureStrength: 5,
      hue: 0,
      brightness: 100,
      contrast: 108,
      saturate: 112,
      layers: [
        createLayer('stars', { id: 't3-stars', count: 8, seed: 77 }),
        createLayer('nebula', { id: 't3-neb', x: 52, y: 42, count: 5, opacity: 65, blur: 20 }),
        createLayer('meteors', { id: 't3-met', count: 4, y: 28, opacity: 80 }),
        createLayer('planet', { id: 't3-pl', x: 56, y: 48, scale: 120 }),
      ],
    },
  },
  {
    id: 'nordic-aurora',
    name: 'Fjord Aurora',
    tag: 'Dark',
    project: {
      skyStyle: 'linear',
      skyAngle: 180,
      bg: '#061c24',
      accent: '#28a88d',
      deep: '#030d12',
      glow: '#a8ffea',
      vignette: 28,
      texture: 'grain',
      textureStrength: 6,
      hue: 0,
      brightness: 100,
      contrast: 105,
      saturate: 110,
      layers: [
        createLayer('stars', { id: 't4-stars', count: 7, seed: 64 }),
        createLayer('aurora', { id: 't4-aur', count: 7, y: 22, seed: 91, opacity: 82 }),
        createLayer('forest', { id: 't4-for', count: 5, mist: 38, seed: 108 }),
      ],
    },
  },
  {
    id: 'liquid-prism',
    name: 'Liquid Glass',
    tag: 'Abstract',
    project: {
      skyStyle: 'mesh',
      skyAngle: 135,
      bg: '#0b1838',
      accent: '#00d9ff',
      deep: '#050814',
      glow: '#ff4da6',
      vignette: 24,
      texture: 'grain',
      textureStrength: 7,
      hue: 0,
      brightness: 102,
      contrast: 108,
      saturate: 115,
      layers: [
        createLayer('blobs', { id: 't5-bl', count: 5, opacity: 72, blur: 14, blend: 'screen' }),
        createLayer('rings', { id: 't5-rg', count: 7, x: 50, y: 48, opacity: 45 }),
        createLayer('prism', { id: 't5-pr', x: 50, y: 48, scale: 125 }),
      ],
    },
  },
  {
    id: 'desert-canyon',
    name: 'Canyon Dusk',
    tag: 'Warm',
    project: {
      skyStyle: 'linear',
      skyAngle: 180,
      bg: '#c8623b',
      accent: '#e89b5a',
      deep: '#331210',
      glow: '#fff1cc',
      vignette: 22,
      texture: 'grain',
      textureStrength: 7,
      hue: 0,
      brightness: 100,
      contrast: 104,
      saturate: 106,
      layers: [
        createLayer('clouds', { id: 't6-cl', count: 4, y: 26, opacity: 42 }),
        createLayer('sun', { id: 't6-sun', x: 50, y: 36, scale: 125 }),
        createLayer('canyon', { id: 't6-can', count: 4, y: 54, mist: 22, seed: 84 }),
      ],
    },
  },
  {
    id: 'sunset-skyline',
    name: 'Night City',
    tag: 'Urban',
    project: {
      skyStyle: 'linear',
      skyAngle: 180,
      bg: '#1c1130',
      accent: '#e85d75',
      deep: '#0b0814',
      glow: '#ffd166',
      vignette: 26,
      texture: 'grain',
      textureStrength: 6,
      hue: 0,
      brightness: 100,
      contrast: 108,
      saturate: 110,
      layers: [
        createLayer('stars', { id: 't7-st', count: 4, seed: 12 }),
        createLayer('sun', { id: 't7-sun', x: 58, y: 36, scale: 130 }),
        createLayer('skyline', { id: 't7-city', count: 3, y: 66, mist: 24, seed: 52 }),
      ],
    },
  },
  {
    id: 'focus-minimal',
    name: 'Alabaster',
    tag: 'Light',
    project: {
      skyStyle: 'mesh',
      skyAngle: 135,
      bg: '#f2eee7',
      accent: '#c96b45',
      deep: '#242220',
      glow: '#ffffff',
      vignette: 8,
      texture: 'dots',
      textureStrength: 8,
      hue: 0,
      brightness: 100,
      contrast: 102,
      saturate: 100,
      layers: [
        createLayer('topo', { id: 't8-topo', count: 4, x: 50, y: 50, opacity: 28, seed: 31 }),
        createLayer('bauhaus', { id: 't8-bh', count: 3, y: 88, opacity: 88, seed: 14 }),
        createLayer('frame', { id: 't8-fr', opacity: 35, color: '#242220' }),
        createLayer('text', { id: 't8-txt', x: 50, y: 24, scale: 95, text: 'DEEP WORK', font: 'sans', letterSpacing: 18, color: '#242220' }),
      ],
    },
  },
  {
    id: 'gradient-mesh',
    name: 'Gradient Mesh',
    tag: 'Abstract',
    project: {
      skyStyle: 'linear',
      skyAngle: 145,
      bg: '#101828',
      accent: '#c96b45',
      deep: '#070a12',
      glow: '#f3d7c3',
      vignette: 18,
      texture: 'grain',
      textureStrength: 9,
      hue: 0,
      brightness: 100,
      contrast: 104,
      saturate: 108,
      layers: [
        createLayer('mesh', { id: 't9-mesh', count: 6, scale: 115, blur: 18, seed: 42, opacity: 94 }),
      ],
    },
  },
  {
    id: 'ocean-waves',
    name: 'Ocean Waves',
    tag: 'Calm',
    project: {
      skyStyle: 'linear',
      skyAngle: 180,
      bg: '#081d2c',
      accent: '#236e8c',
      deep: '#030c14',
      glow: '#cbe9f5',
      vignette: 22,
      texture: 'grain',
      textureStrength: 6,
      hue: 0,
      brightness: 100,
      contrast: 104,
      saturate: 102,
      layers: [
        createLayer('waves', { id: 't10-waves', count: 6, y: 44, mist: 42, seed: 23 }),
      ],
    },
  },
  {
    id: 'rolling-dunes',
    name: 'Rolling Dunes',
    tag: 'Nature',
    project: {
      skyStyle: 'linear',
      skyAngle: 180,
      bg: '#2c1e1a',
      accent: '#b8764f',
      deep: '#120a08',
      glow: '#f4dcc2',
      vignette: 24,
      texture: 'grain',
      textureStrength: 7,
      hue: 0,
      brightness: 100,
      contrast: 104,
      saturate: 102,
      layers: [
        createLayer('dunes', { id: 't11-dunes', count: 6, y: 46, mist: 44, seed: 61 }),
      ],
    },
  },
  {
    id: 'bauhaus-grid',
    name: 'Bauhaus Grid',
    tag: 'Minimal',
    project: {
      skyStyle: 'solid',
      skyAngle: 180,
      bg: '#f2eee7',
      accent: '#b85035',
      deep: '#1c1b19',
      glow: '#d8cfc0',
      vignette: 6,
      texture: 'grain',
      textureStrength: 7,
      hue: 0,
      brightness: 100,
      contrast: 102,
      saturate: 98,
      layers: [
        createLayer('bauhaus', { id: 't12-bauhaus', count: 4, x: 50, y: 50, scale: 96, seed: 28 }),
      ],
    },
  },
  {
    id: 'night-sky',
    name: 'Night Sky',
    tag: 'Night',
    project: {
      skyStyle: 'linear',
      skyAngle: 180,
      bg: '#071224',
      accent: '#2d6a8e',
      deep: '#030812',
      glow: '#d9eeff',
      vignette: 26,
      texture: 'grain',
      textureStrength: 5,
      hue: 0,
      brightness: 100,
      contrast: 105,
      saturate: 106,
      layers: [
        createLayer('stars', { id: 't13-stars', count: 7, seed: 41 }),
        createLayer('aurora', { id: 't13-aur', count: 5, y: 24, seed: 83, opacity: 56 }),
        createLayer('crescent', { id: 't13-moon', x: 74, y: 22, scale: 95, count: 2 }),
        createLayer('mountains', { id: 't13-hor', count: 5, y: 56, mist: 38, seed: 64 }),
      ],
    },
  },
];

export const DEFAULT_PROJECT: StudioProject = {
  width: 1440,
  height: 2796,
  ...STUDIO_TEMPLATES[0].project,
  layers: STUDIO_TEMPLATES[0].project.layers.map((l) => ({ ...l })),
};

function seededRand(seed: number): () => number {
  let s = (Math.floor(seed) >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeNoise1D(seed: number, knots = 18): (u: number) => number {
  const rand = seededRand(seed);
  const vals = Array.from({ length: knots + 2 }, () => rand() * 2 - 1);
  return (u: number) => {
    const pos = Math.max(0, Math.min(1, u)) * knots;
    const i = Math.floor(pos);
    const f = pos - i;
    const smooth = f * f * (3 - 2 * f);
    return vals[i] * (1 - smooth) + vals[i + 1] * smooth;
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

function sanitizeHex(hex: string | undefined, fallback: string): string {
  return hex && /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : fallback;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function paintAttrs(fill: string, wireframe: boolean, strokeW: number, strokeCol?: string): string {
  return wireframe
    ? `fill="none" stroke="${strokeCol || fill}" stroke-width="${strokeW.toFixed(1)}"`
    : `fill="${fill}"`;
}

function renderLayerInner(layer: StudioLayer, p: StudioProject, idx: number): string {
  const w = p.width;
  const h = p.height;
  const uid = `l${idx}`;
  const accent = sanitizeHex(layer.color, p.accent);
  const deep = sanitizeHex(layer.color2, p.deep);
  const glow = sanitizeHex(layer.color, p.glow);
  const count = Math.max(1, Math.min(12, Math.round(layer.count)));
  const mistOp = (Math.max(0, Math.min(100, layer.mist)) / 100) * 0.55;
  const cx = (w * layer.x) / 100;
  const cy = (h * layer.y) / 100;
  const scaleFactor = Math.max(0.3, Math.min(2.2, layer.scale / 100));
  const unitSw = Math.max(2, Math.min(w, h) * 0.003);

  switch (layer.kind) {
    case 'stars': {
      const rand = seededRand(layer.seed * 31 + 7);
      const starCount = count * 30;
      const maxY = h * 0.84;
      const unit = (Math.min(w, h) / 1000) * scaleFactor;
      let out = '';
      for (let i = 0; i < starCount; i++) {
        const x = rand() * w;
        const y = rand() * maxY;
        const mag = rand();
        const r = (0.45 + Math.pow(mag, 2.2) * 2.1) * unit;
        const op = (0.18 + mag * 0.78).toFixed(2);
        const col = mag > 0.86 ? '#ffffff' : glow;
        out += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" fill="${col}" opacity="${op}"/>`;
        if (mag > 0.965 && !layer.wireframe) {
          const ray = r * 3.4;
          out += `<path d="M ${(x - ray).toFixed(1)} ${y.toFixed(1)} L ${(x + ray).toFixed(1)} ${y.toFixed(1)} M ${x.toFixed(1)} ${(y - ray).toFixed(1)} L ${x.toFixed(1)} ${(y + ray).toFixed(1)}" stroke="${col}" stroke-width="${Math.max(0.7, r * 0.45).toFixed(2)}" opacity="0.55"/>`;
        }
      }
      return out;
    }

    case 'meteors': {
      const rand = seededRand(layer.seed * 43 + 9);
      let out = `<defs><linearGradient id="${uid}-met" x1="0" y1="0" x2="1" y2="0.45">
        <stop offset="0%" stop-color="${glow}" stop-opacity="0"/>
        <stop offset="85%" stop-color="${glow}" stop-opacity="0.9"/>
        <stop offset="100%" stop-color="#ffffff" stop-opacity="1"/>
      </linearGradient></defs>`;
      for (let i = 0; i < count + 1; i++) {
        const x1 = w * (0.08 + rand() * 0.62);
        const y1 = h * (0.06 + rand() * (layer.y / 100));
        const len = Math.min(w, h) * (0.14 + rand() * 0.16) * scaleFactor;
        const x2 = x1 + len;
        const y2 = y1 + len * 0.45;
        out += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="url(#${uid}-met)" stroke-width="${(unitSw * 1.2).toFixed(1)}" stroke-linecap="round"/>`;
        out += `<circle cx="${x2.toFixed(1)}" cy="${y2.toFixed(1)}" r="${(unitSw * 1.5).toFixed(1)}" fill="#ffffff" opacity="0.95"/>`;
      }
      return out;
    }

    case 'clouds': {
      const rand = seededRand(layer.seed * 29 + 5);
      let out = '';
      const baseY = h * (layer.y / 100);
      for (let i = 0; i < count; i++) {
        const cx0 = w * (0.12 + rand() * 0.76);
        const cy0 = baseY + (rand() - 0.5) * h * 0.18;
        const cw = w * (0.18 + rand() * 0.24) * scaleFactor;
        const ch = Math.min(w, h) * (0.032 + rand() * 0.035) * scaleFactor;
        const fill = mixHex(glow, accent, 0.25);
        out += `<rect x="${(cx0 - cw / 2).toFixed(0)}" y="${(cy0 - ch / 2).toFixed(0)}" width="${cw.toFixed(0)}" height="${ch.toFixed(0)}" rx="${(ch / 2).toFixed(0)}" ${paintAttrs(fill, layer.wireframe, unitSw, glow)} opacity="${(0.35 + rand() * 0.45).toFixed(2)}"/>`;
        out += `<rect x="${(cx0 - cw * 0.3).toFixed(0)}" y="${(cy0 - ch * 1.1).toFixed(0)}" width="${(cw * 0.6).toFixed(0)}" height="${(ch * 0.9).toFixed(0)}" rx="${(ch * 0.45).toFixed(0)}" ${paintAttrs(fill, layer.wireframe, unitSw, glow)} opacity="${(0.28 + rand() * 0.4).toFixed(2)}"/>`;
      }
      return out;
    }

    case 'nebula': {
      const rand = seededRand(layer.seed * 97 + 11);
      let out = '';
      for (let i = 0; i < count; i++) {
        const nx = cx + (rand() - 0.5) * w * 0.55;
        const ny = cy + (rand() - 0.5) * h * 0.45;
        const rx = Math.min(w, h) * (0.22 + rand() * 0.26) * scaleFactor;
        const ry = rx * (0.5 + rand() * 0.45);
        const rot = Math.round(rand() * 180);
        const col = i % 2 === 0 ? accent : glow;
        const gid = `${uid}-nb-${i}`;
        out += `<defs><radialGradient id="${gid}" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="${col}" stop-opacity="0.72"/>
          <stop offset="55%" stop-color="${mixHex(col, p.bg, 0.5)}" stop-opacity="0.28"/>
          <stop offset="100%" stop-color="${p.bg}" stop-opacity="0"/>
        </radialGradient></defs>`;
        out += `<ellipse cx="${nx.toFixed(0)}" cy="${ny.toFixed(0)}" rx="${rx.toFixed(0)}" ry="${ry.toFixed(0)}" transform="rotate(${rot} ${nx.toFixed(0)} ${ny.toFixed(0)})" fill="url(#${gid})"/>`;
      }
      return out;
    }

    case 'aurora': {
      const rand = seededRand(layer.seed * 19 + 3);
      const c1 = sanitizeHex(layer.color, mixHex(p.accent, '#2ee8b7', 0.55));
      const c2 = sanitizeHex(layer.color2, mixHex(p.glow, '#38bdf8', 0.55));
      const yAnchor = h * (layer.y / 100);
      let out = `<defs><linearGradient id="${uid}-aur" x1="0" y1="0" x2="1" y2="0.4">
        <stop offset="0%" stop-color="${c1}" stop-opacity="0"/>
        <stop offset="28%" stop-color="${c1}" stop-opacity="0.65"/>
        <stop offset="70%" stop-color="${c2}" stop-opacity="0.52"/>
        <stop offset="100%" stop-color="${accent}" stop-opacity="0"/>
      </linearGradient></defs>`;
      const ribbons = Math.max(3, count + 2);
      for (let i = 0; i < ribbons; i++) {
        const t = i / ribbons;
        const y1 = yAnchor + h * (t * 0.14 + (rand() - 0.5) * 0.03);
        const y2 = yAnchor + h * (0.14 + t * 0.16);
        const cy1 = yAnchor - h * 0.1 + h * t * 0.1;
        const cy2 = yAnchor + h * 0.25 + h * t * 0.12;
        const sw = (h * (0.055 - t * 0.004) * scaleFactor).toFixed(1);
        out += `<path d="M ${(-w * 0.08).toFixed(0)} ${y1.toFixed(0)} C ${(w * 0.3).toFixed(0)} ${cy1.toFixed(0)}, ${(w * 0.65).toFixed(0)} ${cy2.toFixed(0)}, ${(w * 1.08).toFixed(0)} ${y2.toFixed(0)}" fill="none" stroke="url(#${uid}-aur)" stroke-width="${sw}" opacity="${(0.45 - t * 0.04).toFixed(2)}"/>`;
      }
      return out;
    }

    case 'sun': {
      const r = Math.min(w, h) * 0.11 * scaleFactor;
      return `<defs><radialGradient id="${uid}-glow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${glow}" stop-opacity="0.9"/>
        <stop offset="35%" stop-color="${accent}" stop-opacity="0.35"/>
        <stop offset="100%" stop-color="${p.bg}" stop-opacity="0"/>
      </radialGradient></defs>
      <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(r * 2.7).toFixed(1)}" fill="url(#${uid}-glow)" opacity="0.85"/>
      <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" ${paintAttrs(glow, layer.wireframe, unitSw * 1.6, glow)} opacity="0.96"/>`;
    }

    case 'crescent': {
      const r = Math.min(w, h) * 0.105 * scaleFactor;
      // count 1..8 controls lunar phase:
      // 1 thin waxing crescent, 2 waxing crescent, 3 first quarter, 4 waxing gibbous,
      // 5 full moon, 6 waning gibbous, 7 last quarter, 8 thin waning crescent
      const phase = ((Math.max(1, Math.min(8, Math.round(count))) - 1) % 8) + 1;
      const glowDef = `<radialGradient id="${uid}-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="${glow}" stop-opacity="0.78"/>
          <stop offset="45%" stop-color="${accent}" stop-opacity="0.22"/>
          <stop offset="100%" stop-color="${p.bg}" stop-opacity="0"/>
        </radialGradient>`;

      if (phase === 5) {
        // Full moon with subtle soft lunar shading
        const rand = seededRand(layer.seed * 23 + 5);
        let craters = '';
        for (let i = 0; i < 4; i++) {
          const ang = rand() * Math.PI * 2;
          const dist = r * (0.18 + rand() * 0.42);
          const cr = r * (0.1 + rand() * 0.14);
          craters += `<circle cx="${(cx + Math.cos(ang) * dist).toFixed(1)}" cy="${(cy + Math.sin(ang) * dist).toFixed(1)}" r="${cr.toFixed(1)}" fill="${mixHex(glow, accent, 0.32)}" opacity="0.22"/>`;
        }
        return `<defs>${glowDef}</defs>
        <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(r * 2.6).toFixed(1)}" fill="url(#${uid}-glow)" opacity="0.65"/>
        <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" ${paintAttrs(glow, layer.wireframe, unitSw * 1.4, glow)} opacity="0.96"/>
        ${layer.wireframe ? '' : craters}`;
      }

      const offsets: Record<number, [number, number, number]> = {
        1: [0.28, -0.1, 0.95],
        2: [0.46, -0.14, 0.92],
        3: [0.82, -0.06, 0.98],
        4: [1.18, -0.04, 1.05],
        6: [-1.18, -0.04, 1.05],
        7: [-0.82, -0.06, 0.98],
        8: [-0.32, -0.1, 0.94],
      };
      const [ox, oy, rm] = offsets[phase] ?? offsets[2];
      return `<defs>
        ${glowDef}
        <mask id="${uid}-mask">
          <rect width="${w}" height="${h}" fill="#ffffff"/>
          <circle cx="${(cx + r * ox).toFixed(1)}" cy="${(cy + r * oy).toFixed(1)}" r="${(r * rm).toFixed(1)}" fill="#000000"/>
        </mask>
      </defs>
      <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(r * 2.5).toFixed(1)}" fill="url(#${uid}-glow)" opacity="0.6"/>
      <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" ${paintAttrs(glow, layer.wireframe, unitSw * 1.4, glow)} mask="url(#${uid}-mask)" opacity="0.96"/>`;
    }

    case 'eclipse': {
      const r = Math.min(w, h) * 0.11 * scaleFactor;
      const sw = Math.max(4, r * 0.045);
      return `<defs><radialGradient id="${uid}-glow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${glow}" stop-opacity="0.9"/>
        <stop offset="40%" stop-color="${accent}" stop-opacity="0.38"/>
        <stop offset="100%" stop-color="${p.bg}" stop-opacity="0"/>
      </radialGradient></defs>
      <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(r * 2.9).toFixed(1)}" fill="url(#${uid}-glow)" opacity="0.82"/>
      <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(r * 1.03).toFixed(1)}" fill="none" stroke="${glow}" stroke-width="${sw.toFixed(1)}" opacity="0.95"/>
      <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" fill="${deep}"/>
      <circle cx="${(cx + r * 0.72).toFixed(1)}" cy="${(cy - r * 0.68).toFixed(1)}" r="${(r * 0.11).toFixed(1)}" fill="#ffffff" opacity="0.95"/>`;
    }

    case 'planet': {
      const r = Math.min(w, h) * 0.15 * scaleFactor;
      const rx = r * 2.25;
      const ry = r * 0.48;
      const sw = Math.max(8, r * 0.12);
      return `<defs>
        <radialGradient id="${uid}-body" cx="35%" cy="32%" r="68%">
          <stop offset="0%" stop-color="${glow}"/>
          <stop offset="40%" stop-color="${accent}"/>
          <stop offset="85%" stop-color="${p.bg}"/>
          <stop offset="100%" stop-color="${deep}"/>
        </radialGradient>
        <clipPath id="${uid}-front"><rect x="0" y="${cy.toFixed(1)}" width="${w}" height="${(h - cy).toFixed(1)}"/></clipPath>
      </defs>
      <g transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(-18)">
        <ellipse cx="0" cy="0" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" fill="none" stroke="${glow}" stroke-width="${sw.toFixed(1)}" opacity="0.48"/>
      </g>
      <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" ${layer.wireframe ? `fill="none" stroke="${glow}" stroke-width="${unitSw.toFixed(1)}"` : `fill="url(#${uid}-body)"`}/>
      <g clip-path="url(#${uid}-front)">
        <g transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(-18)">
          <ellipse cx="0" cy="0" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" fill="none" stroke="${glow}" stroke-width="${sw.toFixed(1)}" opacity="0.82"/>
        </g>
      </g>`;
    }

    case 'prism': {
      const r = Math.min(w, h) * 0.145 * scaleFactor;
      const pts = [
        [cx, cy - r],
        [cx + r * 0.88, cy - r * 0.35],
        [cx + r * 0.88, cy + r * 0.55],
        [cx, cy + r * 1.05],
        [cx - r * 0.88, cy + r * 0.55],
        [cx - r * 0.88, cy - r * 0.35],
      ];
      const sw = Math.max(3, r * 0.025);
      const outline = `<polygon points="${pts.map((pt) => `${pt[0].toFixed(1)},${pt[1].toFixed(1)}`).join(' ')}" fill="none" stroke="${glow}" stroke-width="${sw.toFixed(1)}" opacity="0.9"/>`;
      if (layer.wireframe) {
        return `${outline}
          <line x1="${pts[5][0].toFixed(1)}" y1="${pts[5][1].toFixed(1)}" x2="${cx.toFixed(1)}" y2="${(cy + r * 0.15).toFixed(1)}" stroke="${glow}" stroke-width="${sw.toFixed(1)}" opacity="0.65"/>
          <line x1="${pts[1][0].toFixed(1)}" y1="${pts[1][1].toFixed(1)}" x2="${cx.toFixed(1)}" y2="${(cy + r * 0.15).toFixed(1)}" stroke="${glow}" stroke-width="${sw.toFixed(1)}" opacity="0.65"/>
          <line x1="${pts[3][0].toFixed(1)}" y1="${pts[3][1].toFixed(1)}" x2="${cx.toFixed(1)}" y2="${(cy + r * 0.15).toFixed(1)}" stroke="${glow}" stroke-width="${sw.toFixed(1)}" opacity="0.65"/>`;
      }
      return `<polygon points="${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)} ${pts[1][0].toFixed(1)},${pts[1][1].toFixed(1)} ${cx.toFixed(1)},${(cy + r * 0.15).toFixed(1)} ${pts[5][0].toFixed(1)},${pts[5][1].toFixed(1)}" fill="${mixHex(accent, glow, 0.35)}" opacity="0.85"/>
        <polygon points="${pts[5][0].toFixed(1)},${pts[5][1].toFixed(1)} ${cx.toFixed(1)},${(cy + r * 0.15).toFixed(1)} ${pts[3][0].toFixed(1)},${pts[3][1].toFixed(1)} ${pts[4][0].toFixed(1)},${pts[4][1].toFixed(1)}" fill="${accent}" opacity="0.75"/>
        <polygon points="${pts[1][0].toFixed(1)},${pts[1][1].toFixed(1)} ${pts[2][0].toFixed(1)},${pts[2][1].toFixed(1)} ${pts[3][0].toFixed(1)},${pts[3][1].toFixed(1)} ${cx.toFixed(1)},${(cy + r * 0.15).toFixed(1)}" fill="${mixHex(p.bg, deep, 0.45)}" opacity="0.88"/>
        ${outline}`;
    }

    case 'orb': {
      const r = Math.min(w, h) * 0.28 * scaleFactor;
      return `<defs><radialGradient id="${uid}-orb" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${accent}" stop-opacity="0.9"/>
        <stop offset="50%" stop-color="${mixHex(accent, p.bg, 0.5)}" stop-opacity="0.38"/>
        <stop offset="100%" stop-color="${p.bg}" stop-opacity="0"/>
      </radialGradient></defs>
      <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" fill="url(#${uid}-orb)"/>`;
    }

    case 'mountains': {
      const bands = Math.max(2, Math.min(8, count));
      let out = '';
      const startFrac = Math.max(0.28, Math.min(0.8, layer.y / 100));
      for (let i = 0; i < bands; i++) {
        const t = bands === 1 ? 0.5 : i / (bands - 1);
        const baseY = h * (startFrac + t * (0.9 - startFrac));
        const amp = h * (0.14 - t * 0.04) * scaleFactor;
        const rand = seededRand(layer.seed * 101 + i * 37);
        const steps = 42;
        const fill = mixHex(mixHex(accent, p.bg, 0.35), deep, Math.pow(t, 0.9));
        let topD = `M 0 ${baseY.toFixed(1)}`;
        for (let s = 1; s <= steps; s++) {
          const u = s / steps;
          const x = u * w;
          const ridge =
            Math.sin(u * Math.PI * (2.2 + i * 0.55) + layer.seed * 0.4 + i) * amp * 0.55 +
            Math.cos(u * Math.PI * (5.1 + i * 0.7) + i * 2.1) * amp * 0.28 +
            (rand() - 0.5) * amp * 0.38;
          topD += ` L ${x.toFixed(1)} ${(baseY - Math.abs(ridge) * 0.75 - ridge * 0.35).toFixed(1)}`;
        }
        out += layer.wireframe
          ? `<path d="${topD}" fill="none" stroke="${mixHex(glow, accent, t)}" stroke-width="${unitSw.toFixed(1)}"/>`
          : `<path d="M 0 ${h} ${topD.replace('M ', 'L ')} L ${w} ${h} Z" fill="${fill}"/>`;
        if (!layer.wireframe && mistOp > 0.02 && i < bands - 1) {
          out += `<rect x="0" y="${(baseY - h * 0.08).toFixed(0)}" width="${w}" height="${(h * 0.16).toFixed(0)}" fill="url(#st-mist)" opacity="${(mistOp * (1 - t * 0.4)).toFixed(2)}"/>`;
        }
      }
      return out;
    }

    case 'canyon': {
      const bands = Math.max(2, Math.min(7, count));
      let out = '';
      const startFrac = Math.max(0.32, Math.min(0.8, layer.y / 100));
      for (let i = 0; i < bands; i++) {
        const t = bands === 1 ? 0.5 : i / (bands - 1);
        const baseY = h * (startFrac + t * (0.92 - startFrac));
        const rand = seededRand(layer.seed * 83 + i * 29);
        const fill = mixHex(mixHex(accent, p.glow, 0.15), deep, Math.pow(t, 0.88));
        const segs = 10;
        let topD = `M 0 ${baseY.toFixed(1)}`;
        for (let s = 0; s < segs; s++) {
          const x1 = (s / segs) * w;
          const x2 = ((s + 0.22) / segs) * w;
          const x3 = ((s + 0.78) / segs) * w;
          const x4 = ((s + 1) / segs) * w;
          const plateau = baseY - (rand() * h * 0.14 * scaleFactor);
          topD += ` L ${x1.toFixed(0)} ${baseY.toFixed(0)} L ${x2.toFixed(0)} ${plateau.toFixed(0)} L ${x3.toFixed(0)} ${plateau.toFixed(0)} L ${x4.toFixed(0)} ${baseY.toFixed(0)}`;
        }
        out += layer.wireframe
          ? `<path d="${topD}" fill="none" stroke="${mixHex(glow, accent, t)}" stroke-width="${unitSw.toFixed(1)}"/>`
          : `<path d="M 0 ${h} ${topD.replace('M ', 'L ')} L ${w} ${h} Z" fill="${fill}"/>`;
      }
      return out;
    }

    case 'islands': {
      const horizonY = h * Math.max(0.42, Math.min(0.75, layer.y / 100));
      const rand = seededRand(layer.seed * 61 + 3);
      let out = `<rect x="0" y="${horizonY.toFixed(0)}" width="${w}" height="${(h - horizonY).toFixed(0)}" fill="${mixHex(p.bg, deep, 0.55)}" opacity="0.92"/>`;
      out += `<line x1="0" y1="${horizonY.toFixed(0)}" x2="${w}" y2="${horizonY.toFixed(0)}" stroke="${glow}" stroke-width="${(unitSw * 0.9).toFixed(1)}" opacity="0.45"/>`;
      for (let i = 0; i < count; i++) {
        const ix = w * (0.16 + (i / Math.max(1, count - 1)) * 0.68 + (rand() - 0.5) * 0.12);
        const iw = w * (0.16 + rand() * 0.18) * scaleFactor;
        const ih = h * (0.08 + rand() * 0.12) * scaleFactor;
        const fill = mixHex(accent, deep, 0.55 + (i / count) * 0.35);
        const pathTop = `M ${(ix - iw / 2).toFixed(0)} ${horizonY.toFixed(0)} Q ${ix.toFixed(0)} ${(horizonY - ih * 1.4).toFixed(0)} ${(ix + iw / 2).toFixed(0)} ${horizonY.toFixed(0)} Z`;
        const pathRef = `M ${(ix - iw / 2).toFixed(0)} ${horizonY.toFixed(0)} Q ${ix.toFixed(0)} ${(horizonY + ih * 1.2).toFixed(0)} ${(ix + iw / 2).toFixed(0)} ${horizonY.toFixed(0)} Z`;
        out += `<path d="${pathTop}" ${paintAttrs(fill, layer.wireframe, unitSw, glow)}/>`;
        out += `<path d="${pathRef}" fill="${deep}" opacity="0.42"/>`;
      }
      return out;
    }

    case 'forest': {
      const bands = Math.max(2, Math.min(8, count));
      let out = '';
      const startFrac = Math.max(0.32, Math.min(0.82, layer.y / 100));
      for (let i = 0; i < bands; i++) {
        const t = bands === 1 ? 0.5 : i / (bands - 1);
        const baseY = h * (startFrac + t * (0.96 - startFrac));
        const treeCount = Math.round((w > h ? 56 : 26) - t * (w > h ? 20 : 8));
        const minH = h * (0.055 + t * 0.045) * scaleFactor;
        const maxH = h * (0.125 + t * 0.075) * scaleFactor;
        const rand = seededRand(layer.seed * 73 + i * 53);
        const fill = mixHex(mixHex(accent, p.bg, 0.25), deep, Math.pow(t, 0.85));
        const step = w / treeCount;
        let topD = `M 0 ${baseY.toFixed(1)}`;
        for (let k = 0; k <= treeCount; k++) {
          const tx = k * step + (rand() - 0.5) * step * 0.4;
          const th = minH + rand() * (maxH - minH);
          const tw = step * (0.45 + rand() * 0.35);
          topD += ` L ${(tx - tw * 0.5).toFixed(1)} ${(baseY - th * 0.1).toFixed(1)} L ${(tx - tw * 0.25).toFixed(1)} ${(baseY - th * 0.52).toFixed(1)} L ${tx.toFixed(1)} ${(baseY - th).toFixed(1)} L ${(tx + tw * 0.25).toFixed(1)} ${(baseY - th * 0.52).toFixed(1)} L ${(tx + tw * 0.5).toFixed(1)} ${(baseY - th * 0.1).toFixed(1)}`;
        }
        out += layer.wireframe
          ? `<path d="${topD}" fill="none" stroke="${mixHex(glow, accent, t)}" stroke-width="${unitSw.toFixed(1)}"/>`
          : `<path d="M 0 ${h} ${topD.replace('M ', 'L ')} L ${w} ${baseY.toFixed(1)} L ${w} ${h} Z" fill="${fill}"/>`;
        if (!layer.wireframe && mistOp > 0.02 && i < bands - 1) {
          out += `<rect x="0" y="${(baseY - h * 0.07).toFixed(0)}" width="${w}" height="${(h * 0.13).toFixed(0)}" fill="url(#st-mist)" opacity="${(mistOp * (1 - t * 0.35)).toFixed(2)}"/>`;
        }
      }
      return out;
    }

    case 'waves': {
      const bands = Math.max(2, Math.min(9, count));
      let out = '';
      const startFrac = Math.max(0.26, Math.min(0.82, layer.y / 100));
      for (let i = 0; i < bands; i++) {
        const t = bands === 1 ? 0.5 : i / (bands - 1);
        const baseY = h * (startFrac + t * (0.94 - startFrac));
        const amp = h * (0.028 + t * 0.024) * scaleFactor;
        const freq = 1.85 + ((i + layer.seed) % 3) * 0.45;
        const phase = layer.seed * 0.73 + i * 1.42;
        const noise = makeNoise1D(layer.seed * 53 + i * 29 + 7, 14);
        const fill = mixHex(mixHex(accent, p.bg, 0.22 * (1 - t)), deep, Math.pow(t, 0.85));
        const stroke = mixHex(p.glow, accent, t * 0.65);
        let topPath = '';
        const steps = 96;
        for (let s = 0; s <= steps; s++) {
          const u = s / steps;
          const x = u * w;
          const swell =
            Math.sin(u * Math.PI * 2 * freq + phase) * amp * 0.72 +
            Math.cos(u * Math.PI * 3.7 * freq * 0.5 + phase * 1.15) * amp * 0.24 +
            noise(u) * amp * 0.34;
          const y = baseY + swell;
          topPath += s === 0 ? `M ${x.toFixed(1)} ${y.toFixed(1)}` : ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
        }
        if (!layer.wireframe) out += `<path d="${topPath} L ${w} ${h} L 0 ${h} Z" fill="${fill}"/>`;
        out += `<path d="${topPath}" fill="none" stroke="${stroke}" stroke-width="${unitSw.toFixed(1)}" opacity="${layer.wireframe ? '0.88' : (0.5 - t * 0.18).toFixed(2)}"/>`;
        if (!layer.wireframe && mistOp > 0.02 && i < bands - 1) {
          out += `<rect x="0" y="${(baseY - h * 0.065).toFixed(0)}" width="${w}" height="${(h * 0.14).toFixed(0)}" fill="url(#st-mist)" opacity="${(mistOp * (0.95 - t * 0.45)).toFixed(2)}"/>`;
        }
      }
      return out;
    }

    case 'dunes': {
      const bands = Math.max(2, Math.min(9, count));
      const startFrac = Math.max(0.28, Math.min(0.82, layer.y / 100));
      let out = '';
      for (let i = 0; i < bands; i++) {
        const t = bands === 1 ? 0.5 : i / (bands - 1);
        const baseY = h * (startFrac + t * (0.92 - startFrac));
        const amp = h * (0.075 - t * 0.018) * scaleFactor;
        const phase = layer.seed * 0.61 + i * 1.85;
        const noise = makeNoise1D(layer.seed * 41 + i * 31 + 11, 8);
        const fill = mixHex(mixHex(accent, p.glow, 0.2 * (1 - t)), deep, Math.pow(t, 0.9));
        const rim = mixHex(p.glow, accent, 0.4 + t * 0.45);
        const steps = 80;
        let topPath = '';
        for (let s = 0; s <= steps; s++) {
          const u = s / steps;
          const x = u * w;
          // Asymmetric wind-sculpted dune profile using skewed sine + low-frequency noise
          const wave = Math.sin(u * Math.PI * (1.35 + (i % 3) * 0.32) + phase);
          const crest = (wave + 0.24 * Math.sin(2 * (u * Math.PI * (1.35 + (i % 3) * 0.32) + phase))) * amp * 0.65;
          const y = baseY - crest + noise(u) * amp * 0.48;
          topPath += s === 0 ? `M ${x.toFixed(1)} ${y.toFixed(1)}` : ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
        }
        if (layer.wireframe) {
          out += `<path d="${topPath}" fill="none" stroke="${mixHex(glow, accent, t)}" stroke-width="${unitSw.toFixed(1)}"/>`;
        } else {
          out += `<path d="${topPath} L ${w} ${h} L 0 ${h} Z" fill="${fill}"/>`;
          out += `<path d="${topPath}" fill="none" stroke="${rim}" stroke-width="${(unitSw * 0.75).toFixed(1)}" opacity="${(0.32 - t * 0.14).toFixed(2)}"/>`;
          if (mistOp > 0.02 && i < bands - 1) {
            out += `<rect x="0" y="${(baseY - h * 0.075).toFixed(0)}" width="${w}" height="${(h * 0.15).toFixed(0)}" fill="url(#st-mist)" opacity="${(mistOp * (1 - t * 0.42)).toFixed(2)}"/>`;
          }
        }
      }
      return out;
    }

    case 'hills': {
      const bands = Math.max(2, Math.min(9, count));
      const startFrac = Math.max(0.28, Math.min(0.82, layer.y / 100));
      let out = '';
      for (let i = 0; i < bands; i++) {
        const t = bands === 1 ? 0.5 : i / (bands - 1);
        const baseY = h * (startFrac + t * (0.93 - startFrac));
        const amp = h * (0.095 - t * 0.022) * scaleFactor;
        const phase = layer.seed * 0.47 + i * 1.6;
        const noiseA = makeNoise1D(layer.seed * 67 + i * 37 + 5, 7);
        const noiseB = makeNoise1D(layer.seed * 97 + i * 19 + 13, 15);
        const fill = mixHex(mixHex(accent, p.bg, 0.34 * (1 - t)), deep, Math.pow(t, 0.88));
        const steps = 84;
        let topPath = '';
        for (let s = 0; s <= steps; s++) {
          const u = s / steps;
          const x = u * w;
          const roll =
            Math.sin(u * Math.PI * (1.2 + i * 0.25) + phase) * amp * 0.48 +
            noiseA(u) * amp * 0.52 +
            noiseB(u) * amp * 0.16;
          const y = baseY - roll;
          topPath += s === 0 ? `M ${x.toFixed(1)} ${y.toFixed(1)}` : ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
        }
        out += layer.wireframe
          ? `<path d="${topPath}" fill="none" stroke="${mixHex(glow, accent, t)}" stroke-width="${unitSw.toFixed(1)}"/>`
          : `<path d="${topPath} L ${w} ${h} L 0 ${h} Z" fill="${fill}"/>`;
        if (!layer.wireframe && mistOp > 0.02 && i < bands - 1) {
          out += `<rect x="0" y="${(baseY - h * 0.08).toFixed(0)}" width="${w}" height="${(h * 0.16).toFixed(0)}" fill="url(#st-mist)" opacity="${(mistOp * (1 - t * 0.38)).toFixed(2)}"/>`;
        }
      }
      return out;
    }

    case 'skyline': {
      const bands = Math.max(1, Math.min(4, count));
      let out = '';
      const baseLine = h * Math.max(0.45, Math.min(0.88, layer.y / 100));
      for (let b = 0; b < bands; b++) {
        const t = bands === 1 ? 1 : b / (bands - 1);
        const rand = seededRand(layer.seed * 67 + b * 43);
        const fill = mixHex(mixHex(accent, p.bg, 0.5), deep, Math.pow(t, 0.8));
        const bCount = Math.round((w > h ? 30 : 14) - t * 6);
        const slot = w / bCount;
        let x = -slot * 0.2;
        for (let i = 0; i < bCount + 2; i++) {
          const bw = slot * (0.65 + rand() * 0.65);
          const bh = h * (0.08 + rand() * (0.28 - t * 0.05)) * scaleFactor;
          const by = baseLine + t * h * 0.1 - bh;
          out += `<rect x="${x.toFixed(0)}" y="${by.toFixed(0)}" width="${bw.toFixed(0)}" height="${(h - by).toFixed(0)}" ${paintAttrs(fill, layer.wireframe, unitSw, glow)}/>`;
          if (!layer.wireframe && b === bands - 1 && rand() > 0.35) {
            const cols = Math.max(2, Math.floor(bw / (w * 0.012)));
            const rows = Math.min(10, Math.floor(bh / (h * 0.028)));
            const padX = bw / (cols + 1);
            const padY = bh / (rows + 2);
            for (let r = 1; r <= rows; r++) {
              for (let c = 1; c <= cols; c++) {
                if (rand() > 0.52) {
                  out += `<rect x="${(x + c * padX - padX * 0.25).toFixed(1)}" y="${(by + r * padY).toFixed(1)}" width="${(padX * 0.42).toFixed(1)}" height="${(padY * 0.42).toFixed(1)}" fill="${p.glow}" opacity="${(0.25 + rand() * 0.45).toFixed(2)}"/>`;
                }
              }
            }
          }
          x += bw * (0.82 + rand() * 0.25);
        }
      }
      return out;
    }

    case 'grid': {
      const horizonY = h * Math.max(0.35, Math.min(0.85, layer.y / 100));
      const col = sanitizeHex(layer.color, p.accent);
      const lines = Math.max(4, count * 2);
      let out = layer.wireframe ? '' : `<rect x="0" y="${horizonY.toFixed(0)}" width="${w}" height="${(h - horizonY).toFixed(0)}" fill="${deep}" opacity="0.82"/>`;
      out += `<line x1="0" y1="${horizonY.toFixed(0)}" x2="${w}" y2="${horizonY.toFixed(0)}" stroke="${p.glow}" stroke-width="${(unitSw * 1.4).toFixed(1)}" opacity="0.9"/>`;
      for (let i = 1; i <= lines; i++) {
        const t = Math.pow(i / lines, 1.85);
        const y = horizonY + t * (h - horizonY);
        out += `<line x1="0" y1="${y.toFixed(1)}" x2="${w}" y2="${y.toFixed(1)}" stroke="${col}" stroke-width="${unitSw.toFixed(1)}" opacity="${(0.25 + t * 0.65).toFixed(2)}"/>`;
      }
      const vLines = Math.max(8, count * 3);
      for (let i = -vLines; i <= vLines; i++) {
        const bx = w * 0.5 + i * (w / vLines) * 1.45 * scaleFactor;
        const tx = w * 0.5 + i * (w / vLines) * 0.14;
        out += `<line x1="${tx.toFixed(1)}" y1="${horizonY.toFixed(1)}" x2="${bx.toFixed(1)}" y2="${h}" stroke="${col}" stroke-width="${unitSw.toFixed(1)}" opacity="0.58"/>`;
      }
      return out;
    }

    case 'mesh': {
      const rand = seededRand(layer.seed * 131 + 17);
      const pts = Math.max(4, Math.min(12, count + 2));
      const paletteStops = [
        accent,
        glow,
        mixHex(accent, glow, 0.52),
        mixHex(p.bg, accent, 0.58),
        mixHex(accent, deep, 0.42),
        mixHex(glow, p.bg, 0.36),
      ];
      const cols = Math.ceil(Math.sqrt(pts * (w / Math.max(1, h))));
      const rows = Math.max(2, Math.ceil(pts / Math.max(1, cols)));
      const shiftX = (layer.x - 50) * 0.01 * w;
      const shiftY = (layer.y - 50) * 0.01 * h;
      let defs = '';
      let shapes = '';
      for (let i = 0; i < pts; i++) {
        const colIdx = i % cols;
        const rowIdx = Math.floor(i / cols) % rows;
        const baseX = ((colIdx + 0.5) / cols) * w;
        const baseY = ((rowIdx + 0.5) / rows) * h;
        const mx = baseX + (rand() - 0.5) * (w / cols) * 0.92 + shiftX;
        const my = baseY + (rand() - 0.5) * (h / rows) * 0.92 + shiftY;
        const rx = Math.max(w, h) * (0.28 + rand() * 0.28) * scaleFactor;
        const ry = rx * (0.58 + rand() * 0.65);
        const rot = Math.round((rand() - 0.5) * 160);
        const cCore = paletteStops[(i + (layer.seed % paletteStops.length)) % paletteStops.length];
        const cMid = mixHex(cCore, p.bg, 0.46);
        const gid = `${uid}-msh-${i}`;
        const coreOp = (0.62 + rand() * 0.28).toFixed(2);
        const midOp = (0.28 + rand() * 0.18).toFixed(2);
        defs += `<radialGradient id="${gid}" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="${cCore}" stop-opacity="${coreOp}"/>
          <stop offset="52%" stop-color="${cMid}" stop-opacity="${midOp}"/>
          <stop offset="100%" stop-color="${p.bg}" stop-opacity="0"/>
        </radialGradient>`;
        if (layer.wireframe) {
          shapes += `<ellipse cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" rx="${(rx * 0.55).toFixed(1)}" ry="${(ry * 0.55).toFixed(1)}" transform="rotate(${rot} ${mx.toFixed(1)} ${my.toFixed(1)})" fill="none" stroke="${cCore}" stroke-width="${unitSw.toFixed(1)}" opacity="0.72"/>`;
        } else {
          shapes += `<ellipse cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" transform="rotate(${rot} ${mx.toFixed(1)} ${my.toFixed(1)})" fill="url(#${gid})"/>`;
        }
      }
      return `<defs>${defs}</defs>${shapes}`;
    }

    case 'ribbons': {
      const strands = Math.max(6, count * 3);
      const yCenter = h * (layer.y / 100);
      let out = '';
      for (let i = 0; i < strands; i++) {
        const t = i / (strands - 1);
        const yBase = yCenter + (t - 0.5) * h * 0.36 * scaleFactor;
        const amp = h * (0.08 + Math.sin(t * Math.PI) * 0.08) * scaleFactor;
        const phase = layer.seed * 0.5 + t * 2.4;
        const col = mixHex(accent, p.glow, Math.sin(t * Math.PI));
        const op = (0.16 + Math.sin(t * Math.PI) * 0.72).toFixed(2);
        let d = '';
        const steps = 76;
        for (let s = 0; s <= steps; s++) {
          const u = s / steps;
          const x = u * w;
          const y = yBase + Math.sin(u * Math.PI * 2.2 + phase) * amp + Math.cos(u * Math.PI * 1.4 - phase * 0.6) * amp * 0.45;
          d += s === 0 ? `M ${x.toFixed(1)} ${y.toFixed(1)}` : ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
        }
        out += `<path d="${d}" fill="none" stroke="${col}" stroke-width="${unitSw.toFixed(1)}" opacity="${op}"/>`;
      }
      return out;
    }

    case 'bauhaus': {
      const rand = seededRand(layer.seed * 59 + 5);
      const baseDiv = Math.max(2, Math.min(6, Math.round(count)));
      const cols = w >= h ? Math.min(7, baseDiv + 1) : baseDiv;
      const rows = w >= h ? Math.max(2, Math.round(cols * (h / w))) : Math.min(7, Math.round(cols * (h / w)));
      const margin = Math.min(w, h) * 0.08;
      const cellSize = Math.min((w - margin * 2) / cols, (h - margin * 2) / rows) * scaleFactor;
      const gridW = cellSize * cols;
      const gridH = cellSize * rows;
      const startX = cx - gridW / 2;
      const startY = cy - gridH / 2;
      const sw = Math.max(1.5, unitSw * 1.1);

      const toneAccent = accent;
      const toneDark = mixHex(deep, p.bg, 0.12);
      const toneSoft = mixHex(glow, p.bg, 0.45);
      const toneLine = mixHex(deep, glow, 0.48);
      const palette = [toneAccent, toneDark, toneSoft];

      let out = '';
      // Restrained structural Bauhaus grid lines
      for (let c = 0; c <= cols; c++) {
        const gx = startX + c * cellSize;
        out += `<line x1="${gx.toFixed(1)}" y1="${startY.toFixed(1)}" x2="${gx.toFixed(1)}" y2="${(startY + gridH).toFixed(1)}" stroke="${toneLine}" stroke-width="${(sw * 0.45).toFixed(1)}" opacity="0.22"/>`;
      }
      for (let r = 0; r <= rows; r++) {
        const gy = startY + r * cellSize;
        out += `<line x1="${startX.toFixed(1)}" y1="${gy.toFixed(1)}" x2="${(startX + gridW).toFixed(1)}" y2="${gy.toFixed(1)}" stroke="${toneLine}" stroke-width="${(sw * 0.45).toFixed(1)}" opacity="0.22"/>`;
      }

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = startX + c * cellSize;
          const y = startY + r * cellSize;
          const s = cellSize;
          const roll = rand();
          if (roll < 0.16) continue; // intentional negative space

          const fillA = palette[Math.floor(rand() * palette.length)];
          const fillB = palette[(Math.floor(rand() * (palette.length - 1)) + 1 + palette.indexOf(fillA)) % palette.length];
          const motif = Math.floor(rand() * 5);

          if (motif === 0) {
            // Quarter-circle arc anchored to one of the 4 cell corners
            const corner = Math.floor(rand() * 4);
            let arcD = '';
            if (corner === 0) arcD = `M ${x.toFixed(1)} ${y.toFixed(1)} L ${(x + s).toFixed(1)} ${y.toFixed(1)} A ${s.toFixed(1)} ${s.toFixed(1)} 0 0 1 ${x.toFixed(1)} ${(y + s).toFixed(1)} Z`;
            else if (corner === 1) arcD = `M ${(x + s).toFixed(1)} ${y.toFixed(1)} L ${(x + s).toFixed(1)} ${(y + s).toFixed(1)} A ${s.toFixed(1)} ${s.toFixed(1)} 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)} Z`;
            else if (corner === 2) arcD = `M ${(x + s).toFixed(1)} ${(y + s).toFixed(1)} L ${x.toFixed(1)} ${(y + s).toFixed(1)} A ${s.toFixed(1)} ${s.toFixed(1)} 0 0 1 ${(x + s).toFixed(1)} ${y.toFixed(1)} Z`;
            else arcD = `M ${x.toFixed(1)} ${(y + s).toFixed(1)} L ${x.toFixed(1)} ${y.toFixed(1)} A ${s.toFixed(1)} ${s.toFixed(1)} 0 0 1 ${(x + s).toFixed(1)} ${(y + s).toFixed(1)} Z`;
            out += `<path d="${arcD}" ${paintAttrs(fillA, layer.wireframe, sw, fillA)}/>`;
          } else if (motif === 1) {
            // Circle or concentric Bauhaus disc
            const rad = s * (0.34 + rand() * 0.12);
            out += `<circle cx="${(x + s / 2).toFixed(1)}" cy="${(y + s / 2).toFixed(1)}" r="${rad.toFixed(1)}" ${paintAttrs(fillA, layer.wireframe, sw, fillA)}/>`;
            if (rand() > 0.5) {
              out += `<circle cx="${(x + s / 2).toFixed(1)}" cy="${(y + s / 2).toFixed(1)}" r="${(rad * 0.45).toFixed(1)}" ${paintAttrs(fillB, layer.wireframe, sw * 0.9, fillB)}/>`;
            }
          } else if (motif === 2) {
            // Horizontal or vertical modernist bars
            const horiz = rand() > 0.5;
            const bars = 2 + (rand() > 0.5 ? 1 : 0);
            for (let b = 0; b < bars; b++) {
              const barCol = b % 2 === 0 ? fillA : fillB;
              if (horiz) {
                const bh = (s / (bars * 2 - 1));
                const by = y + b * bh * 2;
                out += `<rect x="${(x + s * 0.06).toFixed(1)}" y="${by.toFixed(1)}" width="${(s * 0.88).toFixed(1)}" height="${bh.toFixed(1)}" ${paintAttrs(barCol, layer.wireframe, sw, barCol)}/>`;
              } else {
                const bw = (s / (bars * 2 - 1));
                const bx = x + b * bw * 2;
                out += `<rect x="${bx.toFixed(1)}" y="${(y + s * 0.06).toFixed(1)}" width="${bw.toFixed(1)}" height="${(s * 0.88).toFixed(1)}" ${paintAttrs(barCol, layer.wireframe, sw, barCol)}/>`;
              }
            }
          } else if (motif === 3) {
            // Semicircle arch
            const halfR = s / 2;
            const flip = rand() > 0.5;
            const archD = flip
              ? `M ${x.toFixed(1)} ${(y + s).toFixed(1)} A ${halfR.toFixed(1)} ${halfR.toFixed(1)} 0 0 1 ${(x + s).toFixed(1)} ${(y + s).toFixed(1)} Z`
              : `M ${x.toFixed(1)} ${y.toFixed(1)} A ${halfR.toFixed(1)} ${halfR.toFixed(1)} 0 0 0 ${(x + s).toFixed(1)} ${y.toFixed(1)} Z`;
            out += `<path d="${archD}" ${paintAttrs(fillA, layer.wireframe, sw, fillA)}/>`;
          } else {
            // Split block + accent dot
            const split = s * 0.5;
            out += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${split.toFixed(1)}" height="${s.toFixed(1)}" ${paintAttrs(fillA, layer.wireframe, sw, fillA)}/>`;
            out += `<circle cx="${(x + s * 0.75).toFixed(1)}" cy="${(y + s * 0.5).toFixed(1)}" r="${(s * 0.18).toFixed(1)}" ${paintAttrs(fillB, layer.wireframe, sw, fillB)}/>`;
          }
        }
      }
      return out;
    }

    case 'spheres': {
      const rand = seededRand(layer.seed * 89 + 13);
      const orbs = Math.max(1, Math.min(8, count));
      let out = '';
      for (let i = 0; i < orbs; i++) {
        const sx = w * (0.16 + rand() * 0.68);
        const sy = h * (0.22 + rand() * 0.56);
        const r = Math.min(w, h) * (0.1 + rand() * 0.17) * scaleFactor;
        const gid = `${uid}-sp-${i}`;
        const cTop = i % 2 === 0 ? p.glow : mixHex(accent, p.glow, 0.5);
        const cMid = i % 2 === 0 ? accent : mixHex(p.bg, accent, 0.55);
        out += `<defs><radialGradient id="${gid}" cx="34%" cy="30%" r="68%">
          <stop offset="0%" stop-color="${cTop}"/>
          <stop offset="48%" stop-color="${cMid}"/>
          <stop offset="100%" stop-color="${deep}"/>
        </radialGradient></defs>`;
        out += `<circle cx="${sx.toFixed(0)}" cy="${sy.toFixed(0)}" r="${r.toFixed(0)}" ${layer.wireframe ? `fill="none" stroke="${cTop}" stroke-width="${unitSw.toFixed(1)}"` : `fill="url(#${gid})"`} opacity="0.92"/>`;
      }
      return out;
    }

    case 'blobs': {
      const rand = seededRand(layer.seed * 53 + 17);
      let out = '';
      for (let i = 0; i < count; i++) {
        const bx = cx + (rand() - 0.5) * w * 0.6;
        const by = cy + (rand() - 0.5) * h * 0.55;
        const r = Math.min(w, h) * (0.14 + rand() * 0.2) * scaleFactor;
        const pts: [number, number][] = [];
        const n = 7;
        for (let k = 0; k < n; k++) {
          const ang = (k / n) * Math.PI * 2;
          const rr = r * (0.72 + rand() * 0.52);
          pts.push([bx + Math.cos(ang) * rr, by + Math.sin(ang) * rr]);
        }
        let d = `M ${((pts[n - 1][0] + pts[0][0]) / 2).toFixed(1)} ${((pts[n - 1][1] + pts[0][1]) / 2).toFixed(1)}`;
        for (let k = 0; k < n; k++) {
          const next = pts[(k + 1) % n];
          d += ` Q ${pts[k][0].toFixed(1)} ${pts[k][1].toFixed(1)}, ${((pts[k][0] + next[0]) / 2).toFixed(1)} ${((pts[k][1] + next[1]) / 2).toFixed(1)}`;
        }
        const col = i % 2 === 0 ? accent : mixHex(glow, accent, 0.45);
        out += `<path d="${d} Z" ${paintAttrs(col, layer.wireframe, unitSw * 1.4, glow)} opacity="${(0.45 + rand() * 0.4).toFixed(2)}"/>`;
      }
      return out;
    }

    case 'rings': {
      let out = '';
      const rings = Math.max(3, count * 2);
      for (let i = 1; i <= rings; i++) {
        const t = i / rings;
        const r = Math.min(w, h) * (0.06 + t * 0.52) * scaleFactor;
        const col = mixHex(glow, accent, t);
        const dash = i % 3 === 0 ? ` stroke-dasharray="${(r * 0.14).toFixed(0)} ${(r * 0.08).toFixed(0)}"` : '';
        out += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" fill="none" stroke="${col}" stroke-width="${(unitSw * (1.4 - t * 0.7)).toFixed(1)}"${dash} opacity="${(0.85 - t * 0.55).toFixed(2)}"/>`;
      }
      return out;
    }

    case 'shards': {
      const rand = seededRand(layer.seed * 79 + 23);
      let out = '';
      for (let i = 0; i < count * 2; i++) {
        const sx = cx + (rand() - 0.5) * w * 0.78;
        const sy = cy + (rand() - 0.5) * h * 0.68;
        const r = Math.min(w, h) * (0.07 + rand() * 0.16) * scaleFactor;
        const a1 = rand() * Math.PI * 2;
        const a2 = a1 + 1.4 + rand() * 1.2;
        const a3 = a2 + 1.4 + rand() * 1.2;
        const pts = [a1, a2, a3].map((a) => `${(sx + Math.cos(a) * r).toFixed(1)},${(sy + Math.sin(a) * r).toFixed(1)}`).join(' ');
        const col = i % 3 === 0 ? glow : i % 3 === 1 ? accent : mixHex(accent, deep, 0.5);
        out += `<polygon points="${pts}" ${paintAttrs(col, layer.wireframe, unitSw, glow)} opacity="${(0.32 + rand() * 0.55).toFixed(2)}"/>`;
      }
      return out;
    }

    case 'spiral': {
      let out = '';
      const dots = count * 28;
      const golden = Math.PI * (3 - Math.sqrt(5));
      const maxR = Math.min(w, h) * 0.48 * scaleFactor;
      for (let i = 1; i <= dots; i++) {
        const t = i / dots;
        const r = Math.sqrt(t) * maxR;
        const ang = i * golden + layer.seed * 0.1;
        const px = cx + Math.cos(ang) * r;
        const py = cy + Math.sin(ang) * r;
        const dr = Math.min(w, h) * (0.004 + (1 - t) * 0.01) * scaleFactor;
        const col = mixHex(glow, accent, t);
        out += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${dr.toFixed(1)}" ${paintAttrs(col, layer.wireframe, unitSw * 0.7, col)} opacity="${(0.88 - t * 0.55).toFixed(2)}"/>`;
      }
      return out;
    }

    case 'topo': {
      const rings = Math.max(4, count * 3);
      const rot = (layer.seed * 11) % 60 - 30;
      let out = '';
      for (let i = 1; i <= rings; i++) {
        const t = i / rings;
        const rx = Math.min(w, h) * (0.06 + t * 0.68) * scaleFactor;
        const ry = rx * (0.62 + (layer.seed % 3) * 0.08);
        const col = mixHex(p.glow, accent, t);
        const op = (0.6 - t * 0.44).toFixed(2);
        out += `<ellipse cx="${cx.toFixed(0)}" cy="${cy.toFixed(0)}" rx="${rx.toFixed(0)}" ry="${ry.toFixed(0)}" transform="rotate(${rot} ${cx.toFixed(0)} ${cy.toFixed(0)})" fill="none" stroke="${col}" stroke-width="${unitSw.toFixed(1)}" opacity="${op}"/>`;
      }
      return out;
    }

    case 'glass': {
      const pw = Math.min(w, h) * 0.62 * scaleFactor;
      const ph = Math.min(w, h) * 0.38 * scaleFactor;
      const rx = Math.round(Math.min(pw, ph) * 0.12);
      const x0 = cx - pw / 2;
      const y0 = cy - ph / 2;
      const borderCol = sanitizeHex(layer.color, p.glow);
      const fillCol = sanitizeHex(layer.color2, accent);
      return `<rect x="${x0.toFixed(1)}" y="${y0.toFixed(1)}" width="${pw.toFixed(1)}" height="${ph.toFixed(1)}" rx="${rx}" fill="${fillCol}" fill-opacity="0.16" stroke="${borderCol}" stroke-opacity="0.52" stroke-width="${(unitSw * 1.1).toFixed(1)}"/>
        <line x1="${(x0 + rx).toFixed(1)}" y1="${(y0 + unitSw).toFixed(1)}" x2="${(x0 + pw - rx).toFixed(1)}" y2="${(y0 + unitSw).toFixed(1)}" stroke="#ffffff" stroke-opacity="0.38" stroke-width="${(unitSw * 0.8).toFixed(1)}"/>`;
    }

    case 'dots': {
      const cols = Math.max(5, Math.min(18, count * 2 + 2));
      const rows = Math.max(4, Math.min(14, Math.round(cols * (h / w))));
      const spanW = w * 0.72 * scaleFactor;
      const spanH = h * 0.72 * scaleFactor;
      const xStart = cx - spanW / 2;
      const yStart = cy - spanH / 2;
      const col = sanitizeHex(layer.color, p.glow);
      let out = '';
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const px = xStart + (cols > 1 ? (c / (cols - 1)) * spanW : 0);
          const py = yStart + (rows > 1 ? (r / (rows - 1)) * spanH : 0);
          const dist = Math.hypot((px - cx) / (spanW * 0.6 || 1), (py - cy) / (spanH * 0.6 || 1));
          const rad = Math.max(1.5, Math.min(w, h) * 0.011 * (1.25 - Math.min(1, dist * 0.75)) * scaleFactor);
          out += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${rad.toFixed(1)}" fill="${col}" opacity="${Math.max(0.18, 0.85 - dist * 0.5).toFixed(2)}"/>`;
        }
      }
      return out;
    }

    case 'text': {
      const content = escapeXml((layer.text ?? 'FOCUS').trim() || 'FOCUS');
      const fontSize = Math.min(w, h) * 0.085 * scaleFactor;
      const tracking = ((layer.letterSpacing ?? 12) / 100) * fontSize;
      const fontStack =
        layer.font === 'mono'
          ? "'JetBrains Mono', ui-monospace, monospace"
          : layer.font === 'serif'
            ? "Georgia, 'Times New Roman', serif"
            : "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif";
      const fill = sanitizeHex(layer.color, p.glow);
      return `<text x="${cx.toFixed(1)}" y="${cy.toFixed(1)}" text-anchor="middle" dominant-baseline="central" ${paintAttrs(fill, layer.wireframe, Math.max(2, fontSize * 0.03), fill)} font-family="${fontStack}" font-size="${fontSize.toFixed(1)}" font-weight="800" letter-spacing="${tracking.toFixed(1)}">${content}</text>`;
    }

    case 'frame': {
      const inset = Math.min(w, h) * (0.04 + (1.2 - scaleFactor * 0.5) * 0.05);
      const col = sanitizeHex(layer.color, p.glow);
      return `<rect x="${inset.toFixed(0)}" y="${inset.toFixed(0)}" width="${(w - inset * 2).toFixed(0)}" height="${(h - inset * 2).toFixed(0)}" rx="${(inset * 0.35).toFixed(0)}" fill="none" stroke="${col}" stroke-width="${unitSw.toFixed(1)}"/>`;
    }
  }
}

function renderTextureOverlay(p: StudioProject): string {
  const { width: w, height: h, texture, textureStrength } = p;
  if (texture === 'none' || textureStrength <= 0) return '';
  const op = Math.max(0, Math.min(0.45, (textureStrength / 25) * 0.32)).toFixed(2);

  if (texture === 'grain') {
    return `<rect width="${w}" height="${h}" filter="url(#st-grain)" opacity="${op}" style="mix-blend-mode:overlay"/>`;
  }
  if (texture === 'scanlines') {
    return `<rect width="${w}" height="${h}" fill="url(#st-pat-scan)" opacity="${op}"/>`;
  }
  if (texture === 'dots') {
    return `<rect width="${w}" height="${h}" fill="url(#st-pat-dots)" opacity="${op}"/>`;
  }
  return `<rect width="${w}" height="${h}" fill="url(#st-pat-grid)" opacity="${op}"/>`;
}

const VALID_BLENDS = new Set<BlendMode>(['normal', 'screen', 'overlay', 'soft-light', 'multiply', 'color-dodge']);

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
}

export function renderStudioSvg(raw: Partial<StudioProject>): string {
  const safeLayers = (Array.isArray(raw.layers) ? raw.layers : DEFAULT_PROJECT.layers).slice(0, 20);
  const p: StudioProject = {
    ...DEFAULT_PROJECT,
    ...raw,
    width: Math.round(clampNum(raw.width, 120, 5120, DEFAULT_PROJECT.width)),
    height: Math.round(clampNum(raw.height, 120, 5120, DEFAULT_PROJECT.height)),
    skyAngle: clampNum(raw.skyAngle, 0, 360, DEFAULT_PROJECT.skyAngle),
    vignette: clampNum(raw.vignette, 0, 100, DEFAULT_PROJECT.vignette),
    textureStrength: clampNum(raw.textureStrength, 0, 25, DEFAULT_PROJECT.textureStrength),
    hue: clampNum(raw.hue, -180, 180, 0),
    brightness: clampNum(raw.brightness, 50, 160, 100),
    contrast: clampNum(raw.contrast, 50, 160, 100),
    saturate: clampNum(raw.saturate, 0, 200, 100),
    bg: sanitizeHex(raw.bg, DEFAULT_PROJECT.bg),
    accent: sanitizeHex(raw.accent, DEFAULT_PROJECT.accent),
    deep: sanitizeHex(raw.deep, DEFAULT_PROJECT.deep),
    glow: sanitizeHex(raw.glow, DEFAULT_PROJECT.glow),
    layers: safeLayers,
  };

  const { width: w, height: h, bg, accent, deep, glow } = p;
  const skyMid = mixHex(bg, accent, 0.42);
  const skyBot = mixHex(bg, accent, 0.72);

  const rad = ((p.skyAngle - 90) * Math.PI) / 180;
  const x1 = (50 - Math.cos(rad) * 50).toFixed(1);
  const y1 = (50 - Math.sin(rad) * 50).toFixed(1);
  const x2 = (50 + Math.cos(rad) * 50).toFixed(1);
  const y2 = (50 + Math.sin(rad) * 50).toFixed(1);

  const vigOp = Math.max(0, Math.min(0.88, (p.vignette / 100) * 0.85));
  const patStep = Math.max(12, Math.round(Math.min(w, h) * 0.018));

  let blurDefs = '';
  const renderedLayers = p.layers
    .filter((l) => l && l.visible)
    .map((layer, idx) => {
      const op = Math.max(0, Math.min(1, clampNum(layer.opacity, 0, 100, 100) / 100)).toFixed(2);
      const safeBlend = VALID_BLENDS.has(layer.blend) ? layer.blend : 'normal';
      const blendStyle = safeBlend !== 'normal' ? `mix-blend-mode:${safeBlend};` : '';
      const safeBlur = clampNum(layer.blur, 0, 40, 0);
      const safeRot = clampNum(layer.rotation, -180, 180, 0);
      let filterAttr = '';
      if (safeBlur > 0) {
        const std = ((safeBlur * Math.min(w, h)) / 1000).toFixed(1);
        blurDefs += `<filter id="st-bl-${idx}" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${std}"/></filter>`;
        filterAttr = ` filter="url(#st-bl-${idx})"`;
      }
      const transforms: string[] = [];
      if (safeRot) {
        transforms.push(`rotate(${safeRot} ${(w * 0.5).toFixed(0)} ${(h * 0.5).toFixed(0)})`);
      }
      if (layer.flipX) {
        transforms.push(`translate(${w} 0) scale(-1 1)`);
      }
      const tfAttr = transforms.length ? ` transform="${transforms.join(' ')}"` : '';
      const rawInner = renderLayerInner(layer, p, idx);
      let symInner = rawInner;
      if (layer.symmetry === 'mirrorX') {
        symInner = `<g>${rawInner}</g><g transform="translate(${w} 0) scale(-1 1)">${rawInner}</g>`;
      } else if (layer.symmetry === 'mirrorY') {
        symInner = `<g>${rawInner}</g><g transform="translate(0 ${h}) scale(1 -1)">${rawInner}</g>`;
      } else if (layer.symmetry === 'kaleidoscope') {
        symInner =
          `<g>${rawInner}</g>` +
          `<g transform="translate(${w} 0) scale(-1 1)">${rawInner}</g>` +
          `<g transform="translate(0 ${h}) scale(1 -1)">${rawInner}</g>` +
          `<g transform="translate(${w} ${h}) scale(-1 -1)">${rawInner}</g>`;
      }
      return `<g id="layer-${idx}" opacity="${op}"${filterAttr}${tfAttr}${blendStyle ? ` style="${blendStyle}"` : ''}>${symInner}</g>`;
    })
    .join('\n  ');

  const filters: string[] = [];
  if (p.hue !== 0) filters.push(`hue-rotate(${p.hue}deg)`);
  if (p.brightness !== 100) filters.push(`brightness(${p.brightness}%)`);
  if (p.contrast !== 100) filters.push(`contrast(${p.contrast}%)`);
  if (p.saturate !== 100) filters.push(`saturate(${p.saturate}%)`);
  const gradeStyle = filters.length ? ` style="filter:${filters.join(' ')}"` : '';

  const skyRect =
    p.skyStyle === 'solid'
      ? `<rect width="${w}" height="${h}" fill="${bg}"/>`
      : p.skyStyle === 'radial'
        ? `<rect width="${w}" height="${h}" fill="url(#st-sky-rad)"/>`
        : p.skyStyle === 'mesh'
          ? `<rect width="${w}" height="${h}" fill="url(#st-sky-lin)"/>
             <circle cx="${(w * 0.22).toFixed(0)}" cy="${(h * 0.24).toFixed(0)}" r="${(Math.max(w, h) * 0.55).toFixed(0)}" fill="url(#st-mesh-a)" opacity="0.65"/>
             <circle cx="${(w * 0.82).toFixed(0)}" cy="${(h * 0.78).toFixed(0)}" r="${(Math.max(w, h) * 0.52).toFixed(0)}" fill="url(#st-mesh-b)" opacity="0.55"/>`
          : `<rect width="${w}" height="${h}" fill="url(#st-sky-lin)"/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice">
  <defs>
    <linearGradient id="st-sky-lin" x1="${x1}%" y1="${y1}%" x2="${x2}%" y2="${y2}%">
      <stop offset="0%" stop-color="${bg}"/>
      <stop offset="56%" stop-color="${skyMid}"/>
      <stop offset="100%" stop-color="${skyBot}"/>
    </linearGradient>
    <radialGradient id="st-sky-rad" cx="50%" cy="38%" r="72%">
      <stop offset="0%" stop-color="${skyBot}"/>
      <stop offset="55%" stop-color="${skyMid}"/>
      <stop offset="100%" stop-color="${bg}"/>
    </radialGradient>
    <radialGradient id="st-mesh-a" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${glow}" stop-opacity="0.72"/>
      <stop offset="100%" stop-color="${bg}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="st-mesh-b" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${accent}" stop-opacity="0.65"/>
      <stop offset="100%" stop-color="${bg}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="st-mist" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${glow}" stop-opacity="0"/>
      <stop offset="50%" stop-color="${glow}" stop-opacity="0.78"/>
      <stop offset="100%" stop-color="${glow}" stop-opacity="0"/>
    </linearGradient>
    <radialGradient id="st-vig" cx="50%" cy="50%" r="68%">
      <stop offset="48%" stop-color="#000000" stop-opacity="0"/>
      <stop offset="100%" stop-color="${deep}" stop-opacity="${vigOp.toFixed(2)}"/>
    </radialGradient>
    <filter id="st-grain" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.72" numOctaves="2" stitchTiles="stitch"/>
      <feColorMatrix type="saturate" values="0"/>
    </filter>
    <pattern id="st-pat-scan" width="8" height="8" patternUnits="userSpaceOnUse">
      <rect width="8" height="3" fill="#000000"/>
    </pattern>
    <pattern id="st-pat-dots" width="${patStep}" height="${patStep}" patternUnits="userSpaceOnUse">
      <circle cx="${(patStep / 2).toFixed(0)}" cy="${(patStep / 2).toFixed(0)}" r="${Math.max(1.5, patStep * 0.08).toFixed(1)}" fill="${glow}"/>
    </pattern>
    <pattern id="st-pat-grid" width="${patStep * 2}" height="${patStep * 2}" patternUnits="userSpaceOnUse">
      <path d="M ${patStep * 2} 0 L 0 0 0 ${patStep * 2}" fill="none" stroke="${glow}" stroke-width="1.5"/>
    </pattern>
    ${blurDefs}
  </defs>
  <g${gradeStyle}>
    ${skyRect}
    ${renderedLayers}
    ${vigOp > 0.01 ? `<rect width="${w}" height="${h}" fill="url(#st-vig)"/>` : ''}
    ${renderTextureOverlay(p)}
  </g>
</svg>`;
}

export type HarmonyMode = 'analogous' | 'complementary' | 'monochromatic';

function hexToHsl(hex: string): [number, number, number] {
  const clean = sanitizeHex(hex, '#3a6ea5').slice(1);
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
    else if (max === g) h = ((b - r) / d + 2) / 6;
    else h = ((r - g) / d + 4) / 6;
  }
  return [h * 360, s * 100, l * 100];
}

function hslToHex(h: number, s: number, l: number): string {
  const hh = ((h % 360) + 360) % 360;
  const ss = Math.max(0, Math.min(100, s)) / 100;
  const ll = Math.max(0, Math.min(100, l)) / 100;
  const c = (1 - Math.abs(2 * ll - 1)) * ss;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = ll - c / 2;
  let r = 0, g = 0, b = 0;
  if (hh < 60) [r, g, b] = [c, x, 0];
  else if (hh < 120) [r, g, b] = [x, c, 0];
  else if (hh < 180) [r, g, b] = [0, c, x];
  else if (hh < 240) [r, g, b] = [0, x, c];
  else if (hh < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const toHex = (v: number) => Math.round((v + m) * 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function generateHarmonyPalette(
  baseHex: string,
  mode: HarmonyMode,
): { bg: string; accent: string; deep: string; glow: string } {
  const [h, s, l] = hexToHsl(baseHex);
  const sat = Math.max(24, Math.min(82, s));
  if (mode === 'complementary') {
    return {
      bg: hslToHex(h, sat * 0.75, Math.max(10, Math.min(24, l * 0.45))),
      accent: hslToHex(h + 180, Math.min(88, sat + 10), 54),
      deep: hslToHex(h, sat * 0.6, 6),
      glow: hslToHex(h + 180, Math.min(92, sat + 12), 84),
    };
  }
  if (mode === 'monochromatic') {
    return {
      bg: hslToHex(h, sat * 0.72, 16),
      accent: hslToHex(h, sat * 0.85, 48),
      deep: hslToHex(h, sat * 0.65, 6),
      glow: hslToHex(h, sat * 0.55, 86),
    };
  }
  // analogous
  return {
    bg: hslToHex(h - 24, sat * 0.78, 16),
    accent: hslToHex(h + 28, Math.min(86, sat + 8), 52),
    deep: hslToHex(h - 32, sat * 0.68, 6),
    glow: hslToHex(h + 40, Math.min(90, sat + 6), 84),
  };
}

export function buildSurpriseProject(width: number, height: number): StudioProject {
  const pal = STUDIO_PALETTES[Math.floor(Math.random() * STUDIO_PALETTES.length)];
  const skyStyles: SkyStyle[] = ['linear', 'radial', 'mesh'];
  const textures: TextureKind[] = ['none', 'grain', 'dots'];
  const skyPool: LayerKind[] = ['stars', 'nebula', 'aurora', 'clouds', 'meteors'];
  const heroPool: LayerKind[] = ['sun', 'crescent', 'eclipse', 'planet', 'orb', 'rings', 'prism', 'spheres'];
  const fgPool: LayerKind[] = ['mountains', 'forest', 'dunes', 'waves', 'hills', 'canyon', 'ribbons', 'topo', 'blobs', 'shards'];

  const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
  const rSeed = () => Math.floor(Math.random() * 900) + 10;

  const layers: StudioLayer[] = [
    createLayer(pick(skyPool), { seed: rSeed(), opacity: 75 + Math.floor(Math.random() * 20) }),
    createLayer(pick(heroPool), {
      seed: rSeed(),
      x: 30 + Math.floor(Math.random() * 40),
      y: 22 + Math.floor(Math.random() * 26),
      scale: 85 + Math.floor(Math.random() * 35),
    }),
    createLayer(pick(fgPool), { seed: rSeed(), count: 4 + Math.floor(Math.random() * 4) }),
  ];

  if (Math.random() > 0.35) {
    layers.push(
      createLayer(pick(['ribbons', 'rings', 'topo', 'meteors', 'frame']), {
        seed: rSeed(),
        opacity: 45 + Math.floor(Math.random() * 35),
        blend: 'screen',
      }),
    );
  }

  return {
    width,
    height,
    skyStyle: pick(skyStyles),
    skyAngle: Math.floor(Math.random() * 6) * 30,
    bg: pal.bg,
    accent: pal.accent,
    deep: pal.deep,
    glow: pal.glow,
    vignette: 25 + Math.floor(Math.random() * 35),
    texture: pick(textures),
    textureStrength: 6 + Math.floor(Math.random() * 8),
    hue: 0,
    brightness: 100,
    contrast: 100 + Math.floor(Math.random() * 14),
    saturate: 100 + Math.floor(Math.random() * 18),
    layers,
  };
}

/** Generate fresh seeds for every layer in the current scene without changing generator types or palette. */
export function shuffleProjectSeeds(
  project: StudioProject,
  rng: () => number = Math.random,
): StudioProject {
  const nextSeed = (prev: number) => {
    let s = Math.floor(1 + rng() * 9998);
    if (s === prev) s = (s % 9998) + 1;
    return s;
  };
  return {
    ...project,
    layers: project.layers.map((layer) => ({
      ...layer,
      seed: nextSeed(layer.seed),
    })),
  };
}

/** Extract a 4-color Studio palette (deep, bg, accent, glow) client-side from RGBA pixel data. */
export function extractPaletteFromPixels(
  data: Uint8ClampedArray | number[],
): { bg: string; accent: string; deep: string; glow: string } {
  interface Sample {
    hex: string;
    luma: number;
    sat: number;
  }
  const samples: Sample[] = [];
  for (let i = 0; i + 3 < data.length; i += 4) {
    const a = data[i + 3];
    if (a < 128) continue;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    const sat = max === 0 ? 0 : (max - min) / max;
    samples.push({ hex: rgbToHex(r, g, b), luma, sat });
  }
  if (samples.length === 0) {
    return {
      bg: DEFAULT_PROJECT.bg,
      accent: DEFAULT_PROJECT.accent,
      deep: DEFAULT_PROJECT.deep,
      glow: DEFAULT_PROJECT.glow,
    };
  }
  const byLuma = [...samples].sort((a, b) => a.luma - b.luma);
  const pickAt = (frac: number) => byLuma[Math.min(byLuma.length - 1, Math.floor(byLuma.length * frac))].hex;

  const deep = pickAt(0.06);
  const bg = pickAt(0.24);
  const glow = pickAt(0.92);

  // Choose the most vibrant mid-tone sample for accent
  let bestAccent = pickAt(0.62);
  let bestScore = -1;
  for (const s of samples) {
    const midWeight = 1 - Math.abs(s.luma / 255 - 0.54) * 1.4;
    const score = s.sat * Math.max(0.15, midWeight);
    if (score > bestScore) {
      bestScore = score;
      bestAccent = s.hex;
    }
  }
  return { bg, accent: bestAccent, deep, glow };
}
