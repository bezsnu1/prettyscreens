#!/usr/bin/env node
// Code-rendered 4K desktop wallpaper: aurora curtains over a frozen mountain lake.
// Technique: each aurora curtain is a folded emission sheet. Along its length the intensity is a sharp lower edge with
// an exponential falloff upward; its vertical rays come from stretched noise sampled in coordinates that lean towards a
// vanishing point (perspective), so the rays fan out like real ones. Colour follows emission height: pink fringe, green
// (557 nm), teal, violet top. Stars (two size classes), fBm mountain ridges with aurora-lit snow, and a frozen lake that
// mirrors the whole scene through an ice-ripple displacement with Fresnel-like darkening. Bloom pass at the end.
// Usage: node scripts/render-aurora-frozen-lake.mjs <out.png> [scale]
import sharp from 'sharp';

const S = Number(process.argv[3] || 1);
const W = Math.round(3840 * S), H = Math.round(2160 * S);
const out = process.argv[2] || 'aurora.png';
let seed = 4242;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (a, b, c = 0) => { let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 1274126177)) >>> 0; h = (Math.imul(h ^ (h >>> 13), 1274126177)) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vnoise = (x, y, z = 0) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi; const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy); const a = hash(xi, yi, z), b = hash(xi + 1, yi, z), c = hash(xi, yi + 1, z), d = hash(xi + 1, yi + 1, z); return lerp(lerp(a, b, sx), lerp(c, d, sx), sy); };
const fbm = (x, y, z = 0) => vnoise(x, y, z) * 0.5 + vnoise(x * 2.03, y * 2.03, z + 7) * 0.27 + vnoise(x * 4.1, y * 4.1, z + 13) * 0.15 + vnoise(x * 8.3, y * 8.3, z + 19) * 0.08;

const AS = H / W;              // unit = image width
const YH = 0.655 * AS;         // horizon (shore line) in units
const px1 = 1 / W;

// aurora curtains: base height above horizon, length, strength, ray frequency, phase
const curtains = [
  { z: 1, base: 0.10, len: 0.26, str: 1.05, rf: 95, off: 0.00, tilt: 0.0 },
  { z: 5, base: 0.17, len: 0.22, str: 0.75, rf: 140, off: 0.17, tilt: 0.3 },
  { z: 9, base: 0.07, len: 0.18, str: 0.45, rf: 190, off: -0.2, tilt: -0.2 },
];

function aurora(X, h) {
  let r = 0, g = 0, b = 0;
  for (const c of curtains) {
    // wandering fold line: base height and length vary slowly along x
    const wob = fbm(X * 1.6 + c.off * 3, 0.5, c.z) - 0.5;
    const base = c.base + wob * 0.16 + 0.05 * Math.sin(X * 5 + c.z);
    const len = c.len * (0.35 + 0.8 * fbm(X * 2.2, 3.7, c.z + 2));
    const t = (h - base) / len;
    if (t < -0.35 || t > 2.2) continue;
    const prof = t < 0 ? Math.exp(t * 16) : Math.exp(-t * 3.4) * (1 - Math.exp(-t * 40) * 0.25);
    // rays lean towards a vanishing point above the centre
    const lean = (X - 0.5 + c.tilt * 0.2) * 0.45 * h;
    const rx = (X + lean) * c.rf;
    let ray = 0.35 * vnoise(rx, h * 3, c.z) + 0.45 * vnoise(rx * 2.1, h * 5, c.z + 3) + 0.2 * vnoise(rx * 4.3, h * 9, c.z + 6);
    ray = Math.pow(clamp((ray - 0.18) * 1.6), 1.5);
    const patch = sstep(0.42, 0.7, fbm(X * 2.4 + c.off * 5, 0.3 + h * 0.6, c.z + 11));
    const e = prof * (0.25 + 0.75 * ray) * (0.15 + 0.85 * patch) * c.str;
    if (e < 0.003) continue;
    // colour by emission height: pink fringe -> green -> teal -> violet
    const tt = clamp(t / 1.05, 0, 1);
    const fr = Math.exp(-Math.abs(t) * 7) * 0.9 * (0.3 + 0.7 * (1 - sstep(0.0, 0.25, t)));
    const cr = lerp(lerp(0.10, 0.05, sstep(0, 0.35, tt)), 0.58, sstep(0.45, 1, tt)) + fr * 0.8;
    const cg = lerp(lerp(1.00, 0.85, sstep(0, 0.4, tt)), 0.20, sstep(0.55, 1, tt)) + fr * 0.05;
    const cb = lerp(lerp(0.38, 0.75, sstep(0.0, 0.45, tt)), 0.98, sstep(0.45, 1, tt)) + fr * 0.35;
    r += cr * e; g += cg * e; b += cb * e;
  }
  return [r, g, b];
}

const ridge = (X, f, z, amp, lo) => lo + amp * (0.3 * fbm(X * f, 2.2, z) + 0.1 * fbm(X * f * 6, 5.5, z + 9) + 0.6 * Math.pow(1 - Math.abs(2 * fbm(X * f * 0.8 + 3, 9.1, z + 4) - 1), 2.2));

// firs on the right shore: [x, base-below-horizon, height, half width]
const firs = [[0.80, 0.115, 0.215, 0.032], [0.835, 0.12, 0.14, 0.021], [0.765, 0.105, 0.105, 0.017], [0.885, 0.135, 0.185, 0.028], [0.925, 0.14, 0.12, 0.02], [0.955, 0.15, 0.2, 0.03]];

function sky(X, Y) {
  // Y above horizon only (Y < YH); returns linear rgb
  const h = YH - Y, hn = h / YH;
  // gradient: deep navy zenith, teal-blue glow near the horizon
  let r = lerp(0.002, 0.012, hn < 0.35 ? 1 - hn / 0.35 : 0) , g = lerp(0.006, 0.05, Math.pow(1 - clamp(hn), 3)), b = lerp(0.022, 0.085, Math.pow(1 - clamp(hn), 2.2));
  const a = aurora(X, h);
  r += a[0]; g += a[1]; b += a[2];
  // stars: small (7 px cells) and a few bright ones with halos (60 px cells)
  const cs = 7 / W, cx = Math.floor(X / cs), cy = Math.floor(Y / cs);
  if (hash(cx, cy, 31) < 0.055) {
    const sx = (cx + 0.25 + 0.5 * hash(cx, cy, 32)) * cs, sy = (cy + 0.25 + 0.5 * hash(cx, cy, 33)) * cs;
    const d2 = ((X - sx) ** 2 + (Y - sy) ** 2) / (cs * cs), br = Math.pow(hash(cx, cy, 34), 3) * 2.2 + 0.1;
    const v = br * Math.exp(-d2 * 28) * (1 - 0.8 * Math.exp(-h * 18) ) * (1 - clamp((a[0] + a[1] + a[2]) * 0.8));
    const tint = hash(cx, cy, 35); r += v * lerp(0.8, 1, tint); g += v * 0.92; b += v * lerp(1, 0.8, tint);
  }
  const bs = 64 / W, bx = Math.floor(X / bs), by = Math.floor(Y / bs);
  if (hash(bx, by, 41) < 0.16) {
    const sx = (bx + 0.2 + 0.6 * hash(bx, by, 42)) * bs, sy = (by + 0.2 + 0.6 * hash(bx, by, 43)) * bs;
    const d = Math.hypot(X - sx, Y - sy) / bs, br = 0.5 + 1.2 * hash(bx, by, 44);
    const v = br * (Math.exp(-d * d * 900) + 0.25 * Math.exp(-d * 30) + 0.06 * Math.exp(-d * 8)) * (1 - 0.8 * Math.exp(-h * 12));
    r += v * 0.85; g += v * 0.95; b += v;
  }
  // mountains: far ridge (bluish, lit) and near ridge (almost black)
  const mfade = sstep(0.0, 0.3, X) * 0.55 + 0.45;   // lower, calmer on the left third
  const hf = ridge(X, 3.4, 21, 0.14, 0.02) * mfade, hnr = ridge(X, 6.5, 33, 0.06, 0.006) * (0.4 + 0.6 * sstep(0.1, 0.6, X));
  const al = aurora(X, 0.28);   // aurora light that tints the snow
  if (h < hf) {
    const depth = (hf - h) / hf;                                   // 0 at the peak edge, 1 at the foot
    const snow = sstep(0.4, 0.75, fbm(X * 14, h * 40, 55) * 0.6 + 0.4 * fbm(X * 40, h * 120, 56)) * Math.exp(-depth * 2.4);
    const rim = Math.exp(-depth * 40);
    r = 0.006 + snow * (0.05 + al[0] * 0.3) + rim * al[0] * 0.5; g = 0.018 + snow * (0.12 + al[1] * 0.5) + rim * (0.08 + al[1] * 0.6); b = 0.04 + snow * (0.18 + al[2] * 0.4) + rim * (0.1 + al[2] * 0.5);
    const haze = Math.exp(-h * 22) * 0.04; r += haze * 0.3; g += haze; b += haze * 1.2;
  }
  if (h < hnr) {
    const depth = (hnr - h) / hnr, rim = Math.exp(-depth * 25);
    r = 0.003 + rim * 0.01; g = 0.008 + rim * 0.04; b = 0.016 + rim * 0.05;
  }
  return [r, g, b];
}

function firMask(X, Y) {
  let m = 0;
  for (const [fx, fb, fh, fw] of firs) {
    const base = shoreY(fx) + 0.012, s = (base - Y) / fh;
    if (s < 0 || s > 1) continue;
    const tier = (s * 7) % 1;
    const hw = fw * (1 - s) * (0.55 + 0.45 * (1 - tier)) * (1 + 0.15 * (hash(Math.floor(s * 7), Math.round(fx * 1000)) - 0.5));
    m = Math.max(m, 1 - sstep(hw - px1 * 1.5, hw + px1 * 1.5, Math.abs(X - fx)));
  }
  return m;
}

const img = Buffer.alloc(W * H * 3);
const shoreY = (X) => YH + 0.24 - 0.2 * Math.pow(sstep(0.5, 1.0, X), 0.8) + 0.01 * fbm(X * 6, 1, 71) + 0.008 * Math.sin(X * 23);
for (let py = 0; py < H; py++) {
  const Y = (py + 0.5) / W;
  for (let pxx = 0; pxx < W; pxx++) {
    const X = (pxx + 0.5) / W;
    let col;
    if (Y < YH) {
      col = sky(X, Y);
    } else {
      // frozen lake: mirrored scene, displaced by ice ripples, darkened with distance from the shore
      const d = Y - YH;
      const wob = (fbm(X * 7, d * 160, 90) - 0.5) * 0.006 * (0.3 + d * 12) + (fbm(X * 40, d * 30, 91) - 0.5) * 0.002;
      const ry = YH - d * 0.96 - Math.abs(wob) * 0.4;
      const rc = sky(clamp(X + wob, 0, 1), Math.max(ry, 0.001));
      const fres = 0.30 + 0.45 * Math.exp(-d * 5);
      const ice = 0.5 + 0.5 * fbm(X * 90, d * 30, 95);
      col = [rc[0] * fres * (0.75 + 0.5 * ice), rc[1] * fres * (0.75 + 0.5 * ice), rc[2] * fres * (0.8 + 0.4 * ice)];
      // faint ice sheen + snow dusting near the shore
      const sheen = 0.004 * ice;
      col[0] += sheen * 0.4; col[1] += sheen * 1.1; col[2] += sheen * 1.6;
      // near-shore dark bank and firs on the right
      if (X > 0.55) {
        const sy = shoreY(X);
        const bank = 1 - sstep(sy - px1 * 2, sy + px1 * 2, Y) ;
        void bank;
      }
    }
    // foreground right bank (snowy, dark, with a thin cold rim) and firs
    if (X > 0.5) {
      const sy = shoreY(X);
      if (Y > sy) {
        const k = sstep(sy, sy + px1 * 3, Y);
        const rim = Math.exp(-(Y - sy) * 120);
        col = [lerp(col[0], 0.004 + rim * 0.01, k), lerp(col[1], 0.009 + rim * 0.035, k), lerp(col[2], 0.018 + rim * 0.05, k)];
      }
    }
    const fm = X > 0.7 ? firMask(X, Y) : 0;
    if (fm > 0) col = [lerp(col[0], 0.002, fm), lerp(col[1], 0.005, fm), lerp(col[2], 0.01, fm)];
    // vignette keeps the left third calm and the corners deep
    const vx = (X - 0.55) / 0.75, vy = (Y / AS - 0.5) / 0.8;
    const vig = 1 - 0.38 * clamp(vx * vx + vy * vy - 0.15, 0, 1);
    const i = (py * W + pxx) * 3;
    for (let c = 0; c < 3; c++) {
      let v = col[c] * vig;
      v = 1 - Math.exp(-v * 2.3);
      v = Math.pow(v, 0.95);
      img[i + c] = clamp(Math.round(v * 255 + (rnd() + rnd() - 1) * 1.8), 0, 255);
    }
  }
}
const base = await sharp(img, { raw: { width: W, height: H, channels: 3 } }).png().toBuffer();
const glow = await sharp(base).blur(Math.max(1, 36 * S)).linear(0.5, 0).toBuffer();
await sharp(base).composite([{ input: glow, blend: 'screen' }]).png().toFile(out);
console.log('wrote', out, W, H);
