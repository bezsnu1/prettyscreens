#!/usr/bin/env node
// Code-rendered 4K wallpaper: pink and peach "cotton candy" clouds at sunset over a calm sea.
// Technique: cloud density is domain-warped fBm shaped into a band of cumulus; each pixel is lit by marching
// a few steps towards the low sun (Beer-Lambert self-shadowing), with forward-scatter silver lining near the
// sun and cool lavender ambient in the shade. The sea mirrors the sky through a wave normal field (anisotropic
// noise, compressed with distance), with Fresnel darkening and a sun glitter path of sparkles. Bloom + grain.
// Usage: node scripts/render-cotton-candy-sunset-sea.mjs <out.png> [scale]
import sharp from 'sharp';

const S = Number(process.argv[3] || 1);
const W = Math.round(3840 * S), H = Math.round(2160 * S), N = W * H;
const out = process.argv[2] || 'sunset-sea.png';
let seed = 2718;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (a, b, c = 0) => { let h = (a * 374761393 + b * 668265263 + c * 2246822519) >>> 0; h = ((h ^ (h >>> 13)) * 1274126177) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vnoise = (x, y, c = 0) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi; const s = (t) => t * t * (3 - 2 * t); const a = hash(xi, yi, c), b = hash(xi + 1, yi, c), d = hash(xi, yi + 1, c), e = hash(xi + 1, yi + 1, c); return lerp(lerp(a, b, s(fx)), lerp(d, e, s(fx)), s(fy)); };
const billow = (x, y, o = 7, c = 0) => { let v = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { v += a * (1 - Math.abs(2 * vnoise(x * f, y * f, c + i * 5) - 1)); f *= 2.05; a *= 0.5; } return v; };
const fbm = (x, y, o = 6, c = 0) => { let v = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { v += a * vnoise(x * f, y * f, c + i * 7); f *= 2.02; a *= 0.5; } return v; };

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

const HOR = 0.64;                     // horizon height (fraction of H)
const SUNX = 0.70, SUNY = HOR - 0.035; // low sun, right thirds
const AR = W / H;

// sky colour by height (0 top .. HOR horizon) and distance from the sun
function sky(u, v) {
  const t = clamp(v / HOR);
  const top = [38, 44, 112], mid = [176, 108, 168], low = [255, 150, 136], hz = [255, 196, 140];
  let c;
  if (t < 0.45) c = top.map((x, k) => lerp(x, mid[k], sstep(0, 0.45, t)));
  else if (t < 0.8) c = mid.map((x, k) => lerp(x, low[k], sstep(0.45, 0.8, t)));
  else c = low.map((x, k) => lerp(x, hz[k], sstep(0.8, 1, t)));
  const d = Math.hypot((u - SUNX) * AR, (v - SUNY) * 1.6);
  const glow = Math.exp(-d * 5.5) * 0.75 + Math.exp(-d * 1.6) * 0.2 + sstep(0.03, 0.022, d) * 1.2;
  return [c[0] + 255 * glow, c[1] + 190 * glow, c[2] + 120 * glow];
}
// cloud density: a band of cumulus, thicker on the right, sparse wisps on the left (calm icon zone)
function dens(u, v) {
  const x = u * AR * 1.9, y = v * 4.2;
  const wx = fbm(x * 0.6, y * 0.6, 4, 11) - 0.5, wy = fbm(x * 0.6 + 5.2, y * 0.6 + 1.3, 4, 23) - 0.5;
  const n = 0.55 * fbm(x + wx * 1.6, y * 1.35 + wy * 1.2, 4, 3) + 0.45 * billow(x * 1.7 + wx, y * 2.2 + wy, 10, 9) * 0.92 - 0.08 - 0.09 * (fbm(x * 16 + wx * 3, y * 20, 5, 77) - 0.5) * (fbm(x * 6, y * 8, 3, 61) - 0.5);
  const band = Math.exp(-(((v - 0.34) / 0.17) ** 2)) * 0.75 + Math.exp(-(((v - 0.53) / 0.05) ** 2)) * 0.45;
  const side = lerp(0.55, 1.0, sstep(0.08, 0.6, u));
  const base = band * side;
  return clamp((n - (0.755 - base * 0.42)) * 7) * sstep(HOR - 0.005, HOR - 0.04, v);
}

const R = new Float32Array(N), G = new Float32Array(N), B = new Float32Array(N);
const skyRow = (y) => y / H;
// ---- sky + clouds
for (let y = 0; y < Math.ceil(HOR * H); y++) {
  const v = skyRow(y);
  for (let x = 0; x < W; x++) {
    const u = x / W, i = y * W + x;
    let [r, g, b] = sky(u, v);
    const d = dens(u, v);
    if (d > 0.002) {
      // march towards the sun for self-shadowing
      const dx = SUNX - u, dy = SUNY - v, L = Math.hypot(dx * AR, dy) || 1;
      let od = 0;
      for (let s = 1; s <= 5; s++) od += dens(u + (dx / L) * 0.012 * s / AR * 1.0, v + (dy / L) * 0.012 * s);
      const trans = Math.exp(-od * 0.55);
      const dist = Math.hypot((u - SUNX) * AR, (v - SUNY));
      const fwd = Math.exp(-dist * 2.2);                  // forward scattering near the sun
      const silver = Math.exp(-d * 6) * fwd * 1.6;         // bright thin edges
      const hgt = sstep(0.1, HOR, v);                      // lower clouds catch warmer light
      const lit = [255, lerp(176, 182, hgt), lerp(206, 132, hgt)];   // pink to peach
      const shade = [lerp(118, 178, hgt), lerp(86, 104, hgt), lerp(160, 158, hgt)]; // lavender shade
      const k = 0.25 + 0.75 * trans * (0.8 + fwd * 0.8);
      const cr = shade[0] + (lit[0] - shade[0]) * k + 255 * silver, cg = shade[1] + (lit[1] - shade[1]) * k + 214 * silver, cb = shade[2] + (lit[2] - shade[2]) * k + 170 * silver;
      const a = clamp(d * 2.4);
      r = lerp(r, cr, a); g = lerp(g, cg, a); b = lerp(b, cb, a);
    }
    R[i] = r; G[i] = g; B[i] = b;
  }
}
// ---- sea: reflect the rendered sky through a wave normal field
const hy = Math.ceil(HOR * H);
for (let y = hy; y < H; y++) {
  const depth = (y - hy) / (H - hy); // 0 at horizon .. 1 at bottom
  const persp = 0.02 + depth;        // wave scale grows towards the viewer
  for (let x = 0; x < W; x++) {
    const i = y * W + x, u = x / W;
    const wx = u * AR * 26 / persp, wy = depth * 260 / Math.sqrt(persp);
    const n1 = fbm(wx * 0.5, wy, 4, 41) - 0.5, n2 = fbm(wx * 0.5 + 0.7, wy + 0.9, 4, 41) - 0.5;
    const slope = (n2 - n1) * 2.2;
    // mirrored sky row, perturbed by the wave slope
    const my = clamp(Math.round(hy - (y - hy) * 0.9 - slope * 140 * persp * S), 0, hy - 1);
    const mx = clamp(Math.round(x + (n1) * 40 * S * persp), 0, W - 1);
    const j = my * W + mx;
    const fres = lerp(0.62, 0.22, sstep(0, 1, depth));
    const deep = [18, 16, 50];
    let r = lerp(deep[0], R[j], fres), g = lerp(deep[1], G[j], fres), b = lerp(deep[2], B[j], fres);
    // sun glitter path: sparkles where a facet tilts the sun towards us
    const col = Math.exp(-((((u - SUNX) * AR) / (0.05 + depth * 0.32)) ** 2));
    const spark = sstep(0.16, 0.34, slope) * col * (1.0 - depth * 0.5) * 0.85;
    const sheen = col * Math.exp(-depth * 6) * 0.22;
    const ripple = 1 + slope * 0.7 * (0.15 + depth); r *= ripple; g *= ripple; b *= ripple;
    r += 255 * (spark + sheen); g += 200 * (spark + sheen); b += 140 * (spark + sheen);
    R[i] = r; G[i] = g; B[i] = b;
  }
}
// ---- bloom
const blo = [R, G, B].map((ch) => { const t = new Float32Array(N); for (let i = 0; i < N; i++) t[i] = Math.max(0, ch[i] - 225); return boxBlur(t, Math.round(30 * S)); });
const img = Buffer.alloc(N * 3);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x, vx = x / W - 0.6, vy = y / H - 0.55, vig = 1 - 0.32 * (vx * vx + vy * vy * 1.4);
  const ch = [R[i] + blo[0][i] * 0.8, G[i] + blo[1][i] * 0.8, B[i] + blo[2][i] * 0.8];
  for (let c = 0; c < 3; c++) {
    let v = (ch[c] / 255) * vig;
    v = v / (1 + v * 0.28) * 1.2;
    img[i * 3 + c] = clamp(Math.round(clamp(v) * 255 + (rnd() + rnd() - 1) * 2.2), 0, 255);
  }
}
await sharp(img, { raw: { width: W, height: H, channels: 3 } }).png().toFile(out);
console.log('wrote', out, W, H);
