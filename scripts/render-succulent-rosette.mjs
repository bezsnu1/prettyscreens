#!/usr/bin/env node
// Code-rendered phone wallpaper: top-down macro of a powdery succulent rosette with dew drops.
// Technique: phyllotaxis (golden-angle leaf placement), per-leaf analytic SDF with cylindrical
// normal shading, painter-ordered soft contact shadows cast by inner leaves onto outer ones,
// refractive dew drops, and heavily depth-blurred background rosettes.
// Usage: node scripts/render-succulent-rosette.mjs <out.png>
import sharp from 'sharp';

const W = 1440, H = 3120;
const out = process.argv[2] || 'succulent.png';
let seed = 7341;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const rr = (a, b) => a + (b - a) * rnd();
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const GOLD = Math.PI * (3 - Math.sqrt(5));
const LIGHT = (() => { const v = [-0.5, -0.6, 0.65]; const n = Math.hypot(...v); return v.map(c => c / n); })();

// value noise 2D (for farina / background mottling)
const P = 256, tbl = Float32Array.from({ length: P * P }, () => rnd());
const sm = t => t * t * (3 - 2 * t);
function n2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = sm(x - xi), fy = sm(y - yi);
  const g = (a, b) => tbl[((b & 255) * P) + (a & 255)];
  return lerp(lerp(g(xi, yi), g(xi + 1, yi), fx), lerp(g(xi, yi + 1), g(xi + 1, yi + 1), fx), fy);
}
const fbm2 = (x, y, o = 4) => { let a = 0.5, s = 0, f = 1; for (let k = 0; k < o; k++) { s += a * n2(x * f, y * f); f *= 2.02; a *= 0.5; } return s; };

// ---- leaf geometry
// width profile along the leaf (u = 0 base .. 1 tip): broad spoon, pointed tip
const widthAt = u => (u < 0 || u > 1) ? 0 : Math.pow(1 - u, 0.78) * Math.pow(u + 0.04, 0.4) * 1.5;
function leafSdf(L, x, y) {
  const dx = x - L.bx, dy = y - L.by;
  const along = dx * L.ax + dy * L.ay, across = dx * L.px + dy * L.py;
  const u = along / L.len;
  const w = widthAt(clamp(u)) * L.wid;
  let d = Math.abs(across) - w;
  if (u < 0) d = Math.max(d, -along); else if (u > 1) d = Math.max(d, along - L.len);
  return { d, u, s: w > 0.5 ? clamp(across / w, -1, 1) : 0 };
}
function makeLeaf(cx, cy, k, N, scale, rot0) {
  const t = k / N;
  const ang = k * GOLD + rot0;
  const ax = Math.cos(ang), ay = Math.sin(ang);
  const rb = 16 * Math.sqrt(k) * scale;
  const len = (70 + 560 * Math.pow(t, 0.62)) * scale * rr(0.94, 1.06);
  return {
    bx: cx + ax * rb * 0.55, by: cy + ay * rb * 0.55, ax, ay, px: -ay, py: ax,
    len, wid: len * lerp(0.5, 0.33, Math.pow(t, 0.7)), t,
    hue: rr(-1, 1), tilt: lerp(0.65, 0.18, t), blush: lerp(0.35, 1, Math.pow(t, 0.8)),
  };
}

function leafColour(L, u, s, x, y) {
  // powdery blue-green body, deeper at the base, coral blush toward the tip and along the rim
  const body = [lerp(150, 168, L.t) + L.hue * 6, lerp(192, 190, L.t) + L.hue * 4, lerp(150, 186, L.t) - L.hue * 5];
  const baseDark = [62, 98, 84];
  const tipCol = [226, 128, 124];
  let c = body.map((v, i) => lerp(baseDark[i], v, sstep(0.0, 0.45, u)));
  const tipK = sstep(0.82, 1.0, u) * L.blush * 0.9;
  const rimK = sstep(0.86, 0.99, Math.abs(s)) * sstep(0.45, 0.9, u) * 0.4 * L.blush;
  c = c.map((v, i) => lerp(v, tipCol[i], clamp(tipK + rimK)));
  // farina: fine powdery mottling
  const f = fbm2(x * 0.09, y * 0.09, 3) - 0.5;
  return c.map(v => v * (1 + f * 0.09));
}

function drawRosette(buf, cx, cy, N, scale, rot0, opts = {}) {
  const leaves = [];
  for (let k = 1; k <= N; k++) leaves.push(makeLeaf(cx, cy, k, N, scale, rot0));
  const drops = [];
  // heart of the rosette: tight, shaded core under the youngest leaves
  const cr = 34 * scale;
  for (let y = Math.max(0, Math.floor(cy - cr)); y <= Math.min(H - 1, Math.ceil(cy + cr)); y++) for (let x = Math.max(0, Math.floor(cx - cr)); x <= Math.min(W - 1, Math.ceil(cx + cr)); x++) {
    const r = Math.hypot(x - cx, y - cy) / cr; if (r > 1) continue;
    const i = (y * W + x) * 3, k = clamp((1 - r) * cr * 0.5);
    const c = [70, 108, 80].map(v => v * (0.6 + 0.4 * (1 - r)));
    for (let q = 0; q < 3; q++) buf[i + q] = lerp(buf[i + q], c[q], k);
  }
  // painter: outer (large k) first, inner leaves last so they cast shadows onto outer ones
  for (let li = leaves.length - 1; li >= 0; li--) {
    const L = leaves[li];
    const ext = L.len + 60 * scale;
    const x0 = Math.max(0, Math.floor(L.bx - ext)), x1 = Math.min(W - 1, Math.ceil(L.bx + ext));
    const y0 = Math.max(0, Math.floor(L.by - ext)), y1 = Math.min(H - 1, Math.ceil(L.by + ext));
    const shOff = (14 + 22 * (1 - L.t)) * scale, soft = (10 + 26 * (1 - L.t)) * scale;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = (y * W + x) * 3;
      // soft contact shadow (leaf shape shifted away from the light)
      const sh = leafSdf(L, x - shOff * 0.75, y - shOff).d;
      if (sh < soft) {
        const k = (1 - sstep(-soft, soft, sh)) * 0.5;
        buf[i] *= 1 - k; buf[i + 1] *= 1 - k; buf[i + 2] *= 1 - k * 0.85;
      }
      const { d, u, s } = leafSdf(L, x, y);
      const cov = clamp(0.5 - d / Math.max(0.6, scale));
      if (cov <= 0) continue;
      // normal: cylindrical cross-section + leaf tip tilting upward (normal leans back toward centre)
      const nz0 = Math.sqrt(Math.max(0, 1 - s * s * 0.8));
      let nx = L.px * s * 0.9 - L.ax * L.tilt * u, ny = L.py * s * 0.9 - L.ay * L.tilt * u, nz = nz0;
      const nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl;
      const diff = Math.max(0, nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]);
      // soft sheen (powdery leaves: wide, weak specular)
      const hz = nx * LIGHT[0] + ny * LIGHT[1] + (nz + 1) * LIGHT[2];
      const spec = Math.pow(clamp(hz / Math.hypot(LIGHT[0], LIGHT[1], LIGHT[2] + 1)), 18) * 0.22;
      // ambient occlusion near the rosette centre and at the leaf base
      const ao = lerp(0.55, 1, sstep(0, 0.35, u)) * lerp(0.75, 1, L.t);
      const col = leafColour(L, u, s, x, y);
      const lit = (0.4 + 0.75 * diff) * ao;
      for (let c = 0; c < 3; c++) {
        const v = col[c] * lit + 255 * spec;
        buf[i + c] = lerp(buf[i + c], v, cov);
      }
    }
    if (opts.drops && L.t > 0.25 && rnd() < 0.2) {
      const nd = 1 + Math.floor(rnd() * 1.4);
      for (let q = 0; q < nd; q++) {
        const u = rr(0.35, 0.85), s = rr(-0.55, 0.55);
        const w = widthAt(u) * L.wid;
        drops.push({ x: L.bx + L.ax * u * L.len + L.px * s * w, y: L.by + L.ay * u * L.len + L.py * s * w, r: rr(5, 15) * scale * (0.6 + L.t) });
      }
    }
  }
  // fill the deep shadow pocket in the very centre with a softly lit young bud
  for (let y = Math.max(0, Math.floor(cy - cr * 1.6)); y <= Math.min(H - 1, Math.ceil(cy + cr * 1.6)); y++) for (let x = Math.max(0, Math.floor(cx - cr * 1.6)); x <= Math.min(W - 1, Math.ceil(cx + cr * 1.6)); x++) {
    const i = (y * W + x) * 3, lum = (buf[i] + buf[i + 1] + buf[i + 2]) / 3;
    const k = clamp((34 - lum) / 20) * clamp(1.6 - Math.hypot(x - cx, y - cy) / cr);
    if (k > 0) { buf[i] = lerp(buf[i], 46, k); buf[i + 1] = lerp(buf[i + 1], 74, k); buf[i + 2] = lerp(buf[i + 2], 54, k); }
  }
  return drops;
}

// ---- background: dark mossy bed with mottled gravel, then blurred neighbour rosettes
const bg = new Float32Array(W * H * 3);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = (y * W + x) * 3;
  const m = fbm2(x * 0.006, y * 0.006, 5), g = fbm2(x * 0.05 + 40, y * 0.05, 3);
  const t = y / H;
  const base = [lerp(16, 24, t), lerp(24, 30, t), lerp(24, 26, t)];
  const k = 0.75 + m * 0.6 + (g - 0.5) * 0.25;
  bg[i] = base[0] * k; bg[i + 1] = base[1] * k; bg[i + 2] = base[2] * k;
}
const neigh = new Float32Array(bg);
drawRosette(neigh, 1310, 420, 60, 0.75, 0.7);
drawRosette(neigh, 120, 2980, 60, 0.85, 2.1);
drawRosette(neigh, -40, 900, 50, 0.6, 1.3);
drawRosette(neigh, 1480, 2620, 50, 0.55, 4.0);
async function blur(buf, sigma) {
  const u8 = Buffer.alloc(W * H * 3);
  for (let i = 0; i < u8.length; i++) u8[i] = clamp(Math.round(buf[i]), 0, 255);
  const o = await sharp(u8, { raw: { width: W, height: H, channels: 3 } }).blur(sigma).raw().toBuffer();
  return Float32Array.from(o);
}
const far = await blur(neigh, 34);
// dim and cool the out-of-focus layer so the main rosette stays the focal point
const scene = new Float32Array(W * H * 3);
for (let i = 0; i < scene.length; i += 3) { scene[i] = far[i] * 0.62; scene[i + 1] = far[i + 1] * 0.68; scene[i + 2] = far[i + 2] * 0.74; }

// ---- main rosette (centred at 55% height: calm clock area above, empty bed in the dock zone)
const CX = 720, CY = Math.round(H * 0.55);
const drops = drawRosette(scene, CX, CY, 96, 1.0, 0.35, { drops: true });

// ---- dew drops: dark refracted rim, bright caustic on the far side, crisp specular dot
for (const d of drops) {
  const x0 = Math.max(0, Math.floor(d.x - d.r * 2.2)), x1 = Math.min(W - 1, Math.ceil(d.x + d.r * 2.2));
  const y0 = Math.max(0, Math.floor(d.y - d.r * 2.2)), y1 = Math.min(H - 1, Math.ceil(d.y + d.r * 2.2));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const i = (y * W + x) * 3;
    const dx = (x - d.x) / d.r, dy = (y - d.y) / d.r, rho = Math.hypot(dx, dy);
    // small shadow beside the drop, away from the light
    const sh = Math.hypot(dx - 0.35, dy - 0.45);
    if (rho > 1 && sh < 1.3) { const k = (1 - sstep(0.8, 1.3, sh)) * 0.28; for (let c = 0; c < 3; c++) scene[i + c] *= 1 - k; }
    const cov = clamp((1 - rho) * d.r + 0.5);
    if (cov <= 0) continue;
    const rim = sstep(0.55, 1.0, rho);
    const caustic = Math.exp(-((dx - 0.32) ** 2 + (dy - 0.42) ** 2) / 0.09) * 0.9;
    const spec = Math.exp(-((dx + 0.38) ** 2 + (dy + 0.42) ** 2) / 0.012);
    for (let c = 0; c < 3; c++) {
      const under = scene[i + c];
      const v = under * (1.08 - rim * 0.55) + under * caustic * 0.9 + 255 * spec * 0.95;
      scene[i + c] = lerp(under, v, cov);
    }
  }
}

// ---- grade, vignette, grain
const outBuf = Buffer.alloc(W * H * 3);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = (y * W + x) * 3;
  const vx = (x / W - 0.5) * 1.2, vy = (y / H - 0.55) * 1.25;
  const vig = 1 - 0.42 * (vx * vx + vy * vy);
  for (let c = 0; c < 3; c++) {
    let v = scene[i + c] / 255 * vig;
    v = v / (1 + v * 0.18) * 1.12;
    v = Math.pow(clamp(v, 0, 2), 1.04) * 255 + (rnd() + rnd() - 1) * 3.2;
    outBuf[i + c] = clamp(Math.round(v), 0, 255);
  }
}
await sharp(outBuf, { raw: { width: W, height: H, channels: 3 } }).png().toFile(out);
console.log('wrote', out);
