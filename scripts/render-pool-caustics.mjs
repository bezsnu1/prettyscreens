#!/usr/bin/env node
// Code-rendered 4K wallpaper: sunlit pool floor seen from above, with a floating leaf and stone coping.
// Technique: physically inspired caustics â€” photons are refracted through an analytic wave height field
// and splatted onto the floor (with slight per-channel dispersion); the floor mosaic is sampled through
// the same surface refraction so grout lines wobble; the leaf and the coping cast soft shadows that block
// the caustic light; sun glints where the surface normal mirrors the sun.
// Usage: node scripts/render-pool-caustics.mjs <out.png> [scale]
import sharp from 'sharp';

const S = Number(process.argv[3] || 1);
const W = Math.round(3840 * S), H = Math.round(2160 * S);
const out = process.argv[2] || 'pool.png';
let seed = 90210;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const rr = (a, b) => a + (b - a) * rnd();
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// ---- wave height field: sum of directional waves (mostly from one wind direction)
const waves = [];
for (let i = 0; i < 16; i++) {
  const ang = 0.5 + rr(-0.9, 0.9) + (i % 4 === 0 ? Math.PI * 0.5 : 0);
  const lambda = rr(110, 420) * S;
  const k = 2 * Math.PI / lambda;
  waves.push({ kx: Math.cos(ang) * k, ky: Math.sin(ang) * k, a: lambda * 0.0019 * rr(0.6, 1.2), ph: rnd() * 6.283 });
}
function grad(x, y) {
  let gx = 0, gy = 0;
  for (const w of waves) { const c = Math.cos(w.kx * x + w.ky * y + w.ph) * w.a; gx += c * w.kx; gy += c * w.ky; }
  return [gx, gy];
}

// ---- scene layout
const EDGE = 0.205 * W;                      // stone coping occupies the calm left fifth
const LEAF = { x: 2560 * S, y: 860 * S, ang: -0.62, len: 470 * S, wid: 0.36 };
LEAF.ax = Math.cos(LEAF.ang); LEAF.ay = Math.sin(LEAF.ang); LEAF.px = -LEAF.ay; LEAF.py = LEAF.ax;
const SH = { dx: 85 * S, dy: 120 * S };      // shadow offset of floating things on the floor (sun upper left)
const leafW = u => (u < 0 || u > 1) ? 0 : Math.pow(Math.sin(Math.PI * Math.pow(u, 0.85)), 0.9);
function leafSdf(x, y) {
  const dx = x - LEAF.x, dy = y - LEAF.y;
  const al = dx * LEAF.ax + dy * LEAF.ay, ac = dx * LEAF.px + dy * LEAF.py;
  const u = al / LEAF.len + 0.5;
  const w = leafW(clamp(u)) * LEAF.len * LEAF.wid * 0.5;
  let d = Math.abs(ac) - w;
  if (u < 0) d = Math.max(d, -(u * LEAF.len)); else if (u > 1) d = Math.max(d, (u - 1) * LEAF.len);
  return { d, u, s: w > 0.5 ? ac / w : 0, ac };
}
// stem: thin tapered stroke from the leaf base
function stemD(x, y) {
  const bx = LEAF.x - LEAF.ax * LEAF.len * 0.5, by = LEAF.y - LEAF.ay * LEAF.len * 0.5;
  const dx = x - bx, dy = y - by;
  const al = -(dx * LEAF.ax + dy * LEAF.ay), ac = dx * LEAF.px + dy * LEAF.py;
  const t = al / (90 * S);
  if (t < 0 || t > 1) return 1e9;
  const bend = Math.sin(t * 1.6) * 16 * S;
  return Math.abs(ac - bend) - (4.5 - 2.5 * t) * S;
}

// ---- 1) caustics: splat refracted photons (2x2 per pixel), R/G/B with slight dispersion
const caus = [new Float32Array(W * H), new Float32Array(W * H), new Float32Array(W * H)];
const DEPTH = [1.0, 1.035, 1.07].map(v => v * 600 * S);
const SUB = 2;
const PAD = Math.round(160 * S);
for (let y = -PAD; y < H + PAD; y++) for (let x = -PAD; x < W + PAD; x++) for (let sy = 0; sy < SUB; sy++) for (let sx = 0; sx < SUB; sx++) {
  const px = x + (sx + 0.5) / SUB, py = y + (sy + 0.5) / SUB;
  const [gx, gy] = grad(px, py);
  for (let c = 0; c < 3; c++) {
    const fx = px - gx * DEPTH[c] - 0.5, fy = py - gy * DEPTH[c] - 0.5;
    const ix = Math.floor(fx), iy = Math.floor(fy);
    if (ix < 0 || iy < 0 || ix >= W - 1 || iy >= H - 1) continue;
    const tx = fx - ix, ty = fy - iy, b = caus[c], i = iy * W + ix;
    b[i] += (1 - tx) * (1 - ty); b[i + 1] += tx * (1 - ty); b[i + W] += (1 - tx) * ty; b[i + W + 1] += tx * ty;
  }
}
async function blur1(arr, sigma) {
  const u8 = Buffer.alloc(W * H);
  const sc = 255 / 12; // store 0..12x light
  for (let i = 0; i < arr.length; i++) u8[i] = clamp(Math.round(arr[i] / (SUB * SUB) * sc), 0, 255);
  const o = await sharp(u8, { raw: { width: W, height: H, channels: 1 } }).blur(sigma).extractChannel(0).raw().toBuffer();
  const f = new Float32Array(W * H);
  for (let i = 0; i < f.length; i++) f[i] = o[i] / sc;
  return f;
}
const C = [];
for (let c = 0; c < 3; c++) C.push(await blur1(caus[c], 1.1 * Math.max(0.6, S)));

// ---- 2) shadow mask on the floor (leaf + stem + coping), soft
const shadowU8 = Buffer.alloc(W * H);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const qx = x - SH.dx, qy = y - SH.dy;
  let s = 0;
  if (leafSdf(qx, qy).d < 0 || stemD(qx, qy) < 0) s = 1;
  if (x < EDGE + 260 * S) s = Math.max(s, 1 - sstep(EDGE + 10 * S, EDGE + 260 * S, x));
  shadowU8[y * W + x] = Math.round(s * 255);
}
const shadow = await sharp(shadowU8, { raw: { width: W, height: H, channels: 1 } }).blur(14 * S).extractChannel(0).raw().toBuffer();

// ---- 3) mosaic floor sampled through the refracting surface
const TILE = 118 * S, GROUT = 3.2 * S;
const vnoise = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi; const s = t => t * t * (3 - 2 * t); const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1); return lerp(lerp(a, b, s(fx)), lerp(c, d, s(fx)), s(fy)); };
const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) >>> 0; h = ((h ^ (h >>> 13)) * 1274126177) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const tilePal = [[60, 162, 188], [56, 156, 184], [64, 168, 192], [58, 158, 182]];
function floor(x, y) {
  const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
  const fx = x - tx * TILE, fy = y - ty * TILE;
  const h = hash(tx, ty);
  const col = tilePal[Math.floor(h * tilePal.length)].map(v => v * (0.97 + 0.06 * hash(ty + 7, tx + 3)));
  // grout with soft antialiased edges, slight bevel highlight on tile top-left
  const dg = Math.min(fx, fy, TILE - fx, TILE - fy);
  const g = 1 - sstep(GROUT * 0.5, GROUT * 0.5 + 1.2, dg);
  const bevel = (fx < GROUT * 2.2 || fy < GROUT * 2.2) ? 0.06 : 0;
  return col.map((v, i) => lerp(v * (1 + bevel), [188, 206, 204][i], g));
}

// ---- 4) compose
const img = Buffer.alloc(W * H * 3);
const SUN = [-0.42, -0.58];
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x, o = i * 3;
  let col;
  if (x < EDGE) {
    // travertine coping: warm pale stone with pores, rounded bullnose edge
    const n = (hash(Math.floor(x / (2 * S)), Math.floor(y / (2 * S))) - 0.5) * 0.04;
    const m = vnoise(x / (180 * S), y / (60 * S)) * 0.6 + vnoise(x / (40 * S) + 9, y / (14 * S)) * 0.4; // travertine bedding
    const pore = vnoise(x / (9 * S) + 3, y / (6 * S) + 5) > 0.83 ? -0.12 : 0;
    const e = (EDGE - x) / (46 * S);
    const nose = e < 1 ? lerp(0.6, 1.1, Math.sin(clamp(e) * Math.PI * 0.5)) : 1;
    // splashed, darker wet stone near the water, ragged edge
    const wetW = (110 + 90 * vnoise(y / (130 * S), 4)) * S;
    const wet = 1 - sstep(wetW * 0.6, wetW, EDGE - x);
    const base = [222, 207, 182];
    col = base.map((v, k) => v * (0.9 + (m - 0.5) * 0.16 + n + pore) * nose * lerp(1, [0.78, 0.8, 0.84][k], wet * 0.9));
    // shade between stone slabs
    const slab = Math.min(y % (540 * S), 540 * S - (y % (540 * S)));
    col = col.map(v => v * (1 - 0.18 * (1 - sstep(0, 3 * S, slab))));
    col = col.map(v => v * (0.95 + 0.07 * (1 - y / H)));
  } else {
    const [gx, gy] = grad(x, y);
    const fl = floor(x + gx * 40 * S, y + gy * 40 * S);
    const sh = shadow[i] / 255;
    const wall = sstep(EDGE, EDGE + 26 * S, x); // pool wall shows as a dark band below the coping
    col = [0, 1, 2].map(c => {
      const light = (0.42 + 0.62 * C[c][i] * (1 - sh * 0.9)) * (0.45 + 0.55 * wall) * (1 - 0.3 * sh);
      const tint = [0.66, 0.93, 1.0][c];
      return fl[c] * light * tint + [4, 26, 40][c];
    });
    // sun glints where the surface normal mirrors the sun
    const dg = (gx - SUN[0] * 0.06) ** 2 + (gy - SUN[1] * 0.06) ** 2;
    const glint = Math.exp(-dg / 0.00002) * 160;
    // floating leaf + stem on the surface
    const L = leafSdf(x, y), sd = stemD(x, y);
    const cov = clamp(0.5 - L.d / Math.max(0.7, S)), scov = clamp(0.5 - sd / Math.max(0.7, S));
    col = col.map(v => v + glint * (1 - cov));
    // meniscus around the leaf: thin bright ring, then a faint dark trough
    if (L.d > 0 && L.d < 22 * S) { const r = L.d / S; const k = Math.exp(-(((r - 2.5) / 2.2) ** 2)) * 70 - Math.exp(-(((r - 10) / 5) ** 2)) * 18; col = col.map(v => v + k); }
    if (cov > 0 || scov > 0) {
      const u = clamp(L.u), s = clamp(L.s, -1, 1);
      // veins: midrib + paired secondary veins angled toward the tip
      const mid = Math.exp(-((L.ac / (3.2 * S)) ** 2));
      const vp = (u * 9 - Math.abs(s) * 2.6 + 0.35 * vnoise(u * 6, s > 0 ? 3 : 7)) % 1;
      const vein = Math.exp(-((((vp + 1) % 1 - 0.5) ** 2) / 0.004)) * sstep(0.08, 0.3, Math.abs(s)) * (1 - sstep(0.85, 1, Math.abs(s))) * sstep(0.05, 0.2, u) * (1 - sstep(0.9, 1, u));
      const rim = sstep(0.82, 1, Math.abs(s));
      const shade = 0.82 + 0.2 * (-s * 0.6 + 0.4) * (1 - u * 0.3); // slight curl, lit from upper left
      let lc = [lerp(92, 150, u * 0.6 + rim * 0.4), lerp(140, 158, u), lerp(48, 52, u)].map(v => v * shade);
      lc = lc.map((v, k) => lerp(v, [176, 190, 102][k], mid * 0.65 + vein * 0.32));
      lc = lc.map((v, k) => lerp(v, [62, 92, 30][k], rim * 0.25));
      // natural texture: mottling, a yellowing patch, brown speckles, wet sheen on the upper-left half
      const mot = 0.9 + 0.2 * vnoise(x / (26 * S), y / (26 * S)) + 0.06 * (vnoise(x / (5 * S), y / (5 * S)) - 0.5);
      lc = lc.map(v => v * mot);
      const yel = sstep(0.45, 0.8, vnoise(x / (160 * S) + 11, y / (160 * S))) * 0.55;
      lc = lc.map((v, k) => lerp(v, [184, 164, 74][k], yel));
      { const sp = sstep(0.9, 0.97, vnoise(x / (9 * S) + 21, y / (9 * S))); lc = lc.map((v, k) => lerp(v, [104, 82, 40][k], sp * 0.35)); }
      const sheen = Math.exp(-((s + 0.42) ** 2) / 0.03) * 0.2 * (1 - u * 0.5) * (0.6 + 0.8 * vnoise(x / (40 * S), y / (12 * S)));
      lc = lc.map(v => v + 255 * sheen);
      const sc = [118, 128, 64];
      col = col.map((v, k) => lerp(lerp(v, lc[k], cov), sc[k], scov * (1 - cov)));
    }
  }
  // vignette + grain
  const vx = (x / W - 0.55) * 1.3, vy = (y / H - 0.5) * 1.2, vig = 1 - 0.25 * (vx * vx + vy * vy);
  for (let c = 0; c < 3; c++) {
    let v = col[c] / 255 * vig;
    v = v / (1 + v * 0.22) * 1.16;
    img[o + c] = clamp(Math.round(v * 255 + (rnd() + rnd() - 1) * 3), 0, 255);
  }
}
await sharp(img, { raw: { width: W, height: H, channels: 3 } }).png().toFile(out);
console.log('wrote', out, W, H);
