#!/usr/bin/env node
// Code-rendered phone wallpaper: golden-hour sun through a window onto a plaster wall, with palm-leaf shadows.
// Technique: the window is projected as a sheared pane grid (affine wall mapping) and its penumbra grows with
// distance; palm fronds are rasterised leaflet ellipses on curved rachises in three depth layers, each blurred
// by its distance from the wall (contact-sharp to very soft). Penumbra edges shift redder like real low sun.
// The plaster is an fBm height field lit by grazing sun (texture shows only in light), with warm bounce light,
// cool ambient shade, vignette and film grain.
// Usage: node scripts/render-golden-hour-window-shadows.mjs <out.png> [scale]
import sharp from 'sharp';

const S = Number(process.argv[3] || 1);
const W = Math.round(1440 * S), H = Math.round(3120 * S), N = W * H;
const out = process.argv[2] || 'golden-hour.png';
let seed = 913;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const rr = (a, b) => a + (b - a) * rnd();
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (a, b, c = 0) => { let h = (a * 374761393 + b * 668265263 + c * 2246822519) >>> 0; h = ((h ^ (h >>> 13)) * 1274126177) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vnoise = (x, y, c = 0) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi; const s = (t) => t * t * (3 - 2 * t); const a = hash(xi, yi, c), b = hash(xi + 1, yi, c), d = hash(xi, yi + 1, c), e = hash(xi + 1, yi + 1, c); return lerp(lerp(a, b, s(fx)), lerp(d, e, s(fx)), s(fy)); };
const fbm = (x, y, o = 5, c = 0) => { let v = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { v += a * vnoise(x * f, y * f, c + i); f *= 2.03; a *= 0.5; } return v; };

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

// ---- 1. window patch: pane grid in (u,v), mapped to the wall by a shear (sun from the upper left)
const P0 = [0.06 * W, 0.30 * H];           // top-left corner of the patch
const EU = [0.86 * W, 0.10 * H];           // u axis (window width) on the wall
const EV = [0.30 * W, 0.50 * H];           // v axis (window height) on the wall, sheared
const det = EU[0] * EV[1] - EU[1] * EV[0];
const sun = new Float32Array(N);
const SS = 3; // supersampling for clean pane edges before the penumbra blur
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  let acc = 0;
  for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) {
    const px = x + (sx + 0.5) / SS - P0[0], py = y + (sy + 0.5) / SS - P0[1];
    const u = (px * EV[1] - py * EV[0]) / det, v = (EU[0] * py - EU[1] * px) / det;
    if (u < 0 || u > 1 || v < 0 || v > 1) continue;
    const mu = Math.abs(u - 0.5) < 0.018, mv = Math.abs(v - 0.36) < 0.014 || Math.abs(v - 0.70) < 0.014;
    if (!mu && !mv) acc++;
  }
  sun[y * W + x] = acc / (SS * SS);
}
// penumbra grows towards the far (lower right) side of the patch: blend a sharp and a soft version
const sunSharp = boxBlur(sun, Math.round(3 * S)), sunSoft = boxBlur(sun, Math.round(14 * S));
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x, t = sstep(0.25, 1.0, (x / W) * 0.4 + (y / H) * 1.0);
  sun[i] = lerp(sunSharp[i], sunSoft[i], t);
}

// ---- 2. palm frond shadows in three depth layers
function frond(mask, bx, by, ang, len, curve, leafLen, leafW, count, droop) {
  const pts = [];
  for (let k = 0; k <= 80; k++) {
    const t = k / 80, a = ang + curve * t * t;
    const prev = pts[k - 1] || [bx, by];
    pts.push(k === 0 ? [bx, by] : [prev[0] + Math.cos(a) * len / 80, prev[1] + Math.sin(a) * len / 80]);
  }
  // rachis
  for (let k = 0; k < pts.length; k++) stamp(mask, pts[k][0], pts[k][1], 7 * S * (1 - k / 100), 7 * S * (1 - k / 100), 0);
  for (let n = 2; n < count; n++) {
    const t = n / count, k = Math.round(t * 80), p = pts[k], q = pts[Math.min(80, k + 1)];
    const dir = Math.atan2(q[1] - p[1], q[0] - p[0]);
    const taper = Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.95)) ** 0.7;
    for (const side of [-1, 1]) {
      if (rnd() < 0.06) continue; // a missing leaflet looks natural
      const la = dir + side * (0.95 - t * 0.35) + droop * side * 0.25 + rr(-0.08, 0.08);
      const L = leafLen * taper * rr(0.85, 1.1), Wd = leafW * rr(0.8, 1.15);
      // a leaflet is a chain of ellipses so it can curve slightly
      for (let s = 0; s < 12; s++) {
        const f = (s + 0.5) / 12, bend = la + side * droop * f * 0.5;
        const cx = p[0] + Math.cos(la) * L * f * 0.6 + Math.cos(bend) * L * f * 0.4;
        const cy = p[1] + Math.sin(la) * L * f * 0.6 + Math.sin(bend) * L * f * 0.4;
        const wv = Wd * Math.sin(Math.PI * Math.min(1, 0.12 + f)) ** 0.6;
        stamp(mask, cx, cy, L / 10, wv, bend);
      }
    }
  }
}
function stamp(mask, cx, cy, a, b, rot) {
  const R = Math.max(a, b) + 2, c = Math.cos(rot), s = Math.sin(rot);
  for (let y = Math.max(0, Math.floor(cy - R)); y <= Math.min(H - 1, cy + R); y++)
    for (let x = Math.max(0, Math.floor(cx - R)); x <= Math.min(W - 1, cx + R); x++) {
      const dx = x - cx, dy = y - cy, u = (dx * c + dy * s) / a, v = (-dx * s + dy * c) / b, q = u * u + v * v;
      if (q < 1.15) { const i = y * W + x; mask[i] = Math.max(mask[i], sstep(1.15, 0.85, q)); }
    }
}
const near = new Float32Array(N), mid = new Float32Array(N), far = new Float32Array(N);
// near the wall: crisp, entering from the right edge
frond(near, 1.08 * W, 0.70 * H, Math.PI * 1.08, 0.80 * W, -0.55, 0.22 * W, 0.0085 * W, 30, 0.6);
frond(near, 1.05 * W, 0.86 * H, Math.PI * 1.17, 0.55 * W, 0.35, 0.17 * W, 0.0075 * W, 24, 0.5);
// middle distance
frond(mid, 0.98 * W, 0.40 * H, Math.PI * 0.86, 0.70 * W, 0.50, 0.25 * W, 0.010 * W, 26, 0.7);
// far: big soft shapes
frond(far, -0.05 * W, 0.50 * H, -Math.PI * 0.10, 0.62 * W, 0.40, 0.30 * W, 0.016 * W, 20, 0.8);
const shN = boxBlur(near, Math.round(3 * S)), shM = boxBlur(mid, Math.round(11 * S)), shF = boxBlur(far, Math.round(30 * S));
const light = new Float32Array(N);
for (let i = 0; i < N; i++) light[i] = sun[i] * (1 - shN[i] * 0.96) * (1 - shM[i] * 0.88) * (1 - shF[i] * 0.7);

// ---- 3. plaster texture, bounce light and colour
const bounce = boxBlur(light, Math.round(180 * S));
const img = Buffer.alloc(N * 3);
const ALB = [238, 206, 186];          // warm limewash plaster
const AMB = [0.40, 0.27, 0.30];     // cool dusky shade light
const SUN = [1.36, 0.80, 0.40];       // low golden sun
const RIM = [1.30, 0.52, 0.26];       // redder penumbra
const sc = 1 / (3.2 * S);
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const i = y * W + x, L = light[i];
    // plaster: large soft trowel waves + fine grit; height gradient lit by grazing light from the upper left
    const hx = x * sc, hy = y * sc;
    const h0 = fbm(hx * 0.02, hy * 0.02, 4, 7) * 0.7 + fbm(hx * 0.22, hy * 0.22, 3, 17) * 0.3;
    const h1 = fbm((hx + 1) * 0.02, hy * 0.02, 4, 7) * 0.7 + fbm((hx + 1) * 0.22, hy * 0.22, 3, 17) * 0.3;
    const h2 = fbm(hx * 0.02, (hy + 1) * 0.02, 4, 7) * 0.7 + fbm(hx * 0.22, (hy + 1) * 0.22, 3, 17) * 0.3;
    const graze = clamp(1 + ((h0 - h1) * 0.8 + (h0 - h2) * 0.6) * 7, 0.8, 1.2);
    const tint = 0.94 + 0.08 * fbm(x * 0.0015, y * 0.0015, 3, 29);
    const edge = sstep(0.05, 0.65, L), rimT = L * (1 - edge) * 2.2; // penumbra colour
    const vy = y / H, vx = x / W - 0.45;
    const shadeGrad = lerp(0.72, 1.06, sstep(0.0, 0.55, vy)) * lerp(1, 0.86, sstep(0.75, 1, vy));
    const vig = 1 - 0.55 * (vx * vx * 1.2 + (vy - 0.55) ** 2 * 0.9);
    for (let c = 0; c < 3; c++) {
      const sunC = lerp(RIM[c], SUN[c], edge);
      const lit = AMB[c] * shadeGrad + sunC * L * lerp(1, graze, 0.6) + RIM[c] * rimT * 0.15 + SUN[c] * bounce[i] * 0.22;
      let v = (ALB[c] / 255) * tint * lit * vig;
      v = v / (1 + v * 0.35) * 1.22; // soft film shoulder
      img[i * 3 + c] = clamp(Math.round(clamp(v) * 255 + (rnd() + rnd() - 1) * 3), 0, 255);
    }
  }
}
await sharp(img, { raw: { width: W, height: H, channels: 3 } }).png().toFile(out);
console.log('wrote', out, W, H);
