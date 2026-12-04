#!/usr/bin/env node
// Code-rendered 4K wallpaper: New Year sparkler long-exposure light painting over a snowy dark night.
// Technique: parametric ribbon path with varying exposure + ballistic spark particles (gravity, drag, fading trails)
// in a float buffer, multi-scale glow via blurred copies, out-of-focus warm bokeh backdrop.
// Usage: node scripts/render-sparkler-light-painting.mjs <out.png>
import sharp from 'sharp';

const W = 3840, H = 2160;
const out = process.argv[2] || '/tmp/out/sparkler.png';
let seed = 20270102;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const rr = (a, b) => a + (b - a) * rnd();
const lerp = (a, b, t) => a + (b - a) * t;

const bg = new Float32Array(W * H * 3);
const light = new Float32Array(W * H * 3); // sharp light layer (HDR)

// 1. Background: deep teal-navy gradient, lighter band low where the street glows
for (let y = 0; y < H; y++) {
  const t = y / H;
  const glow = Math.exp(-Math.pow((t - 0.86) / 0.16, 2));
  const c = [lerp(5, 14, t) + glow * 34, lerp(10, 22, t) + glow * 20, lerp(26, 38, t) + glow * 10];
  for (let x = 0; x < W; x++) { const i = (y * W + x) * 3; bg[i] = c[0]; bg[i + 1] = c[1]; bg[i + 2] = c[2]; }
}
// soft warm bokeh discs far behind (low band, out of focus)
function disc(buf, cx, cy, r, col, a, soft = 0.12) {
  const x0 = Math.max(0, Math.floor(cx - r - 2)), x1 = Math.min(W - 1, Math.ceil(cx + r + 2));
  const y0 = Math.max(0, Math.floor(cy - r - 2)), y1 = Math.min(H - 1, Math.ceil(cy + r + 2));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const d = Math.hypot(x - cx, y - cy) / r;
    if (d > 1.05) continue;
    const e = d < 1 - soft ? 1 : Math.max(0, (1.05 - d) / (0.05 + soft));
    const ring = 1 + 0.35 * Math.pow(Math.max(0, (d - 0.8) / 0.2), 2); // brighter rim like real bokeh
    const k = a * Math.min(1, e) * ring, i = (y * W + x) * 3;
    buf[i] += col[0] * k; buf[i + 1] += col[1] * k; buf[i + 2] += col[2] * k;
  }
}
const warm = [[255, 190, 100], [255, 150, 80], [255, 220, 160], [120, 190, 255]];
for (let n = 0; n < 70; n++) {
  const y = rr(0.72, 0.97) * H, x = rnd() * W, r = rr(30, 110);
  disc(bg, x, y, r, warm[Math.floor(rnd() * warm.length)], rr(0.025, 0.09));
}

// 2. Ribbon path: a large looping figure rising from lower right, crossing into a loop, flicking off top right.
function P(t) {
  // open Lissajous swoosh (3:2 ratio) with a crossing loop and a flick at the end
  const u = t * Math.PI * 2 * 0.92;
  const x = W * 0.68 + Math.sin(u * 1.5 + 0.2) * 880 * (0.6 + 0.4 * t) + Math.sin(u * 5.0) * 30;
  const y = H * 0.46 + Math.sin(u * 2.5 + 0.9) * 520 - (t - 0.5) * 160;
  return [x, y];
}
const STEPS = 14000;
const pts = [];
for (let i = 0; i <= STEPS; i++) pts.push(P(i / STEPS));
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
// exposure along the path: brighter where the hand moved slowly (loops), fading to the tail
const sparks = [];
for (let i = 0; i < STEPS; i++) {
  const t = i / STEPS, [x, y] = pts[i];
  const [x2, y2] = pts[i + 1];
  const speed = Math.hypot(x2 - x, y2 - y);
  const expo = Math.min(1.6, 5 / (speed + 1)) * (0.25 + 0.75 * Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.95 + 0.2));
  const hot = [255, lerp(205, 238, rnd()), lerp(120, 190, rnd())];
  stamp(light, x, y, 2.4 + expo * 1.0, hot, 0.0018 * expo);
  stamp(light, x, y, 1.3, [255, 250, 235], 0.008 * expo);
  // emit sparks
  const n = rnd() < 0.7 * Math.min(1, expo) ? 1 : 0;
  for (let k = 0; k < n; k++) {
    const ang = rnd() * Math.PI * 2, sp = Math.pow(rnd(), 1.7) * 9 + 0.4;
    sparks.push({ x: x + rr(-3, 3), y: y + rr(-3, 3), vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 0.6, life: rr(40, 170), hue: rnd() });
  }
}
// 3. Sparks: ballistic with drag + gravity, drawn as dotted trails that cool from white to deep orange
for (const s of sparks) {
  let { x, y, vx, vy } = s;
  for (let f = 0; f < s.life; f++) {
    vx *= 0.965; vy = vy * 0.965 + 0.11; x += vx; y += vy;
    if (x < 0 || x >= W || y < 0 || y >= H) break;
    const life = 1 - f / s.life;
    const flick = 0.6 + 0.4 * rnd();
    const col = [255, lerp(110, 235, life * life) * (0.85 + 0.15 * s.hue), lerp(40, 170, life * life * life)];
    const px = x - vx, py = y - vy; // sub-steps keep the trail continuous (no dotted look at 100%)
    for (let q = 0; q < 3; q++) stamp(light, px + vx * q / 3, py + vy * q / 3, 0.9 + life * 0.8, col, 0.19 * life * flick);
  }
}
// 4. Faint snow in the foreground air, lit by the sparkler (brighter near the ribbon)
const snow = new Float32Array(W * H * 3);
for (let n = 0; n < 420; n++) {
  const x = rnd() * W, y = rnd() * H, near = Math.exp(-Math.hypot(x - W * 0.68, y - H * 0.5) / 1100);
  const r = rr(1.5, 5) * (rnd() < 0.05 ? 3 : 1);
  stamp(snow, x, y, r, [210, 225, 255], rr(0.03, 0.12) * (0.2 + near));
}

// 5. Glow: blur copies of the light layer at 3 scales and add
async function blurred(buf, sigma) {
  const tone = Buffer.alloc(W * H * 3);
  for (let i = 0; i < tone.length; i++) tone[i] = Math.min(255, Math.round(buf[i] * 0.5));
  const r = await sharp(tone, { raw: { width: W, height: H, channels: 3 } }).blur(sigma).raw().toBuffer();
  return r;
}
const snowSoft = await sharp(Buffer.from(snow.map(v => Math.min(255, v * 5))), { raw: { width: W, height: H, channels: 3 } }).blur(1.4).raw().toBuffer();
const g1 = await blurred(light, 8), g2 = await blurred(light, 28), g3 = await blurred(light, 90);

// 6. Compose, tone map, vignette, grain
const outBuf = Buffer.alloc(W * H * 3);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = (y * W + x) * 3;
  const vx = (x / W - 0.5) * 1.6, vy = (y / H - 0.5) * 1.4, vig = 1 - 0.36 * (vx * vx + vy * vy);
  // keep the left third calm: slightly dim light layers there
  const calm = 0.55 + 0.45 * Math.min(1, Math.max(0, (x / W - 0.18) / 0.2));
  for (let c = 0; c < 3; c++) {
    const lin = (bg[i + c] + snowSoft[i + c]) / 255 + (light[i + c] / 255 * calm) + (g1[i + c] * 0.5 + g2[i + c] * 0.8 + g3[i + c] * 1.5) / 255 * 2 * calm;
    let v = lin * vig;
    v = v / (1 + v * 0.6) * 1.6;
    v = Math.pow(Math.max(0, v), 0.95) * 255 + (rnd() + rnd() - 1) * 3;
    outBuf[i + c] = Math.max(0, Math.min(255, Math.round(v)));
  }
}
await sharp(outBuf, { raw: { width: W, height: H, channels: 3 } }).png().toFile(out);
console.log('wrote', out);
