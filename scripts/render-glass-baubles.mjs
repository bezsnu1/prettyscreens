#!/usr/bin/env node
// Code-rendered 4K desktop wallpaper: Christmas baubles on a dark glossy table.
// Technique: analytic ray tracing (spheres + glossy floor, 3 bounces, fresnel, jittered
// glossy reflections, contact shadows) against a procedural bokeh-light environment.
// Usage: node scripts/render-glass-baubles.mjs <out.png>
import sharp from 'sharp';

const W = 3840, H = 2160;
const out = process.argv[2] || '/tmp/out/baubles.png';
let seed = 20261224;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

const lights = [[1, 0.62, 0.25], [0.95, 0.2, 0.15], [1, 0.85, 0.55], [0.35, 0.8, 0.45], [1, 0.45, 0.2]];
// environment: dark warm room, bokeh lights on a lat-long grid, one big soft window
function env(dx, dy, dz, soft) {
  const lon = Math.atan2(dx, -dz), lat = Math.asin(Math.max(-1, Math.min(1, dy)));
  let r = 0.012 + 0.02 * Math.max(0, dy), g = 0.012 + 0.014 * Math.max(0, dy), b = 0.02 + 0.03 * Math.max(0, dy);
  for (let layer = 0; layer < 2; layer++) {
    const cell = layer ? 0.16 : 0.09;
    const u = lon * 1.1 / cell + layer * 0.37, v = (lat + 0.2) / cell;
    const iu = Math.floor(u), iv = Math.floor(v);
    for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) {
      const hh = hash(iu + a + layer * 91, iv + c);
      if (hh > 0.21 * (0.45 + 0.55 * Math.min(1, Math.max(0, (lon + 1.0) / 0.9)))) continue;
      const cx = iu + a + 0.2 + 0.6 * hash(iu + a, iv + c + 7), cy = iv + c + 0.2 + 0.6 * hash(iu + a + 3, iv + c);
      const rad = (0.22 + 0.2 * hash(iu + a, iv + c + 19)) * (soft ? 1.6 : 1);
      const d = Math.hypot(u - cx, v - cy) / rad;
      const e = soft ? Math.max(0, 1 - d * d) : (d < 1 ? (0.55 + 0.45 * d * d) : Math.max(0, 1 - (d - 1) * 6));
      if (e <= 0) continue;
      const col = lights[Math.floor(hash(iu + a + 5, iv + c + 11) * lights.length)];
      const k = e * (soft ? 0.42 : 1.0) * (0.5 + hash(iu + a, iv + c + 29));
      r += col[0] * k; g += col[1] * k; b += col[2] * k;
    }
  }
  // soft window panel (cool) upper right, gives the baubles a crisp highlight
  const wx = lon - 0.75, wy = lat - 0.42;
  const wd = Math.max(Math.abs(wx) / 0.34, Math.abs(wy) / 0.22);
  const w = soft ? Math.max(0, 1 - wd * 0.6) * 0.1 : Math.max(0, Math.min(1, (1.0 - wd) * 8)) * 1.5;
  r += 0.55 * w; g += 0.7 * w; b += 0.95 * w;
  return [r, g, b];
}

// scene: spheres (x, y(center height), z, radius, tint, metal)
const S = [
  [-0.62+0.5, 0.42, -3.2, 0.42, [0.8, 0.07, 0.07], 0.95],   // deep red
  [0.05+0.5, 0.62, -3.9, 0.62, [1.0, 0.72, 0.3], 0.97],     // large gold
  [0.82+0.5, 0.34, -2.9, 0.34, [0.1, 0.45, 0.28], 0.95],    // green
  [1.45+0.5, 0.5, -3.6, 0.5, [0.92, 0.92, 0.96], 0.98],     // silver
  [-1.35+0.5, 0.27, -2.4, 0.27, [1.0, 0.5, 0.45], 0.95],    // rose-copper small
  [0.35+0.5, 0.2, -2.3, 0.2, [0.75, 0.1, 0.1], 0.95],       // small red
];
const FLOOR_Y = 0;
const camY = 0.62, camZ = 0.9, fov = 0.64;

function hitSpheres(ox, oy, oz, dx, dy, dz, skip) {
  let best = 1e9, bi = -1;
  for (let i = 0; i < S.length; i++) {
    if (i === skip) continue;
    const s = S[i], lx = ox - s[0], ly = oy - s[1], lz = oz - s[2];
    const b = lx * dx + ly * dy + lz * dz, c = lx * lx + ly * ly + lz * lz - s[3] * s[3], d = b * b - c;
    if (d < 0) continue;
    const t = -b - Math.sqrt(d);
    if (t > 1e-4 && t < best) { best = t; bi = i; }
  }
  return [best, bi];
}
const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; };
function jitter(n, amt) {
  return norm([n[0] + (rnd() - 0.5) * amt, n[1] + (rnd() - 0.5) * amt, n[2] + (rnd() - 0.5) * amt]);
}
function trace(ox, oy, oz, dx, dy, dz, depth, skip, primary) {
  const [ts, si] = hitSpheres(ox, oy, oz, dx, dy, dz, skip);
  const tf = dy < -1e-4 ? (FLOOR_Y - oy) / dy : 1e9;
  if (si >= 0 && ts < tf) {
    const s = S[si], px = ox + dx * ts, py = oy + dy * ts, pz = oz + dz * ts;
    const n = [(px - s[0]) / s[3], (py - s[1]) / s[3], (pz - s[2]) / s[3]];
    const cosv = -(dx * n[0] + dy * n[1] + dz * n[2]);
    const fres = 0.06 + 0.94 * Math.pow(1 - Math.max(0, cosv), 5);
    const rx = dx + 2 * cosv * n[0], ry = dy + 2 * cosv * n[1], rz = dz + 2 * cosv * n[2];
    const rc = depth > 0 ? trace(px, py, pz, rx, ry, rz, depth - 1, si, false) : env(rx, ry, rz, false);
    const m = s[5], t = s[4];
    // tinted metal reflection + faint diffuse base so unlit parts are not black
    const amb = 0.04 + 0.05 * Math.max(0, n[1]);
    return [0, 1, 2].map((c) => rc[c] * (t[c] * m * (1 - fres) + fres) + t[c] * amb);
  }
  if (tf < 1e8) {
    const px = ox + dx * tf, pz = oz + dz * tf;
    // contact shadow / ambient occlusion from spheres
    let occ = 1;
    for (const s of S) {
      const d = Math.hypot(px - s[0], pz - s[2]) / s[3];
      occ *= 1 - 0.8 * Math.max(0, 1 - Math.max(0, d - 0.85) / 1.3) * Math.min(1, s[3] * 1.6);
    }
    const cosv = -dy, fres = 0.05 + 0.95 * Math.pow(1 - cosv, 5);
    const n = jitter([0, 1, 0], primary ? 0.045 : 0.07);
    const c2 = -(dx * n[0] + dy * n[1] + dz * n[2]);
    const rx = dx + 2 * c2 * n[0], ry = dy + 2 * c2 * n[1], rz = dz + 2 * c2 * n[2];
    if (ry <= 0.01) return [0.01, 0.008, 0.012];
    const rc = depth > 0 ? trace(px, FLOOR_Y + 1e-3, pz, rx, ry, rz, depth - 1, -1, false) : env(rx, ry, rz, false);
    const k = (0.04 + 0.5 * fres) * occ;
    const base = 0.012 * occ;
    return [rc[0] * k * 0.9 + base * 1.2, rc[1] * k * 0.85 + base, rc[2] * k + base * 0.8];
  }
  return env(dx, dy, dz, primary);
}

const buf = Buffer.alloc(W * H * 3);
const SS = 8;
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  let r = 0, g = 0, b = 0;
  for (let s = 0; s < SS; s++) {
    const u = ((x + rnd()) / W - 0.5) * 2 * fov * (W / H), v = -((y + rnd()) / H - 0.5) * 2 * fov;
    const dir = norm([u, v - 0.1, -1]);
    const c = trace(0, camY, camZ, dir[0], dir[1], dir[2], 3, -1, true);
    r += c[0]; g += c[1]; b += c[2];
  }
  const i = (y * W + x) * 3;
  const vx = (x / W - 0.5) * 1.4, vy = (y / H - 0.5) * 1.3, vig = 1 - 0.38 * (vx * vx + vy * vy);
  const col = [r, g, b];
  for (let c = 0; c < 3; c++) {
    let v = (col[c] / SS) * vig * 1.35;
    v = v / (1 + v * 0.7);
    v = Math.pow(Math.max(0, v), 0.72) * 255 * 1.05 + (rnd() + rnd() - 1) * 2.2;
    buf[i + c] = Math.max(0, Math.min(255, Math.round(v)));
  }
}
await sharp(buf, { raw: { width: W, height: H, channels: 3 } }).png().toFile(out);
console.log('wrote', out);
