#!/usr/bin/env node
// Code-rendered 4K phone wallpaper: a Christmas orange pomander - an orange with pitted peel studded with cloves, wrapped in a green velvet ribbon,
// with a backlit dried orange slice, cinnamon quills, star anise and a fir sprig on dark linen, raked by a low warm lamp.
// Technique: one z-buffered heightfield; foreshortened Voronoi pore dimples on a sphere, cloves as capsule + ball-head + 4 calyx petals placed on a
// latitude/longitude lattice and oriented along the surface normal; linen weave; finite-difference normals, marched soft shadows, AO, tilted-plane DOF, bokeh.
// Usage: node scripts/render-orange-pomander-cloves.mjs <out.png> [scale]
import sharp from 'sharp';

const S = Number(process.argv[3] || 1);
const W = Math.round(1440 * S), H = Math.round(3120 * S);
const out = process.argv[2] || 'cookies.png';
let seed = 20261216;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (a, b, c = 0) => { let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 1274126177)) >>> 0; h = (Math.imul(h ^ (h >>> 13), 1274126177)) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vnoise = (x, y, z = 0) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi; const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy); const a = hash(xi, yi, z), b = hash(xi + 1, yi, z), c = hash(xi, yi + 1, z), d = hash(xi + 1, yi + 1, z); return lerp(lerp(a, b, sx), lerp(c, d, sx), sy); };
const fbm = (x, y, z = 0) => vnoise(x, y, z) * 0.5 + vnoise(x * 2.03, y * 2.03, z + 7) * 0.27 + vnoise(x * 4.1, y * 4.1, z + 13) * 0.15 + vnoise(x * 8.3, y * 8.3, z + 19) * 0.08;


const N = W * H;
const hgt = new Float32Array(N), alb = new Float32Array(N * 3), spec = new Float32Array(N), shin = new Float32Array(N), glow = new Float32Array(N);
const kind = new Uint8Array(N);
// ---------- 1b. dark linen table (replaces walnut) ----------
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const X = x / S, Y = y / S, i = y * W + x, P = 4.2;
  const jx = 0.5 * fbm(X * 0.02, Y * 0.3, 90), jy = 0.5 * fbm(X * 0.3, Y * 0.02, 91);
  const a = 0.5 + 0.5 * Math.cos(2 * Math.PI * (X / P + jx)), b = 0.5 + 0.5 * Math.cos(2 * Math.PI * (Y / P + jy));
  const over = (Math.floor(X / P) + Math.floor(Y / P)) & 1;
  const wv = over ? a : b;
  const slub = fbm(X * 0.01, Y * 0.5, 92) * 0.5 + fbm(X * 0.5, Y * 0.01, 93) * 0.5;
  const lo = fbm(X * 0.003, Y * 0.003, 94);
  const m = (0.62 + 0.5 * wv) * (0.75 + 0.55 * slub) * (0.8 + 0.4 * lo);
  alb[i * 3] = 0.075 * m; alb[i * 3 + 1] = 0.11 * m; alb[i * 3 + 2] = 0.095 * m;
  hgt[i] = 1.1 * wv + 0.8 * slub + 1.5 * lo;
  spec[i] = 0.05; shin[i] = 12;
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
const rot = (X, Y, cx, cy, a) => { const c = Math.cos(a), s = Math.sin(a), dx = X - cx, dy = Y - cy; return [dx * c + dy * s, -dx * s + dy * c]; };
const sdCap = (px, py, ax, ay, bx, by, r) => { const pax = px - ax, pay = py - ay, bax = bx - ax, bay = by - ay; const h = clamp((pax * bax + pay * bay) / (bax * bax + bay * bay)); return Math.hypot(pax - bax * h, pay - bay * h) - r; };
function ball(cx, cy, rad, h0, col, sp, sh, gl = 0.1, zs = 1) {
  loop(cx - rad - 2, cy - rad - 2, cx + rad + 2, cy + rad + 2, (X, Y, i) => {
    const d = Math.hypot(X - cx, Y - cy); if (d > rad + 0.5) return;
    const q = Math.sqrt(Math.max(0, 1 - (d / rad) ** 2)), lt = 0.86 + 0.22 * vnoise(X * 0.4, Y * 0.4, 61);
    put(i, h0 + rad * zs * q, col[0] * lt, col[1] * lt, col[2] * lt, sp, sh, clamp(rad - d + 0.5), gl, 3);
  });
}

// ---------- 2. the pomander: an orange with pitted peel ----------
const CX = 720, CY = 1860, R = 420, ZS = 0.8;
const sphH = (X, Y) => { const d = Math.hypot(X - CX, Y - CY); return d >= R ? 0 : 3 + ZS * R * Math.sqrt(1 - (d / R) ** 2); };
// pore cells: jittered grid, each pore a small dimple with a darker, oilier floor
const PC = 7;
loop(CX - R - 4, CY - R - 4, CX + R + 4, CY + R + 4, (X, Y, i) => {
  const d = Math.hypot(X - CX, Y - CY); if (d > R + 0.7) return;
  const cov = clamp(R - d + 0.5), q = Math.sqrt(Math.max(0, 1 - (d / R) ** 2));
  // foreshortened pores: cell size shrinks toward the limb (sphere-ish mapping)
  const dx = (X - CX) / R, dy = (Y - CY) / R, th = Math.asin(Math.min(0.999, d / R));
  const k = d < 1e-3 ? 1 : (th / (d / R));            // arc-length stretch factor
  const u = CX + (X - CX) * k * 0.95, v = CY + (Y - CY) * k * 0.95;
  const gx = Math.floor(u / PC), gy = Math.floor(v / PC);
  let best = 9, best2 = 9;
  for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
    const cx = (gx + ox + 0.15 + 0.7 * hash(gx + ox, gy + oy, 201)) * PC, cy = (gy + oy + 0.15 + 0.7 * hash(gx + ox, gy + oy, 202)) * PC;
    const dd = Math.hypot(u - cx, v - cy) / PC * (0.8 + 0.5 * hash(gx + ox, gy + oy, 203));
    if (dd < best) { best2 = best; best = dd; } else if (dd < best2) best2 = dd;
  }
  const pore = sstep(0.5, 0.1, best);                      // 1 inside a dimple
  const ridge = sstep(0.0, 0.25, best2 - best);              // raised walls between pores
  const lo = fbm(X * 0.006, Y * 0.006, 204), mid = fbm(X * 0.03, Y * 0.03, 205);
  const t = clamp(0.35 + 0.9 * lo - 0.25 * mid);
  const kk = 0.9 + 0.2 * mid;
  const r = lerp(0.92, 0.7, t) * kk * (1 - 0.3 * pore), g = lerp(0.36, 0.17, t) * kk * (1 - 0.4 * pore), b = lerp(0.03, 0.012, t) * kk;
  const h = 3 + ZS * R * q - 3.2 * pore + 1.0 * ridge + 1.2 * (mid - 0.5);
  put(i, h, r, g, b, 0.42 - 0.3 * pore, 30 + 25 * (1 - pore), cov, 0.2 + 0.1 * lo, 3);
});

// ---------- 3. green velvet ribbon over the pomander with two tails ----------
const RW = 62;
const xc = (Y) => Y < CY - R ? CX - 0.0006 * (CY - R - Y) ** 2 : Y > CY + R ? CX + 0.0008 * (Y - CY - R) ** 2 : CX;
const TOP = 1150, BOT = 2700;
loop(CX - 360, TOP - 4, CX + 460, BOT + 4, (X, Y, i) => {
  const c = xc(Y), slope = Y < CY - R ? 0.0012 * (CY - R - Y) : Y > CY + R ? 0.0016 * (Y - CY - R) : 0;
  const u = (X - c) * Math.cos(Math.atan(slope));
  const endTop = Y - TOP, endBot = BOT - Y;
  const notchT = endTop < 0.5 * Math.abs(u) * 0 + 70 * (1 - Math.abs(u) / RW) && Y < CY ? 1 : 0;       // V cut at the upper tail
  const notchB = endBot < 80 * (1 - Math.abs(u) / RW) && Y > CY ? 1 : 0;
  if (notchT || notchB) return;
  const wob = 1.5 * (fbm(Y * 0.02, 3, 210) - 0.5);
  const d = Math.abs(u) - RW + wob;
  if (d > 1 || endTop < 0 || endBot < 0) return;
  const cov = clamp(0.5 - d) * clamp(endTop + 0.5) * clamp(endBot + 0.5);
  const onSph = Math.hypot(X - CX, Y - CY) < R - 1;
  const lay = Y < CY - R ? 1 : 0;
  const wr = 2.2 * (fbm(X * 0.02, Y * 0.05, 211) - 0.5) + 1.3 * Math.sin(Y * 0.045 + (lay ? 1 : 2)) * (onSph ? 0 : 1);
  const base = onSph ? sphH(X, Y) + 2.8 : 5 + wr + 3 * sstep(CY - R - 60, CY - R, Y) * (Y < CY ? 1 : 0) * 0;
  const edge = 1 - 0.3 * sstep(-14, 0, d), pile = 0.88 + 0.22 * vnoise(X * 1.3, Y * 0.35, 212) + 0.1 * (hash(Math.floor(X), Math.floor(Y), 213) - 0.5);
  const cen = 0.85 + 0.25 * sstep(RW, 0, Math.abs(u));
  const kc = pile * edge * cen;
  put(i, base, 0.012 * kc, 0.1 * kc, 0.04 * kc, 0.12, 8, cov, 0.0, 3);
});

// ---------- 4. cloves pressed into the peel (4 petals around a ball head) ----------
function clove(bx, by, bz, tx, ty, tz, rotA = 0, big = 1) {
  const L = Math.hypot(tx - bx, ty - by);
  const steps = Math.max(2, Math.ceil(L / 1.4));
  for (let s = 0; s <= steps; s++) {
    const t = s / steps, r = 3.0 * big * (0.8 + 0.5 * t);
    ball(lerp(bx, tx, t), lerp(by, ty, t), r, lerp(bz, tz, t) - r * 0.4, [0.12, 0.055, 0.025], 0.4, 30, 0, 1);
  }
  ball(tx, ty, 7.4 * big, tz - 1, [0.17, 0.075, 0.032], 0.45, 36, 0, 1.0);
  for (let p = 0; p < 4; p++) { const a = rotA + p * Math.PI / 2 + 0.5; ball(tx + 6.2 * big * Math.cos(a), ty + 6.2 * big * Math.sin(a), 3.6 * big, tz - 2, [0.13, 0.06, 0.028], 0.35, 30, 0, 0.9); }
  ball(tx, ty, 3.0 * big, tz + 3.4 * big, [0.22, 0.1, 0.045], 0.5, 40, 0, 0.8);
}
{
  const dTh = 0.094;
  for (let th = 0.1; th < 1.38; th += dTh) {
    const n = Math.max(1, Math.round(2 * Math.PI * Math.sin(th) / dTh));
    const ring = Math.round(th / dTh), off = (ring % 2) * 0.5;
    for (let k = 0; k < n; k++) {
      const ph = ((k + off) / n) * 2 * Math.PI + 0.02 * (hash(ring, k, 220) - 0.5);
      const t2 = th + 0.012 * (hash(ring, k, 221) - 0.5);
      const bx = CX + R * Math.sin(t2) * Math.cos(ph), by = CY + R * Math.sin(t2) * Math.sin(ph);
      if (Math.abs(bx - CX) < RW + 16 && Math.abs(by - CY) < R) continue;           // ribbon channel
      const score = (bx - CX) * 0.8 - (by - CY) * 0.55 + 85 * Math.sin((by - CY) / 120 + 1) + 150 * (hash(ring, k, 222) - 0.5);
      if (score > 250) continue;
      const bz = 3 + ZS * R * Math.cos(t2), len = 9 + 3 * hash(ring, k, 223);
      const nx = Math.sin(t2) * Math.cos(ph), ny = Math.sin(t2) * Math.sin(ph), nz = Math.cos(t2) * ZS;
      clove(bx, by, bz - 4, bx + nx * len, by + ny * len, bz + nz * len + 1, hash(ring, k, 224) * 6, 0.95 + 0.15 * hash(ring, k, 225));
    }
  }
}

// ---------- 5. dried orange slice (backlit, upper right) ----------
{
  const SX = 1185, SY = 1195, SR = 150, NS = 10;
  loop(SX - SR - 4, SY - SR - 4, SX + SR + 4, SY + SR + 4, (X, Y, i) => {
    const dx = X - SX, dy = Y - SY, r = Math.hypot(dx, dy) + 2.5 * (fbm(X * 0.05, Y * 0.05, 230) - 0.5);
    if (r > SR + 1) return;
    const cov = clamp(SR - r + 0.5), a = Math.atan2(dy, dx), f = (a + Math.PI) / (2 * Math.PI) * NS, fr = f - Math.floor(f);
    const wallD = Math.min(fr, 1 - fr) * r * 2 * Math.PI / NS;                 // px to the nearest wall
    const rind = sstep(SR - 17, SR - 10, r), pith = sstep(SR - 24, SR - 17, r) * (1 - rind);
    const inner = sstep(20, 12, r);
    const wall = sstep(2.8, 0.6, wallD) * (1 - rind);
    const ves = 0.8 + 0.4 * vnoise(r * 0.9, a * r * 0.35, 231) + 0.2 * (hash(Math.floor(X / 2), Math.floor(Y / 2), 232) - 0.5);
    let R_ = lerp(1.0, 0.86, wall) * ves, G_ = lerp(0.5, 0.62, wall) * ves, B_ = lerp(0.06, 0.2, wall) * ves;
    R_ = lerp(R_, 0.8, rind); G_ = lerp(G_, 0.3, rind); B_ = lerp(B_, 0.04, rind);
    R_ = lerp(R_, 0.95, pith * 0.7); G_ = lerp(G_, 0.7, pith * 0.7); B_ = lerp(B_, 0.35, pith * 0.7);
    const h = 5 + 2.5 * wall + 4 * rind + 2.5 * (1 - sstep(0, 14, SR - r)) - 1.5 * inner;
    put(i, h, R_, G_, B_, 0.3, 24, cov, 0.55 * (1 - rind) * (1 - 0.7 * wall), 3);
  });
}

// ---------- 6. fir sprig (upper left) ----------
{
  const P0 = [-40, 1560], P1 = [120, 1300], P2 = [330, 1330], P3 = [560, 1110];
  const bez = (t) => { const a = (1 - t) ** 3, b = 3 * (1 - t) ** 2 * t, c = 3 * (1 - t) * t * t, d = t ** 3; return [a * P0[0] + b * P1[0] + c * P2[0] + d * P3[0], a * P0[1] + b * P1[1] + c * P2[1] + d * P3[1]]; };
  const needles = [];
  for (let t = 0.04; t < 1; t += 0.0085) {
    const [x, y] = bez(t), [x2, y2] = bez(Math.min(1, t + 0.01)), dir = Math.atan2(y2 - y, x2 - x);
    const len = 135 * (1 - 0.5 * t) * (0.8 + 0.4 * rnd());
    for (const sg of [-1, 1]) for (let k = 0; k < 2; k++) {
      const a = dir + sg * (0.75 + 0.28 * rnd()) + (k ? sg * 0.12 : 0), L = len * (k ? 0.85 : 1);
      needles.push({ x, y, a, L, z: 10 + 10 * rnd() + k * 3, g: 0.8 + 0.4 * rnd(), tt: t });
    }
  }
  needles.sort(() => rnd() - 0.5);
  for (let t = 0; t < 1; t += 0.0012) { const [x, y] = bez(t); loop(x - 7, y - 7, x + 7, y + 7, (xx, yy, i) => { const d = Math.hypot(xx - x, yy - y); if (d > 6) return; const q = Math.sqrt(Math.max(0, 1 - (d / 6) ** 2)); put(i, 12 + 5 * q, 0.24 + 0.05 * hash(Math.floor(xx), Math.floor(yy), 4), 0.12, 0.07, 0.2, 18, clamp(6.3 - d), 0, 3); }); }
  for (const nd of needles) {
    const ca = Math.cos(nd.a), sa = Math.sin(nd.a), r = 2.7 * (1 - 0.4 * nd.tt);
    const ex = nd.x + ca * nd.L, ey = nd.y + sa * nd.L, g = nd.g;
    loop(Math.min(nd.x, ex) - 5, Math.min(nd.y, ey) - 5, Math.max(nd.x, ex) + 5, Math.max(nd.y, ey) + 5, (xx, yy, i) => {
      const pax = xx - nd.x, pay = yy - nd.y, h = clamp((pax * ca + pay * sa) / nd.L), d = Math.hypot(pax - ca * nd.L * h, pay - sa * nd.L * h) - r * (1 - 0.6 * h);
      if (d > 0.6) return;
      const q = Math.sqrt(Math.max(0, 1 - ((d + r) / r) ** 2)), tip = 1 - 0.35 * sstep(0.8, 1, h);
      put(i, nd.z + 8 * h + 3.5 * q, 0.05 * g * tip, (0.22 + 0.08 * h) * g * tip, 0.085 * g * tip, 0.5, 40, clamp(0.5 - d), 0, 3);
    });
  }
}

// ---------- 7. cinnamon quills and loose cloves ----------
function quill(cx, cy, a, HL, r0) {
  loop(cx - HL - 40, cy - HL - 40, cx + HL + 40, cy + HL + 40, (X, Y, i) => {
    const [u, v] = rot(X, Y, cx, cy, a);
    const rr = r0 * (1 + 0.05 * Math.sin(u * 0.03));
    const d = Math.max(Math.abs(u) - HL, Math.abs(v) - rr); if (d > 1) return;
    const cov = clamp(0.5 - d), s = clamp(v / rr, -1, 1), q = Math.sqrt(1 - s * s);
    const fib = fbm(u * 0.02, v * 0.6, 240), fib2 = vnoise(u * 0.3, v * 1.8, 241);
    const seam = Math.exp(-((v / rr - 0.35) ** 2) / 0.004) * 0.5;                       // overlap seam of the rolled bark
    const k = (0.75 + 0.5 * fib) * (0.9 + 0.2 * fib2) * (1 - seam * 0.5);
    const endcap = sstep(HL - 4, HL, Math.abs(u)) * 0.5;
    put(i, 4 + rr * 0.95 * q - 2 * seam, 0.5 * k * (1 - endcap), 0.22 * k * (1 - endcap), 0.075 * k * (1 - endcap), 0.28, 22, cov, 0.02, 3);
  });
}
quill(1060, 2560, -0.5, 230, 25);
quill(1100, 2640, -0.62, 215, 22);
quill(300, 2700, 0.32, 240, 24);
for (const [x, y, a] of [[620, 2440, 0.4], [545, 2500, 2.1], [905, 2420, 3.9], [455, 2300, 1.2], [760, 2460, 5.2], [1000, 2310, 0.9]]) {
  const L = 34; clove(x, y, 2, x + Math.cos(a) * L, y + Math.sin(a) * L, 6, a, 1.1);
}
// two star anise pods (eight boat-shaped carpels)
function anise(cx, cy, rot0, sc) {
  loop(cx - 60 * sc, cy - 60 * sc, cx + 60 * sc, cy + 60 * sc, (X, Y, i) => {
    const dx = X - cx, dy = Y - cy, r = Math.hypot(dx, dy) / sc, a = Math.atan2(dy, dx) - rot0;
    const seg = ((a / (2 * Math.PI) * 8) % 1 + 1) % 1, sdist = Math.abs(seg - 0.5) * 2;          // 0 on the arm axis
    const arm = 44 * (0.5 + 0.5 * (1 - sdist ** 2.2)) ; // lens-shaped arm
    if (r > 52 || r > arm + 8) return;
    const d = r - arm * (1 - 0.35 * sdist);
    if (d > 1 || (r > 52)) return;
    const cov = clamp(0.5 - d), q = Math.sqrt(Math.max(0, 1 - (r / 54) ** 2)), slit = Math.exp(-(sdist * sdist) / 0.012) * sstep(14, 22, r) * sstep(48, 38, r);
    const k = 0.8 + 0.3 * fbm(X * 0.1, Y * 0.1, 250);
    put(i, 5 + 14 * q * (1 - 0.5 * sdist) - 3 * slit, 0.3 * k * (1 - 0.6 * slit), 0.14 * k * (1 - 0.6 * slit), 0.07 * k * (1 - 0.6 * slit), 0.4, 28, cov, 0, 3);
  });
}
anise(500, 2615, 0.3, 1.0);
anise(880, 2790, 1.0, 0.9);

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
  for (let t = 2, stp = 2; t < 330 * S; t += stp, stp *= 1.06) {
    const sx = Math.round(x + L2[0] * t), sy = Math.round(y + L2[1] * t);
    if (sx < 0 || sy < 0 || sx >= W || sy >= H) break;
    const rz = h0 + tE * (t / S), d = rz - hgt[sy * W + sx];
    if (d < 0) { sh = 0; break; }
    sh = Math.min(sh, clamp(d / (0.24 * (t / S) + 3)));
  }
  const ao = (1 - 0.75 * clamp((hb1[i] - hgt[i]) / 26)) * (1 - 0.5 * clamp((hb2[i] - hgt[i]) / 40));
  // lamp pool: warm light concentrated under the lamp, falling off towards the top and edges
  const pdx = (X - 0.66) / 0.9, pdy = (Y - 0.68) / 0.62;
  const pool = 0.1 + 1.0 * Math.exp(-(pdx * pdx + pdy * pdy) * 2.4);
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
const cols = [[1.0, 0.62, 0.24], [1.0, 0.42, 0.18], [0.95, 0.15, 0.1], [1.0, 0.85, 0.55], [0.3, 0.75, 0.4]];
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
