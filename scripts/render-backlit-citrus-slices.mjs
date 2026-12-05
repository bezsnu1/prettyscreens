#!/usr/bin/env node
// Code-rendered 4K wallpaper: macro of thin citrus slices lit from behind on black.
// Technique: each slice is shaded per pixel in polar coordinates — irregular rind with oil glands, glowing
// pith ring, curved segment membranes and a pith star at the core; juice vesicles are a radially stretched
// Voronoi (F1/F2) per segment with per-cell tint, translucency falloff, dark cell walls and wet glints.
// Slices are rendered as separate premultiplied layers, depth-of-field blurred and composited back to
// front; a bloom pass and light spill add the glow; juice drops catch specular highlights.
// Usage: node scripts/render-backlit-citrus-slices.mjs <out.png> [scale]
import sharp from 'sharp';

const S = Number(process.argv[3] || 1);
const W = Math.round(3840 * S), H = Math.round(2160 * S), N = W * H;
const out = process.argv[2] || 'citrus.png';
let seed = 4242;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const rr = (a, b) => a + (b - a) * rnd();
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (a, b, c = 0) => { let h = (a * 374761393 + b * 668265263 + c * 2246822519) >>> 0; h = ((h ^ (h >>> 13)) * 1274126177) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vnoise = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi; const s = t => t * t * (3 - 2 * t); const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1); return lerp(lerp(a, b, s(fx)), lerp(c, d, s(fx)), s(fy)); };
const TAU = Math.PI * 2;

function boxBlur(src, r) {
  if (r < 1) return src;
  const tmp = new Float32Array(N), dst = new Float32Array(src);
  const pass = (a, b, horiz) => {
    const len = horiz ? W : H, lines = horiz ? H : W, step = horiz ? 1 : W, ls = horiz ? W : 1, inv = 1 / (2 * r + 1);
    for (let l = 0; l < lines; l++) {
      const base = l * ls; let acc = 0;
      for (let k = -r; k <= r; k++) acc += a[base + clamp(k, 0, len - 1) * step];
      for (let i = 0; i < len; i++) { b[base + i * step] = acc * inv; acc += a[base + Math.min(len - 1, i + r + 1) * step] - a[base + Math.max(0, i - r) * step]; }
    }
  };
  for (let p = 0; p < 3; p++) { pass(dst, tmp, true); pass(tmp, dst, false); }
  return dst;
}

const FRUIT = {
  orange: { juice: [255, 138, 18], deep: [196, 52, 0], mem: [255, 222, 160], pith: [255, 236, 196], peel: [214, 92, 6], seg: 11 },
  lime: { juice: [178, 232, 52], deep: [72, 150, 10], mem: [232, 252, 186], pith: [238, 250, 210], peel: [52, 112, 14], seg: 10 },
  blood: { juice: [236, 40, 58], deep: [120, 8, 30], mem: [255, 186, 170], pith: [255, 222, 206], peel: [190, 70, 30], seg: 12 },
};

// back to front: blurred blood orange low-left of centre, blurred lime top right, sharp orange hero
const slices = [
  { f: 'blood', x: 1640, y: 1960, R: 560, rot: 0.4, blur: 14, light: 0.72 },
  { f: 'lime', x: 3560, y: 330, R: 430, rot: 1.1, blur: 9, light: 0.85 },
  { f: 'orange', x: 2560, y: 1060, R: 700, rot: 0.15, blur: 0, light: 1.0 },
].map(s => ({ tA: rr(0, 3), tilt: rr(0.86, 0.93), ...s, x: s.x * S, y: s.y * S, R: s.R * S, fr: FRUIT[s.f], id: Math.floor(rnd() * 1e6) }));

for (const s of slices) {
  const n = s.fr.seg; s.bounds = [];
  let a = s.rot; for (let k = 0; k < n; k++) { s.bounds.push(a); a += TAU / n * rr(0.82, 1.18); }
  const sc = TAU / (a - s.rot); s.bounds = s.bounds.map(b => s.rot + (b - s.rot) * sc);
}

// Voronoi F1/F2 + cell id in stretched space
function voro(x, y, salt) {
  const xi = Math.floor(x), yi = Math.floor(y); let f1 = 9, f2 = 9, id = 0, ox = 0, oy = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = xi + i, cy = yi + j, px = cx + 0.15 + 0.7 * hash(cx, cy, salt), py = cy + 0.15 + 0.7 * hash(cy, cx, salt + 7);
    const d = (px - x) ** 2 + (py - y) ** 2;
    if (d < f1) { f2 = f1; f1 = d; id = hash(cx, cy, salt + 3); ox = x - px; oy = y - py; } else if (d < f2) f2 = d;
  }
  return [Math.sqrt(f1), Math.sqrt(f2), id, ox, oy];
}

function shade(s, x, y) {
  const ex = x - s.x, ey = y - s.y, ca = Math.cos(s.tA), sa = Math.sin(s.tA);
  const dx = ex * ca + ey * sa, dy = (-ex * sa + ey * ca) / s.tilt, dist = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
  const Rr = s.R * (1 + 0.012 * (vnoise(Math.cos(ang) * 2.2 + 10, Math.sin(ang) * 2.2 + s.id % 97) - 0.5) + 0.006 * Math.sin(ang * 2 + s.id));
  const r = dist / Rr;
  const alpha = clamp((1 - r) * Rr / 1.2 + 0.5);
  if (alpha <= 0) return null;
  const F = s.fr, px = dist;
  let col;
  if (r > 0.935) { // rind: opaque-ish, darker, oil glands catching light
    const t = (r - 0.935) / 0.065;
    const gl = voro(x / (9 * S), y / (9 * S), s.id)[0];
    const gland = Math.exp(-gl * gl * 9) * 0.5;
    const outer = sstep(0.55, 1, t);
    col = F.peel.map(v => v * (0.55 + 0.35 * (1 - outer) + gland * (1 - outer)) * (0.85 + 0.3 * vnoise(x / (4 * S), y / (4 * S))));
    // thin bright albedo line between rind and pith
    const inner = Math.exp(-((t / 0.12) ** 2));
    col = col.map((v, k) => lerp(v, F.pith[k] * 0.9, inner * 0.7));
  } else if (r > 0.875) { // pith ring: soft translucent white with fibrous noise
    const t = (r - 0.875) / 0.06;
    const fib = 0.85 + 0.25 * vnoise(ang * 260, t * 4) + 0.1 * vnoise(ang * 40, 3);
    col = F.pith.map((v, k) => lerp(v, F.juice[k], 0.18 + 0.2 * t) * fib * 0.95);
  } else {
    // segment lookup with gently curved membranes (fruit is not a perfect wheel)
    const cang = ang + 0.05 * Math.sin(r * 4.0 + s.id) * r;
    let a = ((cang - s.rot) % TAU + TAU) % TAU + s.rot, k = 0;
    const b = s.bounds, n = b.length;
    while (k < n - 1 && a >= b[k + 1]) k++;
    const a0 = b[k], a1 = k < n - 1 ? b[k + 1] : s.rot + TAU;
    const dA = Math.min(a - a0, a1 - a);
    const memDist = Math.sin(Math.max(0, dA)) * px;
    const memW = (3 + 13 * r * r) * S * (0.8 + 0.4 * vnoise(r * 12, k * 3.1));
    const mem = (1 - sstep(memW * 0.3, memW * 0.5 + 3.5 * S, memDist)) * (0.75 + 0.25 * vnoise(r * 30, k));
    const core = 1 - sstep(0.06, 0.12 + 0.03 * Math.cos(cang * n), r);
    // vesicles: long along the radius, narrow across, per segment salt
    const along = px / (118 * S) + 0.35 * vnoise(a * 9, r * 5), across = (a - (a0 + a1) / 2) * px / (34 * S) + 0.3 * vnoise(r * 14, k);
    const [f1, f2, cid, ox, oy] = voro(along + k * 17.3, across, s.id + k * 31);
    const wall = 1 - sstep(0.0, 0.09, f2 - f1);
    const glow = Math.exp(-f1 * f1 * 3.2) * (0.75 + 0.45 * vnoise(x / (140 * S), y / (140 * S)));
    const mid = 1 - Math.abs(a - (a0 + a1) / 2) / ((a1 - a0) / 2);
    const trans = (0.72 + 0.3 * (1 - r) + 0.18 * mid) * (0.82 + 0.3 * cid);
    let j = F.juice.map((v, c) => lerp(F.deep[c], v, clamp(0.25 + 0.85 * glow)) * trans);
    j = j.map((v, c) => lerp(v, lerp(F.deep[c] * 0.5, F.mem[c] * 0.8, 0.35), wall * 0.6));
    // wet glints on some vesicle tops (front fill light from upper left)
    const g = cid > 0.4 ? Math.exp(-(((ox + 0.16) ** 2) * 9 + ((oy + 0.1) ** 2)) / 0.012) * (cid - 0.4) * 1.4 : 0;
    j = j.map(v => v + 255 * g * 0.55);
    // radial fibres near the membranes, a bit of juice-darkening at the membrane foot
    const foot = Math.exp(-(((memDist - memW) / (6 * S)) ** 2)) * 0.25;
    j = j.map(v => v * (1 - foot));
    col = j.map((v, c) => lerp(v, F.mem[c] * (0.9 + 0.1 * vnoise(r * 90, k)), mem));
    const cfib = 0.8 + 0.3 * vnoise(cang * 30, r * 40);
    col = col.map((v, c) => lerp(v, lerp(F.pith[c], F.juice[c], 0.35) * cfib, core * 0.88));
  }
  const L = s.light;
  return [col[0] * L, col[1] * L, col[2] * L, alpha];
}

// ---- background: black with warm light spill around the hero slice and a cool hint far left
const O = [new Float32Array(N), new Float32Array(N), new Float32Array(N)];
const hero = slices[2];
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x, d = Math.hypot(x - hero.x, y - hero.y) / hero.R;
  const sp = Math.exp(-((Math.max(0, d - 0.9)) ** 2) / 0.35) * 0.5;
  O[0][i] = 4 + 46 * sp; O[1][i] = 4 + 18 * sp; O[2][i] = 6 + 4 * sp;
}
// ---- slices as premultiplied layers, blurred by depth, composited
for (const s of slices) {
  const Lr = new Float32Array(N), Lg = new Float32Array(N), Lb = new Float32Array(N), La = new Float32Array(N);
  const pad = 4;
  for (let y = Math.max(0, Math.floor(s.y - s.R * 1.03 - pad)); y <= Math.min(H - 1, s.y + s.R * 1.03 + pad); y++)
    for (let x = Math.max(0, Math.floor(s.x - s.R * 1.03 - pad)); x <= Math.min(W - 1, s.x + s.R * 1.03 + pad); x++) {
      const c = shade(s, x, y); if (!c) continue;
      const i = y * W + x; Lr[i] = c[0] * c[3]; Lg[i] = c[1] * c[3]; Lb[i] = c[2] * c[3]; La[i] = c[3];
    }
  const br = Math.round(s.blur * S);
  const L = [Lr, Lg, Lb].map(ch => boxBlur(ch, br)), A = boxBlur(La, br);
  for (let i = 0; i < N; i++) { const a = A[i]; if (a <= 0) continue; for (let c = 0; c < 3; c++) O[c][i] = O[c][i] * (1 - a) + L[c][i]; }
}
// ---- juice drops on the black: tiny lenses that only show as rim + glint
for (let n = 0; n < 46; n++) {
  const x = rr(0.3, 1) * W, y = rr(0.05, 0.98) * H, r = rr(4, 16) * S;
  if (slices.some(s => Math.hypot(x - s.x, y - s.y) < s.R * 1.05)) continue;
  for (let yy = Math.max(0, Math.floor(y - r - 2)); yy <= Math.min(H - 1, y + r + 2); yy++) for (let xx = Math.max(0, Math.floor(x - r - 2)); xx <= Math.min(W - 1, x + r + 2); xx++) {
    const dx = (xx - x) / r, dy = (yy - y) / r, q = Math.hypot(dx, dy); if (q > 1.05) continue;
    const i = yy * W + xx;
    const rim = Math.exp(-(((q - 0.9) / 0.08) ** 2)) * 0.5 * sstep(-0.2, 0.8, dx * 0.5 + dy);
    const spec = Math.exp(-(((dx + 0.35) ** 2 + (dy + 0.4) ** 2) / 0.02));
    const warm = [255, 150, 60];
    for (let c = 0; c < 3; c++) O[c][i] += warm[c] * rim * 0.6 + 255 * spec * 0.9;
  }
}
// ---- bloom from bright areas
const B = O.map(ch => { const t = new Float32Array(N); for (let i = 0; i < N; i++) t[i] = Math.max(0, ch[i] - 205); return boxBlur(t, Math.round(26 * S)); });
for (let c = 0; c < 3; c++) for (let i = 0; i < N; i++) O[c][i] += B[c][i] * 0.9;

const img = Buffer.alloc(N * 3);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x, vx = x / W - 0.6, vy = y / H - 0.5, vig = 1 - 0.3 * (vx * vx + vy * vy * 1.6);
  for (let c = 0; c < 3; c++) {
    let v = O[c][i] / 255 * vig;
    v = v / (1 + v * 0.3) * 1.3;
    img[i * 3 + c] = clamp(Math.round(clamp(v) * 255 + (rnd() + rnd() - 1) * 2.4), 0, 255);
  }
}
await sharp(img, { raw: { width: W, height: H, channels: 3 } }).png().toFile(out);
console.log('wrote', out, W, H);
