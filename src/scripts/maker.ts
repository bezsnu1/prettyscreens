import { setToolWallpaper } from './tool-wallpaper';
// Wallpaper Maker 3.0 (components/Maker.astro). Everything runs locally in the browser; nothing is uploaded.
import { trackHit } from './shared';
import { paintWithFilter } from '../lib/canvas-filter';
import {
  clampCustomDim,
  clampFloat,
  clampInt,
  clampZoom,
  createDefaultMakerState,
  filterMakerSources,
  inferMakerSizeForSource,
  isSoftCrop,
  MakerHistory,
  parseMakerState,
  resolveMakerInitialTab,
  sanitizeHex,
  SCALE_TO_FSIZE,
  serializeMakerHash,
  sizeGroupForSize,
  tyToPos,
  type MakerAlign,
  type MakerDesignState,
  type MakerFont,
  type MakerFormat,
  type MakerGrade,
  type MakerGradType,
  type MakerPhotoFilter,
  type MakerScale,
  type MakerSizeGroup,
  type MakerStepTab,
} from '../lib/maker-state';
import {
  validateDecodedImageDimensions,
  validateLocalImageFile,
} from '../lib/tool-hardening';

type Src = {
  slug: string;
  title: string;
  color: string;
  thumb: string;
  preview: string;
  full: string;
  o: string;
  w?: number;
  h?: number;
  cat?: string;
  k?: string;
  d?: 1;
  n?: 1;
};
type Grad = { id: string; name: string; css: string };
type SavedDesign = { id: string; savedAt: number; label: string; thumb: string; state: Partial<MakerDesignState> };
type IdeaMood = 'all' | 'dopamine' | 'focus' | 'stoic' | 'calm' | 'gym';

const DESIGNS_KEY = 'wh_maker_designs_v1';
const MAX_SAVED_DESIGNS = 12;
const PHOTO_BATCH = 24;

const IDEAS: { text: string; author: string; mood: Exclude<IdeaMood, 'all'> }[] = [
  { text: 'Direction over speed.', author: '', mood: 'dopamine' },
  { text: 'Start before you feel ready.', author: '', mood: 'dopamine' },
  { text: 'Today is a clean page.', author: '', mood: 'dopamine' },
  { text: 'Small steps compound.', author: '', mood: 'dopamine' },
  { text: 'Nothing great was ever achieved without enthusiasm.', author: 'Ralph Waldo Emerson', mood: 'dopamine' },
  { text: 'Good things take time.', author: '', mood: 'dopamine' },
  { text: 'One honest hour.', author: '', mood: 'focus' },
  { text: 'One task. One hour. Phone away.', author: '', mood: 'focus' },
  { text: 'Less noise.\nMore focus.', author: '', mood: 'focus' },
  { text: 'Done is better than perfect.', author: '', mood: 'focus' },
  { text: 'Your future self is watching.', author: '', mood: 'focus' },
  { text: 'Quietly unstoppable.', author: '', mood: 'focus' },
  { text: 'The universe is transformation: life is opinion.', author: 'Marcus Aurelius', mood: 'stoic' },
  { text: 'We suffer more often in imagination than in reality.', author: 'Seneca', mood: 'stoic' },
  { text: 'No great thing is created suddenly.', author: 'Epictetus', mood: 'stoic' },
  { text: 'A journey of a thousand miles begins with a single step.', author: 'Lao Tzu', mood: 'stoic' },
  { text: 'Such as are thy habitual thoughts, such also will be the character of thy mind.', author: 'Marcus Aurelius', mood: 'stoic' },
  { text: 'Things do not change; we change.', author: 'Henry David Thoreau', mood: 'stoic' },
  { text: 'Protect your peace.', author: '', mood: 'calm' },
  { text: 'Softly, keep going.', author: '', mood: 'calm' },
  { text: 'Where attention goes, energy flows.', author: '', mood: 'calm' },
  { text: 'Be gentle. Keep going.', author: '', mood: 'calm' },
  { text: 'Rest is part of the work.', author: '', mood: 'calm' },
  { text: 'Slow is still moving.', author: '', mood: 'calm' },
  { text: 'Earned, not given.', author: '', mood: 'gym' },
  { text: 'Show up. Lift. Repeat.', author: '', mood: 'gym' },
  { text: 'Do it tired. Do it anyway.', author: '', mood: 'gym' },
  { text: 'Strong is built one rep at a time.', author: '', mood: 'gym' },
  { text: 'Keep the promise you made yourself.', author: '', mood: 'gym' },
];

const GRADE_SPEC: Record<MakerGrade, { filter: string; tint?: string }> = {
  none: { filter: '' },
  noir: { filter: 'grayscale(1) contrast(1.08) brightness(0.98)' },
  warm: { filter: 'sepia(0.18) saturate(1.12) contrast(1.03)', tint: 'rgba(255,196,132,0.08)' },
  cool: { filter: 'saturate(0.92) contrast(1.05) hue-rotate(-6deg)', tint: 'rgba(92,148,216,0.10)' },
  moody: { filter: 'saturate(0.84) contrast(1.14) brightness(0.92)', tint: 'rgba(12,18,28,0.15)' },
  matte: { filter: 'contrast(0.91) brightness(1.05) saturate(0.86)', tint: 'rgba(242,235,224,0.08)' },
};

const PRESET_INKS = new Set(['#ffffff', '#f3e9d8', '#e8c27a', '#f6b8c8', '#a8d4ff', '#151515']);

const app = document.querySelector<HTMLElement>('[data-mk-app]');
if (app) init(app);

function init(app: HTMLElement) {
  const inlineSources: Src[] = JSON.parse(app.dataset.sources || '[]');
  const totalCatalogue = Number(app.dataset.totalSources || inlineSources.length);
  const grads: Grad[] = JSON.parse(app.dataset.gradients || '[]');
  const allSources: Src[] = [...inlineSources];
  const bySlug = new Map(allSources.map((s) => [s.slug, s]));

  const form = document.getElementById('mk-form') as HTMLFormElement;
  const canvas = document.getElementById('mk-canvas') as HTMLCanvasElement;
  const overlay = document.getElementById('mk-overlay')!;
  const safeGuides = document.getElementById('mk-safe-guides')!;
  const safeToggle = document.getElementById('mk-safe-toggle') as HTMLButtonElement;
  const outBadge = document.getElementById('mk-out-badge')!;
  const autoSubEl = document.getElementById('mk-auto-sub');
  const thirdsGrid = document.getElementById('mk-thirds-grid');
  const softWarnEl = document.getElementById('mk-soft-warn');
  const status = document.getElementById('mk-status')!;
  const dragHint = document.getElementById('mk-drag-hint')!;
  const dateEl = document.getElementById('mk-ov-date');
  if (dateEl) {
    try {
      dateEl.textContent = new Intl.DateTimeFormat('en-US', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
      }).format(new Date());
    } catch {
      /* keep server fallback */
    }
  }

  const textEl = document.getElementById('mk-text') as HTMLTextAreaElement;
  const authorEl = form.elements.namedItem('author') as HTMLInputElement;
  const dimEl = form.elements.namedItem('dim') as HTMLInputElement;
  const blurEl = form.elements.namedItem('blur') as HTMLInputElement;
  const vigEl = form.elements.namedItem('vig') as HTMLInputElement;
  const grainEl = form.elements.namedItem('grain') as HTMLInputElement;
  const contrastEl = document.getElementById('mk-contrast') as HTMLInputElement;
  const satEl = document.getElementById('mk-sat') as HTMLInputElement;
  const fsizeEl = document.getElementById('mk-fsize') as HTMLInputElement;
  const topacityEl = document.getElementById('mk-topacity') as HTMLInputElement;
  const twidthEl = document.getElementById('mk-twidth') as HTMLInputElement;
  const inkCustomEl = document.getElementById('mk-ink-custom') as HTMLInputElement;
  const inkCustomWrap = document.getElementById('mk-ink-custom-wrap')!;
  const zoomEl = document.getElementById('mk-zoom') as HTMLInputElement;
  const c1El = document.getElementById('mk-c1') as HTMLInputElement;
  const c2El = document.getElementById('mk-c2') as HTMLInputElement;
  const angleEl = document.getElementById('mk-angle') as HTMLInputElement;
  const angleWrap = document.getElementById('mk-angle-wrap')!;
  const cwEl = document.getElementById('mk-cw') as HTMLInputElement;
  const chEl = document.getElementById('mk-ch') as HTMLInputElement;
  const customSwatch = document.getElementById('mk-custom-swatch') as HTMLButtonElement | null;
  const cropBar = document.getElementById('mk-crop-bar')!;
  const dropzone = document.getElementById('mk-dropzone');
  const photoGrid = document.getElementById('mk-photo-grid')!;
  const photoSearchEl = document.getElementById('mk-photo-q') as HTMLInputElement;
  const photoEmptyEl = document.getElementById('mk-photo-empty')!;
  const moreBtn = document.getElementById('mk-more') as HTMLButtonElement | null;
  const undoBtn = document.getElementById('mk-undo') as HTMLButtonElement;
  const redoBtn = document.getElementById('mk-redo') as HTMLButtonElement;
  const savedWrap = document.getElementById('mk-saved-wrap')!;
  const savedListEl = document.getElementById('mk-saved-list')!;
  const savedCountEl = document.getElementById('mk-saved-count')!;

  const dimOut = document.getElementById('mk-dim-out')!;
  const blurOut = document.getElementById('mk-blur-out')!;
  const vigOut = document.getElementById('mk-vig-out')!;
  const grainOut = document.getElementById('mk-grain-out')!;
  const contrastOut = document.getElementById('mk-contrast-out')!;
  const satOut = document.getElementById('mk-sat-out')!;
  const fsizeOut = document.getElementById('mk-fsize-out')!;
  const topacityOut = document.getElementById('mk-topacity-out')!;
  const twidthOut = document.getElementById('mk-twidth-out')!;
  const zoomOut = document.getElementById('mk-zoom-out')!;
  const angleOut = document.getElementById('mk-angle-out')!;

  const defaultBg = allSources[0]?.slug || 'g-night';
  const defaults = { text: app.dataset.defaultText || '', author: app.dataset.defaultAuthor || '' };
  const st: MakerDesignState = createDefaultMakerState(defaultBg, defaults.text, defaults.author);

  let myPhoto: HTMLImageElement | null = null;
  let activePreset = '';
  let mockupMode = 'clean';
  let showSafeZones = false;
  let activeMood: IdeaMood = 'all';
  let photoFilter: MakerPhotoFilter = 'all';
  let photoQuery = '';
  let photoLimit = inlineSources.length;
  let catalogueComplete = allSources.length >= totalCatalogue;

  // Capture Astro scoped CSS attribute once so dynamically created tiles/cards inherit scoping.
  const astroCid = (() => {
    const sample = photoGrid.firstElementChild;
    return sample ? sample.getAttributeNames().filter((a) => a.startsWith('data-astro-cid')) : [];
  })();
  const stampScope = (...els: Element[]) => {
    for (const el of els) for (const at of astroCid) el.setAttribute(at, '');
  };

  // ---------- history (Undo / Redo)
  let hist = new MakerHistory<MakerDesignState>(st, 40);
  let historyTimer = 0;
  const syncHistoryBtns = () => {
    undoBtn.disabled = !hist.canUndo();
    redoBtn.disabled = !hist.canRedo();
  };
  const commitHistoryNow = () => {
    clearTimeout(historyTimer);
    if (st.bg !== 'mine') {
      hist.push({ ...st });
      syncHistoryBtns();
    }
  };
  const scheduleHistory = () => {
    clearTimeout(historyTimer);
    historyTimer = window.setTimeout(commitHistoryNow, 260);
  };

  // ---------- images
  const cache = new Map<string, Promise<HTMLImageElement>>();
  const loadImg = (src: string) => {
    if (!cache.has(src))
      cache.set(
        src,
        new Promise((res, rej) => {
          const im = new Image();
          im.crossOrigin = 'anonymous';
          im.decoding = 'async';
          im.onload = () => res(im);
          im.onerror = (err) => {
            cache.delete(src);
            rej(err);
          };
          im.src = src;
        }),
      );
    return cache.get(src)!;
  };
  const photoFor = async (full: boolean): Promise<HTMLImageElement | null> => {
    if (st.bg === 'mine') return myPhoto;
    const s = bySlug.get(st.bg);
    if (!s) return null;
    try {
      return await loadImg(full ? s.full : s.preview);
    } catch {
      return full ? loadImg(s.preview).catch(() => null) : null;
    }
  };

  // ---------- sizes
  const isPhoneViewport = () => window.innerWidth < window.innerHeight || window.matchMedia('(max-width: 820px)').matches;
  const autoSize = (): [number, number] => {
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const wantPortrait = isPhoneViewport();
    let w = Math.round(screen.width * dpr);
    let h = Math.round(screen.height * dpr);
    if (wantPortrait && w > h) {
      if (window.innerWidth <= 820 && screen.width > 1024) {
        const ratio =
          window.innerHeight > window.innerWidth
            ? Math.min(2.3, Math.max(1.6, window.innerHeight / Math.max(1, window.innerWidth)))
            : 2796 / 1290;
        w = 1290;
        h = Math.round(1290 * ratio);
      } else {
        [w, h] = [h, w];
      }
    } else if (!wantPortrait && h > w) {
      [w, h] = [h, w];
    }
    const k = Math.min(1, 3840 / Math.max(w, h));
    w = Math.round(w * k);
    h = Math.round(h * k);
    if (w < 640 || h < 640) return wantPortrait ? [1290, 2796] : [2560, 1440];
    return [w, h];
  };
  const sizeOf = (v: string): [number, number] => {
    if (v === 'auto') return autoSize();
    if (v === 'custom') return [clampCustomDim(st.cw, 1920), clampCustomDim(st.ch, 1080)];
    const [w, h] = v.split('x').map(Number);
    return [clampCustomDim(w, 1920), clampCustomDim(h, 1080)];
  };

  // ---------- backgrounds, tones, vignette & film grain
  const lighten = (hex: string, k: number) => {
    const n = parseInt(hex.replace('#', ''), 16);
    const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k)));
    return `#${ch.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
  };
  const gradStops = (id: string): string[] => {
    if (id === 'remix' && st.remix) return [lighten(st.remix, 0.35), st.remix, lighten(st.remix, -0.6)];
    const g = grads.find((x) => x.id === id);
    return g ? [...g.css.matchAll(/#[0-9a-f]{6}/gi)].map((m) => m[0]) : ['#111111'];
  };

  let grain: HTMLCanvasElement | null = null;
  const grainTile = () => {
    if (grain) return grain;
    grain = document.createElement('canvas');
    grain.width = grain.height = 180;
    const g = grain.getContext('2d')!;
    const d = g.createImageData(180, 180);
    let seed = 0x9e3779b9;
    for (let i = 0; i < d.data.length; i += 4) {
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      const v = (seed >>> 24) & 255;
      d.data[i] = d.data[i + 1] = d.data[i + 2] = v;
      d.data[i + 3] = 255;
    }
    g.putImageData(d, 0, 0);
    return grain;
  };

  const paintColor = (ctx: CanvasRenderingContext2D, W: number, H: number) => {
    if (st.bg === 'black' || st.bg === 'paper') {
      ctx.fillStyle = st.bg === 'black' ? '#000' : '#f2eee6';
      ctx.fillRect(0, 0, W, H);
      return;
    }
    if (st.bg === 'custom') {
      if (st.gtype === 'radial') {
        const g = ctx.createRadialGradient(W * 0.5, H * 0.42, 0, W * 0.5, H * 0.48, Math.max(W, H) * 0.78);
        g.addColorStop(0, st.c1);
        g.addColorStop(1, st.c2);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      } else {
        const rad = ((st.ang - 90) * Math.PI) / 180;
        const cx = W / 2, cy = H / 2;
        const len = (Math.abs(W * Math.cos(rad)) + Math.abs(H * Math.sin(rad))) / 2;
        const g = ctx.createLinearGradient(
          cx - Math.cos(rad) * len,
          cy - Math.sin(rad) * len,
          cx + Math.cos(rad) * len,
          cy + Math.sin(rad) * len,
        );
        g.addColorStop(0, st.c1);
        g.addColorStop(1, st.c2);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      }
    } else {
      const stops = gradStops(st.bg);
      const g = ctx.createLinearGradient(W * 0.2, 0, W * 0.8, H);
      stops.forEach((c, i) => g.addColorStop(i / Math.max(1, stops.length - 1), c));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      const r = ctx.createRadialGradient(W * 0.3, H * 0.25, 0, W * 0.3, H * 0.25, Math.max(W, H) * 0.7);
      r.addColorStop(0, 'rgba(255,255,255,0.22)');
      r.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = r;
      ctx.fillRect(0, 0, W, H);
    }
    // Subtle anti-banding dither on gradients
    ctx.save();
    ctx.globalAlpha = 0.045;
    ctx.fillStyle = ctx.createPattern(grainTile(), 'repeat')!;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  };

  const paintVignette = (ctx: CanvasRenderingContext2D, W: number, H: number, strength: number) => {
    if (strength <= 0) return;
    ctx.save();
    ctx.translate(W / 2, H / 2);
    const maxEdge = Math.max(W, H);
    ctx.scale(W / maxEdge, H / maxEdge);
    const rOuter = maxEdge * 0.72;
    const rInner = maxEdge * 0.24;
    const g = ctx.createRadialGradient(0, 0, rInner, 0, 0, rOuter);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.62, `rgba(0,0,0,${((strength / 100) * 0.36).toFixed(3)})`);
    g.addColorStop(1, `rgba(0,0,0,${((strength / 100) * 0.88).toFixed(3)})`);
    ctx.fillStyle = g;
    ctx.fillRect(-maxEdge, -maxEdge, maxEdge * 2, maxEdge * 2);
    ctx.restore();
  };

  const paintFilmGrain = (ctx: CanvasRenderingContext2D, W: number, H: number, amount: number) => {
    if (amount <= 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'overlay';
    ctx.globalAlpha = Math.min(0.42, (amount / 100) * 0.55);
    ctx.fillStyle = ctx.createPattern(grainTile(), 'repeat')!;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  };

  const isPhotoBg = () => st.bg === 'mine' || bySlug.has(st.bg);

  // ---------- text layout & typography
  const wrap = (ctx: CanvasRenderingContext2D, text: string, maxW: number, spacing: number) => {
    const width = (s: string) => ctx.measureText(s).width + spacing * Math.max(0, s.length - 1);
    const lines: string[] = [];
    for (const para of text.split(/\n+/)) {
      let line = '';
      for (const word of para.split(/\s+/).filter(Boolean)) {
        const test = line ? `${line} ${word}` : word;
        if (width(test) > maxW && line) {
          lines.push(line);
          line = word;
        } else line = test;
      }
      if (line) lines.push(line);
    }
    if (lines.length > 1 && !text.includes('\n')) {
      const last = lines[lines.length - 1];
      const prev = lines[lines.length - 2].split(' ');
      if (!last.includes(' ') && prev.length > 2) {
        lines[lines.length - 1] = `${prev.pop()} ${last}`;
        lines[lines.length - 2] = prev.join(' ');
      }
    }
    return { lines, width };
  };

  const drawAlignedSpaced = (
    ctx: CanvasRenderingContext2D,
    s: string,
    anchorX: number,
    y: number,
    spacing: number,
    w: number,
    align: MakerAlign,
  ) => {
    if (!spacing) {
      ctx.textAlign = align;
      ctx.fillText(s, anchorX, y);
      return;
    }
    let x = align === 'left' ? anchorX : align === 'right' ? anchorX - w : anchorX - w / 2;
    ctx.textAlign = 'left';
    for (const ch of s) {
      ctx.fillText(ch, x, y);
      x += ctx.measureText(ch).width + spacing;
    }
  };

  const FONTS: Record<MakerFont, { family: string; weight: number; style?: string; k: number; lh: number; caps?: boolean; track?: number }> = {
    serif: { family: '"Instrument Serif", Georgia, serif', weight: 400, k: 1, lh: 1.08 },
    italic: { family: '"Instrument Serif", Georgia, serif', weight: 400, style: 'italic', k: 1.02, lh: 1.12, track: 0.015 },
    sans: { family: '"Inter Variable", -apple-system, BlinkMacSystemFont, system-ui, sans-serif', weight: 760, k: 0.74, lh: 1.12 },
    quiet: { family: '"Inter Variable", -apple-system, BlinkMacSystemFont, system-ui, sans-serif', weight: 360, k: 0.54, lh: 1.36 },
    caps: { family: '"Inter Variable", -apple-system, BlinkMacSystemFont, system-ui, sans-serif', weight: 600, k: 0.5, lh: 1.3, caps: true, track: 0.14 },
    mono: { family: 'ui-monospace, "SF Mono", Menlo, Consolas, monospace', weight: 500, k: 0.46, lh: 1.38, track: 0.02 },
    card: { family: '"Inter Variable", -apple-system, BlinkMacSystemFont, system-ui, sans-serif', weight: 600, k: 0.58, lh: 1.24 },
  };

  // ---------- draw
  let token = 0;
  let lastGeom = { W: 1, H: 1, ex: 0, ey: 0 };
  let lastTextBox: { x: number; y: number; w: number; h: number; cx: number; cy: number } | null = null;
  let activeSnap = { x: false, y: false };

  const buildFilter = (gradeFilter: string, blurPx: number) =>
    [
      gradeFilter,
      st.contrast !== 100 ? `contrast(${(st.contrast / 100).toFixed(2)})` : '',
      st.sat !== 100 ? `saturate(${(st.sat / 100).toFixed(2)})` : '',
      blurPx > 0 ? `blur(${blurPx.toFixed(1)}px)` : '',
    ]
      .filter(Boolean)
      .join(' ');

  const draw = async (W: number, H: number, c: HTMLCanvasElement, full: boolean) => {
    const my = full ? token : ++token;
    const ctx = c.getContext('2d')!;
    const text0 = st.text.trim();
    const author = st.author.trim();
    const grade = GRADE_SPEC[st.grade] || GRADE_SPEC.none;
    const portrait = H >= W;
    const unit = Math.min(W, H) / 100;

    const photo = isPhotoBg() ? await photoFor(full) : null;
    if (!full && my !== token) return;
    c.width = W;
    c.height = H;
    let drawPhoto: ((cx: CanvasRenderingContext2D, blurPx: number) => void) | null = null;

    if (photo) {
      const zoomK = Math.max(1, Math.min(2, st.zoom / 100));
      const k = Math.max(W / photo.naturalWidth, H / photo.naturalHeight) * zoomK;
      const dw = photo.naturalWidth * k;
      const dh = photo.naturalHeight * k;
      const ex = dw - W;
      const ey = dh - H;
      const x = (-ex * (st.ox + 1)) / 2;
      const y = (-ey * (st.oy + 1)) / 2;
      if (c === canvas) lastGeom = { W, H, ex, ey };
      drawPhoto = (cx, blurPx) => {
        const o = blurPx * 2;
        paintWithFilter(cx, buildFilter(grade.filter, blurPx), W, H, (p) =>
          p.drawImage(photo, x - o, y - o, dw + o * 2, dh + o * 2),
        );
        if (grade.tint) {
          cx.fillStyle = grade.tint;
          cx.fillRect(0, 0, W, H);
        }
      };
      ctx.fillStyle = bySlug.get(st.bg)?.color || '#111';
      ctx.fillRect(0, 0, W, H);
      drawPhoto(ctx, (st.blur / 1000) * Math.max(W, H));
      if (st.dim) {
        ctx.fillStyle = `rgba(0,0,0,${st.dim / 100})`;
        ctx.fillRect(0, 0, W, H);
      }
    } else {
      if (c === canvas) lastGeom = { W, H, ex: 0, ey: 0 };
      const f = st.bg !== 'black' ? buildFilter(grade.filter, 0) : '';
      paintWithFilter(ctx, f, W, H, (p) => paintColor(p, W, H));
      if (grade.tint && st.bg !== 'black') {
        ctx.fillStyle = grade.tint;
        ctx.fillRect(0, 0, W, H);
      }
      if (st.dim && st.bg !== 'paper' && st.bg !== 'black') {
        ctx.fillStyle = `rgba(0,0,0,${st.dim / 160})`;
        ctx.fillRect(0, 0, W, H);
      }
    }

    paintVignette(ctx, W, H, st.vig);
    paintFilmGrain(ctx, W, H, st.grain);

    if (!text0) {
      if (c === canvas) lastTextBox = null;
      return;
    }

    const F = FONTS[st.font] || FONTS.serif;
    await Promise.all([
      document.fonts.load(`${F.style || 'normal'} 400 ${Math.round(unit * 8)}px "Instrument Serif"`),
      document.fonts.load(`600 ${Math.round(unit * 6)}px "Inter Variable"`),
    ]).catch(() => {});
    if (!full && my !== token) return;

    const text = F.caps ? text0.toUpperCase() : text0;
    const scaleK = Math.max(0.6, Math.min(1.6, st.fsize / 100));
    const dual = W / H >= 3;
    const widthFrac = Math.max(0.4, Math.min(0.92, st.twidth / 100));
    const baseMaxW = portrait ? W * widthFrac : dual ? W * Math.min(0.42, widthFrac * 0.5) : W * Math.min(0.84, widthFrac * 0.86);
    const maxW = baseMaxW * (st.font === 'card' || st.tback === 'pill' ? 0.88 : 1);

    let size = unit * (portrait ? 11 : 8.5) * F.k * scaleK;
    const fontStr = (px: number) => `${F.style ? `${F.style} ` : ''}${F.weight} ${px}px ${F.family}`;
    let fitted = wrap(ctx, text, maxW, 0);
    for (let i = 0; i < 40; i++) {
      ctx.font = fontStr(size);
      const sp = F.track ? size * F.track : 0;
      fitted = wrap(ctx, text, maxW, sp);
      if (fitted.lines.length <= 7 && fitted.lines.every((l) => fitted.width(l) <= maxW)) break;
      size *= 0.93;
    }

    const spacing = F.track ? size * F.track : 0;
    const lineH = size * F.lh;
    const authorH = author ? lineH * 0.95 : 0;
    const blockH = fitted.lines.length * lineH + authorH;

    let authorSize = 0;
    let authorSp = 0;
    let authorLabel = '';
    let authorW = 0;
    if (author) {
      authorLabel = `— ${author.toUpperCase()}`;
      authorSize = Math.max(unit * (portrait ? 2.4 : 1.6), size * 0.25);
      for (let i = 0; i < 20; i++) {
        ctx.font = `500 ${authorSize}px "Inter Variable", system-ui, sans-serif`;
        authorSp = authorSize * 0.16;
        authorW = ctx.measureText(authorLabel).width + authorSp * Math.max(0, authorLabel.length - 1);
        if (authorW <= maxW) break;
        authorSize *= 0.92;
      }
      ctx.font = fontStr(size);
    }

    const blockW = Math.max(...fitted.lines.map((l) => fitted.width(l)), authorW, unit * 8);
    const hasGlassBox = st.font === 'card' || st.tback === 'pill';
    const padX = hasGlassBox ? size * (st.font === 'card' ? 0.92 : 0.72) : 0;
    const padY = hasGlassBox ? size * (st.font === 'card' ? 0.72 : 0.5) : 0;
    const totalW = blockW + padX * 2;
    const totalH = blockH + padY * 2;

    const marginX = W * 0.065;
    const marginY = H * 0.075;
    const desiredCx = dual && Math.abs(st.tx - 0.5) < 0.005 ? W * 0.25 : st.tx * W;
    const desiredCy = st.ty * H;
    const minCx = Math.min(W / 2, marginX + totalW / 2);
    const maxCx = Math.max(W / 2, W - marginX - totalW / 2);
    const minCy = Math.min(H / 2, marginY + totalH / 2);
    const maxCy = Math.max(H / 2, H - marginY - totalH / 2);
    const boxCx = Math.max(minCx, Math.min(maxCx, desiredCx));
    const boxCy = Math.max(minCy, Math.min(maxCy, desiredCy));
    const top = boxCy - blockH / 2;
    const boxLeft = boxCx - blockW / 2;
    const boxRight = boxCx + blockW / 2;

    if (c === canvas) {
      const hitPad = Math.max(18, unit * 3);
      lastTextBox = {
        x: boxLeft - padX - hitPad,
        y: top - padY - hitPad,
        w: totalW + hitPad * 2,
        h: totalH + hitPad * 2,
        cx: boxCx,
        cy: boxCy,
      };
    }

    const ink = st.ink;
    const inkIsDark = parseInt(ink.slice(1, 3), 16) < 90;
    const textAlpha = Math.max(0.3, Math.min(1, st.topacity / 100));

    // Apple Frosted Glass card / pill backdrop
    if (hasGlassBox) {
      const bx = boxLeft - padX;
      const by = top - padY;
      const bw = totalW;
      const bh = totalH;
      const r = st.font === 'card' ? Math.min(size * 0.85, bh / 2) : Math.min(size * 0.65, bh / 2);

      ctx.save();
      ctx.globalAlpha = textAlpha;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, r);
      ctx.clip();
      if (drawPhoto) drawPhoto(ctx, Math.max(W, H) * 0.015);
      ctx.fillStyle = inkIsDark
        ? st.font === 'card'
          ? 'rgba(255,255,255,0.68)'
          : 'rgba(255,255,255,0.52)'
        : st.font === 'card'
          ? 'rgba(14,16,22,0.46)'
          : 'rgba(14,16,22,0.34)';
      ctx.fillRect(bx, by, bw, bh);
      // Top specular glass highlight
      const hl = ctx.createLinearGradient(0, by, 0, by + Math.min(bh * 0.45, size * 1.4));
      hl.addColorStop(0, inkIsDark ? 'rgba(255,255,255,0.42)' : 'rgba(255,255,255,0.18)');
      hl.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = hl;
      ctx.fillRect(bx, by, bw, bh);
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = textAlpha;
      ctx.strokeStyle = inkIsDark ? 'rgba(0,0,0,0.1)' : 'rgba(255,255,255,0.24)';
      ctx.lineWidth = Math.max(1, unit * 0.14);
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, r);
      ctx.stroke();
      ctx.restore();
    }

    const anchorX = st.align === 'left' ? boxLeft : st.align === 'right' ? boxRight : boxCx;
    ctx.save();
    ctx.globalAlpha = textAlpha;
    ctx.fillStyle = ink;
    ctx.textBaseline = 'alphabetic';
    if (!inkIsDark && !hasGlassBox && st.tback === 'shadow' && (photo || st.bg !== 'black')) {
      ctx.shadowColor = 'rgba(0,0,0,0.44)';
      ctx.shadowBlur = size * 0.28;
      ctx.shadowOffsetY = size * 0.04;
    }
    ctx.font = fontStr(size);
    let y = top + size * 0.82;
    for (const line of fitted.lines) {
      drawAlignedSpaced(ctx, line, anchorX, y, spacing, fitted.width(line), st.align);
      y += lineH;
    }
    if (author) {
      ctx.font = `500 ${authorSize}px "Inter Variable", system-ui, sans-serif`;
      ctx.globalAlpha = textAlpha * 0.78;
      drawAlignedSpaced(ctx, authorLabel, anchorX, y + lineH * 0.3, authorSp, authorW, st.align);
    }
    ctx.restore();

    // Preview-only Apple Blue snap guides during drag-to-place
    if (!full && c === canvas && (activeSnap.x || activeSnap.y)) {
      ctx.save();
      ctx.strokeStyle = 'rgba(41, 151, 255, 0.88)';
      ctx.lineWidth = Math.max(1.5, unit * 0.18);
      ctx.setLineDash([unit * 1.1, unit * 0.9]);
      if (activeSnap.x) {
        ctx.beginPath();
        ctx.moveTo(W / 2, 0);
        ctx.lineTo(W / 2, H);
        ctx.stroke();
      }
      if (activeSnap.y) {
        ctx.beginPath();
        ctx.moveTo(0, H / 2);
        ctx.lineTo(W, H / 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  };

  let afterRender = () => {};
  const updateOutBadge = () => {
    const [w, h] = sizeOf(st.size);
    outBadge.textContent = `${w} × ${h} · ${st.fmt.toUpperCase()} ▾`;
    if (autoSubEl) {
      const [aw, ah] = autoSize();
      autoSubEl.textContent = `${aw}×${ah}`;
    }
    if (softWarnEl) {
      let srcW = 0;
      let srcH = 0;
      if (st.bg === 'mine' && myPhoto) {
        srcW = myPhoto.naturalWidth;
        srcH = myPhoto.naturalHeight;
      } else {
        const s = bySlug.get(st.bg);
        if (s?.w && s?.h) {
          srcW = s.w;
          srcH = s.h;
        }
      }
      softWarnEl.hidden = !isSoftCrop(w, h, srcW, srcH, st.zoom);
    }
  };

  const render = () => {
    const [w, h] = sizeOf(st.size);
    const k = Math.min(1, 1100 / Math.max(w, h));
    canvas.style.aspectRatio = `${w} / ${h}`;
    overlay.dataset.orient = h >= w ? 'portrait' : 'landscape';
    updateOutBadge();
    return draw(Math.round(w * k), Math.round(h * k), canvas, false).then(() => {
      const pannable = isPhotoBg() && (lastGeom.ex > 2 || lastGeom.ey > 2);
      const hasText = Boolean(st.text.trim());
      canvas.classList.toggle('mk-pannable', pannable);
      if (hasText && pannable) dragHint.textContent = 'Drag text to place · Drag photo to frame';
      else if (hasText) dragHint.textContent = 'Drag text anywhere on preview';
      else dragHint.textContent = 'Drag photo to frame';
      dragHint.hidden = !(pannable || hasText) || hintShown;
      afterRender();
    });
  };

  let hintShown = false;
  let timer = 0;
  const writeHash = () => {
    const hashStr = serializeMakerHash(st);
    const q = new URLSearchParams(location.search);
    q.delete('bg');
    q.delete('text');
    q.delete('author');
    q.delete('tone');
    q.delete('font');
    q.delete('ink');
    q.delete('remix');
    const qs = q.toString();
    history.replaceState(null, '', `${location.pathname}${qs ? `?${qs}` : ''}${hashStr ? `#${hashStr}` : ''}`);
  };
  const schedule = (recordHistory = true) => {
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      render();
      writeHash();
    }, 45);
    if (recordHistory) scheduleHistory();
  };

  const okBg = (v: string) => bySlug.has(v) || grads.some((g) => g.id === v) || v === 'custom' || v === 'remix';

  // ---------- UI sync & tabs
  const press = (sel: string, attr: string, val: string) =>
    app.querySelectorAll<HTMLElement>(sel).forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute(attr) === val)));

  const showStepTab = (step: MakerStepTab) => {
    app.querySelectorAll<HTMLElement>('[data-step-tab]').forEach((t) =>
      t.setAttribute('aria-selected', String(t.dataset.stepTab === step)),
    );
    app.querySelectorAll<HTMLElement>('[data-step-panel]').forEach((p) => {
      p.hidden = p.dataset.stepPanel !== step;
    });
  };

  const showSizeGroup = (group: MakerSizeGroup) => {
    app.querySelectorAll<HTMLElement>('[data-size-group]').forEach((t) =>
      t.setAttribute('aria-selected', String(t.dataset.sizeGroup === group)),
    );
    app.querySelectorAll<HTMLElement>('[data-size-panel]').forEach((p) => {
      p.hidden = p.dataset.sizePanel !== group;
    });
  };

  const showBgSubTab = (tab: string) => {
    app.querySelectorAll<HTMLElement>('[data-tab]').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.tab === tab)));
    app.querySelectorAll<HTMLElement>('[data-panel]').forEach((p) => (p.hidden = p.dataset.panel !== tab));
  };

  const syncPosGrid = () => {
    let bestId = '';
    let bestDist = 0.085;
    app.querySelectorAll<HTMLElement>('[data-grid-pos]').forEach((cell) => {
      const gx = Number(cell.dataset.tx);
      const gy = Number(cell.dataset.ty);
      const dist = Math.hypot(st.tx - gx, st.ty - gy);
      if (dist < bestDist) {
        bestDist = dist;
        bestId = cell.dataset.gridPos || '';
      }
    });
    press('[data-grid-pos]', 'data-grid-pos', bestId);
  };

  const sync = () => {
    textEl.value = st.text;
    authorEl.value = st.author;
    dimEl.value = String(st.dim);
    blurEl.value = String(st.blur);
    vigEl.value = String(st.vig);
    grainEl.value = String(st.grain);
    contrastEl.value = String(st.contrast);
    satEl.value = String(st.sat);
    fsizeEl.value = String(st.fsize);
    topacityEl.value = String(st.topacity);
    twidthEl.value = String(st.twidth);
    inkCustomEl.value = st.ink;
    zoomEl.value = String(st.zoom);
    c1El.value = st.c1;
    c2El.value = st.c2;
    angleEl.value = String(st.ang);
    cwEl.value = String(st.cw);
    chEl.value = String(st.ch);

    dimOut.textContent = `${st.dim}%`;
    blurOut.textContent = String(st.blur);
    vigOut.textContent = `${st.vig}%`;
    grainOut.textContent = `${st.grain}%`;
    contrastOut.textContent = `${st.contrast}%`;
    satOut.textContent = `${st.sat}%`;
    fsizeOut.textContent = `${st.fsize}%`;
    topacityOut.textContent = `${st.topacity}%`;
    twidthOut.textContent = `${st.twidth}%`;
    zoomOut.textContent = `${st.zoom}%`;
    angleOut.textContent = `${st.ang}°`;

    if (customSwatch) {
      customSwatch.style.background =
        st.gtype === 'radial'
          ? `radial-gradient(circle at 50% 42%,${st.c1},${st.c2})`
          : `linear-gradient(${st.ang}deg,${st.c1},${st.c2})`;
    }
    angleWrap.hidden = st.gtype === 'radial';
    if (st.size !== 'auto') {
      showSizeGroup(sizeGroupForSize(st.size, isPhoneViewport()));
    }
    cropBar.hidden = !isPhotoBg();

    const isCustomInk = !PRESET_INKS.has(st.ink.toLowerCase());
    inkCustomWrap.classList.toggle('mk-ink-active', isCustomInk);
    inkCustomWrap.style.background = isCustomInk ? st.ink : '';
    inkCustomWrap.style.color = isCustomInk ? (hexLuma(st.ink) > 140 ? '#111' : '#fff') : '';

    const wallpaper = bySlug.get(st.bg);
    setToolWallpaper(wallpaper?.slug, wallpaper?.o === 'portrait');
    press('[data-bg]', 'data-bg', st.bg);
    press('[data-gtype]', 'data-gtype', st.gtype);
    press('[data-font]', 'data-font', st.font);
    press('[data-scale]', 'data-scale', st.scale);
    press('[data-align]', 'data-align', st.align);
    press('[data-tback]', 'data-tback', st.tback);
    press('[data-ink]', 'data-ink', st.ink.toLowerCase());
    press('[data-grade]', 'data-grade', st.grade);
    press('[data-size]', 'data-size', st.size);
    press('[data-fmt]', 'data-fmt', st.fmt);
    press('[data-preset]', 'data-preset', activePreset);
    press('[data-mockup]', 'data-mockup', mockupMode);
    press('[data-pfilter]', 'data-pfilter', photoFilter);
    press('[data-mood]', 'data-mood', activeMood);
    syncPosGrid();
    updateOutBadge();

    const chosen = photoGrid.querySelector<HTMLElement>(`[data-bg="${CSS.escape(st.bg)}"]`);
    if (chosen?.hidden) chosen.hidden = false;
  };

  const hexLuma = (hex: string) => {
    const c = hex.replace('#', '');
    if (c.length !== 6) return 0;
    return 0.299 * parseInt(c.slice(0, 2), 16) + 0.587 * parseInt(c.slice(2, 4), 16) + 0.114 * parseInt(c.slice(4, 6), 16);
  };
  const pickInk = () => {
    const lightCustom = st.bg === 'custom' && (hexLuma(st.c1) + hexLuma(st.c2)) / 2 > 175;
    if (st.bg === 'paper' || lightCustom || ['g-linen', 'g-sage', 'g-peach', 'g-mocha', 'g-rose'].includes(st.bg)) {
      if (st.ink === '#ffffff' || st.ink === '#f3e9d8') st.ink = '#151515';
    } else if (st.ink === '#151515') {
      st.ink = '#ffffff';
    }
  };

  // ---------- photo catalogue loading, search & filtering
  const ensureTile = (s: Src): HTMLButtonElement => {
    let btn = photoGrid.querySelector<HTMLButtonElement>(`[data-bg="${CSS.escape(s.slug)}"]`);
    if (btn) return btn;
    btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mk-bg';
    btn.dataset.bg = s.slug;
    btn.title = s.title;
    btn.style.background = s.color;
    btn.setAttribute('aria-pressed', String(st.bg === s.slug));
    const im = new Image(120, 120);
    im.alt = '';
    im.loading = 'lazy';
    im.decoding = 'async';
    im.src = s.thumb;
    const name = document.createElement('span');
    name.className = 'sr-only';
    name.textContent = s.title;
    stampScope(btn, im, name);
    btn.append(im, name);
    photoGrid.appendChild(btn);
    return btn;
  };

  let allLoaded: Promise<boolean> | null = null;
  const loadAll = () =>
    (allLoaded ||= fetch('/maker-sources.json')
      .then((r) => (r.ok ? (r.json() as Promise<Src[]>) : Promise.reject()))
      .then((list) => {
        for (const s of list) {
          if (!bySlug.has(s.slug)) {
            bySlug.set(s.slug, s);
            allSources.push(s);
          } else {
            Object.assign(bySlug.get(s.slug)!, s);
          }
        }
        catalogueComplete = true;
        return true;
      })
      .catch(() => {
        allLoaded = null;
        status.textContent = 'More pictures could not be loaded. Check your connection and try again.';
        return false;
      }));

  const refreshPhotoGrid = () => {
    const matched = filterMakerSources(allSources, photoQuery, photoFilter);
    const matchedSet = new Set(matched.slice(0, photoLimit).map((s) => s.slug));
    for (const s of matched.slice(0, photoLimit)) ensureTile(s);
    if (!photoQuery && photoFilter === 'all' && bySlug.has(st.bg) && !matchedSet.has(st.bg)) {
      const selectedTile = ensureTile(bySlug.get(st.bg)!);
      if (selectedTile !== photoGrid.firstElementChild) photoGrid.prepend(selectedTile);
    }

    photoGrid.querySelectorAll<HTMLElement>('[data-bg]').forEach((btn) => {
      const slug = btn.dataset.bg || '';
      const keepSelected = !photoQuery && photoFilter === 'all' && slug === st.bg;
      btn.hidden = !(matchedSet.has(slug) || keepSelected);
      btn.setAttribute('aria-pressed', String(slug === st.bg));
    });

    photoEmptyEl.hidden = matched.length > 0;
    if (moreBtn) {
      const remaining = matched.length - Math.min(matched.length, photoLimit);
      if (remaining > 0) {
        moreBtn.hidden = false;
        moreBtn.textContent = `Show more pictures (${remaining} left)`;
      } else if (!catalogueComplete && !photoQuery && photoFilter === 'all') {
        moreBtn.hidden = false;
        moreBtn.textContent = `Show ${Math.max(1, totalCatalogue - allSources.length)} more pictures`;
      } else {
        moreBtn.hidden = true;
      }
    }
  };

  let searchTimer = 0;
  photoSearchEl.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = window.setTimeout(async () => {
      photoQuery = photoSearchEl.value;
      photoLimit = PHOTO_BATCH;
      if (!catalogueComplete && photoQuery.trim()) await loadAll();
      refreshPhotoGrid();
    }, 120);
  });

  app.querySelectorAll<HTMLElement>('[data-pfilter]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      photoFilter = (btn.dataset.pfilter as MakerPhotoFilter) || 'all';
      photoLimit = photoFilter === 'all' && !photoQuery.trim() ? Math.max(photoLimit, inlineSources.length) : PHOTO_BATCH;
      press('[data-pfilter]', 'data-pfilter', photoFilter);
      if (!catalogueComplete && photoFilter !== 'all') await loadAll();
      refreshPhotoGrid();
    });
  });

  moreBtn?.addEventListener('click', async () => {
    if (!catalogueComplete) {
      if (!(await loadAll())) return;
    }
    photoLimit += PHOTO_BATCH * 2;
    refreshPhotoGrid();
  });

  // ---------- screen mockup overlay & safe-zone toggle
  app.querySelectorAll<HTMLElement>('[data-mockup]').forEach((btn) => {
    btn.addEventListener('click', () => {
      mockupMode = btn.dataset.mockup || 'clean';
      overlay.dataset.mockup = mockupMode;
      press('[data-mockup]', 'data-mockup', mockupMode);
    });
  });

  safeToggle.addEventListener('click', () => {
    showSafeZones = !showSafeZones;
    safeToggle.setAttribute('aria-pressed', String(showSafeZones));
    safeGuides.hidden = !showSafeZones;
  });

  // ---------- 6 quick starter presets (Dopamine, Quiet Focus, Editorial Calm, Stoic Lock, AMOLED Pure, Clean Photo)
  const applyPreset = (id: string) => {
    activePreset = id;
    const firstPhoto = isPhotoBg() && st.bg !== 'mine' ? st.bg : defaultBg;
    st.ox = 0;
    st.oy = 0;
    st.zoom = 100;
    st.contrast = 100;
    st.sat = 100;
    st.topacity = 100;
    st.twidth = 76;
    if (id === 'dopamine') {
      Object.assign(st, {
        bg: 'g-peach',
        text: 'Direction\nover speed.',
        author: '',
        font: 'italic',
        scale: 'l',
        fsize: 122,
        pos: 'middle',
        tx: 0.5,
        ty: 0.48,
        align: 'center',
        ink: '#151515',
        tback: 'none',
        dim: 4,
        blur: 0,
        grade: 'warm',
        vig: 8,
        grain: 6,
      });
      showBgSubTab('colors');
    } else if (id === 'quietfocus') {
      Object.assign(st, {
        bg: 'g-night',
        text: 'focus mode:\none honest hour',
        author: '',
        font: 'mono',
        scale: 'm',
        fsize: 98,
        pos: 'middle',
        tx: 0.5,
        ty: 0.5,
        align: 'center',
        ink: '#f3e9d8',
        tback: 'none',
        dim: 16,
        blur: 0,
        grade: 'none',
        vig: 22,
        grain: 4,
      });
      showBgSubTab('colors');
    } else if (id === 'editorial') {
      Object.assign(st, {
        bg: 'g-linen',
        text: 'Softly,\nkeep going.',
        author: '',
        font: 'italic',
        scale: 'l',
        fsize: 118,
        pos: 'middle',
        tx: 0.22,
        ty: 0.5,
        align: 'left',
        ink: '#151515',
        tback: 'none',
        dim: 0,
        blur: 0,
        grade: 'matte',
        vig: 6,
        grain: 8,
      });
      showBgSubTab('colors');
    } else if (id === 'stoic') {
      Object.assign(st, {
        bg: firstPhoto,
        text: 'We suffer more often in imagination than in reality.',
        author: 'Seneca',
        font: 'serif',
        scale: 'm',
        fsize: 100,
        pos: 'middle',
        tx: 0.5,
        ty: 0.54,
        align: 'center',
        ink: '#f3e9d8',
        tback: 'shadow',
        dim: 36,
        blur: 0,
        grade: 'moody',
        vig: 28,
        grain: 6,
      });
      showBgSubTab('photos');
    } else if (id === 'amoled') {
      Object.assign(st, {
        bg: 'black',
        text: 'Less noise.\nMore focus.',
        author: '',
        font: 'sans',
        scale: 'm',
        fsize: 100,
        pos: 'middle',
        tx: 0.5,
        ty: 0.5,
        align: 'center',
        ink: '#ffffff',
        tback: 'none',
        dim: 0,
        blur: 0,
        grade: 'none',
        vig: 0,
        grain: 0,
      });
      showBgSubTab('colors');
    } else if (id === 'clean') {
      Object.assign(st, {
        bg: firstPhoto,
        text: '',
        author: '',
        font: 'serif',
        dim: 10,
        blur: 0,
        grade: 'none',
        vig: 10,
        grain: 0,
      });
      showBgSubTab('photos');
    }
    sync();
    commitHistoryNow();
    schedule(false);
  };

  app.querySelectorAll<HTMLElement>('[data-preset]').forEach((btn) => {
    btn.addEventListener('click', () => applyPreset(btn.dataset.preset || ''));
  });

  // ---------- 4-tab inspector navigation, size groups & sub-tabs
  app.querySelectorAll<HTMLElement>('[data-step-tab]').forEach((t) =>
    t.addEventListener('click', () => showStepTab((t.dataset.stepTab as MakerStepTab) || 'photo')),
  );
  app.querySelectorAll<HTMLElement>('[data-tab]').forEach((t) => t.addEventListener('click', () => showBgSubTab(t.dataset.tab!)));
  app.querySelectorAll<HTMLElement>('[data-size-group]').forEach((t) =>
    t.addEventListener('click', () => {
      const grp = (t.dataset.sizeGroup as MakerSizeGroup) || 'desktop';
      showSizeGroup(grp);
      if (grp === 'custom' && st.size !== 'custom') {
        activePreset = '';
        st.size = 'custom';
        st.ox = st.oy = 0;
        sync();
        commitHistoryNow();
        schedule(false);
      }
    }),
  );
  outBadge.addEventListener('click', () => showStepTab('size'));

  // ---------- background selection, custom gradient, zoom & center crop
  app.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-bg]');
    if (!b) return;
    activePreset = '';
    st.bg = b.dataset.bg!;
    st.ox = st.oy = 0;
    st.zoom = 100;
    pickInk();
    sync();
    commitHistoryNow();
    schedule(false);
  });

  const onCustomColor = () => {
    activePreset = '';
    st.c1 = sanitizeHex(c1El.value, st.c1);
    st.c2 = sanitizeHex(c2El.value, st.c2);
    st.ang = clampInt(angleEl.value, 0, 360, st.ang);
    st.bg = 'custom';
    pickInk();
    sync();
    schedule(true);
  };
  c1El.addEventListener('input', onCustomColor);
  c2El.addEventListener('input', onCustomColor);
  angleEl.addEventListener('input', onCustomColor);

  app.querySelectorAll<HTMLElement>('[data-gtype]').forEach((b) =>
    b.addEventListener('click', () => {
      activePreset = '';
      st.gtype = (b.dataset.gtype as MakerGradType) || 'linear';
      st.bg = 'custom';
      sync();
      commitHistoryNow();
      schedule(false);
    }),
  );

  zoomEl.addEventListener('input', () => {
    activePreset = '';
    st.zoom = clampZoom(zoomEl.value);
    zoomOut.textContent = `${st.zoom}%`;
    schedule(true);
  });
  document.getElementById('mk-center-crop')?.addEventListener('click', () => {
    st.zoom = 100;
    st.ox = 0;
    st.oy = 0;
    sync();
    commitHistoryNow();
    schedule(false);
  });

  // ---------- 3×3 text position grid & center button
  app.querySelectorAll<HTMLElement>('[data-grid-pos]').forEach((cell) => {
    cell.addEventListener('click', () => {
      activePreset = '';
      st.tx = clampFloat(cell.dataset.tx, 0.08, 0.92, 0.5);
      st.ty = clampFloat(cell.dataset.ty, 0.12, 0.88, 0.5);
      st.pos = tyToPos(st.ty);
      const al = cell.dataset.gridAlign as MakerAlign | undefined;
      if (al) st.align = al;
      sync();
      commitHistoryNow();
      schedule(false);
    });
  });

  document.getElementById('mk-center-text')?.addEventListener('click', () => {
    activePreset = '';
    st.tx = 0.5;
    st.ty = 0.5;
    st.pos = 'middle';
    st.align = 'center';
    sync();
    commitHistoryNow();
    schedule(false);
  });

  // ---------- button bindings for text, look, export
  const bindBtn = <K extends 'font' | 'align' | 'tback' | 'ink' | 'grade' | 'size' | 'fmt'>(attr: string, key: K) => {
    app.querySelectorAll<HTMLElement>(`[data-${attr}]`).forEach((b) =>
      b.addEventListener('click', () => {
        activePreset = '';
        st[key] = b.getAttribute(`data-${attr}`) as MakerDesignState[K];
        if (key === 'size') st.ox = st.oy = 0;
        sync();
        commitHistoryNow();
        schedule(false);
      }),
    );
  };
  bindBtn('font', 'font');
  bindBtn('align', 'align');
  bindBtn('tback', 'tback');
  bindBtn('ink', 'ink');
  bindBtn('grade', 'grade');
  bindBtn('size', 'size');
  bindBtn('fmt', 'fmt');

  app.querySelectorAll<HTMLElement>('[data-scale]').forEach((b) =>
    b.addEventListener('click', () => {
      activePreset = '';
      const sc = (b.dataset.scale as MakerScale) || 'm';
      st.scale = sc;
      st.fsize = SCALE_TO_FSIZE[sc];
      sync();
      commitHistoryNow();
      schedule(false);
    }),
  );

  inkCustomEl.addEventListener('input', () => {
    activePreset = '';
    st.ink = sanitizeHex(inkCustomEl.value, st.ink);
    sync();
    schedule(true);
  });

  form.addEventListener('input', (e) => {
    const target = e.target as HTMLElement;
    if (
      target === photoSearchEl ||
      target === c1El ||
      target === c2El ||
      target === angleEl ||
      target === zoomEl ||
      target === inkCustomEl
    )
      return;
    activePreset = '';
    st.text = textEl.value.slice(0, 160);
    st.author = authorEl.value.slice(0, 40);
    st.dim = clampInt(dimEl.value, 0, 80, 25);
    st.blur = clampInt(blurEl.value, 0, 24, 0);
    st.vig = clampInt(vigEl.value, 0, 80, 0);
    st.grain = clampInt(grainEl.value, 0, 60, 0);
    st.contrast = clampInt(contrastEl.value, 70, 140, 100);
    st.sat = clampInt(satEl.value, 0, 160, 100);
    st.fsize = clampInt(fsizeEl.value, 60, 160, 100);
    st.topacity = clampInt(topacityEl.value, 30, 100, 100);
    st.twidth = clampInt(twidthEl.value, 40, 92, 76);

    if (target === fsizeEl) {
      st.scale = st.fsize <= 85 ? 's' : st.fsize <= 112 ? 'm' : st.fsize <= 136 ? 'l' : 'xl';
      press('[data-scale]', 'data-scale', st.scale);
    }
    if (target === cwEl || target === chEl) {
      const wRaw = Number(cwEl.value);
      const hRaw = Number(chEl.value);
      if (Number.isFinite(wRaw) && wRaw >= 480) st.cw = clampCustomDim(wRaw, st.cw);
      if (Number.isFinite(hRaw) && hRaw >= 480) st.ch = clampCustomDim(hRaw, st.ch);
    }

    dimOut.textContent = `${st.dim}%`;
    blurOut.textContent = String(st.blur);
    vigOut.textContent = `${st.vig}%`;
    grainOut.textContent = `${st.grain}%`;
    contrastOut.textContent = `${st.contrast}%`;
    satOut.textContent = `${st.sat}%`;
    fsizeOut.textContent = `${st.fsize}%`;
    topacityOut.textContent = `${st.topacity}%`;
    twidthOut.textContent = `${st.twidth}%`;
    schedule(true);
  });

  const clampCustomInputs = () => {
    st.cw = clampCustomDim(cwEl.value, 1920);
    st.ch = clampCustomDim(chEl.value, 1080);
    cwEl.value = String(st.cw);
    chEl.value = String(st.ch);
    commitHistoryNow();
    schedule(false);
  };
  cwEl.addEventListener('change', clampCustomInputs);
  chEl.addEventListener('change', clampCustomInputs);
  form.addEventListener('submit', (e) => e.preventDefault());

  // ---------- mood-filtered quote ideas
  let ideaIdx = Math.floor(Math.random() * IDEAS.length);
  app.querySelectorAll<HTMLElement>('[data-mood]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeMood = (btn.dataset.mood as IdeaMood) || 'all';
      press('[data-mood]', 'data-mood', activeMood);
    });
  });

  document.getElementById('mk-idea')?.addEventListener('click', () => {
    activePreset = '';
    const pool = activeMood === 'all' ? IDEAS : IDEAS.filter((i) => i.mood === activeMood);
    if (!pool.length) return;
    ideaIdx = (ideaIdx + 1) % pool.length;
    const pick = pool[ideaIdx];
    st.text = pick.text;
    st.author = pick.author;
    sync();
    commitHistoryNow();
    schedule(false);
  });
  document.getElementById('mk-clear')?.addEventListener('click', () => {
    activePreset = '';
    st.text = '';
    st.author = '';
    sync();
    commitHistoryNow();
    schedule(false);
  });

  // ---------- local photo upload + drag-and-drop dropzone
  const loadLocalFile = (f: File) => {
    const check = validateLocalImageFile(f);
    if (!check.ok) {
      status.textContent = check.reason;
      return;
    }
    const url = URL.createObjectURL(f);
    const im = new Image();
    im.onload = () => {
      URL.revokeObjectURL(url);
      const dimCheck = validateDecodedImageDimensions(im.naturalWidth, im.naturalHeight);
      if (!dimCheck.ok) {
        status.textContent = dimCheck.reason;
        return;
      }
      myPhoto = im;
      activePreset = '';
      st.bg = 'mine';
      st.ox = st.oy = 0;
      st.zoom = 100;
      if (st.ink === '#151515') st.ink = '#ffffff';
      sync();
      schedule(false);
      status.textContent = 'Your photo is in. Drag or zoom to frame it.';
    };
    im.onerror = () => {
      URL.revokeObjectURL(url);
      status.textContent = 'Sorry, that file could not be opened. Try a JPG or PNG photo.';
    };
    im.src = url;
  };

  document.getElementById('mk-file')?.addEventListener('change', (e) => {
    const inputEl = e.target as HTMLInputElement;
    const f = inputEl.files?.[0];
    if (!f) return;
    inputEl.value = '';
    loadLocalFile(f);
  });

  if (dropzone) {
    dropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropzone.classList.add('mk-drop-over');
    });
    dropzone.addEventListener('dragleave', () => dropzone.classList.remove('mk-drop-over'));
    dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropzone.classList.remove('mk-drop-over');
      const f = e.dataTransfer?.files?.[0];
      if (f) loadLocalFile(f);
    });
  }

  // ---------- Undo / Redo actions & keyboard shortcuts
  const restoreSnapshot = (snap: MakerDesignState | null) => {
    if (!snap) return;
    activePreset = '';
    Object.assign(st, snap);
    if (st.bg === 'mine' && !myPhoto) st.bg = defaultBg;
    if (bySlug.has(st.bg)) showBgSubTab('photos');
    else if (st.bg === 'mine') showBgSubTab('mine');
    else showBgSubTab('colors');
    sync();
    syncHistoryBtns();
    render();
    writeHash();
  };
  undoBtn.addEventListener('click', () => restoreSnapshot(hist.undo()));
  redoBtn.addEventListener('click', () => restoreSnapshot(hist.redo()));

  document.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const mod = e.ctrlKey || e.metaKey;
    if (!mod || e.altKey) return;
    if (e.key.toLowerCase() === 'z' && !e.shiftKey) {
      if (hist.canUndo()) {
        e.preventDefault();
        restoreSnapshot(hist.undo());
      }
    } else if (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey)) {
      if (hist.canRedo()) {
        e.preventDefault();
        restoreSnapshot(hist.redo());
      }
    }
  });

  // ---------- Direct canvas interaction: Drag-to-place text (with snap guides) OR drag photo to pan
  const canvasPoint = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / Math.max(1, r.width)) * canvas.width,
      y: ((e.clientY - r.top) / Math.max(1, r.height)) * canvas.height,
      rect: r,
    };
  };
  const hitsText = (pt: { x: number; y: number }) =>
    Boolean(
      lastTextBox &&
        st.text.trim() &&
        pt.x >= lastTextBox.x &&
        pt.x <= lastTextBox.x + lastTextBox.w &&
        pt.y >= lastTextBox.y &&
        pt.y <= lastTextBox.y + lastTextBox.h,
    );

  type DragState =
    | { mode: 'text'; startX: number; startY: number; startTx: number; startTy: number }
    | { mode: 'photo'; startX: number; startY: number; ox: number; oy: number };
  let drag: DragState | null = null;

  canvas.addEventListener('pointerdown', (e) => {
    const pt = canvasPoint(e);
    if (hitsText(pt)) {
      drag = { mode: 'text', startX: e.clientX, startY: e.clientY, startTx: st.tx, startTy: st.ty };
      canvas.classList.add('mk-text-dragging');
      canvas.setPointerCapture(e.pointerId);
      hintShown = true;
      dragHint.hidden = true;
      return;
    }
    if (!canvas.classList.contains('mk-pannable')) return;
    drag = { mode: 'photo', startX: e.clientX, startY: e.clientY, ox: st.ox, oy: st.oy };
    thirdsGrid?.classList.add('is-active');
    canvas.setPointerCapture(e.pointerId);
    hintShown = true;
    dragHint.hidden = true;
  });

  let moveRaf = 0;
  const scheduleMoveRender = () => {
    if (moveRaf) return;
    moveRaf = requestAnimationFrame(() => {
      moveRaf = 0;
      render();
    });
  };

  canvas.addEventListener('pointermove', (e) => {
    if (!drag) {
      canvas.classList.toggle('mk-text-hover', hitsText(canvasPoint(e)));
      return;
    }
    const r = canvas.getBoundingClientRect();
    if (drag.mode === 'text') {
      let nx = drag.startTx + (e.clientX - drag.startX) / Math.max(1, r.width);
      let ny = drag.startTy + (e.clientY - drag.startY) / Math.max(1, r.height);
      const snapX = Math.abs(nx - 0.5) < 0.024;
      const snapY = Math.abs(ny - 0.5) < 0.024;
      if (snapX) nx = 0.5;
      if (snapY) ny = 0.5;
      activeSnap = { x: snapX, y: snapY };
      st.tx = clampFloat(nx, 0.08, 0.92, 0.5);
      st.ty = clampFloat(ny, 0.12, 0.88, 0.5);
      st.pos = tyToPos(st.ty);
      activePreset = '';
      syncPosGrid();
      scheduleMoveRender();
      return;
    }
    const k = lastGeom.W / Math.max(1, r.width);
    const { ex, ey } = lastGeom;
    st.ox = ex > 2 ? Math.max(-1, Math.min(1, drag.ox - (2 * (e.clientX - drag.startX) * k) / ex)) : 0;
    st.oy = ey > 2 ? Math.max(-1, Math.min(1, drag.oy - (2 * (e.clientY - drag.startY) * k) / ey)) : 0;
    scheduleMoveRender();
  });

  const endDrag = () => {
    if (!drag) return;
    const wasText = drag.mode === 'text';
    drag = null;
    canvas.classList.remove('mk-text-dragging');
    thirdsGrid?.classList.remove('is-active');
    if (activeSnap.x || activeSnap.y) {
      activeSnap = { x: false, y: false };
      render();
    } else if (wasText) {
      syncPosGrid();
    }
    writeHash();
    commitHistoryNow();
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  // ---------- export (PNG / JPG / WebP + single + matching Phone & Desktop pair)
  const mimeOf = (fmt: MakerFormat): [string, string, number | undefined] => {
    if (fmt === 'jpg') return ['image/jpeg', 'jpg', 0.94];
    if (fmt === 'webp') return ['image/webp', 'webp', 0.94];
    return ['image/png', 'png', undefined];
  };

  let exporting = false;
  const makeBlobFor = async (w: number, h: number): Promise<{ blob: Blob; w: number; h: number; ext: string } | null> => {
    const [mime, ext, quality] = mimeOf(st.fmt);
    const off = document.createElement('canvas');
    await draw(w, h, off, true);
    return new Promise((res) =>
      off.toBlob(
        (b) => {
          off.width = off.height = 0;
          res(b ? { blob: b, w, h, ext } : null);
        },
        mime,
        quality,
      ),
    );
  };

  const triggerDownload = (blob: Blob, filename: string) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };

  const downloadSingle = async () => {
    if (exporting) return;
    exporting = true;
    try {
      const [w, h] = sizeOf(st.size);
      status.textContent = 'Preparing your wallpaper…';
      const r = await makeBlobFor(w, h);
      if (!r) {
        status.textContent = 'Sorry, your browser could not create the image.';
        return;
      }
      triggerDownload(r.blob, `my-wallpaper-${r.w}x${r.h}.${r.ext}`);
      trackHit('wallpaper-maker', 'download', `${r.w}x${r.h}`);
      status.textContent =
        r.h >= r.w
          ? `Saved ${r.w}×${r.h} (${r.ext.toUpperCase()}). Set it as your lock or home screen.`
          : `Saved ${r.w}×${r.h} (${r.ext.toUpperCase()}). Set it as your desktop background.`;
    } finally {
      exporting = false;
    }
  };

  const downloadPair = async () => {
    if (exporting) return;
    exporting = true;
    try {
      status.textContent = 'Preparing matching desktop 4K and phone pair…';
      const desk = await makeBlobFor(3840, 2160);
      const phone = await makeBlobFor(1290, 2796);
      if (!desk || !phone) {
        status.textContent = 'Sorry, your browser could not create the matching pair.';
        return;
      }
      triggerDownload(desk.blob, `my-wallpaper-desktop-${desk.w}x${desk.h}.${desk.ext}`);
      await new Promise((r) => setTimeout(r, 360));
      triggerDownload(phone.blob, `my-wallpaper-phone-${phone.w}x${phone.h}.${phone.ext}`);
      trackHit('wallpaper-maker', 'download', 'pair');
      status.textContent = `Saved matching pair: Desktop 3840×2160 and Phone 1290×2796 (${desk.ext.toUpperCase()}).`;
    } finally {
      exporting = false;
    }
  };

  document.getElementById('mk-download')?.addEventListener('click', downloadSingle);
  document.getElementById('mk-download-2')?.addEventListener('click', downloadSingle);
  document.getElementById('mk-download-3')?.addEventListener('click', downloadSingle);
  document.getElementById('mk-download-pair')?.addEventListener('click', downloadPair);

  // ---------- Saved designs ("My designs" in localStorage, max 12, never storing private uploaded files)
  const readDesigns = (): SavedDesign[] => {
    try {
      const raw = JSON.parse(localStorage.getItem(DESIGNS_KEY) || '[]');
      return Array.isArray(raw) ? raw.slice(0, MAX_SAVED_DESIGNS) : [];
    } catch {
      return [];
    }
  };
  const writeDesigns = (list: SavedDesign[]): boolean => {
    try {
      localStorage.setItem(DESIGNS_KEY, JSON.stringify(list.slice(0, MAX_SAVED_DESIGNS)));
      return true;
    } catch {
      return false;
    }
  };
  const makeThumbDataUrl = (): string => {
    const maxEdge = 160;
    const scale = Math.min(1, maxEdge / Math.max(1, canvas.width, canvas.height));
    const tc = document.createElement('canvas');
    tc.width = Math.max(1, Math.round(canvas.width * scale));
    tc.height = Math.max(1, Math.round(canvas.height * scale));
    tc.getContext('2d')?.drawImage(canvas, 0, 0, tc.width, tc.height);
    const url = tc.toDataURL('image/jpeg', 0.72);
    tc.width = tc.height = 0;
    return url;
  };
  const renderSavedDesigns = () => {
    const list = readDesigns();
    savedWrap.hidden = list.length === 0;
    savedCountEl.textContent = `${list.length} / ${MAX_SAVED_DESIGNS}`;
    savedListEl.innerHTML = '';
    for (const item of list) {
      const card = document.createElement('div');
      card.className = 'mk-saved-item';
      const loadBtn = document.createElement('button');
      loadBtn.type = 'button';
      loadBtn.className = 'mk-saved-load';
      loadBtn.setAttribute('aria-label', `Load saved design: ${item.label}`);
      const im = document.createElement('img');
      im.src = item.thumb;
      im.alt = '';
      im.width = 120;
      im.height = 120;
      const cap = document.createElement('span');
      cap.textContent = item.label;
      loadBtn.append(im, cap);
      loadBtn.addEventListener('click', async () => {
        if (item.state.bg && !okBg(item.state.bg) && !catalogueComplete) await loadAll();
        Object.assign(st, createDefaultMakerState(defaultBg), item.state);
        if (!okBg(st.bg)) st.bg = defaultBg;
        st.tx = clampFloat(Number(st.tx), 0.08, 0.92, 0.5);
        st.ty = clampFloat(Number(st.ty), 0.12, 0.88, 0.5);
        st.ox = clampFloat(Number(st.ox), -1, 1, 0);
        st.oy = clampFloat(Number(st.oy), -1, 1, 0);
        st.zoom = clampZoom(Number(st.zoom));
        st.dim = clampFloat(Number(st.dim), 0, 0.85, 0.25);
        st.vig = clampFloat(Number(st.vig), 0, 1, 0);
        st.blur = clampFloat(Number(st.blur), 0, 24, 0);
        st.grain = clampFloat(Number(st.grain), 0, 0.25, 0);
        activePreset = '';
        if (bySlug.has(st.bg)) showBgSubTab('photos');
        else showBgSubTab('colors');
        sync();
        commitHistoryNow();
        render();
        writeHash();
        status.textContent = `Loaded design "${item.label}".`;
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'mk-saved-del';
      delBtn.textContent = '×';
      delBtn.setAttribute('aria-label', `Delete saved design: ${item.label}`);
      delBtn.title = 'Delete saved design';
      delBtn.addEventListener('click', () => {
        const next = readDesigns().filter((d) => d.id !== item.id);
        writeDesigns(next);
        renderSavedDesigns();
        status.textContent = 'Removed design from My designs.';
      });

      stampScope(card, loadBtn, im, cap, delBtn);
      card.append(loadBtn, delBtn);
      savedListEl.appendChild(card);
    }
  };

  document.getElementById('mk-save-design')?.addEventListener('click', () => {
    if (st.bg === 'mine') {
      status.textContent = 'Designs with your own device photo stay private and are not saved in the browser. Use Download instead.';
      return;
    }
    const label =
      st.text.trim().split(/\s+/).slice(0, 4).join(' ') ||
      bySlug.get(st.bg)?.title ||
      grads.find((g) => g.id === st.bg)?.name ||
      'Custom wallpaper';
    const entry: SavedDesign = {
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      savedAt: Date.now(),
      label,
      thumb: makeThumbDataUrl(),
      state: { ...st },
    };
    const next = [entry, ...readDesigns()].slice(0, MAX_SAVED_DESIGNS);
    if (writeDesigns(next)) {
      renderSavedDesigns();
      status.textContent = `Saved "${label}" to My designs (${next.length}/${MAX_SAVED_DESIGNS}).`;
    } else {
      status.textContent = 'Could not save design in browser storage.';
    }
  });

  // ---------- mobile frosted floating preview bar
  const mini = document.getElementById('mk-mini');
  const miniCanvas = document.getElementById('mk-mini-canvas') as HTMLCanvasElement | null;
  if (mini && miniCanvas && 'IntersectionObserver' in window) {
    const copyMini = () => {
      const maxH = 100;
      const maxW = 164;
      const scale = Math.min(maxH / Math.max(1, canvas.height), maxW / Math.max(1, canvas.width));
      miniCanvas.width = Math.max(1, Math.round(canvas.width * scale));
      miniCanvas.height = Math.max(1, Math.round(canvas.height * scale));
      miniCanvas.style.height = `${Math.round(miniCanvas.height / 2)}px`;
      miniCanvas.style.width = `${Math.round(miniCanvas.width / 2)}px`;
      miniCanvas.getContext('2d')?.drawImage(canvas, 0, 0, miniCanvas.width, miniCanvas.height);
    };
    let visible = true;
    new IntersectionObserver(
      ([e]) => {
        visible = e.isIntersecting;
        mini.hidden = visible;
        if (!visible) copyMini();
      },
      { threshold: 0.15 },
    ).observe(canvas);
    afterRender = () => {
      if (!visible) copyMini();
    };
    document.getElementById('mk-mini-show')?.addEventListener('click', () => {
      canvas.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
    });
  }

  const shareBtn = document.getElementById('mk-share') as HTMLButtonElement | null;
  if (shareBtn && 'canShare' in navigator) {
    const [initMime, initExt] = mimeOf(st.fmt);
    shareBtn.hidden = !navigator.canShare({ files: [new File([''], `x.${initExt}`, { type: initMime })] });
    shareBtn.addEventListener('click', async () => {
      if (exporting) return;
      exporting = true;
      shareBtn.disabled = true;
      try {
        const [w, h] = sizeOf(st.size);
        status.textContent = 'Preparing your wallpaper…';
        const r = await makeBlobFor(w, h);
        if (!r) {
          status.textContent = 'Sorry, your browser could not create the image.';
          return;
        }
        const file = new File([r.blob], `my-wallpaper-${r.w}x${r.h}.${r.ext}`, { type: r.blob.type || 'image/png' });
        if (typeof navigator.canShare === 'function' && !navigator.canShare({ files: [file] })) {
          status.textContent = 'This format cannot be shared here. Use Download instead.';
          return;
        }
        try {
          await navigator.share({ files: [file] });
          status.textContent = 'Shared.';
        } catch {
          status.textContent = 'Not shared. You can use Download instead.';
        }
      } finally {
        exporting = false;
        shareBtn.disabled = false;
      }
    });
  }

  document.getElementById('mk-copy')?.addEventListener('click', async () => {
    writeHash();
    try {
      await navigator.clipboard.writeText(location.href);
      status.textContent =
        st.bg === 'mine' ? 'Link copied (your own photo is not included in links).' : 'Link copied. It opens with your design.';
    } catch {
      status.textContent = 'Copy the address bar to share your design.';
    }
  });

  document.getElementById('mk-reset')?.addEventListener('click', () => {
    history.replaceState(null, '', location.pathname);
    myPhoto = null;
    activePreset = '';
    const fileInput = document.getElementById('mk-file') as HTMLInputElement | null;
    if (fileInput) fileInput.value = '';
    Object.assign(st, createDefaultMakerState(defaultBg, defaults.text, defaults.author));
    photoQuery = '';
    photoFilter = 'all';
    photoSearchEl.value = '';
    photoLimit = inlineSources.length;
    refreshPhotoGrid();
    status.textContent = 'Made locally in your browser. Nothing is uploaded.';
    showStepTab(app.dataset.defaultMode === 'motivation' ? 'text' : 'photo');
    showBgSubTab('photos');
    showSizeGroup(isPhoneViewport() ? 'mobile' : 'desktop');
    sync();
    commitHistoryNow();
    render();
    window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });

  let lastPortrait = isPhoneViewport();
  window.addEventListener('resize', () => {
    const nowPortrait = isPhoneViewport();
    if (nowPortrait !== lastPortrait) {
      lastPortrait = nowPortrait;
      if (st.size === 'auto') render();
    }
  });

  const start = () => {
    const q = new URLSearchParams(location.search);
    const h = new URLSearchParams(location.hash.slice(1));
    const isMotivationPage = app.dataset.defaultMode === 'motivation';
    const parsed = parseMakerState(location.search, location.hash, createDefaultMakerState(defaultBg, defaults.text, defaults.author), okBg);
    Object.assign(st, parsed);
    if (q.has('bg') && !h.has('s') && bySlug.has(st.bg)) {
      st.size = inferMakerSizeForSource(bySlug.get(st.bg), isPhoneViewport());
    }
    if (bySlug.has(st.bg)) showBgSubTab('photos');
    else if (st.bg !== 'mine') showBgSubTab('colors');
    const initialTab = resolveMakerInitialTab({
      hasBgParam: q.has('bg'),
      hasTextParam: q.has('text'),
      hasAuthorParam: q.has('author'),
      isMotivationPage,
    });
    showStepTab(initialTab);
    showSizeGroup(sizeGroupForSize(st.size, isPhoneViewport()));
    if (initialTab === 'size' && !isMotivationPage) {
      const h1 = document.getElementById('mk-page-h1');
      if (h1) h1.textContent = 'Remix wallpaper';
    }
    hist = new MakerHistory<MakerDesignState>(st, 40);
    syncHistoryBtns();
    refreshPhotoGrid();
    sync();
    renderSavedDesigns();
    render();
  };

  const wanted = new URLSearchParams(location.hash.slice(1)).get('bg') || new URLSearchParams(location.search).get('bg');
  if (wanted && !okBg(wanted)) loadAll().then(start);
  else start();
}
