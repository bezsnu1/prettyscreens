#!/usr/bin/env node
// Code-rendered phone wallpaper: koi pond seen from above, three koi under rippled water, lily pads and a pink lotus.
// Technique: ring-wave height field (analytic slopes) + fBm micro ripples drive (1) refraction of a pebble bed with
// divergence caustics and of a separately rasterised koi layer (spine splat -> per-pixel body coords, cylinder shading,
// procedural patch patterns, forked translucent tail, pectoral fins), (2) sun glints from the reflected ray and a sky
// reflection; pads and the layered-petal lotus sit on the surface with blurred offset shadows on the water below.
// Usage: node scripts/render-koi-pond-lotus-ripples.mjs <out.png> [scale]
import sharp from 'sharp';

const S = Number(process.argv[3] || 1);
const W = Math.round(1440 * S), H = Math.round(3120 * S), N = W * H;
const out = process.argv[2] || 'koi-pond.png';
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (a, b, c = 0) => { let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 2246822519)) >>> 0; h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vnoise = (x, y, c = 0) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi; const s = (t) => t * t * (3 - 2 * t); const a = hash(xi, yi, c), b = hash(xi + 1, yi, c), d = hash(xi, yi + 1, c), e = hash(xi + 1, yi + 1, c); return lerp(lerp(a, b, s(fx)), lerp(d, e, s(fx)), s(fy)); };
const fbm = (x, y, o = 4, c = 0) => { let v = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < o; i++) { v += a * vnoise(x * f, y * f, c + i * 7); n += a; f *= 2.03; a *= 0.5; } return v / n; };
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

// ---------- water surface: ring waves + micro ripples (design units = 1440 px wide) ----------
const rings = [
  { x: 640, y: 1330, r: 300, k: 0.115, wp: 150, a: 0.17 },
  { x: 860, y: 1980, r: 150, k: 0.15, wp: 90, a: 0.2 },
  { x: 300, y: 2520, r: 380, k: 0.1, wp: 170, a: 0.14 },
  { x: 1120, y: 2780, r: 120, k: 0.16, wp: 80, a: 0.15 },
  { x: 1050, y: 700, r: 260, k: 0.09, wp: 130, a: 0.08 },
];
const sx = new Float32Array(N), sy = new Float32Array(N);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const X = x / S, Y = y / S; let gx = 0, gy = 0;
  for (const g of rings) {
    const dx = X - g.x, dy = Y - g.y, d = Math.hypot(dx, dy) + 1e-3, t = d - g.r;
    if (Math.abs(t) > g.wp * 2.2) continue;
    const e = Math.exp(-((t / g.wp) ** 2)), f = (g.k * Math.cos(g.k * t) - 2 * t / (g.wp * g.wp) * Math.sin(g.k * t)) * e;
    const fall = g.a / (1 + g.r * 0.004);
    gx += f * fall * dx / d * 5.5; gy += f * fall * dy / d * 5.5;
  }
  const mx = X * 0.016, my = Y * 0.016, calm = 0.55 + 0.45 * sstep(900, 1700, Y);
  const n0 = fbm(mx, my, 3, 3), nx = fbm(mx + 0.07, my, 3, 3), ny = fbm(mx, my + 0.07, 3, 3);
  gx += (nx - n0) * 0.5 * calm * 1.15; gy += (ny - n0) * 0.5 * calm * 1.15;
  const m2 = hash(0, 0) + 0; // keep deterministic reference
  const i = y * W + x; sx[i] = gx + m2 * 0; sy[i] = gy;
}
// refraction offsets (real px) and caustic strength from their divergence
const DEPTH = 120 * S;
const ox = new Float32Array(N), oy = new Float32Array(N);
for (let i = 0; i < N; i++) { ox[i] = sx[i] * DEPTH; oy[i] = sy[i] * DEPTH; }
const caus = new Float32Array(N);
{ const r = Math.max(2, Math.round(5 * S));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const xa = Math.max(0, x - r), xb = Math.min(W - 1, x + r), ya = Math.max(0, y - r), yb = Math.min(H - 1, y + r);
    const div = ((sx[y * W + xb] - sx[y * W + xa]) + (sy[yb * W + x] - sy[ya * W + x])) / (2 * r) * S; // per design px
    caus[y * W + x] = div;
  } }

// ---------- koi layer ----------
const koi = new Float32Array(N * 4); // premultiplied rgb + alpha
const over = (L, i, c, a) => { const k = 1 - a; L[i * 4] = c[0] * a + L[i * 4] * k; L[i * 4 + 1] = c[1] * a + L[i * 4 + 1] * k; L[i * 4 + 2] = c[2] * a + L[i * 4 + 2] * k; L[i * 4 + 3] = a + L[i * 4 + 3] * k; };
const LGT = (() => { const v = [-0.5, -0.62, 0.6]; const l = Math.hypot(...v); return v.map((t) => t / l); })();

function drawKoi(F) {
  const M = 360, L = F.len, step = L / M;
  const px = [], py = [], tx = [], ty = [];
  let x = F.x, y = F.y, th = F.th;
  for (let i = 0; i <= M; i++) {
    const s = i / M;
    px.push(x * S); py.push(y * S); tx.push(Math.cos(th)); ty.push(Math.sin(th));
    th += (F.a1 + F.a2 * Math.sin(F.f * s + F.ph) * (0.25 + s * 1.1)) * step / L * 1.1;
    x += Math.cos(th) * step; y += Math.sin(th) * step;
  }
  const Wm = F.wmax;
  const bodyW = (s) => {
    if (s < 0.25) return Wm * 0.74 * Math.sqrt(Math.max(0, 1 - (1 - s / 0.25) ** 2));
    if (s < 0.4) return Wm * lerp(0.74, 1, sstep(0.25, 0.4, s));
    const t = clamp((s - 0.4) / 0.43); return Wm * lerp(1, 0.1, Math.pow(t, 1.25));
  };
  const finW = (s) => Wm * 2.1 * sstep(0.78, 0.96, s);
  const maxR = Wm * 1.7 * S + 3;
  const bestD = new Map(); // pixel index -> [d2, s, d, i]
  for (let i = 0; i <= M; i++) {
    const R = (Math.max(bodyW(i / M), finW(i / M)) + 3) * S;
    const x0 = Math.max(0, Math.floor(px[i] - R)), x1 = Math.min(W - 1, Math.ceil(px[i] + R));
    const y0 = Math.max(0, Math.floor(py[i] - R)), y1 = Math.min(H - 1, Math.ceil(py[i] + R));
    for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
      const dx = xx - px[i], dy = yy - py[i], d2 = dx * dx + dy * dy;
      if (d2 > R * R) continue;
      const key = yy * W + xx, cur = bestD.get(key);
      if (!cur || d2 < cur[0]) bestD.set(key, [d2, i, dx * -ty[i] + dy * tx[i], dx * tx[i] + dy * ty[i]]);
    }
  }
  // pectoral fins first (under the body)
  const finAt = Math.round(0.3 * M);
  for (const side of [-1, 1]) {
    const bx = px[finAt] + (-ty[finAt]) * side * bodyW(0.3) * S * 0.8, by = py[finAt] + tx[finAt] * side * bodyW(0.3) * S * 0.8;
    const ang = Math.atan2(ty[finAt], tx[finAt]) + side * 0.95, ca = Math.cos(ang), sa = Math.sin(ang);
    const fl = L * 0.2 * S, fw = L * 0.052 * S;
    const R = fl + fw + 4, x0 = Math.max(0, Math.floor(bx - R)), x1 = Math.min(W - 1, Math.ceil(bx + R)), y0 = Math.max(0, Math.floor(by - R)), y1 = Math.min(H - 1, Math.ceil(by + R));
    for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
      const dx = xx - bx, dy = yy - by, u = (dx * ca + dy * sa) / fl, v = (-dx * sa + dy * ca) / fw;
      const prof = Math.sin(clamp(u) * Math.PI * 0.9 + 0.2) * (1 - 0.3 * u);
      if (u < 0 || u > 1 || Math.abs(v) > prof) continue;
      const rays = 0.75 + 0.25 * Math.sin(v / Math.max(0.05, prof) * 11 + u * 2);
      const edge = 1 - sstep(0.7, 1, Math.abs(v) / prof);
      over(koi, yy * W + xx, mix3(F.finCol, [1, 0.95, 0.88], 0.35 * (1 - u)).map((c) => c * rays), 0.5 * edge * (0.5 + 0.5 * (1 - u * 0.5)));
    }
  }
  // body, tail and head
  const pk = F.pat;
  for (const [key, [d2, i, d, al]] of bestD) {
    const s0 = i / M, s = s0 + al / (L * S);
    if (s < 0 || s > 1.0) continue;
    const dd = d / S;
    const bw = bodyW(s), fw = finW(s);
    const yy = (key / W) | 0, xx = key - yy * W;
    // tail fin (translucent)
    if (s > 0.78) {
      const tw = fw, smax = 0.995 - 0.1 * Math.pow(Math.max(0, 1 - Math.abs(dd) / Math.max(1, tw)), 1.2);
      const inF = Math.abs(dd) < tw * (1 - 0.02 * Math.sin(s * 70)) && s < smax;
      if (inF) {
        const u = (s - 0.78) / 0.22, v = dd / tw, rays = 0.65 + 0.35 * Math.sin(v * 17 + Math.sin(u * 6) * 0.8);
        const a = (0.85 - 0.35 * u) * (1 - sstep(0.75, 1, Math.abs(v))) * (0.55 + 0.45 * rays) * (1 - sstep(0.82, 1, u) * 0.6);
        over(koi, key, mix3(F.finCol, [1, 0.93, 0.82], 0.25 * u).map((c) => c * (0.7 + 0.3 * rays)), clamp(a));
      }
    }
    if (Math.abs(dd) > bw || s > 0.9) {
      continue;
    }
    const nd = dd / Math.max(bw, 1e-3);
    const z = Math.sqrt(Math.max(0, 1 - nd * nd));
    const perpx = -ty[i], perpy = tx[i];
    const nxv = nd * perpx * 0.95, nyv = nd * perpy * 0.95;
    const diff = Math.max(0, nxv * LGT[0] + nyv * LGT[1] + z * LGT[2]);
    // pattern
    let col = pk(s, nd, xx, yy);
    const lat = Math.sin((s * L / 11) * 6.28) * Math.sin((dd / 11 + s * L / 22) * 6.28);
    const scale = 0.93 + 0.07 * lat;
    const sh = (0.32 + 0.9 * diff) * scale;
    const hv = [LGT[0] * 0.5 + 0, LGT[1] * 0.5, 1 + LGT[2]]; const hl = Math.hypot(...hv);
    const hdot = Math.max(0, (nxv * hv[0] + nyv * hv[1] + z * hv[2]) / hl);
    const spec = Math.pow(hdot, 40) * F.gloss * (0.7 + 0.3 * lat);
    const belly = 0.82 + 0.18 * z;
    col = col.map((c, k) => c * sh * belly + spec * (k === 2 ? 0.95 : 1));
    const eye = F.eyes(s, nd);
    if (eye > 0) col = col.map((c) => c * (1 - eye) + 0.02 * eye);
    const edgeA = 1 - sstep(bw - 1.6 / S, bw, Math.abs(dd));
    // blend the body join into the tail fin
    over(koi, key, col, clamp(edgeA));
  }
}

const seedPat = (seed, thr, blk, headSpot) => (s, nd) => {
  const w1 = fbm(s * 3 + seed, nd * 0.8 + seed * 0.3, 3, 11) - 0.5, w2 = fbm(s * 3 + seed + 9, nd * 0.8 + 5, 3, 13) - 0.5;
  const q = fbm(s * 4.4 + w1 * 1.6 + seed, nd * 1.5 + w2 * 1.6 + seed * 0.7, 4, 21);
  const a = sstep(thr - 0.025, thr + 0.025, q);
  const deep = sstep(thr + 0.02, thr + 0.2, q);
  const base = [0.96, 0.93, 0.87], orange = mix3([0.99, 0.46, 0.1], [0.92, 0.2, 0.07], deep);
  let c = mix3(base, orange, a);
  if (blk > 0) { const b = fbm(s * 7 + seed * 2, nd * 2 + w1, 3, 31); const bb = sstep(blk, blk + 0.03, b) * sstep(0.25, 0.4, s) * (1 - sstep(0.7, 0.8, s)); c = mix3(c, [0.05, 0.045, 0.05], bb * 0.95); }
  if (headSpot) { const dsp = Math.hypot((s - 0.13) * 2.7, nd * 0.9 + w1 * 0.1); c = mix3(base, [0.9, 0.12, 0.08], sstep(0.38, 0.25, dsp)); }
  return c;
};
const goldPat = (seed) => (s, nd) => {
  const q = fbm(s * 6 + seed, nd * 2 + seed, 3, 41);
  const base = mix3([1, 0.74, 0.16], [0.97, 0.52, 0.08], q * 0.9 + (1 - sstep(0.7, 0.2, s)) * 0.1);
  return mix3(base, [1, 0.9, 0.55], sstep(0.4, 1, Math.abs(nd)) * 0.5 * 0 + (1 - Math.abs(nd)) * 0.22);
};
const eyes = (s, nd) => { const a = Math.hypot((s - 0.12) * 40, (Math.abs(nd) - 0.62) * 8); return 1 - sstep(0.7, 1.15, a); };
const fishes = [
  { x: 1010, y: 1200, th: 1.95, len: 960, wmax: 88, a1: 0.35, a2: 1.1, f: 6.2, ph: 0.4, gloss: 0.35, finCol: [1, 0.55, 0.3], pat: seedPat(2.3, 0.5, 0.7, false), eyes },
  { x: 230, y: 2000, th: 1.1, len: 760, wmax: 70, a1: -0.5, a2: 1.0, f: 5.4, ph: 2.1, gloss: 0.6, finCol: [1, 0.8, 0.35], pat: goldPat(4.1), eyes },
  { x: 1170, y: 2430, th: -2.05, len: 640, wmax: 60, a1: 0.6, a2: 1.0, f: 6.6, ph: 3.3, gloss: 0.4, finCol: [1, 0.9, 0.85], pat: seedPat(7.7, 9, 0, true), eyes },
];
// painter order: deepest first
for (const f of [fishes[2], fishes[1], fishes[0]]) drawKoi(f);

// koi softness (it sits under water) and shadow
const koiBytes = Buffer.alloc(N * 4);
for (let i = 0; i < N; i++) { const a = koi[i * 4 + 3]; koiBytes[i * 4 + 3] = Math.round(clamp(a) * 255); const inv = a > 1e-4 ? 1 / a : 0; for (let c = 0; c < 3; c++) koiBytes[i * 4 + c] = Math.round(clamp(koi[i * 4 + c] * inv) * 255); }
const koiBlur = await sharp(koiBytes, { raw: { width: W, height: H, channels: 4 } }).blur(Math.max(0.5, 1.7 * S)).raw().toBuffer();
const shadowSrc = Buffer.alloc(N); for (let i = 0; i < N; i++) shadowSrc[i] = koiBytes[i * 4 + 3];
const koiSh = await sharp(shadowSrc, { raw: { width: W, height: H, channels: 1 } }).blur(Math.max(1, 22 * S)).extractChannel(0).raw().toBuffer();

// ---------- lily pads + lotus on the surface ----------
const pads = [
  { x: 250, y: 1240, r: 175, notch: 0.9, tone: 0 }, { x: 1230, y: 1010, r: 150, notch: 2.4, tone: 1 }, { x: 150, y: 1890, r: 120, notch: 4.2, tone: 2 },
  { x: 1290, y: 2050, r: 190, notch: 5.4, tone: 1 }, { x: 330, y: 2790, r: 250, notch: 3.5, tone: 0 }, { x: 760, y: 2960, r: 110, notch: 1.3, tone: 2 },
  { x: 700, y: 820, r: 95, notch: 3.2, tone: 2 }, { x: 560, y: 560, r: 80, notch: 0.4, tone: 1 },
];
const lotus = { x: 330, y: 2760, R: 170 };
const surf = new Float32Array(N * 4); // pads/lotus colour + alpha
const surfA = Buffer.alloc(N);
const padTone = [[0.07, 0.3, 0.16], [0.16, 0.37, 0.14], [0.1, 0.33, 0.2]];
for (const p of pads) {
  const R = p.r * S, cx = p.x * S, cy = p.y * S;
  const x0 = Math.max(0, Math.floor(cx - R - 3)), x1 = Math.min(W - 1, Math.ceil(cx + R + 3)), y0 = Math.max(0, Math.floor(cy - R - 3)), y1 = Math.min(H - 1, Math.ceil(cy + R + 3));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy), an = Math.atan2(dy, dx);
    const rr = R * (1 + 0.025 * Math.sin(an * 5 + p.x) + 0.015 * Math.sin(an * 9));
    if (d > rr) continue;
    let da = Math.abs(((an - p.notch + Math.PI * 3) % (Math.PI * 2)) - Math.PI); da = Math.PI - da; // angular distance to notch
    if (da < 0.13 + 0.05 * (d / R)) continue;
    const t = d / rr;
    const vein = 0.5 + 0.5 * Math.cos(an * 26 + Math.sin(d * 0.04) * 0.4);
    const mott = fbm(x / S * 0.02 + p.x, y / S * 0.02, 3, 61);
    let c = mix3(padTone[p.tone], [0.4, 0.55, 0.15], sstep(0.55, 1, t) * 0.6 + mott * 0.25);
    c = c.map((v) => v * (0.9 + 0.12 * vein * (1 - t * 0.6) + 0.1 * (mott - 0.5)));
    const rim = sstep(0.93, 1, t); c = mix3(c, [0.62, 0.7, 0.22], rim * 0.55);
    const lightv = 0.78 + 0.34 * (-dx / rr * 0.4 - dy / rr * 0.5) * (0.4 + t) + 0.12 * (1 - t);
    const k = clamp(lightv, 0.55, 1.2);
    const edgeA = 1 - sstep(rr - 1.6, rr, d);
    // a few water drops on the pad
    const hv = hash(Math.floor(x / (14 * S)), Math.floor(y / (14 * S)), p.tone + 5);
    let drop = 0; if (hv > 0.965) { const gx = (Math.floor(x / (14 * S)) + 0.5) * 14 * S, gy = (Math.floor(y / (14 * S)) + 0.5) * 14 * S; drop = Math.exp(-(((x - gx - 3.5 * S) ** 2 + (y - gy - 3.5 * S) ** 2) / ((2.2 * S) ** 2))); }
    c = c.map((v) => v * k + drop * 0.9);
    const i = y * W + x; if (edgeA > surf[i * 4 + 3] || true) { surf[i * 4] = c[0]; surf[i * 4 + 1] = c[1]; surf[i * 4 + 2] = c[2]; surf[i * 4 + 3] = Math.max(surf[i * 4 + 3], edgeA); surfA[i] = Math.max(surfA[i], Math.round(edgeA * 255)); }
  }
}
{ // lotus: three petal layers over a yellow centre, drawn on top of its pad
  const cx = lotus.x * S, cy = lotus.y * S, R = lotus.R * S;
  const layers = [{ n: 9, rot: 0.1, f: 1.0 }, { n: 8, rot: 0.38, f: 0.76 }, { n: 7, rot: 0.15, f: 0.52 }];
  const x0 = Math.max(0, Math.floor(cx - R - 4)), x1 = Math.min(W - 1, Math.ceil(cx + R + 4)), y0 = Math.max(0, Math.floor(cy - R - 4)), y1 = Math.min(H - 1, Math.ceil(cy + R + 4));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy), an = Math.atan2(dy, dx);
    let col = null, ca = 0;
    for (let li = 0; li < layers.length; li++) {
      const Ly = layers[li], Rl = R * Ly.f, sec = Math.PI * 2 / Ly.n;
      let t = ((an - Ly.rot) % sec + sec) % sec - sec / 2; const half = sec * 0.62;
      if (Math.abs(t) >= half) continue;
      const re = Rl * Math.pow(1 - Math.abs(t) / half, 0.55);
      if (d > re) continue;
      const u = d / Rl, v = Math.abs(t) / half;
      const pinkTip = sstep(0.35, 1, u) * (0.6 + 0.4 * (1 - v)), base = [0.99, 0.93, 0.86], tip = [0.9, 0.3, 0.52];
      let c = mix3(base, tip, pinkTip * 0.9);
      c = mix3(c, [1, 0.88, 0.5], (1 - sstep(0, 0.3, u)) * 0.5);
      const groove = 0.9 + 0.1 * Math.cos(t / half * 5);
      const cup = 0.62 + 0.45 * clamp(0.5 + (-Math.cos(an) * 0.45 - Math.sin(an) * 0.55) * (u - 0.3) * 0.9) + 0.18 * (1 - v);
      const ed = 1 - sstep(re - 1.8, re, d);
      const shadeEdge = 0.78 + 0.22 * sstep(0, 0.28, 1 - v);
      c = c.map((q) => q * groove * cup * shadeEdge);
      // outer layers are drawn first; later (inner, higher) layers cover them
      col = col ? mix3(col, c, ed) : c; ca = Math.max(ca, ed);
      if (col && ed > 0.99) { /* inner layer covers */ }
    }
    if (d < R * 0.1) { const t = d / (R * 0.1); col = mix3([0.98, 0.78, 0.15], [0.7, 0.5, 0.08], t); col = col.map((q) => q * (0.7 + 0.5 * fbm(x / S * 0.3, y / S * 0.3, 2, 8))); ca = 1; }
    if (col && ca > 0) { const i = y * W + x; const a = ca; surf[i * 4] = col[0] * a + surf[i * 4] * (1 - a); surf[i * 4 + 1] = col[1] * a + surf[i * 4 + 1] * (1 - a); surf[i * 4 + 2] = col[2] * a + surf[i * 4 + 2] * (1 - a); surf[i * 4 + 3] = Math.max(surf[i * 4 + 3], a); surfA[i] = Math.max(surfA[i], Math.round(a * 255)); }
  }
}
const surfSh = await sharp(surfA, { raw: { width: W, height: H, channels: 1 } }).blur(Math.max(1, 15 * S)).extractChannel(0).raw().toBuffer();

// ---------- bed ----------
const stoneCol = [[0.34, 0.33, 0.3], [0.28, 0.32, 0.3], [0.4, 0.34, 0.26], [0.22, 0.26, 0.3], [0.3, 0.3, 0.22]];
function bed(X, Y) { // design coords
  const sc = 1 / 150, gx = X * sc, gy = Y * sc, ix = Math.floor(gx), iy = Math.floor(gy);
  let d1 = 9, d2 = 9, id = 0, cx1 = 0, cy1 = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = ix + i + 0.2 + 0.6 * hash(ix + i, iy + j, 1), cy = iy + j + 0.2 + 0.6 * hash(ix + i, iy + j, 2), dd = Math.hypot(gx - cx, gy - cy);
    if (dd < d1) { d2 = d1; d1 = dd; id = hash(ix + i, iy + j, 3); cx1 = cx; cy1 = cy; } else if (dd < d2) d2 = dd;
  }
  const edge = d2 - d1, st = sstep(0.02, 0.5, edge) * 0.8 + 0.2, h = Math.sqrt(Math.max(0, 1 - (d1 / 0.62) ** 2));
  const nxs = (gx - cx1) / 0.62, nys = (gy - cy1) / 0.62, lit = 0.55 + 0.6 * clamp(-nxs * 0.4 - nys * 0.5 + h * 0.6);
  let c = stoneCol[Math.floor(id * stoneCol.length) % stoneCol.length].map((v) => v * (0.7 + 0.6 * fbm(X * 0.06, Y * 0.06, 2, 4)) * lit);
  const gap = mix3([0.03, 0.07, 0.05], [0.09, 0.15, 0.07], fbm(X * 0.02, Y * 0.02, 3, 9));
  const alg = fbm(X * 0.012 + 3, Y * 0.012, 4, 17);
  c = mix3(gap, c, st);
  c = mix3(c, [0.12, 0.24, 0.1], sstep(0.5, 0.75, alg) * 0.6);
  return c;
}

// ---------- compose ----------
const buf = new Uint8Array(N * 3);
const SUN = [-0.3, -0.42, 0.86]; { const l = Math.hypot(...SUN); SUN[0] /= l; SUN[1] /= l; SUN[2] /= l; }
const WATER = [0.16, 0.56, 0.46], SCAT = [0.01, 0.085, 0.07];
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x, X = x / S, Y = y / S;
  const rx = clamp(x + ox[i], 0, W - 1.001), ry = clamp(y + oy[i], 0, H - 1.001);
  const bc = bed(X + ox[i] / S, Y + oy[i] / S);
  // dappled sun + caustics on the bed
  const dap = 0.35 + 0.6 * sstep(0.35, 0.8, fbm(X * 0.006 + 1, Y * 0.006 + 2, 3, 71));
  const cau = clamp(1 + (-caus[i]) * 11, 0.35, 3.2);
  let col = bc.map((v, k) => v * 0.4 * dap * (0.7 + 0.5 * cau) * (k === 0 ? 1.04 : 1) + (cau - 1) * 0.045 * [1, 0.95, 0.7][k] * dap * 0);
  // fish shadow on the bed (offset from the fish in the light direction)
  const shx = clamp(Math.round(x + 34 * S), 0, W - 1), shy = clamp(Math.round(y + 46 * S), 0, H - 1);
  { const ks = 1 - Math.min(0.62, 0.8 * koiSh[shy * W + shx] / 255); col = col.map((v) => v * ks); }
  col = col.map((v, k) => v * WATER[k] * 1.9 + SCAT[k] * (0.7 + 0.6 * fbm(X * 0.004, Y * 0.004, 2, 5)));
  // koi seen through the refracted surface
  const xi = Math.floor(rx), yi = Math.floor(ry), fx = rx - xi, fy = ry - yi, j = yi * W + xi;
  let ka = 0, kr = 0, kg = 0, kb = 0;
  for (const [dx, dy, w] of [[0, 0, (1 - fx) * (1 - fy)], [1, 0, fx * (1 - fy)], [0, 1, (1 - fx) * fy], [1, 1, fx * fy]]) {
    const q = (j + dy * W + dx) * 4, a = koiBlur[q + 3] / 255; ka += a * w; kr += koiBlur[q] * a * w; kg += koiBlur[q + 1] * a * w; kb += koiBlur[q + 2] * a * w;
  }
  if (ka > 0.002) { const inv = 1 / ka / 255, t = clamp(ka) * 0.95; const kc = [kr * inv, kg * inv, kb * inv]; const tint = [0.84, 0.97, 0.95]; col = col.map((v, k) => v * (1 - t) + kc[k] * tint[k] * t * 1.4); }
  // surface reflection and sun glints
  const gx = sx[i], gy = sy[i], nl = Math.hypot(gx, gy, 1), nx = -gx / nl, ny = -gy / nl, nz = 1 / nl;
  const rxv = 2 * nx * nz, ryv = 2 * ny * nz, rzv = 2 * nz * nz - 1;
  const sd = (rxv - SUN[0]) ** 2 + (ryv - SUN[1]) ** 2 + (rzv - SUN[2]) ** 2;
  const spec = Math.exp(-sd / 0.02) * 3.2 + Math.exp(-sd / 0.12) * 0.1;
  const fol = sstep(0.5, 0.72, fbm(rxv * 3.5 + 8, ryv * 3.5, 3, 91));
  const sky = mix3(mix3([0.55, 0.7, 0.82], [0.95, 0.82, 0.62], clamp(0.5 - rxv * 0.8 - ryv * 0.5)), [0.04, 0.12, 0.09], fol * 0.9);
  const fr = 0.07 + 0.2 * (1 - nz) * 6;
  col = col.map((v, k) => v + sky[k] * clamp(fr, 0, 0.3) * 0.7 + spec * [1, 0.88, 0.62][k] * 0.9);
  // pads and lotus
  const sa = surf[i * 4 + 3];
  const shadow = surfSh[clamp(Math.round(y + 32 * S), 0, H - 1) * W + clamp(Math.round(x + 26 * S), 0, W - 1)] / 255;
  col = col.map((v) => v * (1 - 0.6 * Math.min(1, shadow * 1.4)));
  if (sa > 0) { const inv = 1 / sa; col = col.map((v, k) => v * (1 - sa) + surf[i * 4 + k] * inv * sa * 1.0 + (sa > 0.9 ? spec * 0.08 : 0)); }
  { const lt = 0.62 + 0.75 * sstep(-0.1, 0.9, (1 - X / 1440) * 0.7 + (1 - Y / 3120) * 0.2 + 0.25 * fbm(X * 0.002, Y * 0.002, 2, 3)); col = col.map((v, k) => v * lt * [1.08, 1.02, 0.9][k]); }
  // grade
  const du = x / W - 0.5, dv = y / H - 0.5, vg = 1 - 0.42 * clamp(Math.hypot(du * 1.5, dv) - 0.32) * 1.5;
  const topCalm = 1 - 0.18 * (1 - sstep(0, 0.28, y / H));
  const g = (hash(x, y * 3 + 1) + hash(x * 5 + 2, y) - 1) * 0.02;
  for (let k = 0; k < 3; k++) {
    let v = col[k] * vg * topCalm; v = v / (1 + v * 0.45) * 1.4; v = Math.pow(clamp(v), 1 / 1.9) + g;
    buf[i * 3 + k] = Math.round(clamp(v) * 255);
  }
}
await sharp(Buffer.from(buf.buffer), { raw: { width: W, height: H, channels: 3 } }).png().toFile(out);
console.log('wrote', out, W, H);
