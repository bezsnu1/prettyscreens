#!/usr/bin/env node
// Code-rendered 4K wallpaper: macro of a peacock tail feather (the "eye") on a dark background.
// Technique: per-pixel feather field in a curved rachis frame â€” barbs are angled filament lines
// (phase = along - slope*|across|), each barb with its own length, sway and barbule sparkle; the eye is
// coloured by a wobbly elliptical radius (navy heart, turquoise, bronze, gold-green bands) with a
// thin-film iridescent hue shift and per-barb specular glints. Two more feathers at other depths get
// depth-of-field blur; soft bokeh and a bloom pass finish the light.
// Usage: node scripts/render-peacock-feather-macro.mjs <out.png> [scale]
import sharp from 'sharp';

const S = Number(process.argv[3] || 1);
const W = Math.round(3840 * S), H = Math.round(2160 * S), N = W * H;
const out = process.argv[2] || 'peacock.png';
let seed = 51517;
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

// eye colour bands by elliptical radius (0 centre .. 1 eye edge), then the green-gold vane
const BANDS = [
  [0.0, [10, 24, 92]], [0.26, [18, 40, 128]], [0.33, [6, 14, 52]],
  [0.37, [0, 140, 170]], [0.5, [10, 180, 175]], [0.56, [128, 100, 44]],
  [0.68, [168, 128, 58]], [0.74, [110, 150, 50]], [0.86, [60, 140, 60]], [0.93, [146, 120, 40]], [1.0, [70, 120, 50]],
];
function band(r) {
  if (r >= 1) return BANDS[BANDS.length - 1][1];
  let k = 0; while (k < BANDS.length - 2 && r > BANDS[k + 1][0]) k++;
  const [r0, c0] = BANDS[k], [r1, c1] = BANDS[k + 1];
  const t = sstep(0, 1, (r - r0) / (r1 - r0));
  return c0.map((v, i) => lerp(v, c1[i], t));
}

// feather: rachis along local +a axis from base (a=0) to tip (a=len), gentle bend
function feather(L, F) {
  const { bx, by, rot, len, vane, eyeA, eyeRa, eyeRb, bend, light } = F;
  const ca = Math.cos(rot), sa = Math.sin(rot), sp = 11 * S * F.sz;
  const ext = len + vane * 1.6;
  const xs = [bx, bx + ca * ext].map(Math.round), ys = [by, by + sa * ext].map(Math.round);
  const x0 = 0, x1 = W - 1;
  const y0 = 0, y1 = H - 1;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const dx = x - bx, dy = y - by;
    const a = dx * ca + dy * sa; let b = -dx * sa + dy * ca;
    if (a < -vane * 0.2 || a > len + vane) continue;
    b -= bend * (a / len) ** 2 * len;
    const ab = Math.abs(b);
    // vane half-width: narrow at the base, widest around the eye, round tip
    const tA = a / len;
    const half = vane * (0.35 + 0.65 * sstep(0.0, 0.62, tA)) * Math.sqrt(Math.max(0, 1 - ((a - eyeA) / (len - eyeA)) ** 2 * (a > eyeA ? 1 : 0)));
    // barbs: angled lines, each one an individual filament with its own length and sway
    const slope = 0.55 + 0.25 * sstep(eyeA - eyeRa * 1.5, eyeA + eyeRa, a);
    // barbs curve toward the tip and wander a little, so no two run exactly parallel
    const warp = 26 * S * (fbm(a / (300 * S) + F.salt, ab / (200 * S)) - 0.5) + 0.22 * ab * ab / vane;
    const ph = (a - slope * ab - warp) / sp + (b < 0 ? 0.5 : 0);
    const id = Math.floor(ph), f = ph - id, side = b < 0 ? 1 : 0;
    const bl = 0.78 + 0.34 * hash(id, side, F.salt); // barb length factor
    const reach = ab / (half * bl + 1e-6);
    if (reach > 1.05) continue;
    const sway = 0.12 * Math.sin(ab / (90 * S) + hash(id, side, 9) * 6) * sstep(0.4, 1, reach);
    const ff = f + sway - 0.5;
    const wid = (0.08 + 0.07 * hash(id, side, 2)) + 0.2 * sstep(0.4, 1, 1 - Math.abs((a - eyeA) / (eyeRa * 1.6)));
    const line = Math.exp(-(ff * ff) / (wid * wid));
    // eye: dense, overlapping barbs; outside: loose filaments with gaps
    const er = Math.hypot((a - eyeA) / eyeRa, b / eyeRb) * (1 + 0.05 * (fbm(a / (40 * S), b / (40 * S)) - 0.5));
    const heart = Math.hypot((a - eyeA + eyeRa * 0.08) / (eyeRa * 0.95), b / (eyeRb * (1 - 0.18 * sstep(-0.2, 0.5, -(a - eyeA) / eyeRa))));
    const inEye = 1 - sstep(0.92, 1.08, er);
    const dens = lerp(0.2, 0.95, inEye);
    const cover = lerp(line * (0.35 + 0.65 * hash(id, side, 4)), 1, dens) * sstep(1.05, 0.9, reach) * (0.75 + 0.25 * vnoise(ab / (6 * S), id * 0.37));
    if (cover <= 0.002) continue;
    // colour: eye bands inside, green-gold vane outside with bronze tips
    // the dark heart is pinched toward the base (kidney shape): blend er with a notched radius near the centre
    const r = inEye > 0.01 ? lerp(heart * 0.92, er, sstep(0.3, 0.45, er)) : 1;
    let col = band(r);
    if (inEye < 1) {
      const t1 = sstep(0.5, 1, reach), t2 = 0.4 * vnoise(a / (200 * S), 3);
      const vc = [96, 176, 70].map((v, k) => lerp(lerp(v, [186, 156, 56][k], t1), [50, 140, 110][k], t2));
      col = col.map((v, i) => lerp(vc[i], v, inEye));
    }
    // thin-film iridescence: hue drifts with barb angle and position, plus sparkling barbules
    const film = Math.sin(ph * 0.9 + ab / (55 * S) + a / (140 * S));
    const irid = [0.95 + 0.08 * film, 0.97 + 0.1 * Math.sin(film * 2 + 1), 0.97 + 0.12 * Math.sin(film * 2 + 2.4)];
    const spark = sstep(0.3, 0.4, er) * Math.pow(hash(Math.floor(ab / (3 * S)), id, F.salt + 5), 18) * 1.6 * line;
    const spec = Math.pow(clamp(0.5 + 0.5 * Math.cos(ph * 0.35 + a / (260 * S) + 1.3)), 12) * 0.55 * (0.4 + line) * sstep(0.28, 0.42, er);
    const shade = (0.6 + 0.4 * line) * light;
    const i = y * W + x;
    for (let c = 0; c < 3; c++) {
      const v = col[c] * irid[c] * shade + 255 * (spark + spec) * (c === 2 ? 0.85 : 1) * light;
      L[c][i] = L[c][i] * (1 - cover) + v * cover;
    }
    L[3][i] = Math.max(L[3][i], cover);
  }
  // rachis: glossy tapered shaft
  for (let s = 0; s < 1; s += 0.4 / len) {
    const a = s * len, b = bend * s * s * len, x = bx + a * ca - b * sa, y = by + a * sa + b * ca;
    const w = (5.5 - 4 * s) * S * F.sz;
    if (s * len > eyeA - eyeRa * 0.3) break;
    const R = Math.ceil(w + 2);
    for (let yy = Math.max(0, Math.floor(y - R)); yy <= Math.min(H - 1, y + R); yy++) for (let xx = Math.max(0, Math.floor(x - R)); xx <= Math.min(W - 1, x + R); xx++) {
      const d = Math.hypot(xx - x, yy - y) / w; if (d > 1.2) continue;
      const al = sstep(1.2, 0.9, d), sh = 0.55 + 0.6 * Math.exp(-((((xx - x) * -sa + (yy - y) * ca) / w + 0.35) ** 2) * 6);
      const i = yy * W + xx, col = [190, 170, 120];
      for (let c = 0; c < 3; c++) L[c][i] = L[c][i] * (1 - al) + col[c] * sh * light * al;
      L[3][i] = Math.max(L[3][i], al);
    }
  }
}

// ---- background: near-black teal with soft gold/green bokeh
const O = [new Float32Array(N), new Float32Array(N), new Float32Array(N)];
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x, n = fbm(x / (500 * S), y / (500 * S)), g = Math.exp(-(((x / W - 0.7) ** 2) / 0.12 + ((y / H - 0.45) ** 2) / 0.2));
  O[0][i] = 2 + 5 * n + 6 * g; O[1][i] = 5 + 9 * n + 18 * g; O[2][i] = 6 + 8 * n + 15 * g;
}
{
  const Bk = [new Float32Array(N), new Float32Array(N), new Float32Array(N)];
  for (let k = 0; k < 40; k++) {
    const x = rr(0.35, 1) * W, y = rr(0, 1) * H, r = rr(18, 60) * S, c = rnd() < 0.5 ? [200, 160, 60] : [60, 170, 130], a = rr(0.08, 0.22);
    for (let yy = Math.max(0, Math.floor(y - r - 2)); yy <= Math.min(H - 1, y + r + 2); yy++) for (let xx = Math.max(0, Math.floor(x - r - 2)); xx <= Math.min(W - 1, x + r + 2); xx++) {
      const q = Math.hypot(xx - x, yy - y) / r; if (q > 1.05) continue;
      const w = sstep(1.02, 0.95, q) * (0.75 + 0.35 * q * q) * a, i = yy * W + xx;
      for (let ch = 0; ch < 3; ch++) Bk[ch][i] += c[ch] * w;
    }
  }
  for (let c = 0; c < 3; c++) { const b = boxBlur(Bk[c], Math.round(3 * S)); for (let i = 0; i < N; i++) O[c][i] += b[i]; }
}
function addFeather(F, blur) {
  const L = [new Float32Array(N), new Float32Array(N), new Float32Array(N), new Float32Array(N)];
  feather(L, F);
  const br = Math.round(blur * S);
  const P = [0, 1, 2].map(c => { const t = new Float32Array(N); for (let i = 0; i < N; i++) t[i] = L[c][i] * L[3][i]; return boxBlur(t, br); });
  const A = boxBlur(L[3], br);
  for (let i = 0; i < N; i++) { const a = A[i]; if (a <= 0) continue; for (let c = 0; c < 3; c++) O[c][i] = O[c][i] * (1 - a) + P[c][i]; }
}
// back feathers (blurred), then the sharp hero
addFeather({ bx: 3900 * S, by: 2300 * S, rot: -2.2, len: 1500 * S, vane: 330 * S, eyeA: 1270 * S, eyeRa: 230 * S, eyeRb: 190 * S, bend: 0.06, light: 0.75, sz: 1.1, salt: 7 }, 16);
addFeather({ bx: 2050 * S, by: 2400 * S, rot: -1.25, len: 1700 * S, vane: 300 * S, eyeA: 1480 * S, eyeRa: 220 * S, eyeRb: 180 * S, bend: -0.08, light: 0.7, sz: 1.0, salt: 3 }, 10);
addFeather({ bx: 3350 * S, by: 2350 * S, rot: -1.95, len: 2150 * S, vane: 560 * S, eyeA: 1700 * S, eyeRa: 420 * S, eyeRb: 340 * S, bend: 0.1, light: 1.45, sz: 1.25, salt: 1 }, 0);

// bloom
const Bl = O.map(ch => { const t = new Float32Array(N); for (let i = 0; i < N; i++) t[i] = Math.max(0, ch[i] - 215); return boxBlur(t, Math.round(22 * S)); });
for (let c = 0; c < 3; c++) for (let i = 0; i < N; i++) O[c][i] += Bl[c][i] * 0.8;

const img = Buffer.alloc(N * 3);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x, vx = x / W - 0.62, vy = y / H - 0.45, vig = 1 - 0.45 * (vx * vx + vy * vy * 1.4);
  for (let c = 0; c < 3; c++) {
    let v = O[c][i] / 255 * vig;
    v = v / (1 + v * 0.3) * 1.3;
    img[i * 3 + c] = clamp(Math.round(clamp(v) * 255 + (rnd() + rnd() - 1) * 2.4), 0, 255);
  }
}
await sharp(img, { raw: { width: W, height: H, channels: 3 } }).png().toFile(out);
console.log('wrote', out, W, H);
