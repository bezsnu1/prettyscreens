#!/usr/bin/env node
// Code-rendered 4K wallpaper: macro of a honeycomb lit from behind by low sun, with a honey drip in front.
// Technique: a hexagonal cell lattice on a tilted plane (projective mapping, so cells grow towards the lower
// right). Each pixel is shaded by light transmitted through honey (per-channel Beer-Lambert absorption,
// thicker meniscus near the wax walls, rhombic cell floor, air bubbles), glowing translucent wax walls,
// domed wax caps and a few empty cells; a soft front light adds meniscus highlights. Depth of field from the
// plane depth (multi-level blur blend), then a refracting honey drip (cylindrical normal, background sampled
// through it, Fresnel rim, specular streak) is composited in focus, followed by bloom, tone map and grain.
// Usage: node scripts/render-backlit-honeycomb-drip.mjs <out.png> [scale]
import sharp from 'sharp';

const S = Number(process.argv[3] || 1);
const W = Math.round(3840 * S), H = Math.round(2160 * S), N = W * H;
const out = process.argv[2] || 'honeycomb.png';
let seed = 90210;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (a, b, c = 0) => { let h = (a * 374761393 + b * 668265263 + c * 2246822519) >>> 0; h = ((h ^ (h >>> 13)) * 1274126177) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vnoise = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi; const s = t => t * t * (3 - 2 * t); const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1); return lerp(lerp(a, b, s(fx)), lerp(c, d, s(fx)), s(fy)); };
const fbm = (x, y) => vnoise(x, y) * 0.5 + vnoise(x * 2.1, y * 2.1) * 0.3 + vnoise(x * 4.3, y * 4.3) * 0.2;
const SQ3 = Math.sqrt(3);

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

// ---- tilted plane: screen -> plane coords, w = depth factor (larger = closer)
const ROT = (-9 * Math.PI) / 180, cR = Math.cos(ROT), sR = Math.sin(ROT);
const CELL = 88; // inner radius in px (at w = 1, scale 1)
const plane = (x, y) => {
  const nx = (x - W * 0.5) / H, ny = (y - H * 0.5) / H;
  const w = 1 + 0.42 * nx + 0.22 * ny;
  const px = nx / w, py = ny / w;
  return [(px * cR - py * sR) * H / (CELL * S), (px * sR + py * cR) * H / (CELL * S), w];
};
// backlight: sun behind the comb, upper right; left third falls into shade (calm area for icons)
const back = (x, y) => {
  const dx = (x / H - 1.52), dy = (y / H - 0.2), d2 = dx * dx + dy * dy;
  const shade = 0.22 + 0.78 * sstep(0.05, 0.62, x / W);
  return (0.16 + 2.1 * Math.exp(-d2 / 0.16) + 0.55 * Math.exp(-d2 / 0.9)) * shade;
};
const HONEY = [0.2, 0.95, 2.9]; // absorption per unit thickness (r, g, b)
const LDIR = [-0.62, -0.78]; // front light direction (upper left) for meniscus highlights

const R = new Float32Array(N), G = new Float32Array(N), B = new Float32Array(N), Z = new Float32Array(N);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x;
  const [u, v, w] = plane(x, y);
  Z[i] = w;
  // pointy-top hex lattice with inner radius 1 -> circumradius 2/sqrt3
  const s = 2 / SQ3;
  const qf = (SQ3 / 3 * u - v / 3) / s, rf = (2 / 3 * v) / s;
  let q = Math.round(qf), r = Math.round(rf), c3 = Math.round(-qf - rf);
  const dq = Math.abs(q - qf), dr = Math.abs(r - rf), dc = Math.abs(c3 + qf + rf);
  if (dq > dr && dq > dc) q = -r - c3; else if (dr > dc) r = -q - c3;
  const cx = s * SQ3 * (q + r / 2), cy = s * 1.5 * r;
  const lx = u - cx, ly = v - cy;
  const t = Math.max(Math.abs(lx), Math.abs(0.5 * lx + 0.866 * ly), Math.abs(0.5 * lx - 0.866 * ly));
  const L = back(x, y) * (0.85 + 0.3 * vnoise(u * 0.35, v * 0.35));
  const kind = hash(q, r, 7), tone = hash(q, r, 11);
  const wallW = 0.075 + 0.02 * vnoise(u * 3, v * 3);
  let col;
  if (t > 1 - wallW) {
    // translucent wax wall glowing with the backlight, bright top edge from the front light
    const e = (t - (1 - wallW)) / wallW;
    const glow = L * (0.95 + 0.25 * fbm(u * 6, v * 6));
    const edge = Math.exp(-(((e - 0.55) / 0.3) ** 2));
    col = [255 * glow * 1.05 + 60 * edge, 196 * glow + 48 * edge, 96 * glow + 30 * edge];
  } else if (kind < 0.11) {
    // capped cell: domed wax cap, matte, light shining through unevenly
    const dome = Math.sqrt(clamp(1 - (t / (1 - wallW)) ** 2));
    const bump = fbm(u * 5 + q * 3, v * 5 + r * 3);
    const nl = clamp(0.55 + 0.45 * (-(lx * LDIR[0] + ly * LDIR[1]) * (1 - dome)));
    const tr = L * (0.62 + 0.3 * bump) * (0.75 + 0.25 * dome);
    col = [255 * tr + 60 * nl, 172 * tr + 44 * nl, 58 * tr + 18 * nl];
  } else {
    const empty = kind > 0.93, partial = kind > 0.83 && !empty;
    const base = empty ? 0.12 : (partial ? 0.55 : 1) * (0.85 + 0.5 * tone);
    const tn = t / (1 - wallW);
    // meniscus: honey climbs the walls -> thicker near the edge; rhombic floor ridges -> thinner lines
    const men = 1 + 1.4 * sstep(0.62, 1, tn) ** 2;
    const ang = Math.atan2(ly, lx);
    let ridge = 0;
    for (let k = 0; k < 3; k++) { const a = Math.PI / 2 + k * (2 * Math.PI / 3); const dl = Math.abs(Math.sin(ang - a)) * Math.hypot(lx, ly); if (Math.cos(ang - a) > 0) ridge = Math.max(ridge, Math.exp(-dl / 0.045)); }
    let th = base * men * (1 - 0.18 * ridge) * (0.92 + 0.16 * vnoise(u * 2.2, v * 2.2));
    // air bubbles trapped in the honey
    let bub = 0, bubRim = 0, bubSpec = 0;
    if (!empty) {
      const nb = Math.floor(hash(q, r, 3) * 3.2);
      for (let k = 0; k < nb; k++) {
        const ba = hash(q, r, 20 + k) * 6.283, bd = 0.15 + 0.45 * hash(q, r, 30 + k), br = 0.04 + 0.09 * hash(q, r, 40 + k);
        const bx = lx - Math.cos(ba) * bd, by = ly - Math.sin(ba) * bd, bq = Math.hypot(bx, by) / br;
        if (bq < 1.1) {
          bub = Math.max(bub, sstep(1, 0.7, bq));
          bubRim = Math.max(bubRim, Math.exp(-(((bq - 0.92) / 0.1) ** 2)));
          bubSpec = Math.max(bubSpec, Math.exp(-(((bx / br + 0.35) ** 2 + (by / br + 0.4) ** 2) / 0.03)));
        }
      }
    }
    th *= 1 - 0.75 * bub;
    const floorTint = empty ? [1, 0.86, 0.6] : [1, 1, 1];
    col = HONEY.map((a, c) => 255 * L * 1.15 * Math.exp(-a * th) * floorTint[c]);
    // darker refraction band just inside the wall, plus warm wall glow bleeding into the honey
    const band = Math.exp(-(((tn - 0.9) / 0.06) ** 2));
    col = col.map(c => c * (1 - 0.55 * band) * (1 - 0.6 * bubRim));
    // meniscus highlight on the side facing the front light
    const dirDot = clamp(-(lx * LDIR[0] + ly * LDIR[1]) / Math.max(1e-4, Math.hypot(lx, ly)));
    const hl = Math.exp(-(((tn - 0.84) / 0.045) ** 2)) * dirDot ** 6 * (empty ? 0.3 : 1);
    const lw = 150 + 80 * clamp(L);
    col = [col[0] + lw * hl + 230 * bubSpec, col[1] + lw * 0.95 * hl + 225 * bubSpec, col[2] + lw * 0.8 * hl + 210 * bubSpec];
  }
  R[i] = col[0]; G[i] = col[1]; B[i] = col[2];
}

// ---- depth of field: focus on the closer right-middle zone (where the drip is)
const FOCUS_W = 1 + 0.42 * 0.62 + 0.22 * 0.02;
const levels = [0, 3, 8, 18, 36, 64, 96].map(r => Math.round(r * S));
const blurred = levels.map(r => [R, G, B].map(ch => boxBlur(ch, r)));
const O = [new Float32Array(N), new Float32Array(N), new Float32Array(N)];
for (let i = 0; i < N; i++) {
  const coc = clamp(Math.abs(1 / Z[i] - 1 / FOCUS_W) * 11, 0, levels.length - 1.001);
  const k = Math.floor(coc), f = coc - k;
  for (let c = 0; c < 3; c++) O[c][i] = lerp(blurred[k][c][i], blurred[k + 1][c][i], f);
}

// ---- honey drip in front of the comb (in focus): stream + teardrop, refracting what is behind it
const X0 = 0.665 * W, TOP = -10, NECK = 0.56 * H, BULB = 0.74 * H, RB = 104 * S, RS = 24 * S;
const dripX = y => X0 + 9 * S * Math.sin(y / (260 * S)) + 5 * S * Math.sin(y / (97 * S));
const SHOULDER = BULB - 0.25 * RB;
const halfW = y => {
  if (y < NECK) return RS * (1 + 0.15 * sstep(NECK - 260 * S, NECK, y));
  if (y < SHOULDER) { const tt = (y - NECK) / (SHOULDER - NECK); return lerp(RS * 1.15, RB * Math.sqrt(1 - 0.0625), tt ** 1.8); }
  const d = (y - BULB) / RB;
  return RB * Math.sqrt(clamp(1 - d * d));
};
const src = O.map(ch => new Float32Array(ch));
for (let y = 0; y < Math.min(H, Math.ceil(BULB + RB + 4)); y++) {
  const hw = halfW(y); if (hw < 0.5) continue;
  const xc = dripX(y);
  for (let x = Math.max(0, Math.floor(xc - hw - 3)); x <= Math.min(W - 1, Math.ceil(xc + hw + 3)); x++) {
    const un = (x - xc) / hw, a = clamp((1.2 - Math.abs(un)) / 0.2);
    if (a <= 0) continue;
    const uu = clamp(un, -0.999, 0.999), nz = Math.sqrt(1 - uu * uu);
    const bt = sstep(NECK, SHOULDER, y); // 0 in the stream, 1 in the bulb
    const vy = clamp((y - BULB) / RB, -0.999, 0.999);
    // refraction: an inverted, magnified view of what lies behind
    const sx = clamp(Math.round(xc - uu * hw * 2.2), 0, W - 1);
    const sy = clamp(Math.round(y - lerp(40 * S, vy * RB * 1.8, bt)), 0, H - 1);
    const j = sy * W + sx, i = y * W + x;
    const thick = 0.6 * nz * lerp(0.7, 1.4, bt);
    const fres = 0.15 + 0.85 * (1 - nz) ** 3;
    const Lb = back(x, y);
    let col = [0, 1, 2].map(c => src[c][j] * Math.exp(-HONEY[c] * thick) * 1.25 + [255, 150, 40][c] * Lb * 0.35 * nz);
    col = col.map(c => c * (1 - 0.75 * sstep(0.72, 1, Math.abs(uu))));
    const rim = Math.exp(-(((uu - 0.86) / 0.07) ** 2)) * 0.9;
    const spec = Math.exp(-(((uu + 0.42) / 0.09) ** 2)) * lerp(0.75, Math.max(Math.exp(-(((vy + 0.45) / 0.22) ** 2)) * 1.3, 0.75 * (1 - sstep(-0.9, -0.55, vy))), bt);
    col = [col[0] + 255 * (rim * 0.9 + spec) + 40 * fres, col[1] + 205 * rim * 0.9 + 250 * spec + 30 * fres, col[2] + 120 * rim * 0.9 + 235 * spec + 20 * fres];
    for (let c = 0; c < 3; c++) O[c][i] = lerp(O[c][i], col[c], a);
  }
}

// ---- bloom, tone map, grain
const BL = O.map(ch => { const t = new Float32Array(N); for (let i = 0; i < N; i++) t[i] = Math.max(0, ch[i] - 215); return boxBlur(t, Math.round(34 * S)); });
const img = Buffer.alloc(N * 3);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x, vx = x / W - 0.62, vy = y / H - 0.45, vig = 1 - 0.38 * (vx * vx + vy * vy * 1.5);
  for (let c = 0; c < 3; c++) {
    const v = (O[c][i] + BL[c][i] * 0.8) / 255 * vig;
    const tm = 1 - Math.exp(-v * 1.35);
    img[i * 3 + c] = clamp(Math.round(tm * 255 + (rnd() + rnd() - 1) * 2.6), 0, 255);
  }
}
await sharp(img, { raw: { width: W, height: H, channels: 3 } }).png().toFile(out);
console.log('wrote', out, W, H);
