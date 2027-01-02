import { paintWithFilter } from '../lib/canvas-filter';
import { releaseCanvas } from '../lib/tool-hardening';
import type { MakerAlign, MakerDesignState, MakerFont, MakerGrade } from '../lib/maker-state';

export type MakerGrad = { id: string; name: string; css: string };

export interface MakerDrawGeom {
  W: number;
  H: number;
  ex: number;
  ey: number;
}

export interface MakerTextBox {
  x: number;
  y: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
}

export interface RenderMakerCanvasInput {
  layer?: (ctx:CanvasRenderingContext2D,s:MakerDesignState)=>MakerTextBox|null;
  canvas: HTMLCanvasElement;
  W: number;
  H: number;
  full: boolean;
  isPreviewCanvas: boolean;
  state: MakerDesignState;
  photo: HTMLImageElement | null;
  bgColor: string;
  grads: readonly MakerGrad[];
  inkIsDark: boolean;
  activeSnap: { x: boolean; y: boolean };
  isCurrent: () => boolean;
}

export interface RenderMakerCanvasResult {
  geom: MakerDrawGeom;
  textBox: MakerTextBox | null;
  aborted?: boolean;
}

const GRADE_SPEC: Record<MakerGrade, { filter: string; tint?: string }> = {
  none: { filter: '' },
  noir: { filter: 'grayscale(1) contrast(1.08) brightness(0.98)' },
  warm: { filter: 'sepia(0.18) saturate(1.12) contrast(1.03)', tint: 'rgba(255,196,132,0.08)' },
  cool: { filter: 'saturate(0.92) contrast(1.05) hue-rotate(-6deg)', tint: 'rgba(92,148,216,0.10)' },
  moody: { filter: 'saturate(0.84) contrast(1.14) brightness(0.92)', tint: 'rgba(12,18,28,0.15)' },
  matte: { filter: 'contrast(0.91) brightness(1.05) saturate(0.86)', tint: 'rgba(242,235,224,0.08)' },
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

const lighten = (hex: string, k: number) => {
  const n = parseInt(hex.replace('#', ''), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k)));
  return `#${ch.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
};

const gradStops = (grads: readonly MakerGrad[], id: string, remix: string): string[] => {
  if (id === 'remix' && remix) return [lighten(remix, 0.35), remix, lighten(remix, -0.6)];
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

export function releaseMakerGrain(): void {
  if (!grain) return;
  releaseCanvas(grain);
  grain = null;
}

const paintColor = (ctx: CanvasRenderingContext2D, W: number, H: number, s: MakerDesignState, grads: readonly MakerGrad[]) => {
  if (s.bg === 'black' || s.bg === 'paper') {
    ctx.fillStyle = s.bg === 'black' ? '#000' : '#f2eee6';
    ctx.fillRect(0, 0, W, H);
    return;
  }
  if (s.bg === 'custom') {
    if (s.gtype === 'radial') {
      const g = ctx.createRadialGradient(W * 0.5, H * 0.42, 0, W * 0.5, H * 0.48, Math.max(W, H) * 0.78);
      g.addColorStop(0, s.c1);
      g.addColorStop(1, s.c2);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    } else {
      const rad = ((s.ang - 90) * Math.PI) / 180;
      const cx = W / 2;
      const cy = H / 2;
      const len = (Math.abs(W * Math.cos(rad)) + Math.abs(H * Math.sin(rad))) / 2;
      const g = ctx.createLinearGradient(
        cx - Math.cos(rad) * len,
        cy - Math.sin(rad) * len,
        cx + Math.cos(rad) * len,
        cy + Math.sin(rad) * len,
      );
      g.addColorStop(0, s.c1);
      g.addColorStop(1, s.c2);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
  } else {
    const stops = gradStops(grads, s.bg, s.remix);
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

const buildFilter = (gradeFilter: string, blurPx: number, s: MakerDesignState) =>
  [
    gradeFilter,
    s.contrast !== 100 ? `contrast(${(s.contrast / 100).toFixed(2)})` : '',
    s.sat !== 100 ? `saturate(${(s.sat / 100).toFixed(2)})` : '',
    blurPx > 0 ? `blur(${blurPx.toFixed(1)}px)` : '',
  ]
    .filter(Boolean)
    .join(' ');

export async function renderMakerCanvas(input: RenderMakerCanvasInput): Promise<RenderMakerCanvasResult> {
  const { canvas: c, W, H, full, isPreviewCanvas, state: s, photo, bgColor, grads, inkIsDark, activeSnap, isCurrent } = input;
  const ctx = c.getContext('2d', input.layer ? { willReadFrequently: true } : undefined)!;
  const text0 = s.text.trim();
  const author = s.author.trim();
  const grade = GRADE_SPEC[s.grade] || GRADE_SPEC.none;
  const portrait = H >= W;
  const unit = Math.min(W, H) / 100;

  c.width = W;
  c.height = H;
  let drawPhoto: ((cx: CanvasRenderingContext2D, blurPx: number) => void) | null = null;
  let geom: MakerDrawGeom = { W, H, ex: 0, ey: 0 };

  if (photo) {
    const zoomK = Math.max(1, Math.min(2, s.zoom / 100));
    const k = Math.max(W / photo.naturalWidth, H / photo.naturalHeight) * zoomK;
    const dw = photo.naturalWidth * k;
    const dh = photo.naturalHeight * k;
    const ex = dw - W;
    const ey = dh - H;
    const x = (-ex * (s.ox + 1)) / 2;
    const y = (-ey * (s.oy + 1)) / 2;
    geom = { W, H, ex, ey };
    drawPhoto = (cx, blurPx) => {
      const o = blurPx * 2;
      paintWithFilter(cx, buildFilter(grade.filter, blurPx, s), W, H, (p) =>
        p.drawImage(photo, x - o, y - o, dw + o * 2, dh + o * 2),
      );
      if (grade.tint) {
        cx.fillStyle = grade.tint;
        cx.fillRect(0, 0, W, H);
      }
    };
    ctx.fillStyle = bgColor || '#111';
    ctx.fillRect(0, 0, W, H);
    drawPhoto(ctx, (s.blur / 1000) * Math.max(W, H));
    if (s.dim) {
      ctx.fillStyle = `rgba(0,0,0,${s.dim / 100})`;
      ctx.fillRect(0, 0, W, H);
    }
  } else {
    const f = s.bg !== 'black' ? buildFilter(grade.filter, 0, s) : '';
    paintWithFilter(ctx, f, W, H, (p) => paintColor(p, W, H, s, grads));
    if (grade.tint && s.bg !== 'black') {
      ctx.fillStyle = grade.tint;
      ctx.fillRect(0, 0, W, H);
    }
    if (s.dim && s.bg !== 'paper' && s.bg !== 'black') {
      ctx.fillStyle = `rgba(0,0,0,${s.dim / 160})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  paintVignette(ctx, W, H, s.vig);
  paintFilmGrain(ctx, W, H, s.grain);

  if(input.layer) return {geom,textBox:input.layer(ctx,s)};
  if (!text0) {
    return { geom, textBox: null };
  }

  const F = FONTS[s.font] || FONTS.serif;
  const text = F.caps ? text0.toUpperCase() : text0;
  const fontSample = `${text}${author ? ` ${author.toUpperCase()}` : ''} A`;
  await Promise.all([
    document.fonts.load(`400 ${Math.round(unit * 8)}px "Instrument Serif"`, fontSample),
    document.fonts.load(`600 ${Math.round(unit * 6)}px "Inter Variable"`, fontSample),
  ]).catch(() => {});
  if (!full && !isCurrent()) return { geom, textBox: null, aborted: true };
  const scaleK = Math.max(0.6, Math.min(1.6, s.fsize / 100));
  const dual = W / H >= 3;
  const widthFrac = Math.max(0.4, Math.min(0.92, s.twidth / 100));
  const baseMaxW = portrait ? W * widthFrac : dual ? W * Math.min(0.42, widthFrac * 0.5) : W * Math.min(0.84, widthFrac * 0.86);
  const maxW = baseMaxW * (s.font === 'card' || s.tback === 'pill' ? 0.88 : 1);

  let size = unit * (portrait ? 11 : 8.5) * F.k * scaleK;
  const fontStr = (px: number) => `${F.style ? `${F.style} ` : ''}${F.weight} ${px}px ${F.family}`;
  let fitted = wrap(ctx, text, maxW, 0);
  const hasGlassBox = s.font === 'card' || s.tback === 'pill';
  const padYK = hasGlassBox ? (s.font === 'card' ? 0.72 : 0.5) : 0;
  const marginY = H * 0.075;
  // Shrinking can never get below the number of lines the user typed, so from 8 typed lines up
  // the text is fitted to the height of the picture instead of to the 7-line limit.
  const typedLines = text.split('\n').filter((l) => l.trim()).length;
  const fitsHeight = (lines: number, px: number) =>
    (lines + (author ? 0.95 : 0)) * px * F.lh + px * padYK * 2 <= H - marginY * 2;
  const authorLabel = author ? `— ${author.toUpperCase()}` : '';
  const authorFont = (px: number) => `500 ${px}px "Inter Variable", system-ui, sans-serif`;
  const layoutAuthor = (px: number) => {
    if (!author) return { authorSize: 0, authorSp: 0, authorW: 0 };
    let authorSize = Math.max(unit * (portrait ? 2.4 : 1.6), px * 0.25);
    let authorSp = 0;
    let authorW = 0;
    for (let i = 0; i < 20; i++) {
      ctx.font = authorFont(authorSize);
      authorSp = authorSize * 0.16;
      authorW = ctx.measureText(authorLabel).width + authorSp * Math.max(0, authorLabel.length - 1);
      if (authorW <= maxW) break;
      authorSize *= 0.92;
    }
    return { authorSize, authorSp, authorW };
  };
  const padXK = hasGlassBox ? (s.font === 'card' ? 0.92 : 0.72) : 0;
  // Width of the whole block, and how much height it needs when it stands in the middle of the picture.
  // Accents above the first line and the author's name can reach past the block, so the letters are measured too.
  const extent = (px: number) => {
    const { lines, width } = fitted;
    const h = (lines.length + (author ? 0.95 : 0)) * px * F.lh;
    ctx.font = fontStr(px);
    const textW = Math.max(...lines.map(width));
    const above = ctx.measureText(lines[0]).actualBoundingBoxAscent - px * 0.82;
    let lastBase = px * 0.82 + (lines.length - 1) * px * F.lh;
    let below = ctx.measureText(lines[lines.length - 1]).actualBoundingBoxDescent;
    const { authorSize, authorW } = layoutAuthor(px);
    if (author) {
      ctx.font = authorFont(authorSize);
      lastBase += px * F.lh * 1.3;
      below = ctx.measureText(authorLabel).actualBoundingBoxDescent;
    }
    return {
      w: Math.max(textW, authorW) + px * padXK * 2,
      h: h + 2 * Math.max(px * padYK, above, lastBase + below - h),
    };
  };
  // A layout that stays inside the picture is kept as it is. One that would be cut off is shrunk further,
  // until it also leaves a margin.
  let cutOff = false;
  for (let i = 0; i < 120; i++) {
    ctx.font = fontStr(size);
    const sp = F.track ? size * F.track : 0;
    fitted = wrap(ctx, text, maxW, sp);
    const fits = typedLines > 7 ? fitsHeight(fitted.lines.length, size) : fitted.lines.length <= 7;
    // A very long word may never fit the chosen block width; after 40 steps only the picture is the limit.
    if (i >= 40 || (fits && fitted.lines.every((l) => fitted.width(l) <= maxW))) {
      const { w, h } = extent(size);
      if (cutOff ? w <= W * 0.97 && h <= H - marginY * 2 : w <= W * 0.995 && h <= H * 0.995) break;
      cutOff = true;
    }
    size *= 0.93;
  }

  const spacing = F.track ? size * F.track : 0;
  const lineH = size * F.lh;
  const authorH = author ? lineH * 0.95 : 0;
  const blockH = fitted.lines.length * lineH + authorH;

  const { authorSize, authorSp, authorW } = layoutAuthor(size);
  ctx.font = fontStr(size);

  const blockW = Math.max(...fitted.lines.map((l) => fitted.width(l)), authorW, unit * 8);
  const padX = size * padXK;
  const padY = size * padYK;
  const totalW = blockW + padX * 2;
  const totalH = blockH + padY * 2;

  const marginX = W * 0.065;
  const desiredCx = dual && Math.abs(s.tx - 0.5) < 0.005 ? W * 0.25 : s.tx * W;
  const desiredCy = s.ty * H;
  const minCx = Math.min(W / 2, marginX + totalW / 2);
  const maxCx = Math.max(W / 2, W - marginX - totalW / 2);
  const minCy = Math.min(H / 2, marginY + totalH / 2);
  const maxCy = Math.max(H / 2, H - marginY - totalH / 2);
  const boxCx = Math.max(minCx, Math.min(maxCx, desiredCx));
  const boxCy = Math.max(minCy, Math.min(maxCy, desiredCy));
  const top = boxCy - blockH / 2;
  const boxLeft = boxCx - blockW / 2;
  const boxRight = boxCx + blockW / 2;

  const hitPad = Math.max(18, unit * 3);
  const textBox: MakerTextBox = {
    x: boxLeft - padX - hitPad,
    y: top - padY - hitPad,
    w: totalW + hitPad * 2,
    h: totalH + hitPad * 2,
    cx: boxCx,
    cy: boxCy,
  };

  const ink = s.ink;
  const textAlpha = Math.max(0.3, Math.min(1, s.topacity / 100));

  if (hasGlassBox) {
    const bx = boxLeft - padX;
    const by = top - padY;
    const bw = totalW;
    const bh = totalH;
    const r = s.font === 'card' ? Math.min(size * 0.85, bh / 2) : Math.min(size * 0.65, bh / 2);

    ctx.save();
    ctx.globalAlpha = textAlpha;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, r);
    ctx.clip();
    if (drawPhoto) drawPhoto(ctx, Math.max(W, H) * 0.015);
    ctx.fillStyle = inkIsDark
      ? s.font === 'card'
        ? 'rgba(255,255,255,0.68)'
        : 'rgba(255,255,255,0.52)'
      : s.font === 'card'
        ? 'rgba(14,16,22,0.46)'
        : 'rgba(14,16,22,0.34)';
    ctx.fillRect(bx, by, bw, bh);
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

  const anchorX = s.align === 'left' ? boxLeft : s.align === 'right' ? boxRight : boxCx;
  ctx.save();
  ctx.globalAlpha = textAlpha;
  ctx.fillStyle = ink;
  ctx.textBaseline = 'alphabetic';
  if (!inkIsDark && !hasGlassBox && s.tback === 'shadow' && (photo || s.bg !== 'black')) {
    ctx.shadowColor = 'rgba(0,0,0,0.44)';
    ctx.shadowBlur = size * 0.28;
    ctx.shadowOffsetY = size * 0.04;
  }
  ctx.font = fontStr(size);
  let y = top + size * 0.82;
  for (const line of fitted.lines) {
    drawAlignedSpaced(ctx, line, anchorX, y, spacing, fitted.width(line), s.align);
    y += lineH;
  }
  if (author) {
    ctx.font = authorFont(authorSize);
    ctx.globalAlpha = textAlpha * 0.78;
    drawAlignedSpaced(ctx, authorLabel, anchorX, y + lineH * 0.3, authorSp, authorW, s.align);
  }
  ctx.restore();

  if (!full && isPreviewCanvas && (activeSnap.x || activeSnap.y)) {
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

  return { geom, textBox };
}
