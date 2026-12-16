#!/usr/bin/env node
// Code-rendered 4K phone wallpaper: twelve grapes at midnight - a clock-face ring of 12 waxy green grapes (the Spanish New Year's Eve tradition)
// with gold foil confetti on midnight-blue velvet, lit by a warm lamp.
// Technique: one z-buffered heightfield; each grape = egg-shaped dome with wax bloom patches, translucent rim glow (subsurface), radial veins
// from the pedicel scar and a few water beads; velvet folds with grazing sheen; wrinkled gold foil confetti (discs, strips, stars) for glints;
// finite-difference normals, marched soft shadows, blurred-height AO, warm lamp pool, tilted-plane depth of field, gold bokeh, bloom, grain.
// Usage: node scripts/render-chestnuts-burlap.mjs <out.png> [scale]
import sharp from 'sharp';

const S = Number(process.argv[3] || 1);
const W = Math.round(1440 * S), H = Math.round(3120 * S);
const out = process.argv[2] || 'chestnuts.png';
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
const kind = new Uint8Array(N);   // 0 board, 1 parchment, 2 dough, 3 other (no flour)

const W0 = 0;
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
function ball(cx, cy, rad, h0, col, sp, sh, gl = 0.1) {
  loop(cx - rad - 2, cy - rad - 2, cx + rad + 2, cy + rad + 2, (X, Y, i) => {
    const d = Math.hypot(X - cx, Y - cy); if (d > rad + 0.5) return;
    const q = Math.sqrt(Math.max(0, 1 - (d / rad) ** 2)), lt = 0.86 + 0.22 * vnoise(X * 0.4, Y * 0.4, 61);
    put(i, h0 + rad * 1.0 * q, col[0] * lt, col[1] * lt, col[2] * lt, sp, sh, clamp(rad - d + 0.5), gl, 3);
  });
}

// ---------- 1. midnight-blue velvet with soft folds ----------
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const X = x / S, Y = y / S, i = y * W + x;
  const fold = fbm(X * 0.0018 + 0.3 * fbm(X * 0.004, Y * 0.004, 31), Y * 0.0026, 32);
  const pile = vnoise(X * 0.5, Y * 0.5, 33) * 0.5 + hash(x, y, 34) * 0.5;
  const m = (0.65 + 0.9 * fold) * (0.86 + 0.28 * pile);
  alb[i * 3] = 0.035 * m; alb[i * 3 + 1] = 0.06 * m; alb[i * 3 + 2] = 0.17 * m;
  hgt[i] = 34 * fold + 0.8 * pile; spec[i] = 0.16; shin[i] = 10;
}

// ---------- 2. gold foil confetti ----------
function foil(cx, cy, size, ang, shape, z) {
  const base0 = snapAt(hgt, cx, cy), R = size * 1.5, tone = 0.8 + 0.4 * rnd(), seedW = Math.floor(rnd() * 999);
  const tx = 0.5 * (rnd() - 0.5), ty = 0.5 * (rnd() - 0.5);        // slight bend of the sheet
  loop(cx - R, cy - R, cx + R, cy + R, (X, Y, i) => {
    const [u, v] = rot(X, Y, cx, cy, ang);
    let d;
    if (shape === 0) d = Math.hypot(u, v) - size;
    else if (shape === 1) d = Math.max(Math.abs(u) - size * 1.5, Math.abs(v) - size * 0.38);
    else { const a = Math.atan2(v, u), r = Math.hypot(u, v), k = 0.5 + 0.5 * Math.cos(a * 5); d = r - size * (0.55 + 0.45 * k * k); }
    if (d > 0.8) return;
    const w = fbm(X * 0.05, Y * 0.05, seedW) - 0.5;
    const hh = base0 + z + 1.6 + tx * u * 0.5 + ty * v * 0.5 + 9 * w + 0.15 * (vnoise(X * 0.8, Y * 0.8, 36) - 0.5);
    const t = tone * (0.85 + 0.5 * w + 0.15 * vnoise(X * 0.3, Y * 0.3, 37));
    put(i, hh, 0.95 * t, 0.64 * t, 0.2 * t, 1.3, 110, clamp(0.5 - d), 0, 3);
  });
}
const confetti = [];
for (let k = 0; k < 140; k++) {
  const x = 40 + 1360 * rnd(), y = 700 + 2250 * rnd();
  confetti.push({ x, y, s: 13 + 16 * rnd() * rnd() + 5, a: rnd() * 6.283, sh: Math.floor(rnd() * 3), z: 70 * 0 + 30 * rnd() });
}
confetti.sort((p, q) => p.y - q.y);
for (const c of confetti) foil(c.x, c.y, c.s, c.a, c.sh, c.z * 0.2);

// ---------- 3. the twelve grapes on a clock face ----------
const RX = 720, RY = 1810, RING = 520;
function grape(cx, cy, R, ang, lift, ph) {
  const stretch = 1.1, seedG = Math.floor(ph * 100);
  const px = Math.cos(ph * 6.283) * R * 0.4, py = Math.sin(ph * 6.283) * R * 0.4;     // pedicel scar offset
  loop(cx - R * 1.4, cy - R * 1.4, cx + R * 1.4, cy + R * 1.4, (X, Y, i) => {
    const [u, v] = rot(X, Y, cx, cy, ang);
    const e = Math.hypot(u / (R * stretch), v / R);
    const d = (e - 1) * R;
    if (d > 1.2) return;
    const cov = clamp(0.5 - d);
    const q = Math.sqrt(Math.max(0, 1 - Math.min(1, e * e)));
    let h = lift + 6 + R * 1.05 * Math.pow(q, 0.9);
    // dimple around the scar
    const sd = Math.hypot(u - px, v - py);
    h -= 3 * Math.exp(-(sd * sd) / (R * R * 0.006));
    const rim = 1 - q;
    // translucent flesh: yellow-green, brighter rim glow, radial veins from the scar
    const an = Math.atan2(v - py, u - px);
    const vein = Math.pow(Math.abs(Math.sin(an * 4.5 + 3 * fbm(sd * 0.02, an, seedG))), 6) * sstep(R * 1.3, R * 0.15, sd);
    const bloom = sstep(0.4, 0.7, fbm(X * 0.012, Y * 0.012, seedG + 5)) * 0.8 + 0.35 * vnoise(X * 0.2, Y * 0.2, 40);
    const tint = 0.9 + 0.2 * fbm(X * 0.008, Y * 0.008, seedG + 9);
    let r_ = 0.34 * tint, g_ = 0.43 * tint, b_ = 0.07 * tint;
    r_ = lerp(r_, 0.5, 0.3 * rim); g_ = lerp(g_, 0.58, 0.3 * rim);
    r_ *= 1 - 0.3 * vein; g_ *= 1 - 0.22 * vein; b_ *= 1 - 0.3 * vein;
    // waxy bloom: pale, matte, patchy
    const bl = clamp(bloom * 0.55 * (0.4 + 0.6 * q));
    r_ = lerp(r_, 0.52, bl); g_ = lerp(g_, 0.6, bl); b_ = lerp(b_, 0.5, bl);
    let sp = lerp(1.0, 0.25, bl * 1.4), sh = lerp(120, 25, bl * 1.4);
    // scar
    const sc = sstep(R * 0.07, R * 0.02, sd);
    r_ = lerp(r_, 0.16, sc); g_ = lerp(g_, 0.09, sc); b_ = lerp(b_, 0.03, sc); sp = lerp(sp, 0.1, sc);
    h += 0.12 * (vnoise(X * 0.3, Y * 0.3, 41) - 0.5);
    const gl = (0.07 + 0.4 * Math.pow(rim, 1.8)) * (1 - 0.5 * vein) * (1 - 0.7 * bl) * (1 - sc);
    put(i, h, r_, g_, b_, sp, sh, cov, gl, 3);
  });
}
const grapes = [];
for (let k = 0; k < 12; k++) {
  const a = (k / 12) * 6.283 - 1.571 + 0.04 * (rnd() - 0.5);
  const R = 122 + 10 * rnd(), rr = RING + 14 * (rnd() - 0.5);
  grapes.push({ x: RX + Math.cos(a) * rr * 0.93, y: RY + Math.sin(a) * rr * 1.04, R, a: rnd() * 6.283, ph: rnd() });
}
grapes.sort((p, q) => p.y - q.y);
for (const g of grapes) grape(g.x, g.y, g.R, g.a, 0, g.ph);
// water beads on a few grapes
for (const g of grapes.filter((_, k) => k % 2 === 0)) {
  for (let b = 0; b < 3; b++) {
    const a = rnd() * 6.283, r = g.R * 0.55 * Math.sqrt(rnd()), bx = g.x + Math.cos(a) * r, by = g.y + Math.sin(a) * r, br = 5 + 7 * rnd();
    loop(bx - br - 2, by - br - 2, bx + br + 2, by + br + 2, (X, Y, i) => {
      const dd = Math.hypot(X - bx, Y - by); if (dd > br) return;
      const q = Math.sqrt(Math.max(0, 1 - (dd / br) ** 2));
      hgt[i] += br * 0.9 * q * clamp(br - dd + 0.5) * 0.9; spec[i] = 1.2; shin[i] = 260;
    });
  }
}
// a handful of confetti falling on top, between and over the ring
for (let k = 0; k < 26; k++) {
  const a = rnd() * 6.283, rr = RING * (0.1 + 0.95 * rnd()), x = RX + Math.cos(a) * rr, y = RY + Math.sin(a) * rr;
  if (grapes.some((g) => Math.hypot(g.x - x, g.y - y) < g.R * 0.9)) continue;
  foil(x, y, 15 + 12 * rnd(), rnd() * 6.283, Math.floor(rnd() * 3), 3 + 3 * rnd());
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
const KEY = [1.0, 0.76, 0.46], FILL = [0.05, 0.1, 0.26];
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
  const pdx = (X - 0.5) / 0.85, pdy = (Y - 0.58) / 0.5;
  const pool = 0.07 + 1.1 * Math.exp(-(pdx * pdx + pdy * pdy) * 2.4);
  const ndl = Math.max(0, nx * Lv[0] + ny * Lv[1] + nz * Lv[2]);
  const ndh = Math.max(0, nx * Hv[0] + ny * Hv[1] + nz * Hv[2]);
  const diff = ndl * sh * pool * 3.0;
  const sp = Math.pow(ndh, shin[i]) * spec[i] * sh * pool * (shin[i] > 80 ? 5 : 2.4);
  // reflected-lamp sheen on the varnish (shifts with the surface slope)
  const sheen = spec[i] * 0.85 * Math.exp(-(((X - 0.7 + nx * 2.6) / 0.46) ** 2 + ((Y - 0.62 + ny * 2.6) / 0.5) ** 2)) * sh * (0.4 + 0.6 * ao);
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
const FY = 1810;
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
const cols = [[1.0, 0.72, 0.3], [1.0, 0.6, 0.2], [1.0, 0.85, 0.55], [0.5, 0.6, 1.0], [1.0, 0.78, 0.4]];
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
