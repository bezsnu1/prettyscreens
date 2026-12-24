// Safari has no CanvasRenderingContext2D.filter: setting it does nothing, so blur and color grades
// showed up in the CSS preview but were missing from the saved picture. Where the property is
// missing, this file does the same work on the pixels.

type ColorOp = { type: 'matrix'; m: number[] } | { type: 'linear'; slope: number; offset: number };
export type FilterPlan = { ops: ColorOp[]; blur: number };

const LR = 0.2126;
const LG = 0.7152;
const LB = 0.0722;
const saturateMatrix = (s: number) => [
  LR + (1 - LR) * s, LG - LG * s, LB - LB * s,
  LR - LR * s, LG + (1 - LG) * s, LB - LB * s,
  LR - LR * s, LG - LG * s, LB + (1 - LB) * s,
];

const sepiaMatrix = (amount: number) => {
  const k = 1 - Math.min(1, amount);
  return [
    0.393 + 0.607 * k, 0.769 - 0.769 * k, 0.189 - 0.189 * k,
    0.349 - 0.349 * k, 0.686 + 0.314 * k, 0.168 - 0.168 * k,
    0.272 - 0.272 * k, 0.534 - 0.534 * k, 0.131 + 0.869 * k,
  ];
};

const hueRotateMatrix = (deg: number) => {
  const c = Math.cos((deg * Math.PI) / 180);
  const s = Math.sin((deg * Math.PI) / 180);
  return [
    0.213 + c * 0.787 - s * 0.213, 0.715 - c * 0.715 - s * 0.715, 0.072 - c * 0.072 + s * 0.928,
    0.213 - c * 0.213 + s * 0.143, 0.715 + c * 0.285 + s * 0.14, 0.072 - c * 0.072 - s * 0.283,
    0.213 - c * 0.213 - s * 0.787, 0.715 - c * 0.715 + s * 0.715, 0.072 + c * 0.928 + s * 0.072,
  ];
};

/** Reads the CSS filter strings the site uses. Unknown functions are ignored. */
export function parseCanvasFilter(filter: string): FilterPlan {
  const plan: FilterPlan = { ops: [], blur: 0 };
  for (const [, name, raw] of filter.matchAll(/([a-z-]+)\(\s*(-?[\d.]+)(?:px|deg)?\s*\)/g)) {
    const v = Number(raw);
    if (!Number.isFinite(v)) continue;
    if (name === 'blur') plan.blur = Math.max(0, v);
    else if (name === 'brightness') plan.ops.push({ type: 'linear', slope: v, offset: 0 });
    else if (name === 'contrast') plan.ops.push({ type: 'linear', slope: v, offset: 127.5 * (1 - v) });
    else if (name === 'saturate') plan.ops.push({ type: 'matrix', m: saturateMatrix(v) });
    else if (name === 'grayscale') plan.ops.push({ type: 'matrix', m: saturateMatrix(1 - Math.min(1, v)) });
    else if (name === 'sepia') plan.ops.push({ type: 'matrix', m: sepiaMatrix(v) });
    else if (name === 'hue-rotate') plan.ops.push({ type: 'matrix', m: hueRotateMatrix(v) });
  }
  return plan;
}

const clamp255 = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v);

export function applyColorOps(px: Uint8ClampedArray, ops: ColorOp[]): void {
  if (!ops.length) return;
  for (let i = 0; i < px.length; i += 4) {
    let r = px[i];
    let g = px[i + 1];
    let b = px[i + 2];
    for (const op of ops) {
      if (op.type === 'linear') {
        r = clamp255(r * op.slope + op.offset);
        g = clamp255(g * op.slope + op.offset);
        b = clamp255(b * op.slope + op.offset);
      } else {
        const m = op.m;
        const nr = clamp255(r * m[0] + g * m[1] + b * m[2]);
        const ng = clamp255(r * m[3] + g * m[4] + b * m[5]);
        b = clamp255(r * m[6] + g * m[7] + b * m[8]);
        r = nr;
        g = ng;
      }
    }
    px[i] = r;
    px[i + 1] = g;
    px[i + 2] = b;
  }
}

function boxPass(src: Uint8ClampedArray, dst: Uint8ClampedArray, lines: number, len: number, lineStep: number, step: number, r: number) {
  const width = r * 2 + 1;
  for (let line = 0; line < lines; line++) {
    for (let ch = 0; ch < 4; ch++) {
      const base = line * lineStep + ch;
      const last = base + (len - 1) * step;
      let sum = 0;
      for (let k = -r; k <= r; k++) sum += src[k <= 0 ? base : Math.min(last, base + k * step)];
      for (let i = 0; i < len; i++) {
        dst[base + i * step] = sum / width;
        const add = i + r + 1 < len ? base + (i + r + 1) * step : last;
        const drop = i - r > 0 ? base + (i - r) * step : base;
        sum += src[add] - src[drop];
      }
    }
  }
}

/** Three box blurs, close to a Gaussian with the given standard deviation. Edges repeat the last pixel. */
export function gaussianBlur(px: Uint8ClampedArray, w: number, h: number, sigma: number): void {
  if (sigma <= 0 || w < 1 || h < 1) return;
  let low = Math.floor(Math.sqrt(4 * sigma * sigma + 1));
  if (low % 2 === 0) low--;
  const lowCount = Math.round((12 * sigma * sigma - 3 * low * low - 12 * low - 9) / (-4 * low - 4));
  const tmp = new Uint8ClampedArray(px.length);
  for (let pass = 0; pass < 3; pass++) {
    const r = ((pass < lowCount ? low : low + 2) - 1) / 2;
    if (r < 1) continue;
    boxPass(px, tmp, h, w, w * 4, 4, r);
    boxPass(tmp, px, w, h, 4, w * 4, r);
  }
}

const hasNativeFilter = () => 'filter' in CanvasRenderingContext2D.prototype;

/**
 * Runs `paint` on the context with a CSS filter applied. `paint` must cover the W×H area
 * and draw in output coordinates.
 */
export function paintWithFilter(
  ctx: CanvasRenderingContext2D,
  filter: string,
  W: number,
  H: number,
  paint: (cx: CanvasRenderingContext2D) => void,
): void {
  if (!filter || hasNativeFilter()) {
    if (filter) ctx.filter = filter;
    paint(ctx);
    if (filter) ctx.filter = 'none';
    return;
  }

  const { ops, blur } = parseCanvasFilter(filter);
  // A blurred picture holds little detail, so it is worked out small and scaled back up.
  const shrink = Math.max(1, blur / 2.5);
  const sw = Math.max(1, Math.round(W / shrink));
  const sh = Math.max(1, Math.round(H / shrink));
  // Color alone keeps full size, in strips, so a 4K export does not need a second 4K canvas on a phone.
  const strip = blur > 0 ? sh : Math.min(sh, 512);
  const off = document.createElement('canvas');
  off.width = sw;
  off.height = strip;
  const ox = off.getContext('2d', { willReadFrequently: true });
  if (!ox) {
    paint(ctx);
    return;
  }
  for (let y = 0; y < sh; y += strip) {
    const rows = Math.min(strip, sh - y);
    ox.setTransform(sw / W, 0, 0, sh / H, 0, -y);
    ox.imageSmoothingQuality = 'high';
    paint(ox);
    const data = ox.getImageData(0, 0, sw, rows);
    applyColorOps(data.data, ops);
    if (blur > 0) gaussianBlur(data.data, sw, rows, blur / shrink);
    ox.putImageData(data, 0, 0);
    ctx.drawImage(off, 0, 0, sw, rows, 0, (y * H) / sh, W, (rows * H) / sh);
  }
  off.width = off.height = 0;
}
