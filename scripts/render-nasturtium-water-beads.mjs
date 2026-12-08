#!/usr/bin/env node
// Code-rendered phone wallpaper: water beads on a round nasturtium leaf in low sun, dark garden behind.
// Technique: peltate leaf as an analytic field around an off-centre hub (wavy fBm margin, curving radial main veins
// with forks, two warped Voronoi vein nets in the albedo), height field (cup + depressed veins + fBm bumps) shaded
// with finite-difference normals, sun + sky light and margin transmission; ~150 non-overlapping spherical water beads
// (superhydrophobic) found through a spatial grid, each shaded as a ball lens: magnified refraction of the lit leaf
// beneath (including its own focused caustic), dark refracting rim, Fresnel sky reflection with a sharp sun
// highlight and a silver total-internal-reflection crescent; every bead casts a soft light shadow with a bright
// caustic onto the leaf. Background: defocused leaves, an orange flower and warm sun bokeh rendered small and
// blurred; bloom, film grain.
// Usage: node scripts/render-nasturtium-water-beads.mjs <out.png> [scale]
import sharp from 'sharp';

const S = Number(process.argv[3] || 1);
const W = Math.round(1440 * S), H = Math.round(3120 * S), N = W * H;
const out = process.argv[2] || 'nasturtium-water-beads.png';
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (a, b, c = 0) => { let h = (a * 374761393 + b * 668265263 + c * 2246822519) >>> 0; h = ((h ^ (h >>> 13)) * 1274126177) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vnoise = (x, y, c = 0) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi; const s = (t) => t * t * (3 - 2 * t); const a = hash(xi, yi, c), b = hash(xi + 1, yi, c), d = hash(xi, yi + 1, c), e = hash(xi + 1, yi + 1, c); return lerp(lerp(a, b, s(fx)), lerp(d, e, s(fx)), s(fy)); };
const fbm = (x, y, o = 4, c = 0) => { let v = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < o; i++) { v += a * vnoise(x * f, y * f, c + i * 7); n += a; f *= 2.03; a *= 0.5; } return v / n; };
const wrap = (a) => { a = (a + Math.PI) % (2 * Math.PI); if (a < 0) a += 2 * Math.PI; return a - Math.PI; };
let rngState = 12345;
const rnd = () => { rngState = (rngState * 1664525 + 1013904223) >>> 0; return rngState / 4294967296; };

const L = (() => { const v = [0.5, -0.62, 0.6], l = Math.hypot(...v); return v.map((c) => c / l); })();
const SUN = [1.0, 0.9, 0.74], SKY = [0.42, 0.55, 0.78];

// ---------- leaf geometry ----------
const LX = 0.5 * W, LY = 0.565 * H, R = 0.445 * W;
const HX = LX + 0.035 * W, HY = LY - 0.012 * H; // petiole hub (peltate leaf)
const marginR = (phi) => R * (1 + 0.012 * Math.sin(6 * phi + 1.1) + 0.008 * Math.sin(11 * phi + 2.3) + 0.004 * Math.sin(23 * phi) + 0.09 * (fbm(Math.cos(phi) * 1.6 + 4, Math.sin(phi) * 1.6 + 4, 3, 5) - 0.5));
const MR = new Float32Array(4096);
for (let i = 0; i < 4096; i++) MR[i] = marginR((i / 4096) * 2 * Math.PI - Math.PI);
const marginAt = (phi) => { const f = ((phi + Math.PI) / (2 * Math.PI)) * 4096; const i = Math.floor(f) & 4095, j = (i + 1) & 4095; return lerp(MR[i], MR[j], f - Math.floor(f)); };
const VEINS = [];
for (let k = 0; k < 9; k++) VEINS.push({ a: (2 * Math.PI * k) / 9 + (hash(k, 1, 3) - 0.5) * 0.35, ph: hash(k, 2, 3) * 6, f0: 0.32 + 0.2 * hash(k, 3, 3), fa: 0.3 + 0.15 * hash(k, 4, 3) });

// main vein mask (0..1) at pixel; s = normalised radius from leaf centre
function veinMask(x, y, s) {
  const dx = x - HX, dy = y - HY, rho = Math.hypot(dx, dy) + 1e-6, th = Math.atan2(dy, dx), rn = rho / R;
  let best = 1e9, bw = 1;
  for (const v of VEINS) {
    const ta = v.a + 0.12 * Math.sin(rn * 2.6 + v.ph);
    const d = Math.abs(wrap(th - ta)) * rho, w = (5.2 - 3.6 * rn) * S;
    if (d / w < best / bw) { best = d; bw = w; }
    if (rn > v.f0) { // two forks
      const sp = v.fa * (rn - v.f0) / (rn + 0.05);
      for (const sg of [-1, 1]) {
        const d2 = Math.abs(wrap(th - ta - sg * sp)) * rho, w2 = (2.6 - 1.6 * rn) * S * sstep(v.f0, v.f0 + 0.06, rn);
        if (w2 > 0.05 && d2 / w2 < best / bw) { best = d2; bw = w2; }
      }
    }
  }
  const hubFade = sstep(0.0, 0.04, rn), edgeFade = 1 - sstep(0.96, 1.0, s);
  return (1 - sstep(0.45, 1.3, best / bw)) * hubFade * edgeFade + (1 - sstep(0.012, 0.03, rn)) * 0.8;
}
function voronoiEdge(x, y, cell, seed) {
  const gx = x / cell, gy = y / cell, ix = Math.floor(gx), iy = Math.floor(gy);
  let d1 = 9, d2 = 9;
  for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
    const cx = ix + ox, cy = iy + oy, px = cx + hash(cx, cy, seed), py = cy + hash(cx, cy, seed + 1);
    const dd = (gx - px) ** 2 + (gy - py) ** 2;
    if (dd < d1) { d2 = d1; d1 = dd; } else if (dd < d2) d2 = dd;
  }
  return (Math.sqrt(d2) - Math.sqrt(d1)) * cell; // px to nearest edge (approx x2)
}
function leafS(x, y) { const dx = x - LX, dy = y - LY; return Math.hypot(dx, dy) / marginAt(Math.atan2(dy, dx)); }
function height(x, y) {
  const s = leafS(x, y), hr = Math.hypot(x - HX, y - HY) / R;
  return 150 * S * hr * hr + 3.5 * S * fbm(x / (110 * S), y / (110 * S), 3, 9) + 1.6 * S * veinMask(x, y, s) + -40 * S * sstep(0.88, 1.0, s) * (0.5 + 0.5 * Math.sin(Math.atan2(y - LY, x - LX) * 5 + 1));
}

// ---------- water beads ----------
const drops = [];
function tryDrop(cx, cy, r) {
  if (leafS(cx, cy) > 0.93 - r / R) return false;
  for (const d of drops) if (Math.hypot(d.x - cx, d.y - cy) < d.r + r + 3 * S) return false;
  drops.push({ x: cx, y: cy, r }); return true;
}
tryDrop(HX - 0.012 * W, HY + 0.006 * H, 98 * S);
for (let n = 0, t = 0; n < 9 && t < 3000; t++) { const a = rnd() * 6.283, d = Math.sqrt(rnd()) * R * 0.85; if (tryDrop(LX + Math.cos(a) * d, LY + Math.sin(a) * d, (34 + 26 * rnd()) * S)) n++; }
for (let n = 0, t = 0; n < 40 && t < 6000; t++) { const a = rnd() * 6.283, d = Math.pow(rnd(), 0.8) * R * 0.95; if (tryDrop(LX + Math.cos(a) * d, LY + Math.sin(a) * d, (14 + 14 * rnd()) * S)) n++; }
for (let n = 0, t = 0; n < 110 && t < 12000; t++) { const a = rnd() * 6.283, d = Math.pow(rnd(), 0.6) * R; if (tryDrop(LX + Math.cos(a) * d, LY + Math.sin(a) * d, (4 + 8 * rnd()) * S)) n++; }
const OFF = [(-L[0] / L[2]) * 0.85, (-L[1] / L[2]) * 0.85];
const G = Math.round(48 * S), GW = Math.ceil(W / G), GH = Math.ceil(H / G), grid = Array.from({ length: GW * GH }, () => []);
drops.forEach((d, i) => {
  const ex = d.r * 2.2;
  const x0 = Math.floor((Math.min(d.x, d.x + OFF[0] * d.r) - ex) / G), x1 = Math.floor((Math.max(d.x, d.x + OFF[0] * d.r) + ex) / G);
  const y0 = Math.floor((Math.min(d.y, d.y + OFF[1] * d.r) - ex) / G), y1 = Math.floor((Math.max(d.y, d.y + OFF[1] * d.r) + ex) / G);
  for (let gy = Math.max(0, y0); gy <= Math.min(GH - 1, y1); gy++) for (let gx = Math.max(0, x0); gx <= Math.min(GW - 1, x1); gx++) grid[gy * GW + gx].push(i);
});
const cellOf = (x, y) => grid[clamp(Math.floor(y / G), 0, GH - 1) * GW + clamp(Math.floor(x / G), 0, GW - 1)];

// lit leaf colour at (x, y), with bead shadows and caustics; out = [r, g, b, coverage]
function leafShade(x, y, o) {
  const dx = x - LX, dy = y - LY, phi = Math.atan2(dy, dx), mr = marginAt(phi), dist = Math.hypot(dx, dy), s = dist / mr;
  o[3] = clamp((mr - dist) / (1.1 * S) + 0.5);
  if (o[3] <= 0) { o[0] = o[1] = o[2] = 0; return; }
  const e = 1.5 * S, h0 = height(x, y), hx = height(x + e, y), hy = height(x, y + e);
  let nx = -(hx - h0) / e, ny = -(hy - h0) / e, nz = 1; const nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl;
  const vm = veinMask(x, y, s);
  const hr = Math.hypot(x - HX, y - HY) / R;
  // albedo: waxy blue-green blade, lighter toward the hub, pale veins and two finer nets
  const w1 = fbm(x / (300 * S), y / (300 * S), 2, 21) - 0.5;
  const n1 = 1 - sstep(0.6 * S, 2.2 * S, voronoiEdge(x + 30 * w1 * S, y - 30 * w1 * S, 62 * S, 31));
  const n2 = 1 - sstep(0.4 * S, 1.4 * S, voronoiEdge(x, y, 21 * S, 41));
  const mott = fbm(x / (40 * S), y / (40 * S), 4, 13);
  const big = fbm(x / (420 * S), y / (420 * S), 3, 17);
  let ar = 0.05 + 0.03 * (1 - hr) + 0.025 * mott + 0.03 * big, ag = 0.19 + 0.09 * (1 - hr) + 0.06 * mott + 0.08 * big, ab = 0.04 + 0.02 * mott;
  const net = n1 * 0.45 * sstep(0.08, 0.2, hr) + n2 * 0.22 * sstep(0.1, 0.3, hr);
  ar = lerp(ar, 0.12, net * 0.5); ag = lerp(ag, 0.33, net * 0.5); ab = lerp(ab, 0.07, net * 0.5);
  ar = lerp(ar, 0.2, vm * 0.75); ag = lerp(ag, 0.42, vm * 0.75); ab = lerp(ab, 0.12, vm * 0.75);
  // bead shadows (water lets most light through) and focused caustics
  let sh = 1, ca = 0;
  for (const i of cellOf(x, y)) {
    const d = drops[i];
    const sx = d.x + OFF[0] * d.r * 0.92, sy = d.y + OFF[1] * d.r * 0.92;
    const q = Math.hypot(x - sx, y - sy) / d.r;
    sh *= 1 - 0.62 * sstep(1.15, 0.8, q);
    const cx = d.x + OFF[0] * d.r * 0.62, cy = d.y + OFF[1] * d.r * 0.62;
    const qc = Math.hypot((x - cx) / 0.36, (y - cy) / 0.26) / d.r;
    ca += 3.2 * Math.exp(-qc * qc * 2.2) + 0.6 * Math.exp(-q * q * 1.4) * sstep(1.2, 0.6, q);
  }
  const diff = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]);
  const dap = 0.3 + 0.95 * sstep(0.4, 0.62, fbm(x / (520 * S) + 3, y / (520 * S), 4, 51));
  const sun = diff * 1.9 * dap * (sh + ca), sky = 0.28 * (0.6 + 0.4 * nz);
  // waxy sheen (broad, low) and transmitted glow at the margin on the far side from the sun
  const hz = (L[2] + 1), hxv = L[0] / hz, hyv = L[1] / hz; // half vector with view (0,0,1)
  const hl = Math.hypot(hxv, hyv, 1), spec = Math.pow(Math.max(0, (nx * hxv + ny * hyv + nz) / hl), 30) * 0.06 * sh;
  const trans = sstep(0.9, 1.0, s) * clamp(-(dx * L[0] + dy * L[1]) / dist) * 0.5;
  o[0] = ar * (sun * SUN[0] + sky * SKY[0]) + spec + trans * 0.3;
  o[1] = ag * (sun * SUN[1] + sky * SKY[1]) + spec + trans * 0.55;
  o[2] = ab * (sun * SUN[2] + sky * SKY[2]) + spec + trans * 0.08;
  // darker margin rim (thickness) and a soft shade where the blade curls down
  const rim = 1 - 0.35 * sstep(0.975, 1.0, s);
  o[0] *= rim; o[1] *= rim; o[2] *= rim;
}

// ---------- background (small, blurred) ----------
const bw = Math.round(W / 4), bh = Math.round(H / 4), bgs = new Float32Array(bw * bh * 3);
const blob = (cx, cy, rx, ry, c, soft = 0.15, rot = 0) => {
  const x0 = Math.max(0, Math.floor((cx - Math.max(rx, ry) * 1.3) * bw)), x1 = Math.min(bw - 1, Math.ceil((cx + Math.max(rx, ry) * 1.3) * bw));
  const y0 = Math.max(0, Math.floor((cy * H / W - Math.max(rx, ry) * 1.3) * bw)), y1 = Math.min(bh - 1, Math.ceil((cy * H / W + Math.max(rx, ry) * 1.3) * bw));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const u = x / bw - cx, v = (y / bw) - cy * H / W;
    const cu = Math.cos(rot) * u + Math.sin(rot) * v, cv = -Math.sin(rot) * u + Math.cos(rot) * v;
    const q = Math.hypot(cu / rx, cv / ry), a = sstep(1, 1 - soft, q);
    if (a <= 0) continue;
    const j = (y * bw + x) * 3;
    for (let k = 0; k < 3; k++) bgs[j + k] = lerp(bgs[j + k], c[k], a * (c[3] ?? 1));
  }
};
for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
  const u = x / bw, v = y / bh, j = (y * bw + x) * 3, f = fbm(u * 3, v * 6, 3, 77);
  const g = 0.006 + 0.022 * f * Math.exp(-((u - 0.85) ** 2 + (v - 0.15) ** 2) * 3);
  bgs[j] = g * 0.45; bgs[j + 1] = g; bgs[j + 2] = g * 0.35;
}
// neighbouring leaves at other depths (dim green discs with pale hub)
for (const [cx, cy, r, b] of [[0.12, 0.16, 0.34, 0.05], [0.92, 0.08, 0.3, 0.07], [0.98, 0.42, 0.22, 0.04], [0.02, 0.5, 0.2, 0.035], [0.08, 0.92, 0.36, 0.03], [0.9, 0.95, 0.3, 0.025], [0.55, 0.06, 0.18, 0.03]]) {
  blob(cx, cy, r, r * 0.92, [0.25 * b * 0.6, b * 0.6, 0.15 * b * 0.6], 0.06);
  blob(cx + r * 0.25, cy - r * 0.2, r * 0.7, r * 0.6, [0.3 * b, b, 0.15 * b, 0.7], 0.9);
  blob(cx + 0.02, cy - 0.01, r * 0.12, r * 0.12, [0.6 * b, 1.4 * b, 0.4 * b, 0.6], 0.8);
}
// orange nasturtium flowers, out of focus
for (const [cx, cy, r, b] of [[0.86, 0.29, 0.11, 0.55], [0.16, 0.83, 0.13, 0.35]]) {
  for (let p = 0; p < 5; p++) { const a = p * 1.2566 + 0.3; blob(cx + Math.cos(a) * r * 0.36, cy + Math.sin(a) * r * 0.36 * W / H, r * 0.5, r * 0.44, [b, 0.3 * b, 0.02 * b], 0.6, a); }
  blob(cx, cy, r * 0.28, r * 0.28, [b * 0.9, b * 0.55, 0.05 * b], 0.7);
}
// leaf drop shadow on the ground
for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
  const X = x * 4 + 2 - OFF[0] * 0 + 70 * S, Y = y * 4 + 2 - 90 * S;
  const q = leafS(X, Y), a = sstep(1.15, 0.85, q) * 0.85, j = (y * bw + x) * 3;
  for (let k = 0; k < 3; k++) bgs[j + k] *= 1 - a;
}
// warm sun bokeh through the canopy, mostly upper right
for (let i = 0; i < 22; i++) {
  const u = Math.pow(rnd(), 0.6), v = rnd() * 0.5 * Math.pow(rnd(), 0.5);
  const cx = 1 - u * 0.6, cy = v * 0.8 + 0.1, r = (0.016 + 0.026 * rnd());
  const warm = rnd(), b = (0.2 + 0.35 * rnd()) * (1 - 0.5 * v);
  blob(cx, cy, r, r, [b * 1.1, b * (0.42 + 0.12 * warm), b * (0.05 + 0.05 * (1 - warm)), 0.8], 0.18);
}
const b8 = Buffer.alloc(bw * bh * 3);
for (let i = 0; i < bw * bh * 3; i++) b8[i] = Math.round(clamp(Math.sqrt(bgs[i] / 1.0)) * 255);
const bgBig = await sharp(b8, { raw: { width: bw, height: bh, channels: 3 } }).blur(12).resize(W, H, { kernel: 'cubic' }).raw().toBuffer();

// ---------- main pass ----------
const col = new Float32Array(N * 3), lo = [0, 0, 0, 0], ls = [0, 0, 0, 0];
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = (y * W + x) * 3;
  let r = (bgBig[i] / 255) ** 2, g = (bgBig[i + 1] / 255) ** 2, b = (bgBig[i + 2] / 255) ** 2;
  if (leafS(x, y) < 1.02) {
    leafShade(x, y, lo);
    r = lerp(r, lo[0], lo[3]); g = lerp(g, lo[1], lo[3]); b = lerp(b, lo[2], lo[3]);
    // bead on top?
    for (const k of cellOf(x, y)) {
      const d = drops[k], ddx = x - d.x, ddy = y - d.y, dd = Math.hypot(ddx, ddy) / d.r;
      if (dd > 1.02) continue;
      const cov = clamp((1 - dd) * d.r / (1.0 * S) + 0.5);
      const q = Math.min(dd, 0.999), nx = ddx / d.r, ny = ddy / d.r, nz = Math.sqrt(1 - q * q);
      // refraction: magnified, upright view of the leaf right under the bead
      leafShade(d.x + ddx * 0.5, d.y + ddy * 0.5, ls);
      const thru = (0.18 + 0.82 * sstep(1.0, 0.5, q)) * 1.12;
      let R2 = ls[0] * thru, G2 = ls[1] * thru * 1.03, B2 = ls[2] * thru;
      // environment: bright sky overhead, dark garden at grazing angles, the sun as a sharp highlight
      const rx = 2 * nz * nx, ry = 2 * nz * ny, rz = 2 * nz * nz - 1;
      const skyB = 0.05 + 0.5 * sstep(-0.1, 0.9, rz);
      const sd = Math.max(0, rx * L[0] + ry * L[1] + rz * L[2]);
      const dapD = 0.3 + 0.95 * sstep(0.4, 0.62, fbm(d.x / (520 * S) + 3, d.y / (520 * S), 4, 51));
      const sunS = (Math.pow(sd, 900) * 60 + Math.pow(sd, 60) * 1.2) * dapD;
      const F = 0.03 + 0.97 * Math.pow(1 - nz, 5);
      R2 = R2 * (1 - F) + F * (skyB * SKY[0] * 1.3) + sunS * SUN[0];
      G2 = G2 * (1 - F) + F * (skyB * SKY[1] * 1.3) + sunS * SUN[1];
      B2 = B2 * (1 - F) + F * (skyB * SKY[2] * 1.3) + sunS * SUN[2];
      // silver crescent (light trapped by total internal reflection) on the side away from the sun
      const away = clamp(-(nx * L[0] + ny * L[1]) / Math.hypot(L[0], L[1]));
      const cres = Math.exp(-(((q - 0.86) / 0.07) ** 2)) * away * 0.9;
      R2 += cres * 0.85; G2 += cres * 0.95; B2 += cres * 0.8;
      // thin dark contact outline
      const edge = 1 - 0.75 * sstep(0.93, 1.0, q);
      r = lerp(r, R2 * edge, cov); g = lerp(g, G2 * edge, cov); b = lerp(b, B2 * edge, cov);
      break;
    }
  }
  col[i] = r; col[i + 1] = g; col[i + 2] = b;
}

// bloom
const qw = Math.round(W / 4), qh = Math.round(H / 4), bq = Buffer.alloc(qw * qh * 3);
for (let y = 0; y < qh; y++) for (let x = 0; x < qw; x++) {
  const i = ((y * 4) * W + x * 4) * 3;
  for (let k = 0; k < 3; k++) bq[(y * qw + x) * 3 + k] = Math.round(clamp((col[i + k] - 0.6) * 0.4) * 255);
}
const bloom = await sharp(bq, { raw: { width: qw, height: qh, channels: 3 } }).blur(8).resize(W, H, { kernel: 'cubic' }).raw().toBuffer();
const buf = new Uint8Array(N * 3);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = (y * W + x) * 3;
  const gr = (hash(x, y * 3 + 1) + hash(x * 5 + 2, y) - 1) * 0.014;
  for (let k = 0; k < 3; k++) {
    let v = col[i + k] + (bloom[i + k] / 255) * 0.6;
    v = v * v / (v + 0.01); v = v / (1 + v * 0.45) * 1.3; v = Math.pow(clamp(v), 1 / 2.2) + gr;
    buf[i + k] = Math.round(clamp(v) * 255);
  }
}
await sharp(Buffer.from(buf.buffer), { raw: { width: W, height: H, channels: 3 } }).png().toFile(out);
console.log('wrote', out, W, H, 'drops', drops.length);
