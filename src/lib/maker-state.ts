// Pure state, validation, URL hash/query serialization, photo filtering, and undo/redo helpers for Wallpaper Maker 3.0.

export type MakerFont = 'serif' | 'italic' | 'sans' | 'quiet' | 'caps' | 'mono' | 'card';
export type MakerScale = 's' | 'm' | 'l' | 'xl';
export type MakerPos = 'top' | 'middle' | 'low';
export type MakerAlign = 'left' | 'center' | 'right';
export type MakerTextBack = 'none' | 'shadow' | 'pill';
export type MakerGradType = 'linear' | 'radial';
export type MakerGrade = 'none' | 'noir' | 'warm' | 'cool' | 'moody' | 'matte';
export type MakerFormat = 'png' | 'jpg' | 'webp';
export type MakerPhotoFilter = 'all' | 'phone' | 'desktop' | 'dark' | 'nature';
export type MakerStepTab = 'photo' | 'size' | 'look' | 'text';
export type MakerSizeGroup = 'desktop' | 'mobile' | 'custom';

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
  fsize: number;
  pos: MakerPos;
  tx: number;
  ty: number;
  align: MakerAlign;
  ink: string;
  topacity: number;
  tback: MakerTextBack;
  twidth: number;
  dim: number;
  blur: number;
  grade: MakerGrade;
  vig: number;
  grain: number;
  contrast: number;
  sat: number;
  zoom: number;
  ox: number;
  oy: number;
  c1: string;
  c2: string;
  ang: number;
  gtype: MakerGradType;
  size: string;
  cw: number;
  ch: number;
  fmt: MakerFormat;
  remix: string;
}

export const MAKER_FONTS: readonly MakerFont[] = ['serif', 'italic', 'sans', 'quiet', 'caps', 'mono', 'card'];
export const MAKER_SCALES: readonly MakerScale[] = ['s', 'm', 'l', 'xl'];
export const MAKER_POSITIONS: readonly MakerPos[] = ['top', 'middle', 'low'];
export const MAKER_ALIGNS: readonly MakerAlign[] = ['left', 'center', 'right'];
export const MAKER_TEXT_BACKS: readonly MakerTextBack[] = ['none', 'shadow', 'pill'];
export const MAKER_GRAD_TYPES: readonly MakerGradType[] = ['linear', 'radial'];
export const MAKER_GRADES: readonly MakerGrade[] = ['none', 'noir', 'warm', 'cool', 'moody', 'matte'];
export const MAKER_FORMATS: readonly MakerFormat[] = ['png', 'jpg', 'webp'];

export const CUSTOM_MIN_DIM = 480;
export const CUSTOM_MAX_DIM = 7680;

export const SCALE_TO_FSIZE: Record<MakerScale, number> = {
  s: 76,
  m: 100,
  l: 126,
  xl: 148,
};

export function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

export function clampFloat(val: unknown, min: number, max: number, fallback: number): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n * 1000) / 1000));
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

export function posToTy(pos: MakerPos): number {
  if (pos === 'top') return 0.34;
  if (pos === 'low') return 0.72;
  return 0.5;
}

export function tyToPos(ty: number): MakerPos {
  if (ty <= 0.4) return 'top';
  if (ty >= 0.62) return 'low';
  return 'middle';
}

export function inferMakerSizeForSource(
  src: { o?: string; w?: number; h?: number } | undefined,
  isPhoneViewport: boolean,
): string {
  if (!src) return 'auto';
  const w = Number(src.w) || 0;
  const h = Number(src.h) || 0;
  if (w > 0 && h > 0) {
    const ratio = w / h;
    if (ratio >= 4.4) return w >= 6400 ? '7680x1440' : '5760x1080';
    if (ratio >= 2.85) return '5120x1440';
    if (ratio >= 2.05) return '3440x1440';
    if (h > w) return isPhoneViewport ? 'auto' : '1290x2796';
    return isPhoneViewport ? '3840x2160' : 'auto';
  }
  if (src.o === 'portrait') return isPhoneViewport ? 'auto' : '1290x2796';
  if (src.o === 'landscape' && isPhoneViewport) return '3840x2160';
  return 'auto';
}

export const MAKER_DESKTOP_SIZES = new Set([
  '1920x1080',
  '2560x1440',
  '3840x2160',
  '2560x1600',
  '3440x1440',
  '5120x1440',
  '5760x1080',
  '7680x1440',
]);
export const MAKER_MOBILE_SIZES = new Set(['1290x2796', '1440x3200']);
export const MAKER_PRESET_SIZES = new Set([...MAKER_DESKTOP_SIZES, ...MAKER_MOBILE_SIZES]);

export function sizeGroupForSize(size: string, isPhoneViewport = false): MakerSizeGroup {
  if (size === 'custom') return 'custom';
  if (MAKER_MOBILE_SIZES.has(size)) return 'mobile';
  if (MAKER_DESKTOP_SIZES.has(size)) return 'desktop';
  return isPhoneViewport ? 'mobile' : 'desktop';
}

export function resolveMakerInitialTab(opts: {
  hasBgParam: boolean;
  hasTextParam: boolean;
  hasAuthorParam: boolean;
  isMotivationPage?: boolean;
}): MakerStepTab {
  if (opts.isMotivationPage || opts.hasTextParam || opts.hasAuthorParam) return 'text';
  if (opts.hasBgParam) return 'size';
  return 'photo';
}

/**
 * True when exporting at (outW x outH) with zoomPct requires scaling the source photo
 * above 1.2x its native pixel resolution (cover fit * zoom).
 */
export function isSoftCrop(outW: number, outH: number, srcW: number, srcH: number, zoomPct = 100): boolean {
  if (!outW || !outH || !srcW || !srcH) return false;
  const zoomK = Math.max(1, Math.min(2, zoomPct / 100));
  const scale = Math.max(outW / srcW, outH / srcH) * zoomK;
  return scale > 1.2;
}

/** Largest export within the crop, without inventing image pixels. */
export function nativeCropSize(w: number, h: number, srcW: number, srcH: number, zoom: number): [number,number] | null {
  if (![w,h,srcW,srcH,zoom].every(n => Number.isFinite(n) && n > 0)) return null;
  const ratio = Math.min(1, Math.min(srcW/w, srcH/h) * 100 / clampZoom(zoom));
  const width = Math.floor(w * ratio);
  const height = Math.floor(h * ratio);
  if (Math.min(width,height) < CUSTOM_MIN_DIM || Math.max(width,height) > CUSTOM_MAX_DIM || ratio >= 1) return null;
  return [width,height];
}

export function createDefaultMakerState(defaultBg = 'g-night', defaultText = '', defaultAuthor = ''): MakerDesignState {
  return {
    bg: defaultBg,
    text: defaultText.slice(0, 160),
    author: defaultAuthor.slice(0, 40),
    font: 'serif',
    scale: 'm',
    fsize: 100,
    pos: 'middle',
    tx: 0.5,
    ty: 0.5,
    align: 'center',
    ink: '#ffffff',
    topacity: 100,
    tback: 'shadow',
    twidth: 76,
    dim: 25,
    blur: 0,
    grade: 'none',
    vig: 0,
    grain: 0,
    contrast: 100,
    sat: 100,
    zoom: 100,
    ox: 0,
    oy: 0,
    c1: '#1b2a4a',
    c2: '#090d16',
    ang: 150,
    gtype: 'linear',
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
    if (st.gtype !== 'linear') p.set('gt', st.gtype);
  }
  if (st.dim !== 25) p.set('d', String(clampInt(st.dim, 0, 80, 25)));
  if (st.blur !== 0) p.set('b', String(clampInt(st.blur, 0, 24, 0)));
  if (st.grade !== 'none') p.set('gr', st.grade);
  if (st.vig !== 0) p.set('vg', String(clampInt(st.vig, 0, 80, 0)));
  if (st.grain !== 0) p.set('gn', String(clampInt(st.grain, 0, 60, 0)));
  if (st.contrast !== 100) p.set('ct', String(clampInt(st.contrast, 70, 140, 100)));
  if (st.sat !== 100) p.set('sa', String(clampInt(st.sat, 0, 160, 100)));
  if (st.zoom !== 100) p.set('zm', String(clampZoom(st.zoom)));
  if (st.font !== 'serif') p.set('f', st.font);
  if (st.scale !== 'm') p.set('z', st.scale);
  if (st.fsize !== 100) p.set('fs', String(clampInt(st.fsize, 60, 160, 100)));
  if (st.pos !== 'middle') p.set('p', st.pos);
  if (Math.abs(st.tx - 0.5) > 0.005) p.set('tx', clampFloat(st.tx, 0.08, 0.92, 0.5).toFixed(2));
  if (Math.abs(st.ty - 0.5) > 0.005) p.set('ty', clampFloat(st.ty, 0.12, 0.88, 0.5).toFixed(2));
  if (st.align !== 'center') p.set('al', st.align);
  if (st.ink.toLowerCase() !== '#ffffff') p.set('i', st.ink.replace(/^#/, '').toLowerCase());
  if (st.topacity !== 100) p.set('op', String(clampInt(st.topacity, 30, 100, 100)));
  if (st.tback !== 'shadow') p.set('tb', st.tback);
  if (st.twidth !== 76) p.set('tw', String(clampInt(st.twidth, 40, 92, 76)));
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
  if (q.has('text')) out.text = (q.get('text') || '').slice(0, 160);
  if (q.has('author')) out.author = (q.get('author') || '').slice(0, 40);

  const qTone = q.get('tone');
  if (qTone === 'light') {
    out.ink = '#151515';
    out.dim = 8;
    out.tback = 'none';
  } else if (qTone === 'dark') {
    out.ink = '#f3e9d8';
    out.dim = 28;
    out.tback = 'shadow';
  }

  const qFont = q.get('font') as MakerFont | null;
  if (qFont && (MAKER_FONTS as readonly string[]).includes(qFont)) out.font = qFont;
  if (q.has('ink')) out.ink = sanitizeHex(q.get('ink'), out.ink);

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
  const gt = p.get('gt') as MakerGradType | null;
  if (gt && (MAKER_GRAD_TYPES as readonly string[]).includes(gt)) out.gtype = gt;

  if (p.has('d')) out.dim = clampInt(p.get('d'), 0, 80, out.dim);
  if (p.has('b')) out.blur = clampInt(p.get('b'), 0, 24, out.blur);
  const gr = p.get('gr') as MakerGrade | null;
  if (gr && (MAKER_GRADES as readonly string[]).includes(gr)) out.grade = gr;
  if (p.has('vg')) out.vig = clampInt(p.get('vg'), 0, 80, out.vig);
  if (p.has('gn')) out.grain = clampInt(p.get('gn'), 0, 60, out.grain);
  if (p.has('ct')) out.contrast = clampInt(p.get('ct'), 70, 140, out.contrast);
  if (p.has('sa')) out.sat = clampInt(p.get('sa'), 0, 160, out.sat);
  if (p.has('zm')) out.zoom = clampZoom(p.get('zm'));

  const f = p.get('f') as MakerFont | null;
  if (f && (MAKER_FONTS as readonly string[]).includes(f)) out.font = f;
  const z = p.get('z') as MakerScale | null;
  if (z && (MAKER_SCALES as readonly string[]).includes(z)) {
    out.scale = z;
    if (!p.has('fs')) out.fsize = SCALE_TO_FSIZE[z];
  }
  if (p.has('fs')) out.fsize = clampInt(p.get('fs'), 60, 160, out.fsize);

  const pos = p.get('p') as MakerPos | null;
  if (pos && (MAKER_POSITIONS as readonly string[]).includes(pos)) {
    out.pos = pos;
    if (!p.has('tx')) out.tx = 0.5;
    if (!p.has('ty')) out.ty = posToTy(pos);
  }
  if (p.has('tx')) out.tx = clampFloat(p.get('tx'), 0.08, 0.92, out.tx);
  if (p.has('ty')) {
    out.ty = clampFloat(p.get('ty'), 0.12, 0.88, out.ty);
    out.pos = tyToPos(out.ty);
  }

  const al = p.get('al') as MakerAlign | null;
  if (al && (MAKER_ALIGNS as readonly string[]).includes(al)) out.align = al;
  if (p.has('i')) out.ink = sanitizeHex(p.get('i'), out.ink);
  if (p.has('op')) out.topacity = clampInt(p.get('op'), 30, 100, out.topacity);
  const tb = p.get('tb') as MakerTextBack | null;
  if (tb && (MAKER_TEXT_BACKS as readonly string[]).includes(tb)) out.tback = tb;
  if (p.has('tw')) out.twidth = clampInt(p.get('tw'), 40, 92, out.twidth);

  const s = p.get('s');
  if (s) {
    if (s === 'auto' || s === 'custom') {
      out.size = s;
    } else if (/^\d{3,4}x\d{3,4}$/.test(s)) {
      const [sw, sh] = s.split('x').map(Number);
      if (MAKER_PRESET_SIZES.has(s)) {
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
