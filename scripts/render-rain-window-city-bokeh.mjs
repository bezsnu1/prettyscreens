#!/usr/bin/env node
// Code-rendered 4K wallpaper: rain on a fogged window at night, city lights out of focus behind it.
// Technique: the out-of-focus city is drawn as energy-conserving bokeh discs (bright rims, onion rings);
// the glass is fogged with condensation (extra blur + milky lift) except where running drops have wiped
// trails; every drop is a small lens: its interior shows an inverted, wide-angle, sharp view of the
// city lights (refraction through a spherical cap), with a dark Fresnel rim, a specular highlight and a
// bright focused crescent at the bottom. Float buffers + separable box blurs, film grain at the end.
// Usage: node scripts/render-rain-window-city-bokeh.mjs <out.png> [scale]
import sharp from 'sharp';

const S = Number(process.argv[3] || 1);
const W = Math.round(3840 * S), H = Math.round(2160 * S);
const out = process.argv[2] || 'rain.png';
let seed = 7741;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const rr = (a, b) => a + (b - a) * rnd();
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) >>> 0; h = ((h ^ (h >>> 13)) * 1274126177) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vnoise = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi; const s = t => t * t * (3 - 2 * t); const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1); return lerp(lerp(a, b, s(fx)), lerp(c, d, s(fx)), s(fy)); };
const fbm = (x, y) => vnoise(x, y) * 0.55 + vnoise(x * 2.1 + 5, y * 2.1 + 3) * 0.3 + vnoise(x * 4.3 + 9, y * 4.3 + 1) * 0.15;

const N = W * H;
const rgb = () => [new Float32Array(N), new Float32Array(N), new Float32Array(N)];

// separable box blur, 3 passes ~ gaussian
function boxBlur(src, r) {
  if (r < 1) return src;
  const tmp = new Float32Array(N), dst = new Float32Array(src);
  const pass = (a, b, horiz) => {
    const len = horiz ? W : H, lines = horiz ? H : W, step = horiz ? 1 : W, ls = horiz ? W : 1, inv = 1 / (2 * r + 1);
    for (let l = 0; l < lines; l++) {
      const base = l * ls; let acc = 0;
      for (let k = -r; k <= r; k++) acc += a[base + clamp(k, 0, len - 1) * step];
      for (let i = 0; i < len; i++) {
        b[base + i * step] = acc * inv;
        acc += a[base + Math.min(len - 1, i + r + 1) * step] - a[base + Math.max(0, i - r) * step];
      }
    }
  };
  for (let p = 0; p < 3; p++) { pass(dst, tmp, true); pass(tmp, dst, false); }
  return dst;
}

// ---- city lights (positions shared by the defocused view and the sharp "through a drop" view)
const PAL = [
  [[255, 168, 72], 5], [[255, 214, 160], 3], [[255, 96, 64], 2], [[255, 60, 70], 1],
  [[90, 200, 230], 1.4], [[120, 255, 200], 0.5], [[200, 150, 255], 0.5],
];
const palTot = PAL.reduce((a, p) => a + p[1], 0);
const pickCol = () => { let t = rnd() * palTot; for (const [c, w] of PAL) { if ((t -= w) <= 0) return c; } return PAL[0][0]; };
const lights = [];
for (let i = 0; i < 340; i++) {
  // street band + tower windows, weighted to the right two thirds (left third stays calm for icons)
  const street = rnd() < 0.62;
  const x = W * (0.24 + 0.86 * Math.pow(rnd(), 0.8)) - 0.06 * W;
  const y = street ? H * (0.58 + rr(-0.1, 0.16)) : H * rr(0.08, 0.6);
  const leftFade = sstep(0.12 * W, 0.42 * W, x);
  if (rnd() > 0.25 + 0.75 * leftFade) continue;
  lights.push({ x, y, r: rr(28, 125) * S * (street ? 1 : 0.8), c: pickCol(), k: rr(0.12, 0.42) * (street ? 0.85 : 0.6) });
}
// a few headlights/streetlamps big and bright in the foreground blur
for (let i = 0; i < 9; i++) lights.push({ x: W * rr(0.5, 1.02), y: H * rr(0.62, 0.95), r: rr(150, 230) * S, c: pickCol(), k: rr(0.14, 0.24) });

function bg(x, y) { // deep night air: navy above, warm sodium haze over the street
  const t = y / H;
  const sky = [lerp(6, 14, t), lerp(10, 18, t), lerp(26, 36, t)];
  const haze = Math.exp(-(((t - 0.62) / 0.18) ** 2)) * sstep(0.15, 0.8, x / W);
  return [sky[0] + 34 * haze, sky[1] + 20 * haze, sky[2] + 14 * haze];
}

// defocused view D (what you see through clear glass)
const D = rgb();
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const b = bg(x, y), i = y * W + x; D[0][i] = b[0]; D[1][i] = b[1]; D[2][i] = b[2]; }
for (const L of lights) {
  const x0 = Math.max(0, Math.floor(L.x - L.r - 2)), x1 = Math.min(W - 1, Math.ceil(L.x + L.r + 2));
  const y0 = Math.max(0, Math.floor(L.y - L.r - 2)), y1 = Math.min(H - 1, Math.ceil(L.y + L.r + 2));
  const ring = rr(0.25, 0.5);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const d = Math.hypot(x - L.x, y - L.y) / L.r;
    if (d > 1.02) continue;
    const a = clamp((1 - d) * L.r / 1.4);
    // flat disc, brighter rim, faint onion rings, slightly dimmer centre (aspheric lens look)
    const prof = 0.82 + ring * sstep(0.72, 0.98, d) + 0.05 * Math.sin(d * 26) - 0.08 * (1 - d);
    const e = a * prof * L.k, i = y * W + x;
    D[0][i] += L.c[0] * e; D[1][i] += L.c[1] * e; D[2][i] += L.c[2] * e;
  }
}
// soft glow so discs sit in light, not on black
const glowR = Math.round(40 * S);
const G = D.map(ch => boxBlur(ch, glowR));
for (let c = 0; c < 3; c++) for (let i = 0; i < N; i++) D[c][i] += G[c][i] * 0.55;

// fogged-glass view F: heavier blur + milky lift
const F = D.map(ch => boxBlur(ch, Math.round(16 * S)));
for (let c = 0; c < 3; c++) for (let i = 0; i < N; i++) F[c][i] = F[c][i] * 0.78 + [20, 24, 32][c];

// sharp view P seen inside drops: same lights as small points
const P = rgb();
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const b = bg(x, y), i = y * W + x; P[0][i] = b[0] * 1.2; P[1][i] = b[1] * 1.2; P[2][i] = b[2] * 1.2; }
for (const L of lights) {
  const r = Math.max(2.2 * S, L.r * 0.12);
  for (let y = Math.max(0, Math.floor(L.y - r * 3)); y <= Math.min(H - 1, L.y + r * 3); y++)
    for (let x = Math.max(0, Math.floor(L.x - r * 3)); x <= Math.min(W - 1, L.x + r * 3); x++) {
      const d = Math.hypot(x - L.x, y - L.y) / r, e = (Math.exp(-d * d * 1.4) * 1.6 + Math.exp(-d * 0.9) * 0.25) * L.k * 2.2, i = y * W + x;
      P[0][i] += L.c[0] * e; P[1][i] += L.c[1] * e; P[2][i] += L.c[2] * e;
    }
}
const Pb = P.map(ch => boxBlur(ch, Math.max(1, Math.round(1.2 * S))));
const sampleP = (x, y, c) => {
  x = clamp(x, 0, W - 1.001); y = clamp(y, 0, H - 1.001);
  const ix = Math.floor(x), iy = Math.floor(y), tx = x - ix, ty = y - iy, i = iy * W + ix, a = Pb[c];
  return lerp(lerp(a[i], a[i + 1], tx), lerp(a[i + W], a[i + W + 1], tx), ty);
};

// ---- fog mask: patchy condensation, cleared by running trails and by drops
const fog = new Float32Array(N);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const n = fbm(x / (520 * S), y / (380 * S));
  fog[y * W + x] = clamp(0.35 + 0.75 * sstep(0.3, 0.75, n) + 0.25 * (y / H) - 0.15);
}
const drops = [];
const clearMask = new Float32Array(N);
// running trails: wandering vertical paths, wiped clear, beaded with small droplets, a big drop at the head
for (let t = 0; t < 13; t++) {
  let x = W * rr(0.08, 0.98), y = H * rr(-0.1, 0.25);
  const yEnd = H * rr(0.55, 1.05), wid = rr(14, 24) * S;
  let drift = 0;
  while (y < yEnd) {
    drift = clamp(drift * 0.96 + rr(-0.12, 0.12), -0.45, 0.45);
    x += drift * 1.2 * S; y += 2.4 * S;
    const w = wid * (0.75 + 0.35 * vnoise(y / (60 * S), t));
    for (let yy = Math.floor(y - 3 * S); yy <= y + 3 * S; yy++) for (let xx = Math.floor(x - w - 3); xx <= x + w + 3; xx++) {
      if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
      const v = 0.62 * (1 - sstep(w * 0.35, w + 5 * S, Math.abs(xx - x))); const i = yy * W + xx; if (v > clearMask[i]) clearMask[i] = v;
    }
    if (rnd() < 0.05) drops.push({ x: x + rr(-w, w) * 0.6, y, r: rr(1.6, 4.2) * S, trail: true });
  }
  drops.push({ x, y: yEnd, r: rr(16, 26) * S, elong: 1.25 });
}
// scattered drops: big few, medium more, micro mist many; fewer in the calm left third
const scatter = (n, r0, r1) => { for (let i = 0; i < n; i++) { const x = W * rnd(), y = H * rnd(); if (rnd() > 0.35 + 0.65 * sstep(0.05 * W, 0.4 * W, x)) continue; drops.push({ x, y, r: rr(r0, r1) * S, elong: rr(1.0, 1.12) }); } };
scatter(9000, 1.0, 2.6);
scatter(1700, 2.6, 7);
scatter(420, 7, 15);
scatter(70, 15, 34);
for (const d of drops) { // each drop clears the fog under and just around it
  const R = d.r * 1.6;
  for (let y = Math.max(0, Math.floor(d.y - R)); y <= Math.min(H - 1, d.y + R); y++) for (let x = Math.max(0, Math.floor(d.x - R)); x <= Math.min(W - 1, d.x + R); x++) {
    const v = 1 - sstep(d.r * 1.05, R, Math.hypot(x - d.x, y - d.y)); const i = y * W + x; if (v > clearMask[i]) clearMask[i] = v;
  }
}

// ---- compose glass
const O = rgb();
for (let i = 0; i < N; i++) {
  const f = fog[i] * (1 - clearMask[i]);
  for (let c = 0; c < 3; c++) O[c][i] = lerp(D[c][i], F[c][i], f);
}
// ---- drops as lenses (small first, big last on top)
drops.sort((a, b) => a.r - b.r);
for (const d of drops) {
  const el = d.elong || 1, ry = d.r * el, M = 5.5; // M = field of view magnifier of the inverted image
  const x0 = Math.max(0, Math.floor(d.x - d.r - 2)), x1 = Math.min(W - 1, Math.ceil(d.x + d.r + 2));
  const y0 = Math.max(0, Math.floor(d.y - ry - 2)), y1 = Math.min(H - 1, Math.ceil(d.y + ry + 2));
  // shadow ring on the glass just below the drop (fog thickening at the meniscus)
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const dx = (x - d.x) / d.r, dy = (y - d.y) / ry;
    // flatter top, rounder heavier bottom
    const dyy = dy < 0 ? dy * 1.08 : dy * 0.96;
    const q = Math.sqrt(dx * dx + dyy * dyy);
    if (q > 1 + 2 / d.r) continue;
    const a = clamp((1 - q) * d.r / 1.1 + 0.5);
    if (a <= 0) continue;
    const i = y * W + x;
    const sx = d.x - dx * d.r * M, sy = d.y - dy * ry * M * 0.8;
    const rim = sstep(0.72, 1.0, q);
    const spec = Math.exp(-(((dx + 0.34) ** 2 + (dy + 0.42) ** 2) / 0.018)) * 1.0 + Math.exp(-(((dx - 0.3) ** 2 + (dy - 0.55) ** 2) / 0.004)) * 0.25;
    const cres = Math.exp(-(((q - 0.8) / 0.11) ** 2)) * sstep(0.1, 0.75, dy);
    for (let c = 0; c < 3; c++) {
      const ox = d.x - dx * d.r * 2.2, oy = d.y - dy * ry * 1.8, oi = Math.round(clamp(oy, 0, H - 1)) * W + Math.round(clamp(ox, 0, W - 1));
      let v = (D[c][oi] * 1.05 + sampleP(sx, sy, c) * 0.55 + 6) * (1 - 0.7 * rim) + [8, 12, 20][c] * rim;
      v += cres * (sampleP(d.x, d.y + ry * 2.5, c) * 0.9 + 18);
      v += spec * 235 * clamp(d.r / (5 * S), 0.35, 1);
      O[c][i] = lerp(O[c][i], v, a);
    }
  }
}

// ---- tone map, vignette, grain
const img = Buffer.alloc(N * 3);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x;
  const vx = x / W - 0.58, vy = y / H - 0.5, vig = 1 - 0.38 * (vx * vx * 1.6 + vy * vy * 2.2);
  for (let c = 0; c < 3; c++) {
    let v = O[c][i] / 255 * vig * 1.12;
    v = v / (1 + v * 0.45) * 1.32; // soft highlight roll-off
    img[i * 3 + c] = clamp(Math.round(Math.pow(clamp(v), 0.97) * 255 + (rnd() + rnd() - 1) * 2.6), 0, 255);
  }
}
await sharp(img, { raw: { width: W, height: H, channels: 3 } }).png().toFile(out);
console.log('wrote', out, W, H, 'drops', drops.length);
