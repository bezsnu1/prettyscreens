#!/usr/bin/env node
// Code-rendered 4K wallpaper: aerial view of a glacial braided river over black volcanic sand.
// Technique: channels are the zero-contours of a domain-warped two-scale fBm (so they split and rejoin like a real
// braided river). Bed height comes from the distance to a contour; water depth drives per-channel Beer-Lambert colour
// (milky turquoise shallows -> deep teal), sand bars get grazing-light relief from finite-difference normals, wet-sand
// darkening, ripples and gravel speckle; foam/ripple glints on fast water; soft vignette and grain.
// Usage: node scripts/render-braided-glacial-river.mjs <out.png> [scale]
import sharp from 'sharp';

const S = Number(process.argv[3] || 1);
const W = Math.round(3840 * S), H = Math.round(2160 * S), N = W * H;
const out = process.argv[2] || 'braided-river.png';
let seed = 90210;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (a, b, c = 0) => { let h = (a * 374761393 + b * 668265263 + c * 2246822519) >>> 0; h = ((h ^ (h >>> 13)) * 1274126177) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vnoise = (x, y, c = 0) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi; const s = (t) => t * t * (3 - 2 * t); const a = hash(xi, yi, c), b = hash(xi + 1, yi, c), d = hash(xi, yi + 1, c), e = hash(xi + 1, yi + 1, c); return lerp(lerp(a, b, s(fx)), lerp(d, e, s(fx)), s(fy)); };
const fbm = (x, y, o = 5, c = 0) => { let v = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < o; i++) { v += a * vnoise(x * f, y * f, c + i * 7); n += a; f *= 2.03; a *= 0.5; } return v / n; };

const AR = W / H;
// river-space coordinates: flow runs diagonally from upper right to lower left
const ANG = -0.42, CA = Math.cos(ANG), SA = Math.sin(ANG);
function field(u, v) {
  const x0 = (u - 0.5) * AR, y0 = v - 0.5;
  const x = x0 * CA - y0 * SA, y = x0 * SA + y0 * CA;           // x across, y along the flow
  const wx = fbm(x * 1.3 + 3.1, y * 0.9, 4, 11) - 0.5, wy = fbm(x * 1.3 + 8.7, y * 0.9 + 2.2, 4, 23) - 0.5;
  const px = x * 5.2 + wx * 1.5, py = y * 0.95 + wy * 1.1;
  const big = fbm(px, py, 5, 3);                                   // wide braid pattern
  const fine = fbm(px * 2.6 + 7, py * 1.6 + 5, 4, 41);             // small side channels
  // channel signed distance proxy: 0 on the contour centre, grows into the bars
  const d1 = Math.abs(big - 0.5), d2 = Math.abs(fine - 0.5);
  // calmer left third: the river fades into a broad empty bar there; right side is busier
  const calm = sstep(0.0, 0.42, u) * 0.85 + 0.15;
  const trunk = Math.exp(-(((x0 * 0.9 + y0 * 0.55 + 0.1) / 0.62) ** 2)); // main river corridor
  const act = clamp(trunk * 1.2 * calm);
  return { d1, d2, act, wx, wy };
}
const hgt = new Float32Array(N), depth = new Float32Array(N), flow = new Float32Array(N);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const f = field(x / W, y / H), i = y * W + x;
  const w1 = 0.030 + 0.022 * f.act, w2 = 0.020;
  const dep1 = clamp(1 - f.d1 / w1) * f.act, dep2 = clamp(1 - f.d2 / w2) * f.act * 0.8;
  const dep = Math.max(dep1, dep2 * 0.8);
  depth[i] = sstep(0, 1, dep);
  // bar relief: ramps up away from water, plus broad humps and fine ripple
  const bank = sstep(0, 1, Math.min(f.d1 / 0.11, 1)) * 0.8 + sstep(0, 1, Math.min(f.d2 / 0.06, 1)) * 0.2;
  hgt[i] = bank * 1.0 + (fbm(x / W * 40, y / H * 24, 4, 77) - 0.5) * 0.22 - depth[i] * 0.9;
  flow[i] = f.wx;
}
const BL = (a, b) => a;
const img = Buffer.alloc(N * 3);
const Lx = -0.62, Ly = -0.5, Lz = 0.6;                    // low sun from upper left
const L = Math.hypot(Lx, Ly, Lz), lx = Lx / L, ly = Ly / L, lz = Lz / L;
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x, u = x / W, v = y / H;
  const xm = Math.max(0, x - 1), xp = Math.min(W - 1, x + 1), ym = Math.max(0, y - 1), yp = Math.min(H - 1, y + 1);
  const gx = (hgt[y * W + xp] - hgt[y * W + xm]) * W * 0.0045, gy = (hgt[yp * W + x] - hgt[ym * W + x]) * W * 0.0045;
  const nl = Math.hypot(gx, gy, 1), nx = -gx / nl, ny = -gy / nl, nz = 1 / nl;
  const dif = clamp(nx * lx + ny * ly + nz * lz);
  const dp = depth[i];
  // sand: black volcanic base with lighter dry grey-tan on high bars, speckle of gravel
  const dry = sstep(0.55, 1.05, hgt[i]);
  const spk = hash(x >> 0, y >> 0, 9), grain = (spk - 0.5) * 0.35 + (fbm(x * 0.09, y * 0.09, 3, 5) - 0.5) * 0.5;
  let sr = lerp(14, 62, dry) + grain * 24, sg = lerp(15, 58, dry) + grain * 22, sb = lerp(18, 54, dry) + grain * 20;
  const wet = 1 - sstep(0.18, 0.55, hgt[i]);                       // wet sand near water: darker, glossy
  sr *= lerp(1, 0.55, wet); sg *= lerp(1, 0.58, wet); sb *= lerp(1, 0.65, wet);
  const shade = 0.5 + dif * 1.0;
  sr *= shade; sg *= shade; sb *= shade;
  const gloss = Math.pow(clamp(nx * 0.3 + ny * 0.2 + nz * 0.93), 70) * wet * 60;
  sr += gloss; sg += gloss; sb += gloss * 0.95;
  // water: milky glacial turquoise, deeper = darker teal; sand bed shows through the shallows
  const k = Math.pow(dp, 0.8);
  const shallow = [128, 226, 214], mid = [22, 160, 176], deep = [6, 62, 98];
  let wr, wg, wb;
  if (k < 0.5) { const t = k / 0.5; wr = lerp(shallow[0], mid[0], t); wg = lerp(shallow[1], mid[1], t); wb = lerp(shallow[2], mid[2], t); }
  else { const t = (k - 0.5) / 0.5; wr = lerp(mid[0], deep[0], t); wg = lerp(mid[1], deep[1], t); wb = lerp(mid[2], deep[2], t); }
  // ripples on the water surface: stretched noise, brighter sparkle on slopes facing the sun
  const rip = fbm(x * 0.045 + flow[i] * 9, y * 0.16, 3, 17) - 0.5;
  const sp = Math.pow(clamp(rip * 4 + 0.35), 3) * 55 * (0.3 + k);
  wr *= 0.9 + rip * 0.5; wg *= 0.9 + rip * 0.5; wb *= 0.92 + rip * 0.4;
  wr += sp * 0.8; wg += sp; wb += sp;
  // shoreline foam/transition: sand shows through very shallow edge
  const edge = sstep(0.0, 0.16, dp), foam = Math.exp(-(((dp - 0.07) / 0.035) ** 2)) * 0.55;
  let r = lerp(sr, wr, edge), g = lerp(sg, wg, edge), b = lerp(sb, wb, edge);
  r += foam * 150 * (1 - dp); g += foam * 160 * (1 - dp); b += foam * 160 * (1 - dp);
  const vx = u - 0.55, vy = v - 0.5, vig = 1 - 0.38 * (vx * vx + vy * vy * 1.2);
  const px = [r, g, b];
  for (let c = 0; c < 3; c++) {
    let t = (px[c] / 255) * vig;
    t = t / (1 + t * 0.22) * 1.12;
    img[i * 3 + c] = clamp(Math.round(clamp(t) * 255 + (rnd() + rnd() - 1) * 2.2), 0, 255);
  }
}
await sharp(img, { raw: { width: W, height: H, channels: 3 } }).png().toFile(out);
console.log('wrote', out, W, H);
