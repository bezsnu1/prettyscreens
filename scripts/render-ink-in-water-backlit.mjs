#!/usr/bin/env node
// Code-rendered phone wallpaper: three drops of ink (magenta, ultramarine, amber) blooming in backlit water.
// Technique: each plume is a distance field around a bezier spine, evaluated in coordinates that are
// swirled (vortex-ring twist at the cap) and domain-warped three times by fBm, so its edge curls like real ink.
// Density = soft core + ridged-fBm filaments (thin veins). Light is a warm backlit glow; every ink absorbs per
// channel (Beer-Lambert, transmission = exp(-k * density)), so overlaps mix subtractively like real pigment.
// A little forward scatter brightens thin edges; vignette keeps the clock zone and dock zone dark.
// Usage: node scripts/render-ink-in-water-backlit.mjs <out.png> [scale]
import sharp from 'sharp';

const S = Number(process.argv[3] || 1);
const W = Math.round(1440 * S), H = Math.round(3120 * S), N = W * H;
const out = process.argv[2] || 'ink.png';
let seed = 90210;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (a, b, c = 0) => { let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 1274126177)) >>> 0; h = (Math.imul(h ^ (h >>> 13), 1274126177)) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vnoise = (x, y, z = 0) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi; const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy); const a = hash(xi, yi, z), b = hash(xi + 1, yi, z), c = hash(xi, yi + 1, z), d = hash(xi + 1, yi + 1, z); return lerp(lerp(a, b, sx), lerp(c, d, sx), sy); };
const fbm = (x, y, z = 0) => vnoise(x, y, z) * 0.5 + vnoise(x * 2.03, y * 2.03, z + 7) * 0.27 + vnoise(x * 4.1, y * 4.1, z + 13) * 0.15 + vnoise(x * 8.3, y * 8.3, z + 19) * 0.08;
const ridged = (x, y, z) => { let a = 0, f = 1, w = 0.55; for (let o = 0; o < 5; o++) { const n = 1 - Math.abs(2 * vnoise(x * f, y * f, z + o * 5) - 1); a += n * n * w; w *= 0.5; f *= 2.1; } return a; };

// coordinates: unit = image width; y grows downwards
const AS = H / W;
const bez = (p, t) => { const m = 1 - t; return [m * m * m * p[0][0] + 3 * m * m * t * p[1][0] + 3 * m * t * t * p[2][0] + t * t * t * p[3][0], m * m * m * p[0][1] + 3 * m * m * t * p[1][1] + 3 * m * t * t * p[2][1] + t * t * t * p[3][1]]; };
const plumes = [
  // magenta: rises from lower left, blooms into a big cap around 40% height
  { z: 3, k: [0.35, 2.4, 1.15], dens: 1.25, spine: [[0.34, 1.95], [0.30, 1.55], [0.62, 1.30], [0.55, 0.98]], w0: 0.05, w1: 0.20, swirl: [0.58, 0.96, 0.24, 3.6] },
  // ultramarine: falls from upper right, curling over the magenta
  { z: 11, k: [2.6, 0.95, 0.22], dens: 1.15, spine: [[0.84, 0.82], [0.86, 1.10], [0.50, 1.18], [0.40, 1.52]], w0: 0.04, w1: 0.18, swirl: [0.42, 1.52, 0.2, -3.2] },
  // amber: small fast bloom low right
  { z: 23, k: [0.12, 0.62, 3.0], dens: 1.0, spine: [[0.72, 2.00], [0.80, 1.82], [0.86, 1.70], [0.76, 1.60]], w0: 0.025, w1: 0.10, swirl: [0.77, 1.60, 0.12, 4.2] },
];
const SAMPLES = 28;
for (const p of plumes) { p.pts = []; for (let i = 0; i <= SAMPLES; i++) { const t = i / SAMPLES, [x, y] = bez(p.spine, t); p.pts.push([x, y, t]); } }

function plumeDensity(p, x, y) {
  // vortex twist around the cap
  let qx = x, qy = y;
  const [sx, sy, sr, sa] = p.swirl;
  const dxs = qx - sx, dys = qy - sy, rr = Math.hypot(dxs, dys), ang = sa * Math.exp(-(rr * rr) / (sr * sr));
  const ca = Math.cos(ang), sn = Math.sin(ang);
  qx = sx + dxs * ca - dys * sn; qy = sy + dxs * sn + dys * ca;
  // three warps, decreasing amplitude
  for (let o = 0; o < 3; o++) {
    const f = 2.2 * Math.pow(2.05, o), a = 0.16 / Math.pow(2.0, o);
    const wx = fbm(qx * f, qy * f, p.z + o) - 0.5, wy = fbm(qx * f + 17.3, qy * f - 4.1, p.z + o + 3) - 0.5;
    qx += wx * a * 2; qy += wy * a * 2;
  }
  let best = 1e9, bt = 0;
  for (const [px, py, t] of p.pts) { const d = (qx - px) * (qx - px) + (qy - py) * (qy - py); if (d < best) { best = d; bt = t; } }
  const dist = Math.sqrt(best);
  const w = lerp(p.w0, p.w1, Math.pow(bt, 1.6)) * (0.8 + 0.5 * fbm(qx * 3, qy * 3, p.z + 9));
  const s = dist / w;
  const core = Math.exp(-s * s * 1.6);
  const fil = ridged(qx * 7, qy * 7, p.z);
  const veins = ridged(qx * 19, qy * 19, p.z + 30);
  const taper = sstep(0.0, 0.12, bt) * 0.7 + 0.3;
  const haze = 0.06 * Math.exp(-s * s * 0.5);
  return p.dens * taper * (core * (0.12 + 1.25 * fil * (0.45 + 0.8 * veins)) + haze);
}

const img = Buffer.alloc(N * 3);
for (let py = 0; py < H; py++) {
  const y = (py + 0.5) / W;                    // unit = image width
  const v = (py + 0.5) / H;
  for (let px = 0; px < W; px++) {
    const x = (px + 0.5) / W;
    // backlight: warm white glow centred a bit right of middle, falling off to dark at the edges
    const gx = (x - 0.56), gy = (v - 0.50) * 0.62;
    const glow = Math.exp(-(gx * gx + gy * gy) / 0.085);
    const sheen = 0.02 + 0.03 * fbm(x * 2.2, y * 2.2, 77);
    const L = [(sheen + 1.15 * glow) * 1.0, (sheen + 1.15 * glow) * 0.93, (sheen + 1.15 * glow) * 0.82];
    let tr = [1, 1, 1], scat = 0;
    for (const p of plumes) {
      const d = plumeDensity(p, x, y);
      if (d < 0.002) continue;
      for (let c = 0; c < 3; c++) tr[c] *= Math.exp(-p.k[c] * d * 2.4);
      scat += Math.min(d, 1.2) * Math.exp(-d * 2.2) * 0.1;
    }
    // vignette: calm, dark top quarter and dock zone
    const vig = sstep(0.0, 0.27, v) * (1 - 0.72 * sstep(0.80, 0.97, v)) * (0.55 + 0.45 * sstep(0.0, 0.08, v));
    const i = (py * W + px) * 3;
    for (let c = 0; c < 3; c++) {
      let val = (L[c] * tr[c] * 1.25 + scat * glow * 0.6 * (c === 2 ? 1 : 0.85)) * (0.18 + 0.82 * vig);
      val = 1 - Math.exp(-val * 1.9);
      img[i + c] = clamp(Math.round(val * 255 + (rnd() + rnd() - 1) * 2.2), 0, 255);
    }
  }
}
await sharp(img, { raw: { width: W, height: H, channels: 3 } }).png().toFile(out);
console.log('wrote', out, W, H);
