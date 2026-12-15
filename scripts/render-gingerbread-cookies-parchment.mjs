#!/usr/bin/env node
// Code-rendered 4K phone wallpaper: Christmas gingerbread baking flat lay - a flooded star cookie with silver dragees, a green-iced tree,
// a gingerbread man with piped outline, a steel star cutter and scattered sprinkles on crinkled baking parchment over dark slate, floured, lit by a low warm lamp.
// Technique: one z-buffered heightfield; cookies are signed-distance shapes (star, polygon tree, smooth-union gingerbread man) whose rounded dough profile,
// bake gradient (pale centre, dark edge), spice speckle and flour dust come from the SDF depth; piped icing = raised tube bands along SDF offsets, flooded icing = glossy
// domes; ball dragees/candies; finite-difference normals, marched soft shadows, blurred-height AO, warm lamp pool, tilted-plane depth of field, string-light bokeh, bloom, grain.
// Usage: node scripts/render-gingerbread-cookies-parchment.mjs <out.png> [scale]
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

// ---------- 1. dark slate board ----------
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const X = x / S, Y = y / S, i = y * W + x;
  const fine = hash(x, y, 3), mid = fbm(X * 0.012, Y * 0.012, 9), lo = fbm(X * 0.003, Y * 0.003, 12), st = vnoise(X * 0.004, Y * 0.05, 14);
  const m = (0.6 + 0.6 * lo) * (0.8 + 0.4 * mid) * (0.9 + 0.2 * st) * (0.92 + 0.16 * fine);
  alb[i * 3] = 0.055 * m; alb[i * 3 + 1] = 0.075 * m; alb[i * 3 + 2] = 0.1 * m;
  hgt[i] = 1.2 * mid + 0.5 * fine;
  spec[i] = 0.1; shin[i] = 14;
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

// ---------- 2. baking parchment ----------
const PX = 720, PY = 1930, PR = -0.09, pc = Math.cos(PR), ps = Math.sin(PR);
const PU = 560, PV = 800;
loop(PX - 900, PY - 900, PX + 900, PY + 900, (X, Y, i) => {
  const dx = X - PX, dy = Y - PY, u = dx * pc + dy * ps, v = -dx * ps + dy * pc;
  const wob = 14 * (fbm(u * 0.004 + 3, v * 0.004, 40) - 0.5);
  const d = Math.max(Math.abs(u) - PU, Math.abs(v) - PV) + wob;
  if (d > 1) return;
  const cov = clamp(0.5 - d);
  // crinkles: ridged noise, a couple of long folds
  const r1 = 1 - Math.abs(2 * fbm(u * 0.012 + 1, v * 0.012, 41) - 1), r2 = 1 - Math.abs(2 * fbm(u * 0.03, v * 0.03 + 5, 43) - 1);
  const fold = Math.exp(-((u * 0.86 + v * 0.5 + 120) ** 2) / 300) * 3.5 + Math.exp(-((u * 0.2 - v * 0.98 - 420) ** 2) / 220) * 2.6;
  const h = 3 + 1.3 * Math.pow(r1, 2.5) + 0.35 * Math.pow(r2, 4) + 3.5 * fbm(u * 0.005, v * 0.005, 53) + fold + 7 * sstep(-30, 0, d) * (0.6 + 0.4 * vnoise(u * 0.02, v * 0.02, 45));
  const grain = 0.9 + 0.2 * vnoise(u * 0.5, v * 0.5, 47) + 0.06 * hash(Math.floor(u), Math.floor(v), 49);
  const fade = 0.88 + 0.14 * fbm(u * 0.006, v * 0.006, 51) + 0.12 * Math.pow(r1, 3);
  put(i, h, 0.58 * grain * fade, 0.47 * grain * fade, 0.32 * grain * fade, 0.28, 22, cov, 0.0, 1);
});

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

// ---------- cookie painter ----------
const T = 24, EDGE = 12;                                 // dough thickness and rounded edge radius
function cookie(sdf, bb, o) {
  const [x0, y0, x1, y1] = bb;
  loop(x0, y0, x1, y1, (X, Y, i) => {
    const dn = 1.6 * (fbm(X * 0.07, Y * 0.07, 70) - 0.5) + 0.8 * (vnoise(X * 0.4, Y * 0.4, 71) - 0.5);
    const d = sdf(X, Y) + dn;
    if (d > 1) return;
    const cov = clamp(0.5 - d), depth = -d;
    const e = clamp(depth / EDGE), prof = 1 - Math.pow(1 - e, 2.3);
    const base = hgt[i] > 0 ? Math.min(hgt[i], 8) : 3;
    const gr = fbm(X * 0.09, Y * 0.09, 73), crum = vnoise(X * 0.5, Y * 0.5, 75), sp = hash(Math.floor(X * 0.9), Math.floor(Y * 0.9), 77);
    let h = base + T * prof + 1.5 * (gr - 0.5) + 1.2 * (crum - 0.5) + 0.8 * Math.sin(X * 0.02 + Y * 0.013);
    // bake gradient: pale centre, deep brown edge, uneven
    const bake = clamp(1 - depth / (o.bakeW * (0.8 + 0.5 * fbm(X * 0.02, Y * 0.02, 79))));
    let r = lerp(o.c0[0], o.c1[0], bake), g = lerp(o.c0[1], o.c1[1], bake), b = lerp(o.c0[2], o.c1[2], bake);
    const tx = 0.86 + 0.28 * gr + 0.1 * crum;
    r *= tx; g *= tx; b *= tx;
    if (sp > 0.992) { r *= 0.45; g *= 0.4; b *= 0.35; }          // spice speckle
    if (sp < 0.004) { r += 0.2; g += 0.17; b += 0.12; }          // sugar crystal
    put(i, h, r, g, b, 0.07, 10, cov, 0, 2);
    if (o.icing) o.icing(X, Y, i, depth, h);
  });
}
// icing helpers: piped band along an SDF offset
function tube(i, X, Y, depth, off, w, h, col, k = 0) {
  const ww = (w / 2) * (0.84 + 0.3 * vnoise(X * 0.05, Y * 0.05, 83 + k));
  const dd = depth + 1.4 * (vnoise(X * 0.09, Y * 0.09, 85 + k) - 0.5) * 2 - off;
  const u = dd / ww; if (Math.abs(u) > 1.05) return false;
  const q = Math.sqrt(Math.max(0, 1 - Math.min(1, u * u)));
  const cov = clamp((1 - Math.abs(u)) * ww + 0.5);
  const lt = 0.96 + 0.06 * vnoise(X * 0.3, Y * 0.3, 87);
  put(i, h + 2 + ww * 0.8 * q, col[0] * lt, col[1] * lt, col[2] * lt, 0.9, 60, cov, 0.12, 3);
  return true;
}
const WHITE = [0.9, 0.9, 0.86], GREEN = [0.1, 0.4, 0.18];
function flood(i, X, Y, depth, off, h, col) {
  const cov = clamp((depth - off) * 1.2 + 0.5); if (cov <= 0) return;
  const bulge = 3.6 * sstep(off, off + 14, depth), lt = 0.97 + 0.05 * vnoise(X * 0.02, Y * 0.02, 89);
  put(i, h + 1.5 + bulge, col[0] * lt, col[1] * lt, col[2] * lt, 0.95, 70, cov, 0.12, 3);
}

// ---- 3a. big flooded star ----
const ST = { x: 760, y: 1480, r: 330, a: 0.2 };
const starSdf = (X, Y) => { const [u, v] = rot(X, Y, ST.x, ST.y, ST.a); return sdStar(u, v, ST.r - 16, 5, 2.9) - 16; };
cookie(starSdf, [ST.x - 360, ST.y - 360, ST.x + 360, ST.y + 360], {
  c0: [0.44, 0.21, 0.075], c1: [0.2, 0.08, 0.028], bakeW: 34,
  icing: (X, Y, i, depth, h) => {
    flood(i, X, Y, depth, 30, h + T * 0 - 1, WHITE);
    tube(i, X, Y, depth, 26, 10, h, WHITE, 1);
  },
});
{ // dragees around the star's inner offset, red candy centre
  const top = T + 3;
  const ring = [];
  for (let k = 0; k < 10; k++) { const a = ST.a + (k / 10) * Math.PI * 2 + Math.PI / 10; ring.push(unrot(Math.cos(a - Math.PI / 2) * 150 + 0, Math.sin(a - Math.PI / 2) * 150, ST.x, ST.y, 0)); }
  const b0 = snapAt(hgt, ST.x, ST.y);
  for (let k = 0; k < 5; k++) { const a = ST.a + (k / 5) * Math.PI * 2 - Math.PI / 2; const [xx, yy] = [ST.x + Math.cos(a) * 205, ST.y + Math.sin(a) * 205]; ball(xx, yy, 13, snapAt(hgt, xx, yy) - 6, SILVER, 1.0, 140, 0.0); }
  for (let k = 0; k < 5; k++) { const a = ST.a + ((k + 0.5) / 5) * Math.PI * 2 - Math.PI / 2; const [xx, yy] = [ST.x + Math.cos(a) * 98, ST.y + Math.sin(a) * 98]; ball(xx, yy, 9, snapAt(hgt, xx, yy) - 4, SILVER, 1.0, 140, 0.0); }
  ball(ST.x, ST.y, 28, b0 - 14, RED, 1.0, 150, 0.2);
  void top; void ring;
}

// ---- 3b. green-iced tree ----
const TR = { x: 380, y: 2190, a: -0.2, s: 1.2 };
const treePts = [[0, -250], [-80, -125], [-48, -125], [-135, -20], [-80, -20], [-190, 105], [-42, 105], [-42, 165], [42, 165], [42, 105], [190, 105], [80, -20], [135, -20], [48, -125], [80, -125]];
const treeSdf = (X, Y) => { const [u, v] = rot(X, Y, TR.x, TR.y, TR.a); return sdPoly(u / TR.s, v / TR.s, treePts) * TR.s - 8; };
cookie(treeSdf, [TR.x - 340, TR.y - 380, TR.x + 340, TR.y + 320], {
  c0: [0.42, 0.2, 0.07], c1: [0.2, 0.08, 0.03], bakeW: 28,
  icing: (X, Y, i, depth, h) => {
    flood(i, X, Y, depth, 17, h - 1, GREEN);
    tube(i, X, Y, depth, 13, 7.5, h, WHITE, 2);
  },
});
{
  const L = (u, v) => unrot(u * TR.s, v * TR.s, TR.x, TR.y, TR.a);
  const garl = [[-60, -80, 'w'], [-20, -70, 'r'], [25, -82, 'w'], [60, -64, 'r'], [-110, 10, 'r'], [-60, 25, 'w'], [-5, 14, 'r'], [50, 28, 'w'], [105, 12, 'r'], [-150, 130, 'w'], [-100, 140, 'r'], [-60, 70, 'g'], [60, 62, 'g'], [100, 138, 'w'], [150, 128, 'r'], [0, -170, 'w'], [-30, -190, 'g'], [-8, -55, 'g'], [-62, -170 + 90, 'g']];
  for (const [u, v, c] of garl) { const [xx, yy] = L(u, v); const col = c === 'w' ? WHITE : c === 'r' ? RED : GOLD; ball(xx, yy, c === 'w' ? 8.5 : 9.5, snapAt(hgt, xx, yy) - 4, col, 1.0, 130, 0.1); }
  const [sx, sy] = L(0, -222); ball(sx, sy, 15, snapAt(hgt, sx, sy) - 4, GOLD, 1.0, 160, 0.15);
}

// ---- 3c. gingerbread man ----
const GM = { x: 1010, y: 2200, a: 0.42, s: 1.3 };
const gmSdf = (X, Y) => {
  const [u0, v0] = rot(X, Y, GM.x, GM.y, GM.a), u = u0 / GM.s, v = v0 / GM.s;
  let d = Math.hypot(u, v + 170) - 66;
  d = smin(d, sdCap(u, v, 0, -100, 0, 50, 62), 30);
  for (const sg of [-1, 1]) {
    d = smin(d, sdCap(u, v, sg * 25, -92, sg * 165, -135, 33), 28);
    d = smin(d, sdCap(u, v, sg * 32, 40, sg * 92, 172, 38), 26);
  }
  return d * GM.s;
};
cookie(gmSdf, [GM.x - 420, GM.y - 420, GM.x + 420, GM.y + 420], {
  c0: [0.4, 0.185, 0.065], c1: [0.19, 0.075, 0.026], bakeW: 30,
  icing: (X, Y, i, depth, h) => { tube(i, X, Y, depth, 17, 8.5, h, WHITE, 3); },
});
{
  const L = (u, v) => unrot(u * GM.s, v * GM.s, GM.x, GM.y, GM.a);
  for (const [u, v, col, r] of [[-22, -182, WHITE, 9], [22, -182, WHITE, 9]]) { const [xx, yy] = L(u, v); ball(xx, yy, r, snapAt(hgt, xx, yy) - 4, col, 1, 120, 0.05); }
  for (let k = 0; k < 7; k++) { const a = (k / 6) * Math.PI * 0.8 + Math.PI * 0.1; const [xx, yy] = L(Math.cos(a) * 24 * (k % 6 === 0 ? 1.0 : 1) - 0, -148 + Math.sin(a) * 15); ball(xx, yy, 4.5, snapAt(hgt, xx, yy) - 2, RED, 1, 120, 0.05); }
  for (const v of [-62, -12, 38]) { const [xx, yy] = L(0, v); ball(xx, yy, 15, snapAt(hgt, xx, yy) - 6, v === -12 ? [0.1, 0.4, 0.2] : RED, 1, 150, 0.15); }
}

// ---- 3d. two small cookies (out of focus, upper area) ----
const SM1 = { x: 1160, y: 1130, a: -0.3, r: 150 };
cookie((X, Y) => { const [u, v] = rot(X, Y, SM1.x, SM1.y, SM1.a); return sdStar(u, v, SM1.r - 10, 5, 2.7) - 10; }, [SM1.x - 190, SM1.y - 190, SM1.x + 190, SM1.y + 190], {
  c0: [0.43, 0.2, 0.07], c1: [0.2, 0.08, 0.03], bakeW: 26,
  icing: (X, Y, i, depth, h) => { tube(i, X, Y, depth, 15, 8, h, WHITE, 4); },
});
const SM2 = { x: 250, y: 1230, r: 125 };
cookie((X, Y) => { const a = Math.atan2(Y - SM2.y, X - SM2.x); return Math.hypot(X - SM2.x, Y - SM2.y) - (SM2.r + 7 * Math.cos(a * 14)); }, [SM2.x - 160, SM2.y - 160, SM2.x + 160, SM2.y + 160], {
  c0: [0.44, 0.21, 0.075], c1: [0.2, 0.08, 0.028], bakeW: 24,
  icing: (X, Y, i, depth, h) => { flood(i, X, Y, depth, 22, h - 1, [0.62, 0.05, 0.07]); tube(i, X, Y, depth, 18, 6, h, WHITE, 5); },
});

// ---- 3e. steel star cutter lying flat ----
{
  const CX = 1090, CY = 2780, CA = 0.5, CR = 190, CH = 40;
  const snap = Float32Array.from(hgt);
  loop(CX - 260, CY - 260, CX + 260, CY + 260, (X, Y, i) => {
    const [u, v] = rot(X, Y, CX, CY, CA);
    const d = sdStar(u, v, CR - 6, 5, 3.0) - 6;
    const wall = Math.abs(d + 2) - 2.4;                                // thin wall
    const fl = d > 0 ? d - 18 : 99;                                    // outer flange
    const lt = 0.85 + 0.2 * vnoise(X * 0.05, Y * 0.5, 91);
    if (wall < 1) put(i, snap[i] + CH + 2 * (1 - Math.abs(d + 2) / 3), 0.95 * lt, 0.97 * lt, 1.0 * lt, 1.0, 100, clamp(0.5 - wall), 0, 3);
    else if (d > 4 && fl < 0.5 && d < 18) { const k = (d - 4) / 14; put(i, snap[i] + CH - 2 + 2.2 * Math.sin(Math.PI * k), 0.9 * lt, 0.92 * lt, 0.96 * lt, 1.0, 90, clamp(0.5 - Math.abs(k - 0.5) * 1.0 + 0.5), 0, 3); }
  });
}

// ---- 3f. sprinkles and flour-dusted crumbs on the parchment ----
for (let k = 0; k < 90; k++) {
  const X = 220 + rnd() * 1000, Y = 1180 + rnd() * 1500, a = rnd() * Math.PI;
  if (snapAt(kind, X, Y) !== 1 && snapAt(kind, X, Y) !== 0) continue;
  const c = [[0.62, 0.05, 0.06], [0.88, 0.88, 0.84], [0.1, 0.42, 0.2], [0.82, 0.58, 0.16]][Math.floor(rnd() * 4)];
  const ca = Math.cos(a), sa = Math.sin(a), Ln = 9 + 5 * rnd(), r = 3.4;
  const h0 = snapAt(hgt, X, Y);
  loop(X - Ln - 4, Y - Ln - 4, X + Ln + 4, Y + Ln + 4, (xx, yy, i) => {
    const dd = sdCap(xx, yy, X - ca * Ln / 2, Y - sa * Ln / 2, X + ca * Ln / 2, Y + sa * Ln / 2, r); if (dd > 0.5) return;
    const p = Math.sqrt(Math.max(0, 1 - ((dd + r) / r) ** 2));
    put(i, h0 + 1 + r * 1.1 * p, c[0], c[1], c[2], 0.7, 60, clamp(0.5 - dd), 0.05, 3);
  });
}

// ---------- 3g. flour dust (clumps + speckle) on board, parchment and dough ----------
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x; if (kind[i] === 3) continue;
  const X = x / S, Y = y / S;
  const cl = sstep(0.6, 0.86, fbm(X * 0.009 + 2, Y * 0.009, 95)), cl2 = sstep(0.5, 0.8, fbm(X * 0.03, Y * 0.03, 97));
  const sp = hash(x, y, 99), spk = sp > 0.986 ? 1 : 0;
  const amt = (kind[i] === 0 ? 0.55 : kind[i] === 1 ? 0.3 : 0.38) * (cl * cl2 * (0.5 + 0.5 * hash(x, y, 101)) + 0.5 * spk * (0.3 + cl));
  const w = clamp(amt);
  alb[i * 3] = lerp(alb[i * 3], 0.9, w); alb[i * 3 + 1] = lerp(alb[i * 3 + 1], 0.87, w); alb[i * 3 + 2] = lerp(alb[i * 3 + 2], 0.8, w);
  hgt[i] += 0.5 * w;
}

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
