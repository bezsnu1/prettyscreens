#!/usr/bin/env node
// Code-rendered phone wallpaper (1440x3120): a snowy lane through a fir forest at blue hour, leading to one warm window.
// Real 3D placement (shift-lens perspective, vertical lines stay vertical), procedural firs (trunk, drooping branch tiers,
// needle fringe, snow loaded on top of each branch) rendered back-to-front into 9 depth slices, each fogged towards the sky
// colour (atmospheric perspective) and softened by depth; snow ground with wheel ruts, warm glow, falling snow.
// Usage: node scripts/render-fir-lane-blue-hour.mjs <out.png>
import sharp from 'sharp';

const W = 1440, H = 3120;
const out = process.argv[2] || 'fir-lane.png';
let seed = 20261206;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const rr = (a, b) => a + (b - a) * rnd();
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

// camera: eye 1.6 m, shift lens puts the horizon at 57% height
const EYE = 1.6, F = 1750, HZ = H * 0.57, CX = W * 0.5;
const proj = (x, y, z) => (z < 0.5 ? null : [CX + (F * x) / z, HZ - (F * (y - EYE)) / z, z]);
const laneX = (z) => 1.3 * Math.pow(z / 70, 2) - 0.3; // gentle curve to the right
const VPX = CX + (F * laneX(400)) / 400;

// palette
const SKY_TOP = [9, 15, 34], SKY_HZ = [104, 122, 166], FOG = mix3(SKY_HZ, [150, 140, 160], 0.35);
const WARM = [255, 176, 92];

// ---------- noise for snow drifts ----------
const hsh = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
const vn = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi, su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v); return lerp(lerp(hsh(xi, yi), hsh(xi + 1, yi), su), lerp(hsh(xi, yi + 1), hsh(xi + 1, yi + 1), su), sv); };
const fbm = (x, y) => vn(x, y) * 0.55 + vn(x * 2.1, y * 2.1) * 0.3 + vn(x * 4.3, y * 4.3) * 0.15;

// ---------- sky + ground ----------
const base = new Float32Array(W * H * 3);
const DOOR = { z: 52, x: laneX(52) + 0.3 };
const doorP = proj(DOOR.x, 1.1, DOOR.z);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = (y * W + x) * 3;
  let c;
  if (y < HZ) {
    const t = Math.pow(y / HZ, 1.6);
    c = mix3(SKY_TOP, SKY_HZ, t);
    // faint warm band right at the horizon
    const hb = Math.exp(-Math.pow((HZ - y) / 160, 2));
    c = mix3(c, [150, 140, 160], hb * 0.35);
  } else {
    const z = (F * EYE) / (y - HZ + 0.5);
    const wx = ((x - CX) * z) / F;
    const lx = wx - laneX(z);
    // lit snow, cooler and darker near the camera, fogged towards the horizon
    let s = [150, 166, 200];
    s = mix3(s, [112, 128, 168], clamp(1 - z / 14) * 0.5);
    // wheel ruts and a soft trodden lane
    const rut = Math.exp(-Math.pow((Math.abs(lx) - 0.75) / 0.16, 2));
    const lane = Math.exp(-Math.pow(lx / 1.6, 2));
    s = mix3(s, [100, 114, 152], rut * 0.25 * clamp(1.2 - z / 40));
    s = mix3(s, [170, 180, 210], lane * 0.12);
    // tree shade on the snow at both sides of the lane
    // soft drifts (world-space noise, so they shrink with distance)
    const dr = fbm(wx * 0.45, z * 0.3) - 0.5;
    s = mix3(s, dr > 0 ? [182, 194, 224] : [104, 118, 158], Math.abs(dr) * 0.55 * clamp(1.3 - z / 40));
    const side = clamp((Math.abs(lx) - 2.2) / 2.5);
    s = mix3(s, [62, 74, 110], side * 0.55);
    c = mix3(s, FOG, 1 - Math.exp(-z / 45));
  }
  // warm window glow spilling over sky, snow and haze
  const dg = Math.hypot(x - doorP[0], (y - doorP[1]) * 1.3);
  const g = Math.exp(-dg / 220) * 0.55 + Math.exp(-dg / 60) * 0.5;
  base[i] = c[0] + WARM[0] * g * 0.45; base[i + 1] = c[1] + WARM[1] * g * 0.42; base[i + 2] = c[2] + WARM[2] * g * 0.3;
}
// a few stars high up
function glowDot(buf, x, y, r, col, a) {
  const x0 = Math.max(0, Math.floor(x - r * 3)), x1 = Math.min(W - 1, Math.ceil(x + r * 3));
  const y0 = Math.max(0, Math.floor(y - r * 3)), y1 = Math.min(H - 1, Math.ceil(y + r * 3));
  for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
    const d2 = ((xx - x) ** 2 + (yy - y) ** 2) / (r * r);
    if (d2 > 9) continue;
    const k = a * Math.exp(-d2 * 1.2), i = (yy * W + xx) * 3;
    buf[i] += col[0] * k; buf[i + 1] += col[1] * k; buf[i + 2] += col[2] * k;
  }
}
for (let n = 0; n < 260; n++) { const y = Math.pow(rnd(), 1.8) * HZ * 0.6; glowDot(base, rnd() * W, y, rr(0.8, 1.6), [220, 230, 255], rr(0.15, 0.7) * (1 - y / (HZ * 0.6))); }

// ---------- trees into depth slices ----------
const EDGES = [0, 5, 7.5, 10.5, 15, 21, 30, 44, 64, 200];
const NS = EDGES.length - 1;
const Abuf = Array.from({ length: NS }, () => new Float32Array(W * H));
const Vbuf = Array.from({ length: NS }, () => new Float32Array(W * H));
function seg(s, x0, y0, x1, y1, w0, w1, v) {
  const pad = Math.max(w0, w1) * 0.5 + 1.5;
  const bx0 = Math.max(0, Math.floor(Math.min(x0, x1) - pad)), bx1 = Math.min(W - 1, Math.ceil(Math.max(x0, x1) + pad));
  const by0 = Math.max(0, Math.floor(Math.min(y0, y1) - pad)), by1 = Math.min(H - 1, Math.ceil(Math.max(y0, y1) + pad));
  if (bx0 > bx1 || by0 > by1) return;
  const A = Abuf[s], V = Vbuf[s];
  const dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy || 1e-6;
  for (let y = by0; y <= by1; y++) for (let x = bx0; x <= bx1; x++) {
    let t = ((x - x0) * dx + (y - y0) * dy) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const px = x0 + t * dx - x, py = y0 + t * dy - y;
    const hw = (w0 + (w1 - w0) * t) * 0.5;
    const c = clamp(hw + 0.5 - Math.sqrt(px * px + py * py));
    if (c <= 0) continue;
    const i = y * W + x;
    A[i] = A[i] * (1 - c) + c; V[i] = V[i] * (1 - c) + v * c;
  }
}
function line3(s, p, q, w0, w1, v) {
  const P = proj(...p), Q = proj(...q);
  if (!P || !Q) return;
  if (Math.max(P[0], Q[0]) < -60 || Math.min(P[0], Q[0]) > W + 60 || Math.max(P[1], Q[1]) < -60 || Math.min(P[1], Q[1]) > H + 60) return;
  seg(s, P[0], P[1], Q[0], Q[1], Math.max(0.8, (w0 * F) / P[2]), Math.max(0.7, (w1 * F) / Q[2]), v);
}

const trees = [];
for (let tries = 0; tries < 20000 && trees.length < 240; tries++) {
  const z = 5.5 + Math.pow(rnd(), 1.2) * 120;
  const side = rnd() < 0.5 ? -1 : 1;
  const r = rr(1.5, 2.3);
  const off = r + 1.9 + Math.pow(rnd(), 1.3) * (z < 12 ? 5 : 16);
  const x = laneX(z) + side * off;
  { const P = proj(x, 1, z), D = proj(DOOR.x, 1, DOOR.z); if (z < DOOR.z + 4 && Math.abs(P[0] - D[0]) < (r * F) / z + 50) continue; }
  if (trees.some((t) => Math.hypot(t.x - x, (t.z - z) * 0.8) < 1.5 + z * 0.012)) continue;
  trees.push({ x, z, h: rr(10, 18), r, side });
}
trees.sort((a, b) => b.z - a.z);
for (const T of trees) {
  const s = EDGES.findIndex((e, k) => T.z >= e && T.z < EDGES[k + 1]);
  const detail = T.z < 14 ? 2 : T.z < 40 ? 1 : 0;
  line3(s, [T.x, 0, T.z], [T.x, T.h, T.z], 0.2, 0.03, 0);
  // tiers bottom-up so upper (shorter) tiers sit in front of the snow of the tier below
  const tiers = [];
  for (let y = 0.5; y < T.h - 0.2; y += rr(0.32, 0.46)) tiers.push(y);
  for (const y of tiers) {
    const f = y / T.h;
    const R = T.r * Math.pow(1 - f, 1.05) * rr(0.82, 1.12) + 0.1;
    const nb = detail === 0 ? 5 : 9;
    const a0 = rnd() * Math.PI * 2;
    const br = [];
    for (let k = 0; k < nb; k++) br.push(a0 + (k / nb) * Math.PI * 2 + rr(-0.2, 0.2));
    br.sort((a, b) => Math.sin(b) - Math.sin(a)); // back (z+) first
    for (const ang of br) {
      const L = R * rr(0.8, 1.05), droop = 0.34 * Math.pow(L, 1.2) * rr(0.7, 1.25);
      const ux = Math.cos(ang), uz = Math.sin(ang) * 0.6;
      const pt = (t) => [T.x + ux * L * t, y + 0.12 * t - droop * t * t, T.z + uz * L * t];
      const STEPS = detail === 2 ? 7 : 4;
      let prev = pt(0);
      for (let k = 1; k <= STEPS; k++) {
        const t = k / STEPS, cur = pt(t);
        // needle mass: a thick dark stroke whose thickness hangs below the branch
        const th = Math.max(0.22 * (1 - t * 0.7) * (0.6 + R * 0.25), detail === 0 ? (2.6 * T.z) / F + 0.25 : 0);
        line3(s, [prev[0], prev[1] - th * 0.3, prev[2]], [cur[0], cur[1] - th * 0.3, cur[2]], th, th * 0.8, 0);
        if (detail > 0) {
          // needle fringe hanging down
          const nf = detail === 2 ? 5 : 2;
          for (let m = 0; m < nf; m++) {
            const q = rnd(), b = [lerp(prev[0], cur[0], q), lerp(prev[1], cur[1], q) - th * 0.4, lerp(prev[2], cur[2], q)];
            const len = th * rr(0.6, 1.4);
            line3(s, b, [b[0] + rr(-0.08, 0.08), b[1] - len, b[2]], 0.025, 0.006, 0);
          }
        }
        // snow load on top of the branch (thinner towards the tip, broken in places)
        if (t < 0.9 && rnd() < 0.35 + 0.5 * Math.abs(Math.cos(ang))) {
          // lumpy snow: a few short overlapping pads instead of one stripe
          for (let m = 0; m < 3; m++) {
            const q0 = rr(0, 0.6), q1 = Math.min(1, q0 + rr(0.25, 0.5));
            const a = [lerp(prev[0], cur[0], q0), lerp(prev[1], cur[1], q0), lerp(prev[2], cur[2], q0)], b = [lerp(prev[0], cur[0], q1), lerp(prev[1], cur[1], q1), lerp(prev[2], cur[2], q1)];
            const sw = 0.075 * (1 - t * 0.7) * rr(0.6, 1.25);
            line3(s, [a[0], a[1] + sw * 0.2, a[2]], [b[0], b[1] + sw * 0.2, b[2]], sw, sw * rr(0.5, 0.9), rr(0.62, 1));
          }
        }
        prev = cur;
      }
    }
  }
}

// ---------- window at the end of the lane ----------
const lightL = new Float32Array(W * H * 3);
{
  const p0 = proj(DOOR.x - 0.45, 0.9, DOOR.z), p1 = proj(DOOR.x + 0.45, 1.6, DOOR.z);
  for (let y = Math.floor(p1[1]); y <= Math.ceil(p0[1]); y++) for (let x = Math.floor(p0[0]); x <= Math.ceil(p1[0]); x++) {
    const i = (y * W + x) * 3; lightL[i] += 255; lightL[i + 1] += 205; lightL[i + 2] += 140;
  }
  glowDot(lightL, doorP[0], doorP[1] - 6, 14, WARM, 0.9);
}

// ---------- falling snow ----------
const flakes = new Float32Array(W * H * 3), bok = new Float32Array(W * H * 3);
for (let n = 0; n < 1100; n++) glowDot(flakes, rnd() * W, rnd() * H, rr(1, 2.6), [228, 236, 255], rr(0.1, 0.35));
for (let n = 0; n < 18; n++) glowDot(bok, rnd() * W, rr(0.25, 1) * H, rr(12, 30), [210, 222, 250], rr(0.04, 0.09));

// ---------- compose ----------
const blur1 = async (f, sigma) => {
  if (sigma < 0.35) return f;
  const u = Buffer.alloc(W * H); for (let i = 0; i < u.length; i++) u[i] = clamp(Math.round(f[i] * 255), 0, 255);
  const o = await sharp(u, { raw: { width: W, height: H, channels: 1 } }).blur(sigma).raw().toBuffer();
  const st = o.length / (W * H); // sharp may hand back 3 channels for a 1-channel input
  const r = new Float32Array(W * H); for (let i = 0; i < r.length; i++) r[i] = o[i * st] / 255; return r;
};
const blur3 = async (f, sigma) => {
  const u = Buffer.alloc(W * H * 3); for (let i = 0; i < u.length; i++) u[i] = clamp(Math.round(f[i]), 0, 255);
  const o = await sharp(u, { raw: { width: W, height: H, channels: 3 } }).blur(sigma).raw().toBuffer();
  return Float32Array.from(o);
};
const col = new Float32Array(base);
for (let s = NS - 1; s >= 0; s--) {
  const zMid = s === NS - 1 ? 90 : (EDGES[s] + EDGES[s + 1]) / 2;
  const fog = 1 - Math.exp(-zMid / 60);
  const sigma = s === 0 ? 2.2 : s === 1 ? 1.0 : zMid > 40 ? 0.9 : 0.4; // nearest slice slightly out of focus
  const A = await blur1(Abuf[s], sigma), V = await blur1(Vbuf[s], sigma);
  const needle = mix3([8, 14, 20], FOG, fog * 0.92), snow = mix3([196, 210, 236], FOG, fog * 0.85);
  for (let p = 0; p < W * H; p++) {
    const a = A[p]; if (a <= 0.002) continue;
    const v = Math.min(V[p], a), i = p * 3;
    // warm window light catches nearby snow
    const x = p % W, y = (p / W) | 0;
    const wg = Math.exp(-Math.hypot(x - doorP[0], y - doorP[1]) / 260) * clamp(1 - zMid / 120);
    for (let k = 0; k < 3; k++) {
      const sc = snow[k] + WARM[k] * wg * 0.35;
      col[i + k] = col[i + k] * (1 - a) + needle[k] * (a - v) + sc * v;
    }
  }
}
const g1 = await blur3(lightL, 4), g2 = await blur3(lightL, 30);
const flB = await blur3(flakes, 0.9), bkB = await blur3(bok, 5);
const outBuf = Buffer.alloc(W * H * 3);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = (y * W + x) * 3;
  const vx = (x / W - 0.5) * 1.3, vy = (y / H - 0.5) * 1.0, vig = 1 - 0.3 * (vx * vx + vy * vy);
  for (let k = 0; k < 3; k++) {
    let v = (col[i + k] + lightL[i + k] * 0.6 + g1[i + k] * 0.8 + g2[i + k] * 1.2 + flB[i + k] + bkB[i + k]) / 255 * vig;
    v = v / (1 + v * 0.3) * 1.25;
    outBuf[i + k] = clamp(Math.round(v * 255 + (rnd() + rnd() - 1) * 2.4), 0, 255);
  }
}
await sharp(outBuf, { raw: { width: W, height: H, channels: 3 } }).png().toFile(out);
console.log('wrote', out, 'trees', trees.length, 'vp', Math.round(VPX));
