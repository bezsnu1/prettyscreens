#!/usr/bin/env node
// Code-rendered phone wallpaper: a glowing sea-nettle jellyfish in deep blue water.
// Technique: translucent bell shaded per pixel from a revolved profile (view-dependent rim glow, radial
// canals, gonad loops, scalloped lappets and rim bulbs); frilled oral arms and trailing tentacles are
// swept splines splatted as soft additive strokes with sway noise; two more jellyfish and marine snow at
// other depths get depth-of-field blur; god-rays from the surface and a bloom pass add the light.
// Usage: node scripts/render-jellyfish-deep-sea.mjs <out.png> [scale]
import sharp from 'sharp';

const S = Number(process.argv[3] || 1);
const W = Math.round(1440 * S), H = Math.round(3120 * S), N = W * H;
const out = process.argv[2] || 'jellyfish.png';
let seed = 90731;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const rr = (a, b) => a + (b - a) * rnd();
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (a, b, c = 0) => { let h = (a * 374761393 + b * 668265263 + c * 2246822519) >>> 0; h = ((h ^ (h >>> 13)) * 1274126177) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vnoise = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi; const s = t => t * t * (3 - 2 * t); const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1); return lerp(lerp(a, b, s(fx)), lerp(c, d, s(fx)), s(fy)); };
const fbm = (x, y) => { let v = 0, a = 0.5; for (let o = 0; o < 4; o++) { v += a * vnoise(x, y); x *= 2.03; y *= 2.03; a *= 0.5; } return v; };

function boxBlur(src, r) {
  if (r < 1) return src;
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
const layer = () => [new Float32Array(N), new Float32Array(N), new Float32Array(N)];

// soft additive dot
function splat(L, x, y, r, col, a) {
  const R = r * 2.2, x0 = Math.max(0, Math.floor(x - R)), x1 = Math.min(W - 1, Math.ceil(x + R)), y0 = Math.max(0, Math.floor(y - R)), y1 = Math.min(H - 1, Math.ceil(y + R));
  const k = 1 / (r * r);
  for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
    const d2 = ((xx - x) ** 2 + (yy - y) ** 2) * k; if (d2 > 4.8) continue;
    const w = Math.exp(-d2) * a, i = yy * W + xx;
    L[0][i] += col[0] * w; L[1][i] += col[1] * w; L[2][i] += col[2] * w;
  }
}
// swept stroke along a polyline: width(t), colour(t), alpha(t)
function stroke(L, pts, wf, cf, af) {
  let total = 0; const seg = [0];
  for (let i = 1; i < pts.length; i++) { total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(total); }
  let j = 0;
  for (let d = 0; d < total; d += 0.6 * S) {
    while (j < pts.length - 2 && seg[j + 1] < d) j++;
    const u = (d - seg[j]) / Math.max(1e-6, seg[j + 1] - seg[j]), t = d / total;
    const x = lerp(pts[j][0], pts[j + 1][0], u), y = lerp(pts[j][1], pts[j + 1][1], u);
    const w = wf(t); splat(L, x, y, Math.max(0.55 * S, w), cf(t), af(t) * Math.min(1, 0.6 * S / Math.max(0.6 * S, w)) * 1.0);
  }
}

// ---------- jellyfish
const PAL = {
  bell: [255, 150, 72], inner: [255, 96, 48], canal: [255, 214, 150], gonad: [255, 120, 40],
  arm: [255, 198, 176], armDeep: [236, 96, 92], tent: [232, 92, 58], bulb: [255, 230, 170],
};
function jelly(L, J) {
  const { cx, cy, R, tilt, glow } = J; // cy = apex of bell
  const Hb = R * 0.92; // bell height
  const nLap = 16;
  // bell profile: half-width at depth t (0 apex .. 1 rim)
  const halfW = t => R * Math.sqrt(Math.max(0, 1 - (1 - clamp(t)) ** 2)) * (1 + 0.05 * t * t);
  const rimY = u => cy + Hb + R * 0.07 * Math.cos(u * Math.PI * 0.5) * tilt; // rim curves (seen slightly from below)
  const x0 = Math.max(0, Math.floor(cx - R * 1.15)), x1 = Math.min(W - 1, Math.ceil(cx + R * 1.15));
  const y0 = Math.max(0, Math.floor(cy - 4 * S)), y1 = Math.min(H - 1, Math.ceil(cy + Hb + R * 0.25));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const t = (y - cy) / Hb; if (t < 0) continue;
    const w = halfW(Math.min(t, 1)); const u = (x - cx) / w; if (Math.abs(u) > 1.08) continue;
    // scalloped rim
    const ang = Math.asin(clamp(u, -1, 1));
    const lap = 0.5 + 0.5 * Math.cos(ang * nLap + J.ph);
    const rim = rimY(u) + R * 0.045 * lap;
    const below = y - rim; if (below > R * 0.2) continue;
    // past the scalloped edge only the thin velum membrane remains, fading out
    const velum = below <= -1.5 * S ? 1 : lerp(1, 0.55 * Math.exp(-Math.max(0, below) / (R * 0.045)), sstep(-1.5 * S, 1.5 * S, below));
    const edgeA = sstep(1.04, 0.97, Math.abs(u)) * velum * sstep(-0.01, 0.02, t);
    if (edgeA <= 0) continue;
    // view-dependent thickness: glow at silhouette and near the rim, thin & clear in the middle
    const sil = Math.pow(Math.abs(u), 5) * 0.9 + Math.pow(1 - Math.min(1, t), 6) * 0.35;
    const rimGlow = Math.exp(-(((y - rim) / (R * (y > rim ? 0.09 : 0.05))) ** 2)) * 0.9;
    // radial canals following the bell surface
    const canalPh = (ang / Math.PI) * nLap + J.ph;
    const canal = Math.exp(-((((canalPh % 1) + 1) % 1 - 0.5) ** 2) / 0.006) * sstep(0.15, 0.6, t) * 0.2 * (0.6 + 0.6 * vnoise(canalPh * 3.1, t * 6));
    // stomach / gonad mass: a soft, textured glow in the middle of the bell
    const gd = Math.hypot((x - cx) / (R * 0.42), (y - cy - Hb * 0.58) / (R * 0.2));
    const gon = Math.exp(-gd * gd * 1.6) * (0.25 + 0.35 * fbm(x / (14 * S) + 7, y / (14 * S)));
    const tex = 0.85 + 0.3 * fbm(x / (26 * S), y / (26 * S));
    const a = edgeA * clamp(0.16 + sil * 0.95 + rimGlow * 0.8 + canal + gon) * glow;
    const mixC = clamp(sil + rimGlow * 0.6);
    for (let c = 0; c < 3; c++) {
      let col = lerp(PAL.inner[c], PAL.bell[c], mixC) * tex;
      col = lerp(col, PAL.canal[c], clamp(canal * 2)); col = lerp(col, PAL.gonad[c] * 1.1, clamp(gon));
      L[c][y * W + x] += col * a;
    }
    // specular sheen on the upper left of the dome
    const sp = Math.exp(-(((u + 0.45) / 0.18) ** 2 + ((t - 0.22) / 0.13) ** 2)) * 0.5 * glow * edgeA;
    for (let c = 0; c < 3; c++) L[c][y * W + x] += 255 * sp;
  }
  // rim bulbs + tentacles hanging from the rim
  const nT = J.tentacles;
  for (let k = 0; k < nT; k++) {
    const u = -0.96 + 1.92 * (k + rr(-0.3, 0.3)) / (nT - 1);
    const bx = cx + u * halfW(1) * 0.98, by = rimY(u) + R * 0.02;
    splat(L, bx, by, 3.2 * S * J.sz, PAL.bulb, 0.9 * glow);
    const len = R * rr(2.2, 4.4) * J.len, pts = [], ph = rr(0, 6.28), amp = R * rr(0.05, 0.14);
    for (let s = 0; s <= 1.0001; s += 0.004) {
      const drift = Math.sin(s * rr(5.5, 6.5) + ph) * amp * s + J.drift * s * s * R;
      pts.push([bx + u * R * 0.25 * s + drift + (fbm(s * 4 + k, ph) - 0.5) * R * 0.18 * s, by + len * s]);
    }
    stroke(L, pts, () => rr(0.7, 1.4) * S * J.sz, () => PAL.tent, t => 0.45 * glow * Math.pow(1 - t, 1.6) * (0.6 + 0.4 * Math.sin(t * 90 + k)));
  }
  // oral arms: frilled ribbons made of many offset strands
  for (let a = 0; a < 4; a++) {
    const off = (a - 1.5) * R * 0.16, len = R * rr(2.4, 3.2) * J.len, ph = rr(0, 6.28);
    for (let f = 0; f < 22; f++) {
      const side = (f / 21 - 0.5), pts = [];
      for (let s = 0; s <= 1.0001; s += 0.003) {
        const width = R * (0.1 + 0.12 * Math.sin(s * Math.PI) * (1 - s * 0.4));
        const frill = Math.sin(s * 70 + f * 0.9 + ph) * R * 0.025 * (0.4 + s);
        const sway = Math.sin(s * 3.2 + ph) * R * 0.22 * s + J.drift * s * s * R * 0.7;
        pts.push([cx + off * (1 - 0.3 * s) + sway + side * width + frill * side * 2, cy + Hb * 0.7 + len * s + frill * 0.3]);
      }
      const cA = f % 3 === 0 ? PAL.arm : PAL.armDeep;
      stroke(L, pts, () => 1.6 * S * J.sz, t => cA, t => 0.16 * glow * sstep(0, 0.08, t) * Math.pow(1 - t, 1.2));
    }
  }
}

// ---------- background water
const O = layer();
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const t = y / H, i = y * W + x;
  const n = fbm(x / (300 * S), y / (300 * S));
  const top = Math.pow(1 - t, 2.2);
  const bot = sstep(0.55, 1, t); O[0][i] = (2 + 10 * top + 4 * n) * (1 - 0.6 * bot); O[1][i] = (7 + 66 * top + 10 * n) * (1 - 0.6 * bot); O[2][i] = (16 + 112 * top + 14 * n) * (1 - 0.6 * bot);
}
// god-rays from the surface
{
  const R = layer(), sx = W * 0.62, sy = -H * 0.18;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const a = Math.atan2(x - sx, y - sy), d = Math.hypot(x - sx, y - sy) / H;
    const ray = Math.pow(fbm(a * 14 + 3, 1.7), 3) * 2.2 * Math.exp(-d * 2.4) * sstep(0.0, 0.25, d) * (1 - sstep(0.45, 0.9, y / H));
    const i = y * W + x; R[0][i] = 30 * ray; R[1][i] = 120 * ray; R[2][i] = 150 * ray;
  }
  for (let c = 0; c < 3; c++) { const b = boxBlur(R[c], Math.round(6 * S)); for (let i = 0; i < N; i++) O[c][i] += b[i]; }
}
// far marine snow + far jellyfish (strong blur)
{
  const F = layer();
  for (let k = 0; k < 900; k++) splat(F, rr(0, W), rr(0, H), rr(1.5, 4) * S, [150, 200, 220], rr(0.08, 0.35));
  jelly(F, { cx: W * 0.2, cy: H * 0.62, R: 150 * S, tilt: 1, glow: 0.45, ph: 1.3, tentacles: 14, sz: 0.8, len: 0.9, drift: -0.15 });
  jelly(F, { cx: W * 0.86, cy: H * 0.33, R: 70 * S, tilt: 1, glow: 0.35, ph: 2.1, tentacles: 10, sz: 0.6, len: 0.8, drift: 0.1 });
  for (let c = 0; c < 3; c++) { const b = boxBlur(F[c], Math.round(9 * S)); for (let i = 0; i < N; i++) O[c][i] += b[i]; }
}
// hero jellyfish (sharp)
{
  const J = layer();
  jelly(J, { cx: W * 0.53, cy: H * 0.34, R: 400 * S, tilt: 1, glow: 1.25, ph: 0.4, tentacles: 34, sz: 1.25, len: 0.68, drift: 0.12 });
  // darken water behind the bell slightly so it reads as a body, then add the glow
  for (let i = 0; i < N; i++) { const l = (J[0][i] + J[1][i] + J[2][i]) / 765; const k = 1 - clamp(l * 0.5, 0, 0.35); for (let c = 0; c < 3; c++) O[c][i] = O[c][i] * k + J[c][i]; }
}
// near marine snow (large soft flecks)
{
  const F = layer();
  for (let k = 0; k < 70; k++) splat(F, rr(0, W), rr(0.2, 0.95) * H, rr(5, 12) * S, [170, 215, 235], rr(0.1, 0.3));
  for (let c = 0; c < 3; c++) { const b = boxBlur(F[c], Math.round(5 * S)); for (let i = 0; i < N; i++) O[c][i] += b[i]; }
}
// bloom
const B = O.map(ch => { const t = new Float32Array(N); for (let i = 0; i < N; i++) t[i] = Math.max(0, ch[i] - 150); return boxBlur(t, Math.round(30 * S)); });
for (let c = 0; c < 3; c++) for (let i = 0; i < N; i++) O[c][i] += B[c][i] * 0.8;

const img = Buffer.alloc(N * 3);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x, vx = x / W - 0.5, vy = y / H - 0.42, vig = 1 - 0.55 * (vx * vx * 1.2 + vy * vy);
  for (let c = 0; c < 3; c++) {
    let v = O[c][i] / 255 * vig;
    v = v / (1 + v * 0.35) * 1.35;
    img[i * 3 + c] = clamp(Math.round(clamp(v) * 255 + (rnd() + rnd() - 1) * 2.4), 0, 255);
  }
}
await sharp(img, { raw: { width: W, height: H, channels: 3 } }).png().toFile(out);
console.log('wrote', out, W, H);
