#!/usr/bin/env node
// Code-rendered 4K phone wallpaper: a Christmas gift flat lay (kraft-paper box, red satin ribbon bow with tails, cream tag on twine, fir sprigs with
// red berries) on dark green wool felt, lit by a low warm lamp.
// Technique: every object is written into one heightfield (kraft box with lid groove, satin ribbon loops as elliptical rings with arched height, arc-strip tails with V cuts, needle capsules on a sprig stem, ball berries,// glossy seeds, wedge-segmented orange slice, draped twine) together with albedo / specular / glow maps. Shading uses
// finite-difference normals, a marched soft self-shadow along the light direction, blurred-height ambient occlusion, a warm
// key light under a lamp pool, a cool fill and a soft sheen reflection. A tilted-plane depth of field (row-wise blend of
// pre-blurred copies) defocuses the top; defocused string-light bokeh, bloom and grain finish it.
// Geometry is authored in a 1440x3120 reference space and scaled by S.
// Usage: node scripts/render-gift-bow-fir-flat-lay.mjs <out.png> [scale]
import sharp from 'sharp';

const S = Number(process.argv[3] || 1);
const W = Math.round(1440 * S), H = Math.round(3120 * S);
const out = process.argv[2] || 'gift.png';
let seed = 20261214;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (a, b, c = 0) => { let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 1274126177)) >>> 0; h = (Math.imul(h ^ (h >>> 13), 1274126177)) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vnoise = (x, y, z = 0) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi; const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy); const a = hash(xi, yi, z), b = hash(xi + 1, yi, z), c = hash(xi, yi + 1, z), d = hash(xi + 1, yi + 1, z); return lerp(lerp(a, b, sx), lerp(c, d, sx), sy); };
const fbm = (x, y, z = 0) => vnoise(x, y, z) * 0.5 + vnoise(x * 2.03, y * 2.03, z + 7) * 0.27 + vnoise(x * 4.1, y * 4.1, z + 13) * 0.15 + vnoise(x * 8.3, y * 8.3, z + 19) * 0.08;

const N = W * H;
const hgt = new Float32Array(N), alb = new Float32Array(N * 3), spec = new Float32Array(N), shin = new Float32Array(N), glow = new Float32Array(N);

// ---------- 1. dark green wool felt ----------
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const X = x / S, Y = y / S, i = y * W + x;
  const fine = hash(x, y, 3), fz = vnoise(X * 0.9, Y * 0.9, 5), mid = fbm(X * 0.02, Y * 0.02, 9), lo = fbm(X * 0.0035, Y * 0.0035, 12);
  const m = (0.62 + 0.55 * lo) * (0.82 + 0.3 * mid) * (0.85 + 0.3 * fz) * (0.9 + 0.2 * fine);
  alb[i * 3] = 0.03 * m; alb[i * 3 + 1] = 0.095 * m; alb[i * 3 + 2] = 0.058 * m;
  hgt[i] = 1.4 * fz + 0.8 * fine + 2.2 * mid;
  spec[i] = 0.05; shin[i] = 8;
}

// ---------- z-buffered writer ----------
function put(i, h, r, g, b, sp, sh, cov, gl = 0) {
  if (cov <= 0) return;
  if (h < hgt[i] && cov < 1) return;
  if (h < hgt[i] - 0.4) return;
  hgt[i] = lerp(hgt[i], h, cov);
  alb[i * 3] = lerp(alb[i * 3], r, cov); alb[i * 3 + 1] = lerp(alb[i * 3 + 1], g, cov); alb[i * 3 + 2] = lerp(alb[i * 3 + 2], b, cov);
  spec[i] = lerp(spec[i], sp, cov); shin[i] = lerp(shin[i], sh, cov); glow[i] = lerp(glow[i], gl, cov);
}
function loop(x0, y0, x1, y1, fn) {
  const ax = Math.max(0, Math.floor(x0 * S)), bx = Math.min(W - 1, Math.ceil(x1 * S));
  const ay = Math.max(0, Math.floor(y0 * S)), by = Math.min(H - 1, Math.ceil(y1 * S));
  for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) fn(x / S, y / S, y * W + x);
}
const snapAt = (arr, X, Y) => arr[clamp(Math.round(Y * S), 0, H - 1) * W + clamp(Math.round(X * S), 0, W - 1)];

// ---------- 2. kraft-paper gift box ----------
const BX = 700, BY = 1880, BA = 390, BB = 310, BR = -0.26, BH = 58;
const bcs = Math.cos(BR), bsn = Math.sin(BR);
const toBox = (X, Y) => { const dx = X - BX, dy = Y - BY; return [dx * bcs + dy * bsn, -dx * bsn + dy * bcs]; };
const fromBox = (u, v) => [BX + u * bcs - v * bsn, BY + u * bsn + v * bcs];
const RIB = 15;                  // baker's twine width
const twineCol = (al, ac, id) => {
  const ph = Math.sin(al * 0.62 + ac * 0.55 + id), lite = 0.74 + 0.32 * vnoise(al * 0.35, ac * 0.9, 47 + id);
  return ph > 0.12 ? [0.5 * lite, 0.035 * lite, 0.04 * lite] : [0.82 * lite, 0.74 * lite, 0.58 * lite];
};
loop(BX - 520, BY - 520, BX + 520, BY + 520, (X, Y, i) => {
  const [u, v] = toBox(X, Y);
  const qx = Math.abs(u) - BA + 16, qy = Math.abs(v) - BB + 16;
  const d = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - 16;
  if (d > 1) return;
  const cov = clamp(0.5 - d);
  // paper: long fibres in two directions, flecks, soft wrinkles
  const f1 = vnoise(u * 0.9, v * 0.5, 21), f2 = vnoise(u * 0.4, v * 0.9, 23), f3 = fbm(u * 0.03, v * 0.03, 25), wr = fbm(u * 0.008 + 3, v * 0.008, 27);
  const fleck = hash(Math.floor(u * 0.7), Math.floor(v * 0.7), 29) > 0.985 ? 0.6 : 1;
  const lite = (0.8 + 0.16 * f1 + 0.12 * f2) * (0.85 + 0.3 * f3) * fleck * (0.94 + 0.12 * hash(Math.floor(u * 1.5), Math.floor(v * 1.5), 31));
  let h = BH - 7 * sstep(-9, 0, d) + 2.4 * (wr - 0.5) + 0.8 * (f1 - 0.5);
  // lid rim groove
  const groove = Math.exp(-((d + 22) ** 2) / 5);
  h -= 2.2 * groove;
  const lt = lite * (1 - 0.22 * groove);
  put(i, h, 0.5 * lt, 0.34 * lt, 0.19 * lt, 0.08, 12, cov);
});
// satin ribbon cross
const satin = (X, Y, i, along, across, h0) => {
  const e = clamp(Math.abs(across) / (RIB / 2));
  const cov = clamp(RIB / 2 - Math.abs(across) + 0.5);
  if (cov <= 0) return;
  const c = twineCol(along, across, 0);
  put(i, h0 + 1.5 + 5 * Math.sqrt(Math.max(0, 1 - e * e)) + 0.7 * Math.sin(along * 0.62 + across * 0.55), c[0], c[1], c[2], 0.1, 18, cov);
};
loop(BX - 520, BY - 520, BX + 520, BY + 520, (X, Y, i) => {
  const [u, v] = toBox(X, Y);
  if (Math.abs(u) > BA - 8 || Math.abs(v) > BB - 8) return;
  for (const o of [-6, 6]) if (Math.abs(v - o) < RIB / 2 + 1) satin(X, Y, i, u, v - o, BH);
  for (const o of [-6, 6]) if (Math.abs(u + 20 - o) < RIB / 2 + 1 && hgt[i] > BH - 12) satin(X, Y, i, v + 300, u + 20 - o, BH + 5);
});

// ---------- 3. bow ----------
function loopRibbon(kx, ky, axis, A, B, w, zb, lift, id, flip) {
  const ca = Math.cos(axis), sa = Math.sin(axis), R = A + B + w;
  loop(kx - 2 * R, ky - 2 * R, kx + 2 * R, ky + 2 * R, (X, Y, i) => {
    const dx = X - kx, dy = Y - ky;
    const px = dx * ca + dy * sa, py = (-dx * sa + dy * ca) * flip;
    if (px < -4 || px > 2 * A + w) return;
    const ex = (px - A) / A, ey = py / B, r = Math.hypot(ex, ey);
    if (r < 1e-4) return;
    const gx = ex / (A * r), gy = ey / (B * r), gl = Math.hypot(gx, gy);
    const dist = (r - 1) / gl;
    const hw = w / 2;
    if (Math.abs(dist) > hw + 1) return;
    const cov = clamp(hw - Math.abs(dist) + 0.5);
    const e = clamp(Math.abs(dist) / hw);
    const tt = clamp(px / (2 * A));
    const ang = Math.atan2(ey, ex);
    const arch = Math.pow(1 - tt, 1.25);
    const fold = 2.6 * Math.sin(ang * 3 + id) + 1.8 * vnoise(px * 0.03, py * 0.03, id + 50);
    const base = zb + lift * arch + fold;
    const hh = base + 5.2 * Math.sqrt(Math.max(0, 1 - e * e));
    const c = twineCol(ang * A * 0.8, dist, id), dk = 1 - 0.2 * e;
    put(i, hh, c[0] * dk, c[1] * dk, c[2] * dk, 0.1, 18, cov);
  });
}
const [KX, KY] = fromBox(-20, 6);
const AX = BR + 0.12;
loopRibbon(KX, KY, AX + Math.PI + 0.38, 125, 70, 15, BH + 3, 22, 1, 1);
loopRibbon(KX, KY, AX + 0.34, 132, 74, 15, BH + 4, 24, 2, -1);
loopRibbon(KX, KY, AX + Math.PI - 0.7, 92, 52, 14, BH + 18, 20, 3, -1);
loopRibbon(KX, KY, AX + 0.66, 96, 54, 14, BH + 20, 22, 4, 1);

// ribbon tails (circular arc strips, V-cut ends)
function tail(kx, ky, th, Rc, L, w, sgn, id) {
  const cx = kx + Math.cos(th + sgn * Math.PI / 2) * Rc, cy = ky + Math.sin(th + sgn * Math.PI / 2) * Rc;
  const ext = Rc + L;
  const snap = Float32Array.from(hgt);
  loop(kx - ext, ky - ext, kx + ext, ky + ext, (X, Y, i) => {
    const dx = X - cx, dy = Y - cy, rho = Math.hypot(dx, dy);
    if (Math.abs(rho - Rc) > w / 2 + 1) return;
    const a0 = Math.atan2(ky - cy, kx - cx);
    const dphi = Math.atan2(Math.sin(Math.atan2(dy, dx) - a0), Math.cos(Math.atan2(dy, dx) - a0));
    const al = -dphi * sgn * Rc;
    if (al < -2 || al > L) return;
    const aa = Math.abs(rho - Rc), cut = L - 0.9 * (w / 2 - aa) - 2;
    if (al > cut + 0.5) return;
    const cov = clamp(w / 2 - aa + 0.5) * clamp(cut - al + 0.5);
    const e = clamp(aa / (w / 2));
    const under = snap[i];
    const c = twineCol(al, rho - Rc, 3 + id);
    put(i, under + 1.5 + 5 * Math.sqrt(Math.max(0, 1 - e * e)), c[0], c[1], c[2], 0.1, 18, cov);
  });
}
tail(KX, KY, AX + Math.PI * 0.5 + 0.35, 430, 330, 15, 1, 1);
tail(KX, KY, AX + Math.PI * 0.5 + 0.9, 330, 280, 15, -1, 2);
// knot
loop(KX - 70, KY - 70, KX + 70, KY + 70, (X, Y, i) => {
  const dx = X - KX, dy = Y - KY, u = dx * Math.cos(AX) + dy * Math.sin(AX), v = -dx * Math.sin(AX) + dy * Math.cos(AX);
  const d = Math.hypot(u / 17, v / 15);
  if (d > 1.02) return;
  const cov = clamp((1 - d) * 15 + 0.5);
  const q = Math.sqrt(Math.max(0, 1 - d * d));
  const c = twineCol(u * 1.3 + v * 0.8, v, 9);
  put(i, BH + 32 + 14 * q + 1.5 * Math.sin(v * 0.9 + u * 0.4), c[0], c[1], c[2], 0.1, 18, cov);
});

// ---------- 4. cream tag with brass eyelet and twine ----------
{
  const [TX, TY] = fromBox(250, 175), tr = BR + 0.55, tc = Math.cos(tr), ts = Math.sin(tr);
  const base = snapAt(hgt, TX, TY) + 3.2;
  const eye = [0, -78];
  loop(TX - 150, TY - 150, TX + 150, TY + 150, (X, Y, i) => {
    const dx = X - TX, dy = Y - TY, u = dx * tc + dy * ts, v = -dx * ts + dy * tc;
    const hw = 52, hh = 90;
    // rectangle with the two top corners cut
    const cutd = (Math.abs(u) + (-v)) - (hw + hh - 6) + 0;   // diagonal cut at the top
    const rect = Math.max(Math.abs(u) - hw, Math.abs(v) - hh, (Math.abs(u) - hw + (-v - hh) + 28) * 0.7);
    if (rect > 1) return;
    const cov = clamp(0.5 - rect);
    const paper = vnoise(u * 0.6, v * 0.6, 81) * 0.5 + vnoise(u * 0.12, v * 0.12, 83) * 0.5;
    const l = 0.82 + 0.3 * paper;
    const d2 = Math.hypot(u - eye[0], v - eye[1]);
    if (d2 < 9) return;                                           // punched hole
    let h = base + 0.9 * (paper - 0.5) - 1.2 * sstep(-6, 0, rect);
    if (d2 < 19) { const k = (d2 - 9) / 10; put(i, base + 3 + 2.4 * Math.sin(Math.PI * k), 0.6 * (0.7 + 0.5 * k), 0.42 * (0.7 + 0.5 * k), 0.12, 1.0, 90, clamp(19.5 - d2)); return; }
    put(i, h, 0.84 * l, 0.78 * l, 0.64 * l, 0.1, 16, cov);
  });
  // twine from the eyelet to the knot (sagging curve)
  const E = [TX + eye[0] * tc - eye[1] * ts, TY + eye[0] * ts + eye[1] * tc];
  const snapT = Float32Array.from(hgt);
  for (let k = 0; k <= 240; k++) {
    const t = k / 240, sag = 38 * Math.sin(Math.PI * t) ** 1.3;
    const X = lerp(E[0], KX + 8, t) + 0 * t, Y = lerp(E[1], KY + 20, t) + sag * 0.5;
    const rad = 3.4, base2 = snapAt(snapT, X, Y);
    loop(X - 5, Y - 5, X + 5, Y + 5, (xx, yy, i) => {
      const dd = Math.hypot(xx - X, yy - Y); if (dd > rad + 0.5) return;
      const p = Math.sqrt(Math.max(0, 1 - (dd / rad) ** 2)), lite = 0.76 + 0.3 * vnoise(k * 0.5, 0, 85);
      put(i, base2 + 2.2 + 3.4 * p, 0.8 * lite, 0.72 * lite, 0.56 * lite, 0.08, 20, clamp(rad - dd + 0.5));
    });
  }
}

// ---------- 5. fir sprigs ----------
function sprig(x0, y0, ang, len, curv, id, sc = 1) {
  const dirx = Math.cos(ang), diry = Math.sin(ang), px = -diry, py = dirx;
  const pos = (t) => [x0 + dirx * len * t + px * curv * len * t * t, y0 + diry * len * t + py * curv * len * t * t];
  const tan = (t) => { const a = pos(t), b = pos(t + 0.01); const m = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / m, (b[1] - a[1]) / m]; };
  const snap = Float32Array.from(hgt);
  // stem
  for (let k = 0; k <= 400; k++) {
    const t = k / 400, [X, Y] = pos(t), rad = lerp(5.2, 2.6, t) * sc, b0 = snapAt(snap, X, Y);
    loop(X - 7, Y - 7, X + 7, Y + 7, (xx, yy, i) => {
      const dd = Math.hypot(xx - X, yy - Y); if (dd > rad + 0.5) return;
      const p = Math.sqrt(Math.max(0, 1 - (dd / rad) ** 2)), lite = 0.7 + 0.5 * vnoise(k * 0.2, 0, 90 + id);
      put(i, b0 + 3 + rad * 1.4 * p, 0.2 * lite, 0.11 * lite, 0.06 * lite, 0.2, 24, clamp(rad - dd + 0.5));
    });
  }
  // needles, alternately left/right, longer near the base
  const items = [];
  for (let k = 0; k < 150; k++) {
    const t = 0.04 + 0.95 * (k / 150);
    for (const side of [-1, 1]) items.push({ t: clamp(t + (rnd() - 0.5) * 0.01), side });
  }
  items.push({ t: 1, side: 0 }, { t: 1, side: 0.3 }, { t: 1, side: -0.3 });
  for (const it of items) {
    const [X, Y] = pos(it.t), [tx, ty] = tan(it.t);
    const a0 = Math.atan2(ty, tx) + it.side * (0.78 + 0.35 * (rnd() - 0.5));
    const Ln = (88 * (1 - 0.5 * it.t) + 16 * rnd()) * sc, rad = (3.2 + 0.8 * rnd()) * sc;
    const curve = (rnd() - 0.5) * 0.5 + it.side * 0.15 * -1;
    const b0 = snapAt(snap, X, Y), lift = 4 + 9 * rnd(), droop = (rnd() - 0.2) * 3;
    const tone = 0.6 + 0.6 * rnd(), tipLite = 0.25;
    // polyline of the needle
    const pts = []; let a = a0, cx = X, cy = Y;
    for (let s = 0; s <= 12; s++) { pts.push([cx, cy]); a += curve / 12; cx += Math.cos(a) * Ln / 12; cy += Math.sin(a) * Ln / 12; }
    for (let s = 0; s < 12; s++) {
      const [ax, ay] = pts[s], [bx, by] = pts[s + 1], fr = s / 12;
      const r_ = rad * (1 - 0.65 * fr * fr);
      loop(Math.min(ax, bx) - rad - 2, Math.min(ay, by) - rad - 2, Math.max(ax, bx) + rad + 2, Math.max(ay, by) + rad + 2, (xx, yy, i) => {
        const vx = bx - ax, vy = by - ay, l2 = vx * vx + vy * vy;
        const tt = clamp(((xx - ax) * vx + (yy - ay) * vy) / l2);
        const dd = Math.hypot(xx - (ax + vx * tt), yy - (ay + vy * tt)); if (dd > r_ + 0.5) return;
        const p = Math.sqrt(Math.max(0, 1 - Math.min(1, dd / r_) ** 2));
        const f2 = fr + tt / 12;
        const h = b0 + 6 + lift * (0.55 + 0.45 * f2) + droop * f2 + r_ * 1.3 * p;
        const lt = tone * (1 + tipLite * f2 * f2);
        put(i, h, 0.03 * lt + 0.02 * f2, 0.17 * lt + 0.03 * f2, 0.07 * lt, 0.35, 32, clamp(r_ - dd + 0.5));
      });
    }
  }
  return pos;
}
function berry(cx, cy, rad, base0) {
  const b0 = base0 ?? snapAt(hgt, cx, cy);
  loop(cx - rad - 2, cy - rad - 2, cx + rad + 2, cy + rad + 2, (X, Y, i) => {
    const d = Math.hypot(X - cx, Y - cy); if (d > rad + 0.5) return;
    const q = Math.sqrt(Math.max(0, 1 - (d / rad) ** 2)), lite = 0.85 + 0.25 * vnoise(X * 0.3, Y * 0.3, 95);
    put(i, b0 + 5 + rad * 1.05 * q, 0.62 * lite, 0.035 * lite, 0.04 * lite, 1.0, 120, clamp(rad - d + 0.5), 0.2);
  });
  const sx = cx + 0.3 * rad * 0, sy = cy;      // dark calyx dot
  loop(sx - 4, sy - 4, sx + 4, sy + 4, (X, Y, i) => { const d = Math.hypot(X - sx, Y - sy); if (d < 3.4) put(i, b0 + 5 + rad * 1.05 + 1, 0.06, 0.03, 0.02, 0.1, 10, clamp(3.4 - d)); });
}
// main sprig across the upper right of the box
const sp1 = sprig(1400, 1330, Math.PI - 0.5, 700, 0.1, 1);
// second sprig on the felt, lower left
const sp2 = sprig(-30, 2650, -0.38, 720, -0.08, 2, 0.95);
for (const [t, off] of [[0.42, 26], [0.5, -24], [0.58, 30]]) { const [x, y] = sp1(t); berry(x + 0.45 * off, y + off * 0.9, 21 + 3 * rnd()); }
for (const [t, off] of [[0.5, 22], [0.62, -26]]) { const [x, y] = sp2(t); berry(x - off * 0.3, y + off, 20 + 3 * rnd()); }
// two loose berries on the felt
berry(1180, 2540, 24); berry(1240, 2610, 21);
// out-of-focus sprigs near the top (blurred later by the depth of field)
sprig(-60, 560, -0.28, 900, 0.1, 3, 1.35);
sprig(1500, 980, Math.PI + 0.35, 820, -0.1, 4, 1.25);
berry(430, 330, 34, 8); berry(480, 410, 30, 8); berry(1010, 640, 33, 8);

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
