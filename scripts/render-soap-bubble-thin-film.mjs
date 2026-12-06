#!/usr/bin/env node
// Code-rendered 4K wallpaper: macro of a soap bubble with swirling thin-film interference colours.
// Technique: each bubble is a shaded sphere. Its film thickness drains downwards (gravity) and is stirred by a
// domain-warped fBm flow; per channel the reflectance follows two-beam interference 0.5-0.5*cos(4*pi*n*t*cos(th)/lambda),
// weighted by Fresnel, and lights the film from a reflected environment (a mullioned window softbox, a warm
// low bounce and a rim light). The back wall of the bubble is mirrored and dimmer. Smaller bubbles sit at other
// depths and are blurred (multi-pass box blur); bloom, tone map and grain finish it.
// Usage: node scripts/render-soap-bubble-thin-film.mjs <out.png> [scale]
import sharp from 'sharp';

const S = Number(process.argv[3] || 1);
const W = Math.round(3840 * S), H = Math.round(2160 * S), N = W * H;
const out = process.argv[2] || 'bubble.png';
let seed = 4711;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (a, b, c = 0) => { let h = (a * 374761393 + b * 668265263 + c * 2246822519) >>> 0; h = ((h ^ (h >>> 13)) * 1274126177) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vnoise = (x, y, z = 0) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi; const s = t => t * t * (3 - 2 * t); const a = hash(xi, yi, z), b = hash(xi + 1, yi, z), c = hash(xi, yi + 1, z), d = hash(xi + 1, yi + 1, z); return lerp(lerp(a, b, s(fx)), lerp(c, d, s(fx)), s(fy)); };
const fbm = (x, y, z = 0) => vnoise(x, y, z) * 0.5 + vnoise(x * 2.03, y * 2.03, z + 7) * 0.27 + vnoise(x * 4.1, y * 4.1, z + 13) * 0.15 + vnoise(x * 8.3, y * 8.3, z + 19) * 0.08;

function boxBlur(src, r) {
  if (r < 1) return new Float32Array(src);
  const tmp = new Float32Array(N), dst = new Float32Array(src);
  const pass = (a, b, horiz) => {
    const len = horiz ? W : H, lines = horiz ? H : W, step = horiz ? 1 : W, ls = horiz ? W : 1, inv = 1 / (2 * r + 1);
    for (let l = 0; l < lines; l++) {
      const base = l * ls; let acc = 0;
      for (let k = -r; k <= r; k++) acc += a[base + clamp(k, 0, len - 1) * step];
      for (let i = 0; i < len; i++) { b[base + i * step] = acc * inv; acc += a[base + Math.min(len - 1, i + r + 1) * step] - a[base + Math.max(0, i - r) * step]; }
    }
  };
  for (let p = 0; p < 3; p++) { pass(dst, tmp, true); pass(tmp, dst, false); }
  return dst;
}

// ---- environment radiance seen in direction d (unit vector, +y = up, +z = towards the viewer)
function env(dx, dy, dz) {
  // large window softbox up-left with a 3x2 mullion grid
  const u = (dx + 0.55) / 0.5, v = (dy - 0.50) / 0.34;
  let win = 0;
  if (dz > 0) {
    const e = Math.max(Math.abs(u), Math.abs(v * 1.15));
    win = (1 - sstep(0.92, 1.0, e)) * 3.4;
    const gu = Math.abs(((u * 1.5 + 1.5) % 1) - 0.5), gv = Math.abs(((v + 1) % 1) - 0.5);
    win *= 1 - 0.85 * (1 - sstep(0.0, 0.035, 0.5 - gu)) * 0 - 0.8 * Math.exp(-(((0.5 - gu) / 0.03) ** 2)) - 0.8 * Math.exp(-(((0.5 - gv) / 0.04) ** 2)) * (Math.abs(v) < 1 ? 1 : 0);
    win = Math.max(0, win);
  }
  const warm = Math.exp(-(((dx - 0.45) ** 2) + ((dy + 0.55) ** 2)) / 0.18) * 1.6;
  const rim = Math.exp(-(((dx - 0.88) ** 2) + ((dy - 0.18) ** 2)) / 0.03) * 0.9;
  const sky = 0.22 + 0.24 * clamp(dy * 0.5 + 0.5) + 0.25 * Math.exp(-(((dx + 0.2) ** 2) + ((dy - 0.1) ** 2)) / 0.5);
  return [win * 1.0 + warm * 1.0 + rim * 0.55 + sky * 0.7, win * 1.0 + warm * 0.55 + rim * 0.75 + sky * 0.95, win * 1.02 + warm * 0.25 + rim * 1.0 + sky * 1.2];
}
const LAM = [650, 540, 455];

// ---- bubble shading: returns [r,g,b] additive light and alpha (film transparency => bg shows through)
function shadeBubble(px, py, cx, cy, R, seedZ, strength, wob) {
  const dx = (px - cx) / R, dy = (py - cy) / R;
  const r2 = dx * dx + dy * dy;
  if (r2 >= 1.02) return null;
  const nz = Math.sqrt(Math.max(0, 1 - r2));
  // slightly oblate, wobbling bubble
  const ny = -dy, nx = dx;
  const cosT = Math.max(0.03, nz);
  // film thickness (nm): thin at the top, draining thicker towards the bottom, stirred by a warped flow
  const wx = fbm(nx * 2.2 + 3, ny * 2.2, seedZ) - 0.5, wy = fbm(nx * 2.2 - 5, ny * 2.2 + 9, seedZ + 3) - 0.5;
  const drain = 0.5 - 0.5 * ny;
  const flow = fbm(nx * 3.0 + wx * 1.7, ny * 1.5 + wy * 1.7 + drain * 2.4, seedZ + 1);
  const thick = 120 + 520 * Math.pow(clamp(drain * 0.85 + (flow - 0.5) * 0.95 + 0.08), 1.25) + 45 * (fbm(nx * 9, ny * 11, seedZ + 5) - 0.5);
  // reflect the view vector (0,0,-1) around the normal
  const rx = 2 * nz * nx, ry = 2 * nz * ny, rz = 2 * nz * nz - 1;
  const e1 = env(rx, ry, rz);
  // back wall of the bubble: mirrored, seen through the film again (dimmer)
  const e2 = env(-rx * 0.9, ry * 0.9 - 0.15, -rz);
  const fres = 0.04 + 0.96 * Math.pow(1 - cosT, 4.5);
  const col = [0, 0, 0];
  for (let c = 0; c < 3; c++) {
    const phase = 4 * Math.PI * 1.33 * thick * Math.sqrt(1 - (1 - cosT * cosT) / 1.77) / LAM[c];
    const film = 0.5 - 0.5 * Math.cos(phase + Math.PI);
    const refl = (0.05 + 0.95 * film * film * (3 - 2 * film)) * strength;
    col[c] = (e1[c] * (0.22 + 1.9 * fres) + e2[c] * 0.35 * (0.3 + fres)) * refl * 150;
  }
  // soft translucent body tint and a crisp bright rim
  const body = (0.015 + 0.03 * (1 - cosT)) * strength;
  col[0] += body * 25; col[1] += body * 45; col[2] += body * 60;
  const edge = Math.exp(-(((Math.sqrt(r2) - 0.985) / 0.012) ** 2));
  const a = 1 - sstep(0.99, 1.012, Math.sqrt(r2));
  const rimv = edge * 40 * strength * (0.5 + 0.5 * (nx * -0.6 + ny * 0.5 + 0.6));
  col[0] += rimv * 0.9; col[1] += rimv * 1.0; col[2] += rimv * 1.15;
  return [col[0] * a, col[1] * a, col[2] * a];
}

// ---- background: deep teal-navy, darker on the left third, soft warm bounce lower right
const O = [new Float32Array(N), new Float32Array(N), new Float32Array(N)];
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x, u = x / W, v = y / H;
  const g = 0.35 + 0.65 * sstep(0.1, 0.95, u);
  const n = fbm(u * 3, v * 3, 40) - 0.5;
  const glow = Math.exp(-(((u - 0.72) ** 2) / 0.12 + ((v - 0.5) ** 2) / 0.2));
  O[0][i] = 7 + 14 * g * (0.7 + n) + 20 * glow;
  O[1][i] = 12 + 26 * g * (0.7 + n) + 34 * glow;
  O[2][i] = 20 + 40 * g * (0.7 + n) + 46 * glow;
}

// ---- far/background bubbles rendered into a layer and defocused
const farLayer = [new Float32Array(N), new Float32Array(N), new Float32Array(N)];
const far = [
  [0.60, 0.17, 150, 0.7, 1], [0.90, 0.70, 210, 0.6, 2], [0.47, 0.82, 120, 0.55, 3],
  [0.95, 0.20, 90, 0.5, 4], [0.30, 0.34, 70, 0.4, 5], [0.76, 0.93, 130, 0.5, 6], [0.16, 0.75, 60, 0.3, 7],
];
function drawInto(layer, cx, cy, R, seedZ, strength) {
  const x0 = Math.max(0, Math.floor(cx - R - 2)), x1 = Math.min(W - 1, Math.ceil(cx + R + 2));
  const y0 = Math.max(0, Math.floor(cy - R - 2)), y1 = Math.min(H - 1, Math.ceil(cy + R + 2));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const c = shadeBubble(x + 0.5, y + 0.5, cx, cy, R, seedZ, strength);
    if (!c) continue;
    const i = y * W + x;
    layer[0][i] += c[0]; layer[1][i] += c[1]; layer[2][i] += c[2];
  }
}
for (const [fx, fy, r, s, z] of far) drawInto(farLayer, fx * W, fy * H, r * S * 2.2, z * 7, s);
const farBlur = farLayer.map(ch => boxBlur(ch, Math.round(14 * S)));
for (let c = 0; c < 3; c++) for (let i = 0; i < N; i++) O[c][i] += farBlur[c][i] * 0.95;

// ---- the main bubble (in focus) and a smaller companion
const mainLayer = [new Float32Array(N), new Float32Array(N), new Float32Array(N)];
const MAIN = { cx: 0.655 * W, cy: 0.5 * H, R: 840 * S };
drawInto(mainLayer, MAIN.cx, MAIN.cy, MAIN.R, 21, 1.0);
const SMALL = { cx: 0.325 * W, cy: 0.69 * H, R: 150 * S };
drawInto(mainLayer, SMALL.cx, SMALL.cy, SMALL.R, 33, 0.9);
// the companion sits slightly off the focal plane
const smallBlur = (() => { const l = [new Float32Array(N), new Float32Array(N), new Float32Array(N)]; drawInto(l, 0.88 * W, 0.12 * H, 240 * S, 45, 0.8); return l.map(ch => boxBlur(ch, Math.round(5 * S))); })();
for (let c = 0; c < 3; c++) for (let i = 0; i < N; i++) O[c][i] += mainLayer[c][i] + smallBlur[c][i];

// ---- bloom, tone map, grain
const BL = O.map(ch => { const t = new Float32Array(N); for (let i = 0; i < N; i++) t[i] = Math.max(0, ch[i] - 150); return boxBlur(t, Math.round(26 * S)); });
const img = Buffer.alloc(N * 3);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x, vx = x / W - 0.62, vy = y / H - 0.5, vig = 1 - 0.34 * (vx * vx + vy * vy * 1.4);
  for (let c = 0; c < 3; c++) {
    const v = (O[c][i] + BL[c][i] * 0.7) / 255 * vig;
    const tm = 1 - Math.exp(-v * 1.75);
    img[i * 3 + c] = clamp(Math.round(tm * 255 + (rnd() + rnd() - 1) * 2.4), 0, 255);
  }
}
await sharp(img, { raw: { width: W, height: H, channels: 3 } }).png().toFile(out);
console.log('wrote', out, W, H);
