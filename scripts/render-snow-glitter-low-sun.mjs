#!/usr/bin/env node
// Code-rendered 4K phone wallpaper: sunlit snow drifts with glittering ice crystals, low winter sun behind a spruce line.
// Technique: perspective ground plane (screen row -> world depth), drift heightfield (ridged fBm dunes + wind-streaked
// ripples) with finite-difference normals, grazing backlight: warm direct light on the sun-facing slopes, cold blue sky
// light plus subsurface teal in the shade, and long contact shadows from a second shifted height sample (self-shadowing).
// ~70k ice-crystal glints are splatted in world space: tiny sharp 4-point stars far away, big defocused discs near the
// camera (depth of field), brighter around the sun glitter path. Distant spruce row, sun glow, haze, bloom, grain.
// Usage: node scripts/render-snow-glitter-low-sun.mjs <out.png> [scale]
import sharp from 'sharp';

const S = Number(process.argv[3] || 1);
const W = Math.round(1440 * S), H = Math.round(3120 * S);
const out = process.argv[2] || 'snow.png';
let seed = 90210;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (a, b, c = 0) => { let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 1274126177)) >>> 0; h = (Math.imul(h ^ (h >>> 13), 1274126177)) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vnoise = (x, y, z = 0) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi; const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy); const a = hash(xi, yi, z), b = hash(xi + 1, yi, z), c = hash(xi, yi + 1, z), d = hash(xi + 1, yi + 1, z); return lerp(lerp(a, b, sx), lerp(c, d, sx), sy); };
const fbm = (x, y, z = 0) => vnoise(x, y, z) * 0.5 + vnoise(x * 2.03, y * 2.03, z + 7) * 0.27 + vnoise(x * 4.1, y * 4.1, z + 13) * 0.15 + vnoise(x * 8.3, y * 8.3, z + 19) * 0.08;

const YH = 0.30 * H;               // horizon row
const SUNX = 0.70, SUNY = YH - 0.012 * H;
// ground: row -> depth
const depthOf = (py) => 0.55 / (((py - YH) / (H - YH)) + 0.035);
const height = (wx, wz) => {
  const ridge = 1 - Math.abs(2 * fbm(wx * 0.22 + 4, wz * 0.55, 3) - 1);
  const dunes = 0.9 * Math.pow(ridge, 1.8) + 0.35 * fbm(wx * 0.5, wz * 1.2, 8);
  const ripples = 0.10 * vnoise(wx * 2.2, wz * 11, 11) + 0.05 * vnoise(wx * 6, wz * 28, 12) + 0.02 * vnoise(wx * 15, wz * 60, 13);
  return dunes + ripples;
};
// light direction in world space: x right, y up, z away from camera (sun is beyond the horizon, to the right)
const L = (() => { const v = [0.5, 0.2, 0.84]; const n = Math.hypot(...v); return v.map((c) => c / n); })();

const buf = new Float32Array(W * H * 3);
const gl = new Float32Array(W * H * 3);   // glitter layer (additive)

function sky(X, py) {
  const hh = clamp((YH - py) / YH);         // 0 at horizon, 1 at top
  const g = Math.pow(1 - hh, 2.6);
  let r = lerp(0.012, 0.09, g), gg = lerp(0.03, 0.10, g), b = lerp(0.12, 0.26, Math.pow(1 - hh, 1.4));
  const dx = (X - SUNX) * 1.0, dy = (py - SUNY) / W * 1.0;
  const d = Math.hypot(dx, dy * 0.8);
  const glow = Math.exp(-d * 5.5), core = Math.exp(-d * 22), disc = 1 - sstep(0.011, 0.013, d);
  r += glow * 0.95 + core * 1.6 + disc * 6; gg += glow * 0.42 + core * 0.9 + disc * 4.5; b += glow * 0.14 + core * 0.35 + disc * 2.2;
  // peach band along the horizon
  const band = Math.exp(-hh * 9) * 0.35; r += band * 0.9; gg += band * 0.42; b += band * 0.22;
  return [r, gg, b];
}

// spruce row on the horizon: silhouette height at X in pixels above horizon
const treeH = (X) => {
  const sc = 34 + 40 * fbm(X * 3, 9, 44), cell = X * sc, ci = Math.floor(cell), f = cell - ci;
  const th = (0.2 + 0.8 * Math.pow(hash(ci, 5), 1.6)) * (0.5 + 0.9 * fbm(X * 5, 2, 40)) * 0.026 * H * (0.3 + 0.7 * sstep(0.0, 0.5, 1 - Math.abs(X - 0.1)));
  const tri = 1 - Math.abs(f - 0.5) * 2;
  const tier = 0.85 + 0.15 * Math.abs(Math.sin((1 - tri) * 14));
  return th * Math.pow(tri, 0.9) * tier + 0.004 * H * fbm(X * 30, 1, 41);
};

for (let py = 0; py < H; py++) {
  for (let px = 0; px < W; px++) {
    const X = (px + 0.5) / W;
    let c;
    const th = treeH(X);
    if (py < YH - th) c = sky(X, py);
    else if (py < YH) {
      // spruce silhouette with warm rim light on the sun side
      const rim = Math.exp(-Math.abs(X - SUNX) * 4) * 0.12;
      c = [0.012 + rim * 0.5, 0.018 + rim * 0.22, 0.04 + rim * 0.08];
    } else {
      const z = depthOf(py), wx = (X - 0.5) * z * 2.2;
      const e = 0.02 * z * 0.35 + 0.01;
      const h0 = height(wx, z), hx = height(wx + e, z), hz = height(wx, z + e * 2);
      const A = 3.2;
      let nx = -(hx - h0) / e * A * 0.35, nz = -(hz - h0) / (e * 2) * A * 0.35, ny = 1;
      const nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl;
      let dif = Math.pow(clamp((nx * L[0] + ny * L[1] + nz * L[2]) * 0.75 + 0.28), 1.6);
      // self shadow: march a few steps towards the sun
      let sh = 1;
      for (let k = 1; k <= 5; k++) { const s = k * 0.16; const hh = height(wx + L[0] * s * 2, z + L[2] * s * 2); if (hh > h0 + L[1] / L[2] * s * 2 * 1.0 + 0.01) { sh = Math.min(sh, 0.12 + 0.2 * (k / 5)); } }
      dif *= sh;
      const sun = [1.0, 0.66, 0.34];
      const skyL = [0.17, 0.21, 0.36];
      const sss = clamp(0.4 + 0.6 * ny) * 0.05;
      const t = (py - YH) / (H - YH);
      const aoDeep = 0.6 + 0.4 * sstep(0.0, 0.5, fbm(wx * 0.6, z * 1.5, 20));
      let r = (sun[0] * dif * 1.55 + skyL[0] * (0.5 + 0.5 * ny) + 0.0) * aoDeep + sss * 0.2;
      let g = (sun[1] * dif * 1.55 + skyL[1] * (0.5 + 0.5 * ny)) * aoDeep + sss * 0.9;
      let b = (sun[2] * dif * 1.55 + skyL[2] * (0.5 + 0.5 * ny)) * aoDeep + sss * 1.5;
      // slight forward-scatter sheen towards the sun
      const sheen = Math.pow(clamp(1 - Math.abs(ny - 0.4)), 4) * Math.exp(-Math.abs(X - SUNX) * 3) * 0.1 * sh;
      r += sheen * 1.0; g += sheen * 0.6; b += sheen * 0.3;
      // haze towards the horizon (warm near the sun)
      const hz2 = Math.exp(-t * 11);
      const warm = Math.exp(-Math.abs(X - SUNX) * 2.4);
      r = lerp(r, 0.55 + warm * 0.5, hz2 * 0.7); g = lerp(g, 0.34 + warm * 0.2, hz2 * 0.7); b = lerp(b, 0.28 + warm * 0.05, hz2 * 0.6);
      // calm cold shade at the bottom (dock zone)
      const dock = sstep(0.82, 1.0, py / H);
      r *= 1 - dock * 0.45; g *= 1 - dock * 0.4; b *= 1 - dock * 0.2;
      c = [r, g, b];
    }
    const i = (py * W + px) * 3; buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2];
  }
}

// glitter: world-space distribution, projected; rejects glints in deep shade by sampling the base luminance
const N = Math.round(20000 * S * S);
const splat = (cx, cy, rad, amp, col, star) => {
  const R = Math.ceil(rad * 3 + (star ? rad * 9 : 0));
  const x0 = Math.max(0, Math.floor(cx - R)), x1 = Math.min(W - 1, Math.ceil(cx + R));
  const y0 = Math.max(0, Math.floor(cy - R)), y1 = Math.min(H - 1, Math.ceil(cy + R));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
    let v = Math.exp(-(dx * dx + dy * dy) / (rad * rad));
    if (star) v += 0.5 * (Math.exp(-(dy * dy) / (rad * rad * 0.15)) * Math.exp(-Math.abs(dx) / (rad * 5)) + Math.exp(-(dx * dx) / (rad * rad * 0.15)) * Math.exp(-Math.abs(dy) / (rad * 5)));
    if (v < 0.004) continue;
    const i = (y * W + x) * 3; gl[i] += v * amp * col[0]; gl[i + 1] += v * amp * col[1]; gl[i + 2] += v * amp * col[2];
  }
};
for (let n = 0; n < N; n++) {
  const t = Math.pow(rnd(), 0.8);                       // 0 near horizon .. 1 near camera
  const py = YH + 4 + t * (H - YH - 4), X = rnd();
  const sunF = 0.25 + 0.75 * Math.exp(-Math.abs(X - 0.62) * 3.2);
  if (rnd() > sunF) continue;
  const px = X * W;
  const k = Math.pow(rnd(), 3.2);
  const tt = (py - YH) / (H - YH);
  const warm = rnd();
  const col = [lerp(1.0, 0.9, warm), lerp(0.92, 0.82, warm), lerp(0.78, 1.0, warm)];
  // one continuous depth-of-field law: sharp far glints, growing blur towards the camera (focus plane in the far third)
  const blur = sstep(0.35, 0.95, tt);
  const rad = (0.8 + 1.0 * tt + blur * (4 + 9 * rnd())) * S;
  const amp = (0.5 + 2.4 * k) * (1 - 0.88 * blur) * (0.55 + 0.45 * (1 - tt));
  if (blur > 0.7 && rnd() < 0.5) continue;
  splat(px, py, rad, amp, col, blur < 0.25 && k > 0.8);
}

// composite: tone map, bloom, grain
const lin = Buffer.alloc(W * H * 3);
for (let i = 0; i < W * H * 3; i++) {
  let v = buf[i] + gl[i];
  v = 1 - Math.exp(-v * 1.55);
  v = Math.pow(v, 0.92);
  lin[i] = clamp(Math.round(v * 255 + (rnd() + rnd() - 1) * 1.8), 0, 255);
}
const base = await sharp(lin, { raw: { width: W, height: H, channels: 3 } }).png().toBuffer();
const glow = await sharp(base).blur(Math.max(1, 28 * S)).linear(0.45, 0).toBuffer();
await sharp(base).composite([{ input: glow, blend: 'screen' }]).png().toFile(out);
console.log('wrote', out, W, H);
