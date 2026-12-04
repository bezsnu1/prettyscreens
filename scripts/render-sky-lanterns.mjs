#!/usr/bin/env node
// Code-rendered 4K wallpaper: New Year sky lanterns rising over a mountain lake.
// Technique: fBm ridgelines with atmospheric perspective (3 mountain layers), glowing paper lanterns
// in 3 depth layers with real depth-of-field blur (far = tiny + sharp, mid = soft, near = large bokeh),
// rippled lake reflection of the lanterns. Usage: node scripts/render-sky-lanterns.mjs <out.png>
import sharp from 'sharp';

const W = 3840, H = 2160;
const out = process.argv[2] || '/tmp/out/lanterns.png';
let seed = 20270101;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const rr = (a, b) => a + (b - a) * rnd();
const lerp = (a, b, t) => a + (b - a) * t;
const HORIZON = Math.round(H * 0.7);

// value noise 1D for ridgelines
const tbl = Array.from({ length: 512 }, () => rnd());
const sm = t => t * t * (3 - 2 * t);
const n1 = x => { const i = Math.floor(x), f = x - i; return lerp(tbl[i & 511], tbl[(i + 1) & 511], sm(f)); };
const fbm = (x, o) => { let a = 0.5, s = 0, f = 1; for (let k = 0; k < o; k++) { s += a * n1(x * f); f *= 2.03; a *= 0.5; } return s; };

// ---- sky + mountains + lake as float RGB (0..255)
const base = new Float32Array(W * H * 3);
const setpx = (i, c) => { base[i] = c[0]; base[i + 1] = c[1]; base[i + 2] = c[2]; };
const skyTop = [6, 8, 28], skyMid = [30, 22, 62], skyLow = [138, 62, 84], skyHor = [236, 140, 96];
function sky(y) {
  const t = Math.min(1, y / HORIZON);
  const a = t < 0.55 ? [0, 1, t / 0.55] : [1, 2, (t - 0.55) / 0.45];
  const cols = [skyTop, skyMid, skyLow, skyHor];
  const k = Math.pow(a[2], a[0] === 1 ? 1.6 : 1);
  return cols[a[0]].map((v, c) => lerp(v, cols[a[1]][c], k));
}
const ridges = [ // atmospheric perspective: far = light/hazy, near = dark
  { base: 0.60, amp: 0.2, freq: 0.0014, off: 11, col: [96, 58, 98], haze: 0.62 },
  { base: 0.645, amp: 0.15, freq: 0.002, off: 47, col: [58, 36, 80], haze: 0.38 },
  { base: 0.665, amp: 0.1, freq: 0.0031, off: 93, col: [16, 14, 38], haze: 0.0 },
];
const ridgeY = ridges.map(r => Float32Array.from({ length: W }, (_, x) => (r.base - (fbm(x * r.freq + r.off, 6) - 0.35) * r.amp * 1.8) * H));
for (let x = 0; x < W; x++) ridgeY[2][x] = Math.min(ridgeY[2][x], H * 0.69);
// stars
const stars = [];
for (let n = 0; n < 900; n++) stars.push([rnd() * W, Math.pow(rnd(), 1.6) * H * 0.5, rr(0.25, 1)]);

for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = (y * W + x) * 3;
  if (y < HORIZON) {
    let c = sky(y);
    // mountains, far to near
    for (let r = 0; r < 3; r++) if (y >= ridgeY[r][x]) {
      const depth = (y - ridgeY[r][x]) / (H * 0.12);
      const hz = ridges[r].haze * Math.max(0.25, 1 - depth * 0.7);
      const hc = sky(Math.min(HORIZON, ridgeY[r][x] + 90));
      c = ridges[r].col.map((v, k) => lerp(v, hc[k], hz));
    }
    setpx(i, c);
  }
}
// lake: mirror the above-horizon image vertically, darken + ripple displacement
for (let y = HORIZON; y < H; y++) {
  const d = y - HORIZON, sy = HORIZON - 1 - d * 0.9;
  if (sy < 0) continue;
  for (let x = 0; x < W; x++) {
    const rip = Math.sin(y * 0.09 + n1(y * 0.02) * 6) * (1 + d * 0.012) * 2.2 + (n1(y * 0.05 + x * 0.002) - 0.5) * 6;
    const sx = Math.max(0, Math.min(W - 1, Math.round(x + rip)));
    const si = (Math.max(0, Math.round(sy)) * W + sx) * 3, i = (y * W + x) * 3;
    const k = 0.58 * Math.max(0.35, 1 - d / (H * 0.3));
    base[i] = base[si] * k + 5; base[i + 1] = base[si + 1] * k + 7; base[i + 2] = base[si + 2] * k + 16;
  }
}
// stars drawn before lanterns
function stamp(buf, x, y, r, col, a) {
  const x0 = Math.max(0, Math.floor(x - r * 3)), x1 = Math.min(W - 1, Math.ceil(x + r * 3));
  const y0 = Math.max(0, Math.floor(y - r * 3)), y1 = Math.min(H - 1, Math.ceil(y + r * 3));
  for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
    const d2 = ((xx - x) ** 2 + (yy - y) ** 2) / (r * r);
    if (d2 > 9) continue;
    const k = a * Math.exp(-d2 * 1.1), i = (yy * W + xx) * 3;
    buf[i] += col[0] * k; buf[i + 1] += col[1] * k; buf[i + 2] += col[2] * k;
  }
}
for (const [x, y, b] of stars) { const f = 1 - y / (H * 0.55); stamp(base, x, y, rr(0.6, 1.3), [200, 215, 255], b * 0.9 * Math.max(0, f)); }

// ---- lanterns in 3 depth layers. Each layer is its own HDR buffer, blurred by its depth.
const layers = [
  { name: 'far', n: 130, size: [9, 17], blur: 0.8, gain: 0.9, y: [0.06, 0.58] },
  { name: 'mid', n: 34, size: [28, 52], blur: 5, gain: 1.0, y: [0.1, 0.62] },
  { name: 'near', n: 5, size: [110, 190], blur: 22, gain: 0.5, y: [0.05, 0.5] },
];
const lanternCol = [[255, 168, 70], [255, 140, 56], [255, 196, 108]];
function lantern(buf, cx, cy, s, gain, rot) {
  // body = rounded trapezoid (wider at top), brighter at the bottom where the flame is
  const w = s, h = s * 1.25;
  const x0 = Math.floor(cx - w), x1 = Math.ceil(cx + w), y0 = Math.floor(cy - h), y1 = Math.ceil(cy + h * 0.8);
  const col = lanternCol[Math.floor(rnd() * lanternCol.length)];
  for (let y = Math.max(0, y0); y <= Math.min(H - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x++) {
    const v = (y - (cy - h)) / (h * 1.8);          // 0 top .. 1 bottom
    if (v < 0 || v > 1) continue;
    const half = w * (0.62 + 0.38 * Math.pow(v, 0.8)) * (1 - 0.1 * Math.pow(Math.max(0, v - 0.85) / 0.15, 2));
    const dx = (x - cx) / half;
    if (Math.abs(dx) > 1) continue;
    const edge = Math.min(1, (1 - Math.abs(dx)) * 4), top = Math.min(1, v * 14), bot = Math.min(1, (1 - v) * 9);
    const paper = 0.25 + 0.75 * Math.pow(v, 1.5);          // flame glow rising from the bottom
    const rib = 1 - 0.08 * Math.pow(Math.cos(dx * 3.0 + rot), 8);
    const k = edge * top * bot * paper * rib * gain * (0.8 + 0.2 * (1 - Math.abs(dx)));
    const i = (y * W + x) * 3;
    buf[i] += col[0] * k; buf[i + 1] += col[1] * k + 25 * k * v * v; buf[i + 2] += col[2] * k + 12 * k * v * v * v;
  }
  stamp(buf, cx, cy + h * 0.55, s * 0.5, [255, 230, 170], 0.5 * gain); // flame hot spot
}
const lanternPos = [];
const bufs = [];
for (const L of layers) {
  const buf = new Float32Array(W * H * 3);
  for (let n = 0; n < L.n; n++) {
    // cluster: rise on a diagonal stream from lower left to upper right, calm left third thinned out
    let x, y, tries = 0;
    do { x = rnd() * W; y = rr(L.y[0], L.y[1]) * H; tries++; }
    while (tries < 20 && (x < W * 0.22 && rnd() < 0.8 || (L.name === 'near' && Math.abs(x - W * 0.5) < 200)));
    const s = rr(L.size[0], L.size[1]) * (0.7 + 0.5 * (1 - y / H));
    const gain = L.gain * rr(0.7, 1.15) * (1 - 0.35 * Math.max(0, y / H - 0.45));
    const rot = rnd() * 6;
    lantern(buf, x, y, s, gain, rot);
    if (L.name !== 'near') lanternPos.push([x, y, s, gain, L.name]);
  }
  bufs.push(buf);
}
// reflections of far/mid lanterns in the lake (stamped as soft vertical streaks)
const refl = new Float32Array(W * H * 3);
for (const [x, y, s, g] of lanternPos) {
  const d = HORIZON - y; if (d < 0) continue;
  const ry = HORIZON + d * 0.9 + 6;
  if (ry > H - 4) continue;
  const fade = Math.max(0, 1 - d / (H * 0.7)) * 0.55;
  for (let q = -6; q <= 6; q++) stamp(refl, x + q * s * 0.05 + Math.sin(q * 1.7 + y) * s * 0.12, ry + Math.abs(q) * 2, s * 0.32, [255, 160, 70], 0.1 * g * fade);
  stamp(refl, x, ry, s * 0.5, [255, 190, 110], 0.16 * g * fade);
}

async function blurRaw(buf, sigma, scale = 0.5) {
  const tone = Buffer.alloc(W * H * 3);
  for (let i = 0; i < tone.length; i++) tone[i] = Math.min(255, Math.round(buf[i] * scale));
  let img = sharp(tone, { raw: { width: W, height: H, channels: 3 } });
  if (sigma >= 0.3) img = img.blur(sigma);
  return new Float32Array(Uint8Array.from(await img.raw().toBuffer()));
}
const sc = 0.5;
const lay = [];
for (let li = 0; li < layers.length; li++) {
  const b = await blurRaw(bufs[li], layers[li].blur, sc);
  const glow = await blurRaw(bufs[li], layers[li].blur + (li === 2 ? 50 : li === 1 ? 20 : 8), sc);
  lay.push([b, glow]);
}
const reflB = await blurRaw(refl, 5, sc), reflG = await blurRaw(refl, 22, sc);

// ---- compose
const outBuf = Buffer.alloc(W * H * 3);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = (y * W + x) * 3;
  const vx = (x / W - 0.5) * 1.5, vy = (y / H - 0.45) * 1.3, vig = 1 - 0.34 * (vx * vx + vy * vy);
  const calm = 0.5 + 0.5 * Math.min(1, Math.max(0, (x / W - 0.1) / 0.25));
  for (let c = 0; c < 3; c++) {
    let v = base[i + c] / 255;
    let add = (reflB[i + c] + reflG[i + c] * 1.5) / sc / 255;
    for (let li = 0; li < 3; li++) add += (lay[li][0][i + c] + lay[li][1][i + c] * (li === 2 ? 1.0 : 0.8)) / sc / 255 * (li === 2 ? 0.7 : 0.75);
    v = (v + add * calm) * vig;
    v = v / (1 + v * 0.5) * 1.45;
    v = Math.pow(Math.max(0, v), 0.95) * 255 + (rnd() + rnd() - 1) * 3;
    outBuf[i + c] = Math.max(0, Math.min(255, Math.round(v)));
  }
}
await sharp(outBuf, { raw: { width: W, height: H, channels: 3 } }).png().toFile(out);
console.log('wrote', out);
