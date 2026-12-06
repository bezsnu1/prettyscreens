#!/usr/bin/env node
// Code-rendered 4K desktop wallpaper: looking down into clear lake ice, with frozen-in air bubbles and fracture planes.
// Technique: two warped Voronoi fracture networks at different depths (the deep one is blurred, the near one is sharp;
// crack strength varies per cell pair so the network is incomplete like real ice), light scattering from an fBm
// "milkiness" field plus a diagonal shaft from the upper right. Air bubbles are flattened refractive discs: dark
// absorbing interior, Fresnel rim, specular glint and a caustic crescent opposite the light, grown in vertical chains,
// split over three depth layers with depth-of-field blur (sharp layer in the middle), then bloom and grain.
// Usage: node scripts/render-lake-ice-trapped-bubbles.mjs <out.png> [scale]
import sharp from 'sharp';

const S = Number(process.argv[3] || 1);
const W = Math.round(3840 * S), H = Math.round(2160 * S);
const out = process.argv[2] || 'ice.png';
let seed = 7741;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (a, b, c = 0) => { let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 1274126177)) >>> 0; h = (Math.imul(h ^ (h >>> 13), 1274126177)) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vnoise = (x, y, z = 0) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi; const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy); const a = hash(xi, yi, z), b = hash(xi + 1, yi, z), c = hash(xi, yi + 1, z), d = hash(xi + 1, yi + 1, z); return lerp(lerp(a, b, sx), lerp(c, d, sx), sy); };
const fbm = (x, y, z = 0) => vnoise(x, y, z) * 0.5 + vnoise(x * 2.03, y * 2.03, z + 7) * 0.27 + vnoise(x * 4.1, y * 4.1, z + 13) * 0.15 + vnoise(x * 8.3, y * 8.3, z + 19) * 0.08;

// Voronoi on a warped domain: returns [F1, F2, id1, id2]
function voro(x, y, salt) {
  const xi = Math.floor(x), yi = Math.floor(y);
  let f1 = 9, f2 = 9, i1 = 0, i2 = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = xi + i, cy = yi + j;
    const px = cx + 0.15 + 0.7 * hash(cx, cy, salt), py = cy + 0.15 + 0.7 * hash(cx, cy, salt + 50);
    const d = Math.hypot(px - x, py - y);
    const id = cx * 7919 + cy * 104729 + salt;
    if (d < f1) { f2 = f1; i2 = i1; f1 = d; i1 = id; } else if (d < f2) { f2 = d; i2 = id; }
  }
  return [f1, f2, i1, i2];
}
const pairHash = (a, b) => hash((a ^ b) | 0, (a + b) | 0, 3);

// left third stays calm (desktop icons)
const calm = (X) => lerp(0.3, 1, sstep(0.18, 0.5, X));
// light shaft direction: from upper right
const shaft = (X, Y) => { const u = (X * 0.8 - Y * 0.6); return Math.exp(-Math.pow((u - 0.45) / 0.28, 2)); };

function crackLayer(salt, scale, warpAmt, wid, strength, buf, mul) {
  for (let y = 0; y < H; y++) {
    const Y = y / H;
    for (let x = 0; x < W; x++) {
      const X = x / W, A = W / H;
      const ux = X * A * scale, uy = Y * scale;
      const wx = ux + warpAmt * (fbm(ux * 0.35, uy * 0.35, salt) - 0.5) * 2, wy = uy + warpAmt * (fbm(ux * 0.35 + 9, uy * 0.35, salt + 1) - 0.5) * 2;
      const [f1, f2, i1, i2] = voro(wx, wy, salt);
      const d = f2 - f1;
      
      const vis = sstep(0.44, 0.62, fbm(wx * 0.55, wy * 0.55, salt + 9)) * calm(X);
      const core = Math.exp(-d / wid) * vis;                      // thin bright fracture
      const halo = Math.exp(-d / (wid * 2.2)) * vis * 0.22;
      const gap = sstep(wid * 1.6, wid * 0.4, d) * vis;             // reflective inner plane
      const sparkle = 0.6 + 0.7 * vnoise(x * 0.5, y * 0.5, salt + 5) + 0.5 * vnoise(x * 0.12, y * 0.12, 3);
      const k = strength * (0.55 + 0.9 * shaft(X, Y)) * mul;
      const v = (core * 1.15 * sparkle + halo + gap * 0.5) * k;
      const i = (y * W + x) * 3;
      buf[i] += v * 0.62; buf[i + 1] += v * 0.93; buf[i + 2] += v * 1.0;
      const dark = 1; // slight darkening shadow beside crack
      buf[i] *= dark; buf[i + 1] *= dark; buf[i + 2] *= dark;
    }
  }
}

// base ice colour
const base = new Float32Array(W * H * 3);
for (let y = 0; y < H; y++) {
  const Y = y / H;
  for (let x = 0; x < W; x++) {
    const X = x / W;
    const milk = Math.pow(fbm(X * 3.2, Y * 3.2, 21), 2.4) * 2.2 * calm(X);
    const vein = Math.pow(vnoise(X * 24, Y * 3, 31), 3) * 0.5;
    const sh = shaft(X, Y);
    const depth = 0.4 + 0.6 * Y;
    const r = 0.004 + 0.02 * depth + milk * 0.10 + sh * 0.05;
    const g = 0.040 + 0.08 * (1 - depth) + milk * 0.34 + sh * 0.30 + vein * 0.05;
    const b = 0.070 + 0.11 * (1 - depth * 0.6) + milk * 0.42 + sh * 0.36 + vein * 0.08;
    const i = (y * W + x) * 3; base[i] = r; base[i + 1] = g; base[i + 2] = b;
  }
}
// deep fractures (blurred later by compositing in float: cheap box blur via sharp on 8-bit layer)
const deep = new Float32Array(W * H * 3);
crackLayer(11, 3.2, 0.45, 0.05, 0.6, deep, 1);
const toLayer = async (buf, gain) => {
  const px = Buffer.alloc(W * H * 3);
  for (let i = 0; i < px.length; i++) px[i] = clamp(Math.round((1 - Math.exp(-buf[i] * gain)) * 255), 0, 255);
  return sharp(px, { raw: { width: W, height: H, channels: 3 } }).png().toBuffer();
};
const deepBlur = await sharp(await toLayer(deep, 2.2)).blur(Math.max(1, 9 * S)).removeAlpha().raw().toBuffer();
for (let i = 0; i < base.length; i++) base[i] += (deepBlur[i] / 255) * 0.55;
// near fractures, sharp
crackLayer(23, 2.0, 0.4, 0.014, 1.0, base, 1);

// bubbles: three depth layers rendered as RGBA, premultiplied
const mkLayer = () => ({ c: new Float32Array(W * H * 3), a: new Float32Array(W * H) });
const layers = { far: mkLayer(), mid: mkLayer(), near: mkLayer() };
const LX = 0.55, LY = -0.72;  // light direction towards upper right (screen space)
function bubble(L, cx, cy, R, sq, amp) {
  const Rx = R, Ry = R * sq;
  const x0 = Math.max(0, Math.floor(cx - Rx - 2)), x1 = Math.min(W - 1, Math.ceil(cx + Rx + 2));
  const y0 = Math.max(0, Math.floor(cy - Ry - 2)), y1 = Math.min(H - 1, Math.ceil(cy + Ry + 2));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const nx = (x + 0.5 - cx) / Rx, ny = (y + 0.5 - cy) / Ry;
    const r2 = nx * nx + ny * ny; if (r2 > 1.06) continue;
    const r = Math.sqrt(r2);
    const edge = 1 - sstep(0.97, 1.0, r);
    const nz = Math.sqrt(Math.max(0, 1 - r2));
    const fres = Math.pow(r, 5.5);
    const rim = fres * (0.55 + 0.6 * clamp(-(nx * LX + ny * LY) * 0.5 + 0.5));
    const sx = nx + LX * 0.52, sy = ny + LY * 0.52;           // glint toward the light side
    const glint = Math.exp(-(sx * sx + sy * sy) / 0.012) * 1.6;
    const cx2 = nx + LX * 0.45, cy2 = ny + LY * 0.45;         // caustic crescent opposite the light
    const caus = Math.exp(-Math.pow(Math.hypot(nx - LX * 0.55 * -1, ny - LY * 0.55 * -1) - 0.38, 2) / 0.012) * 0.6 * sstep(0.2, 0.9, -(nx * LX + ny * LY));
    const dark = 0.30 + 0.65 * fres;
    const i = y * W + x;
    const a = edge * clamp(dark);
    const lum = (rim * 0.55 + glint * 0.9 + caus * 0.5) * amp * edge;
    L.c[i * 3] += lum * 0.75; L.c[i * 3 + 1] += lum * 0.97; L.c[i * 3 + 2] += lum * 1.0;
    L.a[i] = Math.min(1, Math.max(L.a[i], a));
  }
}
const place = (L, n, rmin, rmax, amp) => {
  for (let k = 0; k < n; k++) {
    // vertical chains: rising columns of bubbles that grow towards the surface (top)
    const colX = Math.floor(rnd() * 14) / 14 + 0.02 + rnd() * 0.02;
    const clustered = rnd() < 0.55;
    const X = clustered ? colX + (rnd() + rnd() - 1) * 0.012 : rnd();
    const Y = rnd();
    const keep = calm(X) * (0.4 + 0.6 * Math.exp(-Math.pow((X - 0.68) / 0.3, 2)));
    if (rnd() > keep) continue;
    const grow = lerp(1.25, 0.55, Y);                        // bigger near the top
    const R = lerp(rmin, rmax, Math.pow(rnd(), 3)) * grow * S;
    const sq = 0.45 + 0.5 * rnd();                           // flattened discs
    bubble(L, X * W, Y * H, R, Math.min(1, sq * 1.6) , amp * (0.7 + 0.5 * rnd()));
  }
};
place(layers.far, 500, 4, 18, 0.5);
place(layers.mid, 1100, 3, 26, 1.0);
place(layers.near, 14, 22, 50, 0.6);
// a few hero bubbles in the sharp layer near the right thirds point
for (let k = 0; k < 5; k++) bubble(layers.mid, (0.66 + (rnd() - 0.5) * 0.16) * W, (0.34 + (rnd() - 0.5) * 0.3) * H, (22 + rnd() * 30) * S, 0.8 + rnd() * 0.15, 1.15);
bubble(layers.mid, 0.705 * W, 0.40 * H, 90 * S, 0.9, 1.1);

const tonemap = (v) => 1 - Math.exp(-v * 1.5);
let img = Buffer.alloc(W * H * 3);
for (let i = 0; i < base.length; i++) img[i] = clamp(Math.round(Math.pow(tonemap(base[i]), 0.93) * 255), 0, 255);
let cur = await sharp(img, { raw: { width: W, height: H, channels: 3 } }).png().toBuffer();
const layerPng = async (L, blur) => {
  const px = Buffer.alloc(W * H * 4);
  for (let i = 0; i < W * H; i++) {
    const a = L.a[i], lum = [L.c[i * 3], L.c[i * 3 + 1], L.c[i * 3 + 2]];
    // premultiplied dark absorber (teal black) with additive light stored in colour, alpha from absorber
    px[i * 4] = clamp(Math.round(tonemap(lum[0]) * 255), 0, 255);
    px[i * 4 + 1] = clamp(Math.round(tonemap(lum[1]) * 255), 0, 255);
    px[i * 4 + 2] = clamp(Math.round(tonemap(lum[2]) * 255), 0, 255);
    px[i * 4 + 3] = clamp(Math.round(Math.min(1, a * 0.9) * 255), 0, 255);
  }
  let s = sharp(px, { raw: { width: W, height: H, channels: 4 } });
  if (blur > 0) s = s.blur(blur);
  return s.png().toBuffer();
};
// each layer: first the absorbing shadow (dark teal using alpha), then its light on top (screen)
const apply = async (L, blur) => {
  const lp = await layerPng(L, blur);
  const rgb = await sharp(lp).removeAlpha().toBuffer();
  const alpha = await sharp(lp).extractChannel(3).toBuffer();
  const shadow = await sharp({ create: { width: W, height: H, channels: 3, background: { r: 1, g: 16, b: 26 } } })
    .joinChannel(alpha).png().toBuffer();
  cur = await sharp(cur).composite([{ input: shadow, blend: 'over' }, { input: rgb, blend: 'screen' }]).png().toBuffer();
};
await apply(layers.far, 7 * S);
await apply(layers.mid, 0);
await apply(layers.near, 22 * S);

// grain + bloom + vignette
const fin = await sharp(cur).removeAlpha().raw().toBuffer();
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = (y * W + x) * 3;
  const vx = x / W - 0.5, vy = y / H - 0.5;
  const vig = 1 - 0.38 * clamp((vx * vx + vy * vy) * 1.6);
  const g = (rnd() + rnd() - 1) * 3;
  for (let c = 0; c < 3; c++) fin[i + c] = clamp(Math.round(fin[i + c] * vig + g), 0, 255);
}
const baseOut = await sharp(fin, { raw: { width: W, height: H, channels: 3 } }).png().toBuffer();
const glow = await sharp(baseOut).blur(Math.max(1, 24 * S)).linear(0.4, 0).toBuffer();
await sharp(baseOut).composite([{ input: glow, blend: 'screen' }]).png().toFile(out);
console.log('wrote', out, W, H);
