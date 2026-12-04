#!/usr/bin/env node
// Code-rendered 4K wallpaper: New Year fireworks over a harbour skyline with water reflection.
// Technique: additive particle trails (float buffer) + blurred glow passes + mirrored ripple reflection.
// Usage: node scripts/render-fireworks-skyline.mjs <out.png>
import sharp from 'sharp';

const W = 3840, H = 2160, HOR = 1380; // horizon (waterline)
const out = process.argv[2] || '/tmp/out/fireworks.png';
let seed = 20270101;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const rr = (a, b) => a + (b - a) * rnd();
const gauss = () => (rnd() + rnd() + rnd() + rnd() - 2) / 0.58;

const sky = new Float32Array(W * H * 3);   // sky + skyline (above horizon)
const fw = new Float32Array(W * H * 3);    // fireworks light only

const lerp = (a, b, t) => a + (b - a) * t;
const mix3 = (c1, c2, t) => [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];

// --- 1. Sky: deep indigo -> plum -> warm dusty rose at the horizon
const stops = [[0, [6, 8, 28]], [0.5, [20, 18, 56]], [0.8, [62, 34, 76]], [1, [150, 78, 92]]];
for (let y = 0; y < HOR; y++) {
  const t = y / HOR;
  let c = stops[0][1];
  for (let i = 0; i < stops.length - 1; i++) {
    if (t >= stops[i][0] && t <= stops[i + 1][0]) c = mix3(stops[i][1], stops[i + 1][1], (t - stops[i][0]) / (stops[i + 1][0] - stops[i][0]));
  }
  for (let x = 0; x < W; x++) { const i = (y * W + x) * 3; sky[i] = c[0]; sky[i + 1] = c[1]; sky[i + 2] = c[2]; }
}
// stars
for (let n = 0; n < 700; n++) {
  const x = Math.floor(rnd() * W), y = Math.floor(Math.pow(rnd(), 1.6) * HOR * 0.7);
  const b = rr(40, 140) * (1 - y / HOR);
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const k = dx === 0 && dy === 0 ? 1 : 0.25, i = ((y + dy) * W + x + dx) * 3;
    if (i >= 0 && i < sky.length - 3) { sky[i] += b * k; sky[i + 1] += b * k * 0.95; sky[i + 2] += b * k; }
  }
}

// --- 2. Fireworks (additive particles with trails)
function dot(buf, x, y, r, col, a) {
  const x0 = Math.max(0, Math.floor(x - r)), x1 = Math.min(W - 1, Math.ceil(x + r));
  const y0 = Math.max(0, Math.floor(y - r)), y1 = Math.min(H - 1, Math.ceil(y + r));
  for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
    const d2 = ((xx - x) ** 2 + (yy - y) ** 2) / (r * r);
    if (d2 > 1) continue;
    const w = Math.exp(-d2 * 3) * a, i = (yy * W + xx) * 3;
    buf[i] += col[0] * w; buf[i + 1] += col[1] * w; buf[i + 2] += col[2] * w;
  }
}
function burst(cx, cy, R, col, col2, count, kind) {
  const drag = 0.925, steps = 52, g = R * 0.0016;
  for (let p = 0; p < count; p++) {
    const ang = kind === 'ring' ? (p / count) * Math.PI * 2 : rnd() * Math.PI * 2;
    // sphere projection: radial speed varies with depth for peonies, constant for rings
    const spd = (kind === 'ring' ? 1 : Math.sqrt(1 - Math.pow(rnd(), 2) * 0.98)) * R * (1 - drag) * rr(0.96, 1.04);
    const tc = rnd() < 0.55 ? col : col2;
    let px = cx, py = cy, vx = Math.cos(ang) * spd, vy = Math.sin(ang) * spd;
    for (let s = 0; s < steps; s++) {
      const life = s / steps;
      const n = Math.max(1, Math.ceil(Math.hypot(vx, vy) / 1.5));
      for (let k = 0; k < n; k++) {
        px += vx / n; py += vy / n;
        dot(fw, px, py, 2.6 + 1.6 * (1 - life), tc, 0.20 * Math.pow(life, 1.6) * (1.5 / n * 2 + 0.2) + 0.015);
      }
      vx *= drag; vy = vy * drag + g * Math.min(1, life * 1.5);
    }
    dot(fw, px, py, 6, [255, 240, 215], 0.7);
  }
}
const gold = [255, 190, 90], amber = [255, 120, 40], rose = [255, 90, 140], ice = [140, 200, 255], white = [255, 240, 225];
burst(2750, 560, 560, gold, amber, 700, 'peony');
burst(1880, 800, 360, rose, white, 260, 'ring');
burst(3300, 1000, 300, ice, white, 360, 'peony');
burst(2330, 340, 230, white, gold, 260, 'peony');
burst(1450, 1040, 170, amber, gold, 160, 'peony');
// rising comet trail from the skyline
for (let s = 0; s < 260; s++) { const t = s / 260; dot(fw, 3050 - 70 * t * 0 + Math.sin(t * 6) * 6, HOR - 20 - t * 560, 2.4 + 2 * t, gold, 0.5 * t * t); }

// glow passes
async function blurred(buf, sigma) {
  const raw = Buffer.alloc(W * H * 3);
  for (let i = 0; i < raw.length; i++) raw[i] = Math.min(255, buf[i]);
  const b = await sharp(raw, { raw: { width: W, height: H, channels: 3 } }).blur(sigma).raw().toBuffer();
  return b;
}
const g1 = await blurred(fw, 10), g2 = await blurred(fw, 45), g3 = await blurred(fw, 160);
// sky tint from fireworks (colour spill onto the haze)
for (let i = 0; i < sky.length; i++) sky[i] += g3[i] * 0.9 + g2[i] * 0.35;
// fireworks core + tight glow
const layerA = new Float32Array(W * H * 3);
for (let i = 0; i < layerA.length; i++) layerA[i] = fw[i] * 1.0 + g1[i] * 0.5 + g2[i] * 0.22;

// --- 3. Skyline silhouettes (SVG, 3 depth layers, hazier = further)
function skyline(seedOff, baseH, minW, maxW, minH, maxH, fill, windows) {
  let x = -50, s = '';
  const win = [];
  while (x < W + 50) {
    const w = rr(minW, maxW), h = rr(minH, maxH) * (1 + 0.5 * Math.exp(-((x - 600) ** 2) / 4e5));
    const top = HOR - h;
    s += `<rect x="${x.toFixed(1)}" y="${top.toFixed(1)}" width="${w.toFixed(1)}" height="${h + 4}" fill="${fill}"/>`;
    if (rnd() < 0.22) s += `<rect x="${(x + w * 0.45).toFixed(1)}" y="${(top - rr(30, 110)).toFixed(1)}" width="${rr(5, 9).toFixed(1)}" height="140" fill="${fill}"/>`;
    if (rnd() < 0.18) s += `<rect x="${(x + w * 0.1).toFixed(1)}" y="${(top - 22).toFixed(1)}" width="${(w * 0.8).toFixed(1)}" height="24" fill="${fill}"/>`;
    if (windows) {
      for (let wy = top + 24; wy < HOR - 14; wy += 26) for (let wx = x + 12; wx < x + w - 14; wx += 22) {
        if (rnd() < 0.13) win.push(`<rect x="${wx.toFixed(1)}" y="${wy.toFixed(1)}" width="9" height="13" fill="${rnd() < 0.8 ? '#ffc875' : '#ffe8b8'}" opacity="${rr(0.5, 0.95).toFixed(2)}"/>`);
      }
    }
    x += w + rr(-2, 8);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${s}${win.join('')}</svg>`;
}
async function addLayer(svg, haze, hazeCol) {
  const { data, info } = await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const ch = info.channels;
  for (let p = 0; p < W * H; p++) {
    const a = data[p * ch + 3] / 255; if (!a) continue;
    const i = p * 3;
    // silhouette colour: dark, lifted toward haze colour at distance; windows keep their own colour
    const isWin = data[p * ch] > 200;
    const r = isWin ? data[p * ch] : lerp(10, hazeCol[0], haze), g = isWin ? data[p * ch + 1] : lerp(10, hazeCol[1], haze), b = isWin ? data[p * ch + 2] : lerp(18, hazeCol[2], haze);
    // fireworks light is hidden behind buildings: only rim spill reaches the front
    sky[i] = lerp(sky[i], r, a); sky[i + 1] = lerp(sky[i + 1], g, a); sky[i + 2] = lerp(sky[i + 2], b, a);
  }
}
// far, mid, near layers; far two get the glow as hazy backlight (layerA is added after, so mask it by drawing skyline into a separate mask)
const skyMask = new Float32Array(W * H); // 1 where a building hides fireworks
async function layer(svg, haze, hazeCol) {
  const { data, info } = await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const ch = info.channels;
  for (let p = 0; p < W * H; p++) {
    const a = data[p * ch + 3] / 255; if (!a) continue;
    const i = p * 3, isWin = data[p * ch] > 200;
    const r = isWin ? data[p * ch] : lerp(9, hazeCol[0], haze), g = isWin ? data[p * ch + 1] : lerp(9, hazeCol[1], haze), b = isWin ? data[p * ch + 2] : lerp(16, hazeCol[2], haze);
    sky[i] = lerp(sky[i], r, a); sky[i + 1] = lerp(sky[i + 1], g, a); sky[i + 2] = lerp(sky[i + 2], b, a);
    skyMask[p] = Math.max(skyMask[p], a);
    // clear light from layerA behind buildings (keep a faint rim)
    for (let c = 0; c < 3; c++) layerA[i + c] *= 1 - a * 0.92;
  }
}
await layer(skyline(0, 0, 60, 150, 90, 330, '#55406a', false), 0.55, [86, 58, 100]);
await layer(skyline(1, 0, 70, 180, 70, 260, '#2c2146', false), 0.3, [52, 36, 74]);
await layer(skyline(2, 0, 90, 230, 40, 190, '#0a0a14', true), 0, [10, 10, 18]);

// composite sky + fireworks
for (let i = 0; i < sky.length; i++) sky[i] += layerA[i];

// --- 4. Water: mirrored upper scene with horizontal ripple + falloff + sparkle
const img = new Float32Array(W * H * 3);
for (let y = 0; y < HOR; y++) for (let x = 0; x < W * 3; x++) img[y * W * 3 + x] = sky[y * W * 3 + x];
for (let y = HOR; y < H; y++) {
  const d = y - HOR, depth = d / (H - HOR);
  const srcY = HOR - 1 - d * 0.62;
  if (srcY < 0) { continue; }
  const atten = 0.62 * (1 - depth * 0.7);
  const waterBase = mix3([14, 14, 36], [4, 5, 14], Math.sqrt(depth));
  const amp = 3 + d * 0.06, f = 0.02 + 0.00004 * d;
  for (let x = 0; x < W; x++) {
    const sx = Math.min(W - 1, Math.max(0, Math.round(x + Math.sin(y * f * 9 + x * 0.004 + Math.sin(x * 0.0023) * 3) * amp * 3 + Math.sin(y * 0.31) * amp)));
    const sy = Math.floor(srcY), s = (sy * W + sx) * 3, i = (y * W + x) * 3;
    const streak = 0.92 + 0.16 * Math.sin(y * 0.37 + x * 0.002); // row-wise ripple shimmer
    img[i] = waterBase[0] + sky[s] * atten * streak;
    img[i + 1] = waterBase[1] + sky[s + 1] * atten * streak;
    img[i + 2] = waterBase[2] + sky[s + 2] * atten * streak;
  }
}
// soft blur only on the water part for a liquid feel (handled by blurring horizontally via sharp later)
// --- 5. Tone map, vignette, grain, dither
const outBuf = Buffer.alloc(W * H * 3);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = (y * W + x) * 3;
  const vx = (x / W - 0.5) * 1.6, vy = (y / H - 0.45) * 1.4, vig = 1 - 0.38 * (vx * vx + vy * vy);
  for (let c = 0; c < 3; c++) {
    let v = img[i + c] / 255 * vig;
    v = v / (1 + v * 0.55) * 1.55; // soft shoulder
    v = Math.pow(Math.max(0, v), 0.96) * 255 + (rnd() + rnd() - 1) * 3.2;
    outBuf[i + c] = Math.max(0, Math.min(255, Math.round(v)));
  }
}
// horizontal motion blur on water only
const top = await sharp(outBuf, { raw: { width: W, height: H, channels: 3 } }).extract({ left: 0, top: 0, width: W, height: HOR }).raw().toBuffer();
const water = await sharp(outBuf, { raw: { width: W, height: H, channels: 3 } }).extract({ left: 0, top: HOR, width: W, height: H - HOR }).blur(1.6).raw().toBuffer();
await sharp(Buffer.concat([top, water]), { raw: { width: W, height: H, channels: 3 } }).png().toFile(out);
console.log('wrote', out);
