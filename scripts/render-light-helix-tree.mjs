#!/usr/bin/env node
// Code-rendered phone wallpaper (1440x3120): a Christmas tree made only of light — a 3D helical garland wound on a cone,
// perspective-projected, with real depth of field (in-focus plane = front of the tree, others bloom into bokeh discs).
// Usage: node scripts/render-light-helix-tree.mjs <out.png>
import sharp from 'sharp';

const W = 1440, H = 3120;
const out = process.argv[2] || '/tmp/out/helix-tree.png';
let seed = 20261225;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const rr = (a, b) => a + (b - a) * rnd();
const lerp = (a, b, t) => a + (b - a) * t;

const bg = new Float32Array(W * H * 3);
const light = new Float32Array(W * H * 3);

// 1. Background: deep green-black night, faint warm floor glow near the bottom
for (let y = 0; y < H; y++) {
  const t = y / H, glow = Math.exp(-Math.pow((t - 0.93) / 0.12, 2));
  const c = [lerp(4, 9, t) + glow * 26, lerp(12, 18, t) + glow * 14, lerp(14, 20, t) + glow * 6];
  for (let x = 0; x < W; x++) { const i = (y * W + x) * 3; bg[i] = c[0]; bg[i + 1] = c[1]; bg[i + 2] = c[2]; }
}
function disc(buf, cx, cy, r, col, a, soft = 0.1) {
  const x0 = Math.max(0, Math.floor(cx - r - 2)), x1 = Math.min(W - 1, Math.ceil(cx + r + 2));
  const y0 = Math.max(0, Math.floor(cy - r - 2)), y1 = Math.min(H - 1, Math.ceil(cy + r + 2));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const d = Math.hypot(x - cx, y - cy) / r;
    if (d > 1.04) continue;
    const e = d < 1 - soft ? 1 : Math.max(0, (1.04 - d) / (0.04 + soft));
    const ring = 1 + 0.4 * Math.pow(Math.max(0, (d - 0.78) / 0.22), 2);
    const k = a * Math.min(1, e) * ring, i = (y * W + x) * 3;
    buf[i] += col[0] * k; buf[i + 1] += col[1] * k; buf[i + 2] += col[2] * k;
  }
}
function glowDot(buf, x, y, r, col, a) {
  const x0 = Math.max(0, Math.floor(x - r * 3)), x1 = Math.min(W - 1, Math.ceil(x + r * 3));
  const y0 = Math.max(0, Math.floor(y - r * 3)), y1 = Math.min(H - 1, Math.ceil(y + r * 3));
  for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
    const d2 = ((xx - x) ** 2 + (yy - y) ** 2) / (r * r);
    if (d2 > 9) continue;
    const k = a * Math.exp(-d2 * 1.2), i = (yy * W + xx) * 3;
    buf[i] += col[0] * k; buf[i + 1] += col[1] * k; buf[i + 2] += col[2] * k;
  }
}

// 2. Far bokeh behind the tree (muted, warm + green)
const far = [[255, 170, 90], [255, 120, 80], [120, 220, 150], [255, 220, 160]];
for (let n = 0; n < 55; n++) disc(bg, rnd() * W, rr(0.3, 0.95) * H, rr(40, 120), far[Math.floor(rnd() * 4)], rr(0.015, 0.06));

// 3. The tree: a garland helix on a cone. World: y up, tree axis at x=0; camera looks along +z.
const cx = W * 0.5, cy0 = H * 0.2, cy1 = H * 0.78; // top and base on screen
const treeH = 1, baseR = 0.36;
const focusZ = 0; // front surface of the tree is at z<0, focus plane at z=-0.2
const cols = [[255, 196, 110], [255, 90, 70], [255, 235, 190], [140, 230, 170], [255, 150, 90]];
const lights = [];
const TURNS = 9.5, N = 2600;
for (let i = 0; i < N; i++) {
  const t = i / N; // 0 top .. 1 base
  const ang = t * TURNS * Math.PI * 2 + 0.3;
  const rad = baseR * Math.pow(t, 0.92) + 0.005;
  const y = t * treeH;
  lights.push({ x: Math.cos(ang) * rad, y, z: Math.sin(ang) * rad, t, kind: 0 });
}
// a second, finer counter-wound strand and sparse bright "ornament" lights inside the volume
for (let i = 0; i < 1500; i++) {
  const t = Math.pow(rnd(), 0.8), ang = rnd() * Math.PI * 2, rad = baseR * t * Math.sqrt(rnd()) * 1.02;
  lights.push({ x: Math.cos(ang) * rad, y: t * treeH, z: Math.sin(ang) * rad, t, kind: 1 });
}
const FOCAL = 3.2; // perspective strength
const scaleY = (cy1 - cy0) / treeH;
const sharpL = new Float32Array(W * H * 3);
for (const L of lights) {
  const zc = L.z + FOCAL; // camera distance
  const persp = FOCAL / zc;
  const sx = cx + L.x * persp * scaleY * 1.0;
  const sy = cy0 + L.y * persp * scaleY + (L.z * 0.0);
  const defocus = Math.abs(L.z - (-baseR * 0.55 * L.t)) ; // distance from in-focus front surface
  const coc = 2 + defocus * defocus * 380 * (L.kind ? 1.2 : 1); // circle of confusion radius in px
  const col = L.kind ? cols[Math.floor(rnd() * cols.length)] : (L.t < 0.04 ? cols[2] : cols[(Math.floor(L.t * 70) % 3 === 0) ? 1 : (Math.floor(L.t * 70) % 3 === 1 ? 0 : 4)]);
  const back = L.z > 0 ? 0.35 : 1; // lights on the far side are dimmer (seen through the tree)
  const energy = (L.kind ? 0.55 : 1) * back * rr(0.7, 1.15);
  if (coc < 5) {
    glowDot(sharpL, sx, sy, 2.2, col, 0.55 * energy);
    glowDot(sharpL, sx, sy, 1.0, [255, 250, 235], 0.5 * energy);
  } else {
    // energy conserved: bigger discs are fainter
    disc(light, sx, sy, coc, col, Math.min(0.5, 0.9 * energy * (14 / coc) * (14 / coc) * 2.2 + 0.015));
  }
}
// star on top: bright core + 4-point flare
const sx0 = cx, sy0 = cy0 - 18;
glowDot(sharpL, sx0, sy0, 7, [255, 240, 200], 1.6);
glowDot(sharpL, sx0, sy0, 3, [255, 255, 255], 1.4);
for (let k = -150; k <= 150; k++) {
  const f = Math.exp(-Math.abs(k) / 38) * 0.12;
  glowDot(sharpL, sx0 + k, sy0, 1.4, [255, 220, 150], f);
  glowDot(sharpL, sx0, sy0 + k * 0.8, 1.4, [255, 220, 150], f * 0.7);
}
// warm light spill on snow/floor below the tree
for (let k = 0; k < 30; k++) disc(light, cx + rr(-340, 340), rr(0.8, 0.9) * H, rr(60, 150), [255, 170, 90], rr(0.008, 0.02));
// snow in the air
const snow = new Float32Array(W * H * 3);
for (let n = 0; n < 160; n++) glowDot(snow, rnd() * W, rnd() * H, rr(2, 6) * (rnd() < 0.06 ? 3 : 1), [215, 230, 255], rr(0.05, 0.16));

async function blurred(buf, sigma, gain) {
  const tone = Buffer.alloc(W * H * 3);
  for (let i = 0; i < tone.length; i++) tone[i] = Math.min(255, Math.round(buf[i] * gain));
  return sharp(tone, { raw: { width: W, height: H, channels: 3 } }).blur(sigma).raw().toBuffer();
}
const g1 = await blurred(sharpL, 6, 0.5), g2 = await blurred(sharpL, 22, 0.5), g3 = await blurred(sharpL, 70, 0.5);
const softLight = await blurred(light, 2.2, 1); // slightly soften bokeh edges (lens)
const snowSoft = await blurred(snow, 1.3, 5);

// 4. Compose
const outBuf = Buffer.alloc(W * H * 3);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = (y * W + x) * 3;
  const vx = (x / W - 0.5) * 1.5, vy = (y / H - 0.5) * 1.3, vig = 1 - 0.38 * (vx * vx + vy * vy);
  // calm top ~22% (clock) and bottom 10% (dock): fade light layers
  const ty = y / H;
  const calm = Math.min(1, Math.max(0.15, (ty - 0.1) / 0.1)) * (ty > 0.9 ? Math.max(0.3, 1 - (ty - 0.9) / 0.1 * 0.7) : 1);
  for (let c = 0; c < 3; c++) {
    const lin = (bg[i + c] + snowSoft[i + c]) / 255 + (sharpL[i + c] + softLight[i + c]) / 255 * calm
      + (g1[i + c] * 0.35 + g2[i + c] * 0.45 + g3[i + c] * 0.7) / 255 * 2 * calm;
    let v = lin * vig;
    v = v / (1 + v * 0.6) * 1.6;
    v = Math.pow(Math.max(0, v), 0.95) * 255 + (rnd() + rnd() - 1) * 3;
    outBuf[i + c] = Math.max(0, Math.min(255, Math.round(v)));
  }
}
await sharp(outBuf, { raw: { width: W, height: H, channels: 3 } }).png().toFile(out);
console.log('wrote', out);
