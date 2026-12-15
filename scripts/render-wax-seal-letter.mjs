#!/usr/bin/env node
// Code-rendered 4K phone wallpaper: a Christmas letter sealed with red wax - folded laid paper with ink handwriting, a glossy wax seal with an embossed
// star, a stick of sealing wax, an antique brass key and a fir sprig with cranberries on dark walnut, raked by a low warm lamp.
// Technique: one z-buffered heightfield; handwriting = ink strokes stamped along looped cursive paths; wax seal = irregular polar profile (raised rim, dished
// field, embossed SDF star + ring, translucent glow); laid-paper chain lines and fold creases; Cook-Torrance-ish brass key; needle capsules for the fir;
// finite-difference normals, marched soft shadows, blurred-height AO, warm lamp pool, tilted-plane depth of field, string-light bokeh, bloom, grain.
// Usage: node scripts/render-wax-seal-letter.mjs <out.png> [scale]
import sharp from 'sharp';

const S = Number(process.argv[3] || 1);
const W = Math.round(1440 * S), H = Math.round(3120 * S);
const out = process.argv[2] || 'cookies.png';
let seed = 20261215;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (a, b, c = 0) => { let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 1274126177)) >>> 0; h = (Math.imul(h ^ (h >>> 13), 1274126177)) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vnoise = (x, y, z = 0) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi; const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy); const a = hash(xi, yi, z), b = hash(xi + 1, yi, z), c = hash(xi, yi + 1, z), d = hash(xi + 1, yi + 1, z); return lerp(lerp(a, b, sx), lerp(c, d, sx), sy); };
const fbm = (x, y, z = 0) => vnoise(x, y, z) * 0.5 + vnoise(x * 2.03, y * 2.03, z + 7) * 0.27 + vnoise(x * 4.1, y * 4.1, z + 13) * 0.15 + vnoise(x * 8.3, y * 8.3, z + 19) * 0.08;


const N = W * H;
const hgt = new Float32Array(N), alb = new Float32Array(N * 3), spec = new Float32Array(N), shin = new Float32Array(N), glow = new Float32Array(N);
const kind = new Uint8Array(N);   // 0 board, 1 parchment, 2 dough, 3 other (no flour)

const W0 = 0;
// ---------- 1. dark walnut table ----------
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const X = x / S, Y = y / S, i = y * W + x;
  const fine = hash(x, y, 3), lo = fbm(X * 0.002, Y * 0.02, 12), gr = fbm(X * 0.004, Y * 0.18 + 5 * Math.floor(Y / 330), 14), pl = Math.floor(Y / 330);
  const seam = Math.exp(-(((Y % 330) - 0) ** 2) / 6) * 0.7;
  const m = (0.65 + 0.7 * gr) * (0.85 + 0.3 * lo) * (0.93 + 0.14 * fine) * (0.85 + 0.3 * hash(pl, 1, 4)) * (1 - seam);
  alb[i * 3] = 0.15 * m; alb[i * 3 + 1] = 0.075 * m; alb[i * 3 + 2] = 0.04 * m;
  hgt[i] = 1.5 * gr + 0.5 * fine - 4 * seam;
  spec[i] = 0.16; shin[i] = 30;
}
function put(i, h, r, g, b, sp, sh, cov, gl = 0, k = 3) {
  if (cov <= 0) return;
  if (h < hgt[i] && cov < 1) return;
  if (h < hgt[i] - 0.4) return;
  hgt[i] = lerp(hgt[i], h, cov);
  alb[i * 3] = lerp(alb[i * 3], r, cov); alb[i * 3 + 1] = lerp(alb[i * 3 + 1], g, cov); alb[i * 3 + 2] = lerp(alb[i * 3 + 2], b, cov);
  spec[i] = lerp(spec[i], sp, cov); shin[i] = lerp(shin[i], sh, cov); glow[i] = lerp(glow[i], gl, cov);
  if (cov > 0.5) kind[i] = k;
}
function loop(x0, y0, x1, y1, fn) {
  const ax = Math.max(0, Math.floor(x0 * S)), bx = Math.min(W - 1, Math.ceil(x1 * S));
  const ay = Math.max(0, Math.floor(y0 * S)), by = Math.min(H - 1, Math.ceil(y1 * S));
  for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) fn(x / S, y / S, y * W + x);
}
const snapAt = (arr, X, Y) => arr[clamp(Math.round(Y * S), 0, H - 1) * W + clamp(Math.round(X * S), 0, W - 1)];

// ---------- shape helpers ----------
const rot = (X, Y, cx, cy, a) => { const c = Math.cos(a), s = Math.sin(a), dx = X - cx, dy = Y - cy; return [dx * c + dy * s, -dx * s + dy * c]; };
const unrot = (u, v, cx, cy, a) => { const c = Math.cos(a), s = Math.sin(a); return [cx + u * c - v * s, cy + u * s + v * c]; };
function sdStar(px, py, r, n, m) {
  const an = Math.PI / n, en = Math.PI / m, acs = [Math.cos(an), Math.sin(an)], ecs = [Math.cos(en), Math.sin(en)];
  let bn = ((Math.atan2(px, -py) % (2 * an)) + 2 * an) % (2 * an) - an;
  const l = Math.hypot(px, py);
  let qx = l * Math.cos(bn), qy = l * Math.abs(Math.sin(bn));
  qx -= r * acs[0]; qy -= r * acs[1];
  const t = clamp(-(qx * ecs[0] + qy * ecs[1]), 0, r * acs[1] / ecs[1]);
  qx += ecs[0] * t; qy += ecs[1] * t;
  return Math.hypot(qx, qy) * Math.sign(qx);
}
function sdPoly(px, py, P) {
  let d = Infinity, s = 1;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const ex = P[j][0] - P[i][0], ey = P[j][1] - P[i][1], wx = px - P[i][0], wy = py - P[i][1];
    const t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey)), bx = wx - ex * t, by = wy - ey * t;
    d = Math.min(d, bx * bx + by * by);
    const c = [py >= P[i][1], py < P[j][1], ex * wy > ey * wx];
    if (c.every(Boolean) || c.every((q) => !q)) s = -s;
  }
  return s * Math.sqrt(d);
}
const sdCap = (px, py, ax, ay, bx, by, r) => { const pax = px - ax, pay = py - ay, bax = bx - ax, bay = by - ay; const h = clamp((pax * bax + pay * bay) / (bax * bax + bay * bay)); return Math.hypot(pax - bax * h, pay - bay * h) - r; };
const smin = (a, b, k) => { const h = clamp(0.5 + 0.5 * (b - a) / k); return lerp(b, a, h) - k * h * (1 - h); };

// ---------- ball (candy / dragee / eye) ----------
function ball(cx, cy, rad, h0, col, sp, sh, gl = 0.1) {
  loop(cx - rad - 2, cy - rad - 2, cx + rad + 2, cy + rad + 2, (X, Y, i) => {
    const d = Math.hypot(X - cx, Y - cy); if (d > rad + 0.5) return;
    const q = Math.sqrt(Math.max(0, 1 - (d / rad) ** 2)), lt = 0.86 + 0.22 * vnoise(X * 0.4, Y * 0.4, 61);
    put(i, h0 + rad * 1.0 * q, col[0] * lt, col[1] * lt, col[2] * lt, sp, sh, clamp(rad - d + 0.5), gl, 3);
  });
}
const SILVER = [0.72, 0.74, 0.78], RED = [0.62, 0.04, 0.05], GOLD = [0.85, 0.6, 0.18];

// ---------- 2. folded laid-paper letter ----------
const PX = 700, PY = 1860, PR = -0.1, pc = Math.cos(PR), ps = Math.sin(PR);
const PU = 520, PV = 720;
const toP = (X, Y) => { const dx = X - PX, dy = Y - PY; return [dx * pc + dy * ps, -dx * ps + dy * pc]; };
const fromP = (u, v) => [PX + u * pc - v * ps, PY + u * ps + v * pc];
loop(PX - 900, PY - 900, PX + 900, PY + 900, (X, Y, i) => {
  const [u, v] = toP(X, Y);
  const wob = 5 * (fbm(u * 0.01 + 3, v * 0.01, 40) - 0.5);
  const d = Math.max(Math.abs(u) - PU, Math.abs(v) - PV) + wob;
  if (d > 1) return;
  const cov = clamp(0.5 - d);
  const fib = fbm(u * 0.12, v * 0.5, 41), fib2 = vnoise(u * 0.8, v * 0.8, 42);
  const chain = 0.018 * Math.cos(u * 2 * Math.PI / 21) + 0.008 * Math.cos(v * 2 * Math.PI / 3.1);
  const crease = (c) => Math.exp(-((v - c) ** 2) / 14);
  const cr = crease(-240) + crease(240);
  const crumple = 3 * (fbm(u * 0.006 + 7, v * 0.006, 43) - 0.5);
  const h = 4 + crumple + 0.5 * fib2 + 7 * sstep(-14, 0, d) * 0 - 2.2 * cr + 1.1 * Math.exp(-((Math.abs(v) - 240 - 9) ** 2) / 30) + 14 * sstep(380, 0, -(Math.abs(u) - PU)) * 0;
  const grain = 0.92 + 0.12 * fib + 0.05 * fib2 + chain;
  const stain = 1 - 0.1 * sstep(0.55, 0.85, fbm(u * 0.004, v * 0.004, 44));
  const edge = 1 - 0.1 * sstep(-26, 0, d);
  const k = grain * stain * edge * (1 - 0.35 * cr);
  put(i, h, 0.56 * k, 0.47 * k, 0.33 * k, 0.1, 14, cov, 0.0, 1);
});

// ---------- 3. handwriting (looped cursive) ----------
function ink(path, w) {
  for (const [X, Y] of path) {
    loop(X - 4, Y - 4, X + 4, Y + 4, (xx, yy, i) => {
      if (kind[i] !== 1) return;
      const d = Math.hypot(xx - X, yy - Y), c = clamp(w - d + 0.5) * 0.9;
      if (c <= 0) return;
      alb[i * 3] = lerp(alb[i * 3], 0.035, c); alb[i * 3 + 1] = lerp(alb[i * 3 + 1], 0.03, c); alb[i * 3 + 2] = lerp(alb[i * 3 + 2], 0.04, c);
      spec[i] = lerp(spec[i], 0.45, c * 0.5); shin[i] = lerp(shin[i], 40, c * 0.5);
    });
  }
}
{
  let sd = 77;
  const r2 = () => ((sd = (sd * 1103515245 + 12345) >>> 0) / 4294967296);
  const lines = 11;
  for (let li = 0; li < lines; li++) {
    const v0 = -600 + li * 56 + (li === 0 ? 20 : 0);
    let u = -400 + (li === 0 ? 120 : li === 1 ? 40 : 0);
    const end = li === lines - 1 ? -90 : 400 - r2() * 40;
    if (li === 0) { /* greeting */ }
    while (u < end) {
      const wl = 28 + r2() * 110, slant = 0.35;              // word length
      const nl = Math.max(2, Math.round(wl / 17)), pts = [];
      for (let k = 0; k < nl; k++) {
        const ph = r2() * 6.28, hgtl = 12 + r2() * 16, asc = r2() < 0.22 ? 1.9 : 1, desc = r2() < 0.15 ? 1 : 0;
        for (let t = 0; t <= 1; t += 0.034) {
          const a = t * 6.283;
          let lx = u + (k + t) * (wl / nl) + 5.2 * Math.sin(a + ph) * 0 + 4.2 * Math.sin(a * 1.0 + ph);
          let ly = v0 - hgtl * asc * Math.pow(Math.abs(Math.sin(a * 0.5 + ph * 0.1)), 1.1) * 1 + 1.8 * Math.sin(a * 2);
          if (desc && k % 2) ly += 12 * Math.sin(t * Math.PI);
          const [px, py] = fromP(lx - (v0 - ly) * slant, ly);
          pts.push([px, py]);
        }
      }
      // densify
      const dens = [];
      for (let q = 1; q < pts.length; q++) { const [a0, b0] = pts[q - 1], [a1, b1] = pts[q], n = Math.max(1, Math.ceil(Math.hypot(a1 - a0, b1 - b0) / 1.1)); for (let m = 0; m < n; m++) dens.push([lerp(a0, a1, m / n), lerp(b0, b1, m / n)]); }
      ink(dens, 1.7 + 0.4 * r2());
      u += wl + 20 + r2() * 14;
    }
  }
  // signature flourish
  const sig = [];
  for (let t = 0; t < 1; t += 0.003) { const lx = 140 + t * 220, ly = 160 + 26 * Math.sin(t * 17) * (1 - t * 0.5) - 40 * Math.exp(-((t - 0.3) ** 2) / 0.01) + 12 * t; sig.push(fromP(lx, ly + 30)); }
  ink(sig, 2.2);
}

// ---------- 4. fir sprig with cranberries (lower left, over the paper corner) ----------
{
  const P0 = [60, 2900], P1 = [260, 2640], P2 = [440, 2640], P3 = [610, 2420];
  const bez = (t) => { const a = (1 - t) ** 3, b = 3 * (1 - t) ** 2 * t, c = 3 * (1 - t) * t * t, d = t ** 3; return [a * P0[0] + b * P1[0] + c * P2[0] + d * P3[0], a * P0[1] + b * P1[1] + c * P2[1] + d * P3[1]]; };
  const needles = [];
  for (let t = 0.04; t < 1; t += 0.0085) {
    const [x, y] = bez(t), [x2, y2] = bez(Math.min(1, t + 0.01)), dir = Math.atan2(y2 - y, x2 - x);
    const len = 150 * (1 - 0.55 * t) * (0.8 + 0.4 * rnd());
    for (const sg of [-1, 1]) for (let k = 0; k < 2; k++) {
      const a = dir + sg * (0.75 + 0.28 * rnd()) + (k ? sg * 0.12 : 0), L = len * (k ? 0.85 : 1);
      needles.push({ x, y, a, L, z: 8 + 10 * rnd() + k * 3, g: 0.8 + 0.4 * rnd(), tt: t });
    }
  }
  needles.sort(() => rnd() - 0.5);
  // stem
  for (let t = 0; t < 1; t += 0.0012) { const [x, y] = bez(t); loop(x - 7, y - 7, x + 7, y + 7, (xx, yy, i) => { const d = Math.hypot(xx - x, yy - y); if (d > 6) return; const q = Math.sqrt(Math.max(0, 1 - (d / 6) ** 2)); put(i, 12 + 5 * q, 0.24 + 0.05 * hash(Math.floor(xx), Math.floor(yy), 4), 0.12, 0.07, 0.2, 18, clamp(6.3 - d), 0, 3); }); }
  for (const nd of needles) {
    const ca = Math.cos(nd.a), sa = Math.sin(nd.a), r = 2.7 * (1 - 0.4 * nd.tt);
    const ex = nd.x + ca * nd.L, ey = nd.y + sa * nd.L;
    const g = nd.g;
    loop(Math.min(nd.x, ex) - 5, Math.min(nd.y, ey) - 5, Math.max(nd.x, ex) + 5, Math.max(nd.y, ey) + 5, (xx, yy, i) => {
      const pax = xx - nd.x, pay = yy - nd.y, h = clamp((pax * ca + pay * sa) / nd.L), d = Math.hypot(pax - ca * nd.L * h, pay - sa * nd.L * h) - r * (1 - 0.6 * h);
      if (d > 0.6) return;
      const q = Math.sqrt(Math.max(0, 1 - ((d + r) / r) ** 2));
      const tip = 1 - 0.35 * sstep(0.8, 1, h);
      put(i, nd.z + 8 * h + 3.5 * q, 0.05 * g * tip, (0.2 + 0.08 * h) * g * tip, 0.085 * g * tip, 0.5, 40, clamp(0.5 - d), 0, 3);
    });
  }
  for (const [bx, by, br] of [[330, 2575, 16], [366, 2545, 14], [292, 2610, 13]]) ball(bx, by, br, 22, [0.55, 0.03, 0.05], 1.0, 110, 0.18);
}

// ---------- 5. antique brass key lying on the letter (upper right) ----------
{
  const KX = 1010, KY = 1450, KA = 0.9;
  loop(KX - 320, KY - 320, KX + 320, KY + 320, (X, Y, i) => {
    const [u, v] = rot(X, Y, KX, KY, KA);
    // bow: ring with a trefoil-like cutout, shaft along +u, bit with teeth
    const rb = Math.hypot(u + 175, v);
    let d = Math.max(rb - 64, 36 - rb);
    const sh = sdCap(u, v, -118, 0, 190, 0, 11);
    const collar = Math.abs(u + 60) < 8 ? Math.abs(v) - 17 : 99, collar2 = Math.abs(u + 30) < 6 ? Math.abs(v) - 14 : 99;
    d = Math.min(d, sh, collar, collar2);
    const bit = Math.max(Math.abs(u - 160) - 30, Math.abs(v - 24) - 24);
    const teeth = (u > 135 && u < 192 && v > 10 && v < 54) ? ((Math.floor((u - 135) / 14) % 2 === 0) ? 0 : (v > 36 ? 1 : -1)) : 0;
    d = Math.min(d, teeth > 0 ? 99 : bit);
    const trf = Math.min(Math.hypot(u + 175 - 0, v - 0) - 66, 99);
    if (d > 1) return;
    const cov = clamp(0.5 - d), depth = clamp(-d / 8);
    const q = Math.sqrt(Math.max(0, 1 - Math.pow(1 - depth, 2)));
    const pat = 0.88 + 0.22 * fbm(X * 0.08, Y * 0.08, 120) + 0.1 * (hash(Math.floor(X), Math.floor(Y), 121) - 0.5);
    const wear = 0.8 + 0.4 * sstep(0.45, 0.7, fbm(X * 0.03, Y * 0.03, 122));
    const k = pat * wear;
    put(i, 4 + 9 + 8 * q, 0.5 * k, 0.31 * k, 0.09 * k, 1.0, 70, cov, 0, 3);
  });
}

// ---------- 6. stick of sealing wax (lower right) ----------
{
  const CX = 1040, CY = 2700, CA = -0.42, HL = 250, R = 30;
  loop(CX - 330, CY - 330, CX + 330, CY + 330, (X, Y, i) => {
    const [u, v] = rot(X, Y, CX, CY, CA);
    const cu = Math.abs(u) - HL, d = Math.max(cu, Math.abs(v) - R);
    if (d > 1) return;
    const cov = clamp(0.5 - d), s = clamp(v / R, -1, 1), q = Math.sqrt(1 - s * s);
    const burnt = sstep(HL - 70, HL - 6, u), chip = sstep(0.78, 0.92, fbm(u * 0.1, v * 0.1, 130));
    const k = 0.88 + 0.2 * fbm(u * 0.03, v * 0.2, 131);
    const bm = 1 - 0.75 * burnt;
    const base = snapAt(hgt, X, Y);
    put(i, base + 2 + R * 0.95 * q - 6 * sstep(0.5, 1, Math.abs(u) / HL) * burnt * 0 - 3 * chip, 0.36 * k * bm + 0.02, 0.018 * k * bm + 0.01, 0.028 * k * bm + 0.01, 0.9, 80, cov, 0.12 * (1 - burnt), 3);
  });
}

// ---------- 7. wax seal ----------
const SX = 770, SY = 2330, SR = 150;
const sealR = (a) => SR * (1 + 0.04 * Math.cos(3 * a + 1.1) + 0.03 * Math.cos(5 * a + 0.4) + 0.035 * (fbm(Math.cos(a) * 2 + 3, Math.sin(a) * 2 + 3, 140) - 0.5) * 2);
loop(SX - 240, SY - 240, SX + 240, SY + 240, (X, Y, i) => {
  const dx = X - SX, dy = Y - SY, a = Math.atan2(dy, dx), r = Math.hypot(dx, dy), R = sealR(a);
  const d = r - R;
  if (d > 1) return;
  const cov = clamp(0.5 - d), rr = r / R, base = Math.min(snapAt(hgt, X, Y), 12);
  const e = clamp((R - r) / 22), outer = 1 - Math.pow(1 - e, 2.2);
  const dish = sstep(0.74, 0.84, rr);
  let h = base + 5 + 24 * outer - 9 * (1 - dish) * outer + 3 * (fbm(X * 0.04, Y * 0.04, 141) - 0.5);
  // flange spill at the outer foot
  h += 0 ;
  // embossed field
  let emb = 0;
  if (rr < 0.74) {
    const [u, v] = rot(X, Y, SX, SY, 0.2);
    const st = sdStar(u, v, R * 0.5, 6, 2.5) - 4, ring = Math.abs(r - R * 0.64) - 3.4, dots = (() => { const k = Math.round((a + Math.PI) / (Math.PI / 6)); const ang = k * Math.PI / 6 - Math.PI; return Math.hypot(r * Math.cos(a - ang) - R * 0.64, r * Math.sin(a - ang)) - 4.5; })();
    const dd = Math.min(st, ring, dots * ((Math.round((a + Math.PI) / (Math.PI / 6)) % 2) ? 99 : 1));
    emb = clamp(0.5 - dd) * 9 * (1 - 0.4 * sstep(0, -14, st));
    const ctr = sstep(R * 0.1, R * 0.07, r); emb += ctr * 3;
  }
  h += emb;
  const k = 0.85 + 0.3 * fbm(X * 0.05, Y * 0.05, 142);
  const edgeDark = 0.75 + 0.25 * sstep(0, 0.4, e) + 0.12 * emb / 9;
  const w = k * edgeDark;
  put(i, h, 0.4 * w, 0.02 * w, 0.03 * w, 1.0, 55 + 40 * (emb > 3 ? 1 : 0), cov, 0.3 + 0.1 * (1 - e), 3);
});
// wax drips & splashes beside the seal
for (const [bx, by, br] of [[935, 2395, 14], [958, 2440, 8], [612, 2262, 11], [700, 2535, 9]]) ball(bx, by, br, 6, [0.5, 0.03, 0.04], 1.0, 70, 0.3);

// ---------- 6. ambient occlusion from the blurred heightfield ----------
function boxBlur(src, rad) {
  const tmp = new Float32Array(N), dst = new Float32Array(N), r = Math.max(1, Math.round(rad * S));
  for (let y = 0; y < H; y++) {
    let acc = 0; const row = y * W;
    for (let x = -r; x <= r; x++) acc += src[row + clamp(x, 0, W - 1)];
    for (let x = 0; x < W; x++) { tmp[row + x] = acc / (2 * r + 1); acc += src[row + Math.min(W - 1, x + r + 1)] - src[row + Math.max(0, x - r)]; }
  }
  for (let x = 0; x < W; x++) {
    let acc = 0;
    for (let y = -r; y <= r; y++) acc += tmp[clamp(y, 0, H - 1) * W + x];
    for (let y = 0; y < H; y++) { dst[y * W + x] = acc / (2 * r + 1); acc += tmp[Math.min(H - 1, y + r + 1) * W + x] - tmp[Math.max(0, y - r) * W + x]; }
  }
  return dst;
}
let hb1 = boxBlur(hgt, 14); hb1 = boxBlur(hb1, 14);
let hb2 = boxBlur(hgt, 55); hb2 = boxBlur(hb2, 55);

// ---------- 7. shading ----------
const cur = new Float32Array(N * 3);
const EL = 0.5;                                               // light elevation (rad)
const cE = Math.cos(EL), sE = Math.sin(EL), tE = Math.tan(EL);
const L2 = [0.66, -0.75]; { const m = Math.hypot(L2[0], L2[1]); L2[0] /= m; L2[1] /= m; }
const Lv = [L2[0] * cE, L2[1] * cE, sE];
const Hv = (() => { const v = [Lv[0], Lv[1], Lv[2] + 1]; const m = Math.hypot(...v); return v.map((q) => q / m); })();
const KEY = [1.0, 0.64, 0.30], FILL = [0.04, 0.10, 0.14];
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x, X = x / W, Y = y / H;
  const xm = x > 0 ? i - 1 : i, xp = x < W - 1 ? i + 1 : i, ym = y > 0 ? i - W : i, yp = y < H - 1 ? i + W : i;
  const hx = (hgt[xp] - hgt[xm]) * S / 2, hy = (hgt[yp] - hgt[ym]) * S / 2;
  const nl = Math.hypot(hx, hy, 1), nx = -hx / nl, ny = -hy / nl, nz = 1 / nl;
  // soft marched shadow towards the light
  let sh = 1;
  const h0 = hgt[i] + 1.2;
  for (let t = 2, stp = 2; t < 150 * S; t += stp, stp *= 1.06) {
    const sx = Math.round(x + L2[0] * t), sy = Math.round(y + L2[1] * t);
    if (sx < 0 || sy < 0 || sx >= W || sy >= H) break;
    const rz = h0 + tE * (t / S), d = rz - hgt[sy * W + sx];
    if (d < 0) { sh = 0; break; }
    sh = Math.min(sh, clamp(d / (0.1 * (t / S) + 1.5)));
  }
  const ao = (1 - 0.75 * clamp((hb1[i] - hgt[i]) / 26)) * (1 - 0.5 * clamp((hb2[i] - hgt[i]) / 40));
  // lamp pool: warm light concentrated under the lamp, falling off towards the top and edges
  const pdx = (X - 0.66) / 0.9, pdy = (Y - 0.68) / 0.62;
  const pool = 0.07 + 1.1 * Math.exp(-(pdx * pdx + pdy * pdy) * 2.4);
  const ndl = Math.max(0, nx * Lv[0] + ny * Lv[1] + nz * Lv[2]);
  const ndh = Math.max(0, nx * Hv[0] + ny * Hv[1] + nz * Hv[2]);
  const diff = ndl * sh * pool * 3.0;
  const sp = Math.pow(ndh, shin[i]) * spec[i] * sh * pool * (shin[i] > 80 ? 5 : 2.4);
  // reflected-lamp sheen on the varnish (shifts with the surface slope)
  const sheen = spec[i] * 0.85 * Math.exp(-(((X - 0.84 + nx * 2.6) / 0.46) ** 2 + ((Y - 0.62 + ny * 2.6) / 0.5) ** 2)) * sh * (0.4 + 0.6 * ao);
  const fill = 0.55 + 0.45 * nz;
  const A = [alb[i * 3], alb[i * 3 + 1], alb[i * 3 + 2]];
  const g = glow[i];
  for (let c = 0; c < 3; c++) {
    cur[i * 3 + c] = A[c] * (KEY[c] * diff * (0.35 + 0.65 * ao) + FILL[c] * fill * ao * (0.7 + 0.5 * pool) + g * KEY[c] * 0.55 * (0.5 + 0.5 * ao))
      + (c === 0 ? 1.0 : c === 1 ? 0.78 : 0.5) * (sp + sheen * 0.2);
  }
}

// ---------- 8. depth of field (tilted focal plane) ----------
const toRaw8 = (buf, k = 160) => { const r = Buffer.alloc(buf.length); for (let i = 0; i < buf.length; i++) r[i] = clamp(Math.round(buf[i] * k), 0, 255); return r; };
async function blurred(sigma) {
  const raw = await sharp(toRaw8(cur), { raw: { width: W, height: H, channels: 3 } }).blur(Math.max(0.5, sigma * S)).raw().toBuffer();
  const f = new Float32Array(N * 3); for (let i = 0; i < f.length; i++) f[i] = raw[i] / 160; return f;
}
const SIG = [0, 5, 14, 34];
const levels = [cur];
for (let k = 1; k < SIG.length; k++) levels.push(await blurred(SIG[k]));
const FY = 1900;
const sigmaAt = (Yr) => Yr < FY ? 38 * Math.pow((FY - Yr) / FY, 1.7) : 9 * Math.pow((Yr - FY) / (3120 - FY), 1.2);
const dof = new Float32Array(N * 3);
for (let y = 0; y < H; y++) {
  const sg = sigmaAt(y / S);
  let k = 0; while (k < SIG.length - 2 && sg > SIG[k + 1]) k++;
  const t = clamp((sg - SIG[k]) / (SIG[k + 1] - SIG[k]));
  const A = levels[k], B = levels[k + 1];
  for (let x = 0; x < W; x++) { const i = (y * W + x) * 3; for (let c = 0; c < 3; c++) dof[i + c] = lerp(A[i + c], B[i + c], t); }
}

// ---------- 9. defocused string-light bokeh in the calm top ----------
const cols = [[1.0, 0.62, 0.24], [1.0, 0.42, 0.18], [0.95, 0.15, 0.1], [1.0, 0.85, 0.55], [0.35, 0.8, 0.45]];
for (let k = 0; k < 30; k++) {
  const Xr = rnd() * 1440, Yr = Math.pow(rnd(), 1.4) * 1000, rad = 18 + 40 * rnd();
  const col = cols[Math.floor(rnd() * (rnd() < 0.5 ? 4 : 5))];
  const I = (0.1 + 0.26 * rnd()) * (1 - sstep(300, 1050, Yr));
  const cx = Xr * S, cy = Yr * S, R = rad * S;
  const x0 = Math.max(0, Math.floor(cx - R - 2)), x1 = Math.min(W - 1, Math.ceil(cx + R + 2));
  const y0 = Math.max(0, Math.floor(cy - R - 2)), y1 = Math.min(H - 1, Math.ceil(cy + R + 2));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const d = Math.hypot(x - cx, y - cy) / R; if (d > 1.02) continue;
    const w = (0.6 + 0.55 * sstep(0.6, 0.97, d)) * clamp((1 - d) * R + 0.5);
    const i = (y * W + x) * 3;
    dof[i] += col[0] * I * w; dof[i + 1] += col[1] * I * w; dof[i + 2] += col[2] * I * w;
  }
}

// ---------- 10. tone map, vignette, bloom, grain ----------
const fin = Buffer.alloc(N * 3);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = (y * W + x) * 3;
  const vx = x / W - 0.5, vy = y / H - 0.5;
  const vig = 1 - 0.38 * clamp((vx * vx * 1.4 + vy * vy * 0.9) * 2.2);
  const gr = (rnd() + rnd() - 1) * 3.2;
  for (let c = 0; c < 3; c++) {
    const v = dof[i + c] * vig;
    const tm = v / (1 + 0.55 * v);
    fin[i + c] = clamp(Math.round(Math.pow(clamp(tm * 1.45), 0.95) * 255 + gr), 0, 255);
  }
}
const base = await sharp(fin, { raw: { width: W, height: H, channels: 3 } }).png().toBuffer();
const glow1 = await sharp(base).blur(Math.max(1, 10 * S)).linear(0.34, 0).toBuffer();
const glow2 = await sharp(base).blur(Math.max(1, 55 * S)).linear(0.3, 0).toBuffer();
await sharp(base).composite([{ input: glow1, blend: 'screen' }, { input: glow2, blend: 'screen' }]).png().toFile(out);
console.log('wrote', out, W, H);
