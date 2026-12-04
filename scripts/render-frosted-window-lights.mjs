#!/usr/bin/env node
// Code-rendered 4K wallpaper: Christmas string lights seen through a frosted window pane.
// Technique: depth-layered bokeh discs along catenary strands (additive float buffer)
// + frost mask grown from the pane edges with fBm noise, blurred glass and ice-crystal ridges.
// Usage: node scripts/render-frosted-window-lights.mjs <out.png>
import sharp from 'sharp';

const W = 3840, H = 2160;
const out = process.argv[2] || '/tmp/out/frosted.png';
let seed = 20261224;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const rr = (a, b) => a + (b - a) * rnd();
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// --- 1. Night backdrop: deep teal-navy with a faint warm glow lower right
const buf = new Float32Array(W * H * 3);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = (y * W + x) * 3, t = y / H;
  const g = Math.exp(-(((x - W * 0.7) / 1500) ** 2 + ((y - H * 0.75) / 800) ** 2));
  buf[i] = 6 + 8 * t + 26 * g; buf[i + 1] = 14 + 12 * t + 14 * g; buf[i + 2] = 26 + 14 * t + 8 * g;
}

// --- 2. Bokeh discs (additive, soft edge with brighter rim)
const palette = [[255, 150, 40], [255, 176, 60], [236, 48, 40], [70, 200, 110], [255, 205, 120], [255, 120, 40]];
function disc(cx, cy, r, col, a) {
  const x0 = Math.max(0, Math.floor(cx - r - 2)), x1 = Math.min(W - 1, Math.ceil(cx + r + 2));
  const y0 = Math.max(0, Math.floor(cy - r - 2)), y1 = Math.min(H - 1, Math.ceil(cy + r + 2));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const d = Math.hypot(x - cx, y - cy) / r;
    if (d > 1.04) continue;
    const edge = 1 - smooth(0.96, 1.03, d);
    const k = a * edge * (0.62 + 0.38 * smooth(0.55, 0.97, d)); // rim brighter than core
    const i = (y * W + x) * 3;
    buf[i] += col[0] * k; buf[i + 1] += col[1] * k; buf[i + 2] += col[2] * k;
  }
}
// strands: catenary curves; depth decides disc size/brightness
const strands = [
  { x0: -200, x1: 4100, y: 380, sag: 520, n: 22, depth: 1.0 },
  { x0: 1500, x1: 4200, y: 1050, sag: 640, n: 15, depth: 0.7 },
  { x0: 900, x1: 3500, y: 150, sag: 330, n: 14, depth: 0.45 },
];
for (const s of strands) {
  for (let k = 0; k < s.n; k++) {
    const t = (k + rr(-0.3, 0.3)) / (s.n - 1), x = lerp(s.x0, s.x1, t);
    const y = s.y + s.sag * 4 * t * (1 - t) + rr(-18, 18);
    const calm = smooth(0.0, 0.34, x / W); // keep the left third quiet
    const r = (34 + 62 * s.depth) * rr(0.8, 1.25);
    disc(x, y, r, palette[Math.floor(rnd() * palette.length)], (0.5 + 0.3 * s.depth) * (0.2 + 0.8 * calm));
  }
}
// scattered far lights (small, many)
for (let n = 0; n < 150; n++) {
  const x = rr(0, W), y = rr(0, H), calm = smooth(0.0, 0.34, x / W);
  disc(x, y, rr(10, 30), palette[Math.floor(rnd() * palette.length)], rr(0.15, 0.5) * (0.3 + 0.7 * calm));
}
// a few very large near-field out-of-focus discs
for (let n = 0; n < 7; n++) disc(rr(W * 0.35, W), rr(0, H), rr(200, 330), palette[Math.floor(rnd() * palette.length)], rr(0.04, 0.08));

// --- 3. Tone map to 8-bit, then make a blurred copy for the frosted glass
const base = Buffer.alloc(W * H * 3);
for (let i = 0; i < base.length; i++) {
  let v = buf[i] / 255; v = v / (1 + v * 0.5) * 1.5;
  base[i] = Math.max(0, Math.min(255, Math.round(Math.pow(v, 0.95) * 255)));
}
const raw = { raw: { width: W, height: H, channels: 3 } };
const soft = await sharp(base, raw).blur(46).raw().toBuffer();
const mid = await sharp(base, raw).blur(14).raw().toBuffer();

// --- 4. Frost: value-noise fBm, mask grows from the pane edges (strongest bottom + right/left)
const GN = 1024, grid = new Float32Array(GN * GN);
for (let i = 0; i < grid.length; i++) grid[i] = rnd();
const vn = (x, y) => {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const g = (a, b) => grid[((b & (GN - 1)) * GN) + (a & (GN - 1))];
  return lerp(lerp(g(xi, yi), g(xi + 1, yi), u), lerp(g(xi, yi + 1), g(xi + 1, yi + 1), u), v);
};
const fbm = (x, y, o) => { let a = 0.5, s = 0, f = 1; for (let k = 0; k < o; k++) { s += a * vn(x * f, y * f); f *= 2.03; a *= 0.5; } return s; };

const res = Buffer.alloc(W * H * 3);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = (y * W + x) * 3;
  const nx = x / W, ny = y / H;
  // distance-from-edge pressure: frost creeps in from bottom and the right, a little from the top-left corner
  const edge = 1.15 * Math.pow(ny, 2.2) + 0.55 * Math.pow(nx, 3) + 0.35 * Math.pow(1 - ny, 5) + 0.4 * Math.pow(1 - nx, 6);
  const warp = fbm(x / 420 + 3, y / 420 + 7, 4);
  const n = fbm(x / 160 + warp * 3.2, y / 160 - warp * 2.6, 5);
  const mask = smooth(0.35, 1.0, edge * 0.85 + (n - 0.5) * 0.9);
  // ice crystal ridges: thin bright veins from ridged noise
  const rn = Math.abs(fbm(x / 70 + warp * 5, y / 70 + warp * 4, 2) - 0.5) * 2;
  const vein = Math.pow(1 - smooth(0.0, 0.05, rn), 2) * mask * mask;
  const grain = fbm(x / 2.2, y / 2.2, 1);
  for (let c = 0; c < 3; c++) {
    const clear = base[i + c], clearMid = mid[i + c], frozen = soft[i + c];
    const glass = lerp(clear, clearMid, smooth(0.05, 0.3, mask));
    let v = lerp(glass, frozen * 1.05 + 26 * (c === 2 ? 1.1 : c === 1 ? 1 : 0.85) * mask, smooth(0.25, 0.85, mask));
    v += vein * (12 + 14 * frozen / 255) * (c === 0 ? 0.82 : 1) + (grain - 0.5) * 26 * mask;
    v += (rnd() + rnd() - 1) * 3.0;
    res[i + c] = Math.max(0, Math.min(255, Math.round(v)));
  }
}
// vignette baked via a light linear pass
await sharp(res, raw).modulate({ brightness: 1.0 }).png().toFile(out);
console.log('wrote', out);
