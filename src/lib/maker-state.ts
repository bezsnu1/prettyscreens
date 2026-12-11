// Pure state, validation, URL hash serialization, photo filtering, and undo/redo helpers for Wallpaper Maker 2.0.

export type MakerFont = 'serif' | 'sans' | 'quiet' | 'caps' | 'card';
export type MakerScale = 's' | 'm' | 'l';
export type MakerPos = 'top' | 'middle' | 'low';
export type MakerGrade = 'none' | 'noir' | 'warm' | 'cool' | 'moody';
export type MakerFormat = 'png' | 'jpg' | 'webp';
export type MakerPhotoFilter = 'all' | 'phone' | 'desktop' | 'dark' | 'nature';

export interface MakerFilterableSource {
  slug: string;
  title: string;
  o: string;
  cat?: string;
  k?: string;
  d?: 1;
  n?: 1;
}

export interface MakerDesignState {
  bg: string;
  text: string;
  author: string;
  font: MakerFont;
  scale: MakerScale;
  pos: MakerPos;
  ink: string;
  dim: number;
  blur: number;
  grade: MakerGrade;
  vig: number;
  grain: number;
  zoom: number;
  ox: number;
  oy: number;
  c1: string;
  c2: string;
  ang: number;
  size: string;
  cw: number;
  ch: number;
  fmt: MakerFormat;
  remix: string;
}

export const MAKER_FONTS: readonly MakerFont[] = ['serif', 'sans', 'quiet', 'caps', 'card'];
export const MAKER_SCALES: readonly MakerScale[] = ['s', 'm', 'l'];
export const MAKER_POSITIONS: readonly MakerPos[] = ['top', 'middle', 'low'];
export const MAKER_GRADES: readonly MakerGrade[] = ['none', 'noir', 'warm', 'cool', 'moody'];
export const MAKER_FORMATS: readonly MakerFormat[] = ['png', 'jpg', 'webp'];

export const CUSTOM_MIN_DIM = 480;
export const CUSTOM_MAX_DIM = 5120;

export function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

export function clampCustomDim(val: unknown, fallback = 1920): number {
  return clampInt(val, CUSTOM_MIN_DIM, CUSTOM_MAX_DIM, fallback);
}

export function clampZoom(val: unknown): number {
  return clampInt(val, 100, 200, 100);
}

export function sanitizeHex(val: unknown, fallback: string): string {
  const raw = String(val ?? '').trim().replace(/^#/, '');
  return /^[0-9a-f]{6}$/i.test(raw) ? `#${raw.toLowerCase()}` : fallback;
}

export function createDefaultMakerState(defaultBg = 'g-night', defaultText = '', defaultAuthor = ''): MakerDesignState {
  return {
    bg: defaultBg,
    text: defaultText.slice(0, 160),
    author: defaultAuthor.slice(0, 40),
    font: 'serif',
    scale: 'm',
    pos: 'middle',
    ink: '#ffffff',
    dim: 25,
    blur: 0,
    grade: 'none',
    vig: 0,
    grain: 0,
    zoom: 100,
    ox: 0,
    oy: 0,
    c1: '#1b2a4a',
    c2: '#090d16',
    ang: 150,
    size: 'auto',
    cw: 1920,
    ch: 1080,
    fmt: 'png',
    remix: '',
  };
}

export function serializeMakerHash(st: MakerDesignState): string {
  const p = new URLSearchParams();
  const t = st.text.trim();
  const a = st.author.trim();
  if (t) p.set('t', t);
  if (a) p.set('a', a);
  if (st.bg !== 'mine') p.set('bg', st.bg);
  if (st.remix) p.set('rx', st.remix.replace(/^#/, ''));
  if (st.bg === 'custom') {
    p.set('c1', st.c1.replace(/^#/, ''));
    p.set('c2', st.c2.replace(/^#/, ''));
    if (st.ang !== 150) p.set('ag', String(clampInt(st.ang, 0, 360, 150)));
  }
  if (st.dim !== 25) p.set('d', String(clampInt(st.dim, 0, 80, 25)));
  if (st.blur !== 0) p.set('b', String(clampInt(st.blur, 0, 24, 0)));
  if (st.grade !== 'none') p.set('gr', st.grade);
  if (st.vig !== 0) p.set('vg', String(clampInt(st.vig, 0, 80, 0)));
  if (st.grain !== 0) p.set('gn', String(clampInt(st.grain, 0, 60, 0)));
  if (st.zoom !== 100) p.set('zm', String(clampZoom(st.zoom)));
  if (st.font !== 'serif') p.set('f', st.font);
  if (st.scale !== 'm') p.set('z', st.scale);
  if (st.pos !== 'middle') p.set('p', st.pos);
  if (st.ink.toLowerCase() !== '#ffffff') p.set('i', st.ink.replace(/^#/, '').toLowerCase());
  if (st.size !== 'auto') {
    p.set('s', st.size);
    if (st.size === 'custom') {
      p.set('cw', String(clampCustomDim(st.cw, 1920)));
      p.set('ch', String(clampCustomDim(st.ch, 1080)));
    }
  }
  if (st.fmt !== 'png') p.set('fmt', st.fmt);
  if (Math.abs(st.ox) > 0.001 || Math.abs(st.oy) > 0.001) {
    p.set('o', `${st.ox.toFixed(2)},${st.oy.toFixed(2)}`);
  }
  return p.toString();
}

export function parseMakerState(
  search: string,
  hash: string,
  base: MakerDesignState,
  isValidBg: (id: string) => boolean,
): MakerDesignState {
  const out: MakerDesignState = { ...base };
  const q = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const remixQ = q.get('remix');
  if (remixQ && /^[0-9a-f]{6}$/i.test(remixQ)) {
    out.remix = `#${remixQ.toLowerCase()}`;
    out.bg = 'remix';
  }
  const qBg = q.get('bg');
  if (qBg && (isValidBg(qBg) || qBg === 'custom' || qBg === 'remix')) out.bg = qBg;
  if (q.get('text')) out.text = q.get('text')!.slice(0, 160);

  const rawHash = hash.startsWith('#') ? hash.slice(1) : hash;
  const p = new URLSearchParams(rawHash);
  if (![...p.keys()].length) return out;

  out.text = (p.get('t') ?? '').slice(0, 160);
  out.author = (p.get('a') ?? '').slice(0, 40);
  const rx = p.get('rx');
  if (rx && /^[0-9a-f]{6}$/i.test(rx)) out.remix = `#${rx.toLowerCase()}`;

  const hBg = p.get('bg');
  if (hBg && (isValidBg(hBg) || hBg === 'custom' || hBg === 'remix')) out.bg = hBg;
  if (p.has('c1')) out.c1 = sanitizeHex(p.get('c1'), out.c1);
  if (p.has('c2')) out.c2 = sanitizeHex(p.get('c2'), out.c2);
  if (p.has('ag')) out.ang = clampInt(p.get('ag'), 0, 360, out.ang);

  if (p.has('d')) out.dim = clampInt(p.get('d'), 0, 80, out.dim);
  if (p.has('b')) out.blur = clampInt(p.get('b'), 0, 24, out.blur);
  const gr = p.get('gr') as MakerGrade | null;
  if (gr && (MAKER_GRADES as readonly string[]).includes(gr)) out.grade = gr;
  if (p.has('vg')) out.vig = clampInt(p.get('vg'), 0, 80, out.vig);
  if (p.has('gn')) out.grain = clampInt(p.get('gn'), 0, 60, out.grain);
  if (p.has('zm')) out.zoom = clampZoom(p.get('zm'));

  const f = p.get('f') as MakerFont | null;
  if (f && (MAKER_FONTS as readonly string[]).includes(f)) out.font = f;
  const z = p.get('z') as MakerScale | null;
  if (z && (MAKER_SCALES as readonly string[]).includes(z)) out.scale = z;
  const pos = p.get('p') as MakerPos | null;
  if (pos && (MAKER_POSITIONS as readonly string[]).includes(pos)) out.pos = pos;
  if (p.has('i')) out.ink = sanitizeHex(p.get('i'), out.ink);

  const s = p.get('s');
  if (s) {
    if (s === 'auto' || s === 'custom') {
      out.size = s;
    } else if (/^\d{3,4}x\d{3,4}$/.test(s)) {
      const [sw, sh] = s.split('x').map(Number);
      const presets = new Set(['1290x2796', '1440x3200', '2048x2732', '3840x2160', '2560x1600', '3440x1440', '5120x1440']);
      if (presets.has(s)) {
        out.size = s;
      } else {
        out.size = 'custom';
        out.cw = clampCustomDim(sw, 1920);
        out.ch = clampCustomDim(sh, 1080);
      }
    }
  }
  if (p.has('cw')) out.cw = clampCustomDim(p.get('cw'), out.cw);
  if (p.has('ch')) out.ch = clampCustomDim(p.get('ch'), out.ch);

  const fmt = p.get('fmt') as MakerFormat | null;
  if (fmt && (MAKER_FORMATS as readonly string[]).includes(fmt)) out.fmt = fmt;

  const o = (p.get('o') || '').split(',').map(Number);
  if (o.length === 2 && o.every((v) => Number.isFinite(v))) {
    out.ox = Math.max(-1, Math.min(1, o[0]));
    out.oy = Math.max(-1, Math.min(1, o[1]));
  }
  return out;
}

export function filterMakerSources<T extends MakerFilterableSource>(
  list: readonly T[],
  query: string,
  filter: MakerPhotoFilter,
): T[] {
  const words = query
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return list.filter((s) => {
    if (filter === 'phone' && s.o !== 'portrait') return false;
    if (filter === 'desktop' && s.o !== 'landscape') return false;
    if (filter === 'dark' && s.d !== 1) return false;
    if (filter === 'nature' && s.n !== 1) return false;
    if (!words.length) return true;
    const hay = `${s.title} ${s.cat || ''} ${s.k || ''} ${s.slug.replace(/-/g, ' ')}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}

export class MakerHistory<T> {
  private stack: string[] = [];
  private idx = -1;
  private readonly max: number;

  constructor(initial: T, max = 40) {
    this.max = max;
    this.push(initial);
  }

  push(state: T): void {
    const snap = JSON.stringify(state);
    if (this.idx >= 0 && this.stack[this.idx] === snap) return;
    this.stack = this.stack.slice(0, this.idx + 1);
    this.stack.push(snap);
    if (this.stack.length > this.max) {
      this.stack.shift();
    }
    this.idx = this.stack.length - 1;
  }

  canUndo(): boolean {
    return this.idx > 0;
  }

  canRedo(): boolean {
    return this.idx >= 0 && this.idx < this.stack.length - 1;
  }

  undo(): T | null {
    if (!this.canUndo()) return null;
    this.idx -= 1;
    return JSON.parse(this.stack[this.idx]) as T;
  }

  redo(): T | null {
    if (!this.canRedo()) return null;
    this.idx += 1;
    return JSON.parse(this.stack[this.idx]) as T;
  }
}
