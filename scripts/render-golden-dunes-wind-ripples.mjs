#!/usr/bin/env node
// Code-rendered 4K wallpaper: aerial view of desert dunes at golden hour with knife-edge crests and wind ripples.
// Technique: asymmetric sawtooth dune profile (gentle windward slope, steep slip face) on a domain-warped phase with
// fBm-varying amplitude; finite-difference normals, marched soft sun shadows over the same height field, grazing-light
// wind ripples aligned to the crest direction on the windward side only, blue sky fill + warm bounce in the shade.
// Usage: node scripts/render-golden-dunes-wind-ripples.mjs <out.png> [scale]
import sharp from 'sharp';

const S = Number(process.argv[3] || 1);
const W = Math.round(3840 * S), H = Math.round(2160 * S), N = W * H;
const out = process.argv[2] || 'golden-dunes.png';
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (a, b, c = 0) => { let h = (a * 374761393 + b * 668265263 + c * 2246822519) >>> 0; h = ((h ^ (h >>> 13)) * 1274126177) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vnoise = (x, y, c = 0) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi; const s = (t) => t * t * (3 - 2 * t); const a = hash(xi, yi, c), b = hash(xi + 1, yi, c), d = hash(xi, yi + 1, c), e = hash(xi + 1, yi + 1, c); return lerp(lerp(a, b, s(fx)), lerp(d, e, s(fx)), s(fy)); };
const fbm = (x, y, o = 4, c = 0) => { let v = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < o; i++) { v += a * vnoise(x * f, y * f, c + i * 7); n += a; f *= 2.03; a *= 0.5; } return v / n; };

const U = H; // world unit = image height
const ANG = 0.52, CA = Math.cos(ANG), SA = Math.sin(ANG);   // crest lines run roughly perpendicular to this direction
const hgt = new Float32Array(N), ph = new Float32Array(N), lee = new Float32Array(N);
const AMP = 0.06 * H; // dune height in pixels
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const u = x / U, v = y / U, i = y * W + x;
  const wx = fbm(u * 1.1 + 4, v * 1.1, 4, 5) - 0.5, wy = fbm(u * 1.1 + 9, v * 1.1 + 3, 4, 17) - 0.5;
  const qx = u + wx * 0.42, qy = v + wy * 0.42;
  const base = -((qx * CA + qy * SA) * 2.5 + (fbm(qx * 0.8, qy * 0.8, 3, 31) - 0.5) * 0.9);
  const t = base - Math.floor(base);
  // sawtooth: slow rise to a sharp crest at t=0.78, steep lee face down to 0
  let p = t < 0.78 ? Math.pow(t / 0.78, 1.35) : Math.pow(1 - (t - 0.78) / 0.22, 1.6);
  // round the crest very slightly
  p = p - 0.06 * Math.exp(-(((t - 0.78) / 0.025) ** 2));
  const size = 0.55 + 0.9 * fbm(u * 0.9 + 20, v * 0.9 + 6, 3, 41);
  const calm = 0.55 + 0.45 * sstep(0.05, 0.5, u * H / W * 1.0 * (W / H) / 1.78);
  // second, smaller dune generation riding on the big one
  const b2 = -(qx * CA * 0.85 + qy * SA * 0.85) * 8 + (fbm(qx * 2, qy * 2, 3, 57) - 0.5) * 2, t2 = b2 - Math.floor(b2);
  const p2 = t2 < 0.8 ? Math.pow(t2 / 0.8, 1.4) : Math.pow(1 - (t2 - 0.8) / 0.2, 1.7);
  hgt[i] = (p * size * calm + 0.07 * p2 * size) * AMP;
  ph[i] = base; lee[i] = t > 0.78 ? 1 : 0;
}
// sun: low, from the right and slightly behind the crests
const SAZ = -0.35 + Math.PI, EL = 0.2;           // azimuth (image plane), elevation
const lx = Math.cos(SAZ + Math.PI), ly = Math.sin(SAZ + Math.PI); // direction TOWARD the sun in image plane
const slope = Math.tan(EL);
const L3 = [Math.cos(EL) * lx, Math.cos(EL) * ly, Math.sin(EL)];
const col = new Float32Array(N * 3);
const SUN = [1.65, 0.86, 0.36], SKY = [0.10, 0.15, 0.36], BOUNCE = [0.22, 0.10, 0.12];
const hAt = (x, y) => hgt[clamp(Math.round(y), 0, H - 1) * W + clamp(Math.round(x), 0, W - 1)];
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x, xm = Math.max(0, x - 1), xp = Math.min(W - 1, x + 1), ym = Math.max(0, y - 1), yp = Math.min(H - 1, y + 1);
  let dx = (hgt[y * W + xp] - hgt[y * W + xm]) / (xp - xm), dy = (hgt[yp * W + x] - hgt[ym * W + x]) / (yp - ym);
  // wind ripples: fine bands parallel to the crests, only on the windward slope, fading near the crest
  const rp = ph[i] * 120 + (fbm(x * 0.012, y * 0.012, 3, 71) - 0.5) * 9 + (hash(x >> 4, y >> 4) - 0.5) * 0.3;
  const rAmp = lee[i] ? 0.02 : 0.42 * sstep(0.0, 0.1, ((ph[i] - Math.floor(ph[i])) )) * (1 - sstep(0.62, 0.78, ph[i] - Math.floor(ph[i])));
  const rr = Math.sin(rp) * rAmp * (0.7 + 0.6 * vnoise(x * 0.02, y * 0.02, 3));
  const gx = -CA * 2.5 * 120 / U, gy = -SA * 2.5 * 120 / U; // d(rp)/dx,dy
  dx += Math.cos(rp) * gx * rAmp * 0.9; dy += Math.cos(rp) * gy * rAmp * 0.9;
  const nl = Math.hypot(dx, dy, 1), nx = -dx / nl, ny = -dy / nl, nz = 1 / nl;
  let ndl = Math.max(0, nx * L3[0] + ny * L3[1] + nz * L3[2]);
  // shadow march along the sun direction
  const h0 = hgt[i] + 0.4; let sh = 1; const hx = lx, hy = ly;
  let s = 3;
  for (let k = 0; k < 70 && s < 0.5 * W; k++) {
    const hh = hAt(x + hx * s, y + hy * s), need = h0 + s * slope;
    const dxs = need - hh; if (dxs < 0) { sh = Math.min(sh, clamp(1 + dxs / (3 + s * 0.02))); }
    if (sh <= 0.01 || need > AMP * 2.2) break; s *= 1.09; s += 2;
  }
  sh = sh * sh * (3 - 2 * sh);
  const sky = 0.55 + 0.45 * nz, bnc = Math.max(0, -(nx * L3[0] + ny * L3[1])) * 0.9;
  const hz = clamp(hgt[i] / AMP);
  // sand albedo shifts to a redder tone in the hollows
  const alb = [lerp(0.95, 0.88, 1 - hz), lerp(0.62, 0.50, 1 - hz), lerp(0.36, 0.26, 1 - hz)];
  const grain = 0.86 + 0.16 * hash(x, y, 9) + 0.16 * vnoise(x * 0.7, y * 0.7, 13);
  for (let c = 0; c < 3; c++) col[i * 3 + c] = alb[c] * grain * (SUN[c] * ndl * sh * 1.25 + SKY[c] * sky * 0.85 + BOUNCE[c] * bnc * (1 - sh * 0.6) * (0.5 + hz)) + (rr > 0 ? 0 : 0);
}
// sun-side haze glow toward the right edge, vignette, grade, grain
const buf = new Uint8Array(N * 3);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = (y * W + x) * 3, du = x / W - 0.5, dv = y / H - 0.5;
  const glow = Math.exp(-(((x / W - 1.0) ** 2) * 6 + ((y / H - 0.15) ** 2) * 5)) * 0.16;
  const vg = 1 - 0.38 * clamp(Math.hypot(du * 1.25, dv) - 0.28);
  const gr = (hash(x, y * 3 + 1) + hash(x * 5 + 2, y) - 1) * 0.016;
  for (let c = 0; c < 3; c++) {
    let v = (col[i + c] + glow * SUN[c]) * vg;
    v = v / (1 + v * 0.55) * 1.35; v = Math.pow(clamp(v), 1 / 1.75) + gr;
    buf[i + c] = Math.round(clamp(v) * 255);
  }
}
await sharp(Buffer.from(buf.buffer), { raw: { width: W, height: H, channels: 3 } }).png().toFile(out);
console.log('wrote', out, W, H);
