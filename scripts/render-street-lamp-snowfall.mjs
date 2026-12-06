#!/usr/bin/env node
// Code-rendered 4K desktop wallpaper: a vintage street lamp in falling snow on a blue-hour village lane.
// Technique: a perspective snow plane lit by inverse-square lamp irradiance with drift normals, wheel-track grooves and
// sparkle glints; a volumetric light cone (angular falloff x distance falloff x fBm haze); a per-pixel lantern (glass
// gradient, bulb core, frame bars, snow cap); ~16k snowflakes in three depth regimes (far = small, mid = sharp, near =
// big bokeh discs) lit by distance to the lamp (dark and blue outside the glow, warm inside) with energy-conserving
// circle of confusion; blurred village with warm windows behind; bloom and grain.
// Usage: node scripts/render-street-lamp-snowfall.mjs <out.png> [scale]
import sharp from 'sharp';

const S = Number(process.argv[3] || 1);
const W = Math.round(3840 * S), H = Math.round(2160 * S);
const out = process.argv[2] || 'lamp.png';
const A = W / H;
let seed = 24681;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (a, b, c = 0) => { let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 1274126177)) >>> 0; h = (Math.imul(h ^ (h >>> 13), 1274126177)) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vnoise = (x, y, z = 0) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi; const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy); const a = hash(xi, yi, z), b = hash(xi + 1, yi, z), c = hash(xi, yi + 1, z), d = hash(xi + 1, yi + 1, z); return lerp(lerp(a, b, sx), lerp(c, d, sx), sy); };
const fbm = (x, y, z = 0) => vnoise(x, y, z) * 0.5 + vnoise(x * 2.03, y * 2.03, z + 7) * 0.27 + vnoise(x * 4.1, y * 4.1, z + 13) * 0.15 + vnoise(x * 8.3, y * 8.3, z + 19) * 0.08;

const HY = 0.62;                       // horizon (fraction of height)
const LX = 0.70 * W, FOOT = 0.88 * H;  // lamp pole x and foot y
const HEADY = 0.27 * H;                // lantern centre y
const WARM = [1.0, 0.72, 0.38];

const toRaw8 = (buf, k = 255) => { const r = Buffer.alloc(buf.length); for (let i = 0; i < buf.length; i++) r[i] = clamp(Math.round(buf[i] * k), 0, 255); return r; };
async function blurBuf(buf, sigma) {
  const raw = await sharp(toRaw8(buf, 160), { raw: { width: W, height: H, channels: 3 } }).blur(Math.max(0.5, sigma)).raw().toBuffer();
  for (let i = 0; i < buf.length; i++) buf[i] = raw[i] / 160;
}

// ---------- 1. distant village (blurred) over a blue-hour sky ----------
const cur = new Float32Array(W * H * 3);
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const hyPx = HY * H;
// world mapping for the ground plane
const Q = 0.12;
const worldZ = (y) => Q / Math.max(0.004, y / H - HY);
const worldX = (x, wz) => ((x / W - 0.5) * A) * wz / Q;
const LZ = worldZ(FOOT), LWX = worldX(LX, LZ), LH = 2.6;

function skyAt(X, Y) {
  const h = clamp(Y / HY);
  const top = [0.012, 0.03, 0.095], mid = [0.05, 0.1, 0.24], low = [0.30, 0.30, 0.42];
  let c = h < 0.6 ? mix3(top, mid, sstep(0, 0.6, h)) : mix3(mid, low, sstep(0.6, 1, h));
  const town = Math.exp(-Math.pow((X - 0.36) * 2.2, 2)) * sstep(0.55, 1, h);
  c = [c[0] + 0.28 * town, c[1] + 0.13 * town, c[2] + 0.03 * town];
  const cl = 0.85 + 0.3 * fbm(X * 3.5, Y * 7, 1);
  return [c[0] * cl, c[1] * cl, c[2] * cl];
}
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = (y * W + x) * 3;
  const c = skyAt(x / W, y / H);
  cur[i] = c[0]; cur[i + 1] = c[1]; cur[i + 2] = c[2];
}
// houses + firs on the horizon band
const windows = [];
{
  let x = -0.02 * W;
  while (x < W) {
    const kind = rnd();
    const w = (0.05 + 0.07 * rnd()) * W;
    if (kind < 0.62) {
      const hh = (0.04 + 0.05 * rnd()) * H, roofH = (0.03 + 0.03 * rnd()) * H;
      const y0 = hyPx + 6 * S, top = y0 - hh;
      const shade = [0.016 + 0.01 * rnd(), 0.024 + 0.012 * rnd(), 0.06 + 0.02 * rnd()];
      for (let yy = Math.floor(top - roofH); yy < y0; yy++) for (let xx = Math.floor(x); xx < x + w; xx++) {
        if (xx < 0 || xx >= W) continue;
        const u = (xx - x) / w;
        let inside = yy >= top;
        if (!inside) inside = (top - yy) < roofH * (1 - Math.abs(u - 0.5) * 2);
        if (!inside) continue;
        const i = (yy * W + xx) * 3;
        const snow = yy < top && (top - yy) < roofH * (1 - Math.abs(u - 0.5) * 2) * 0.35 + 3 * S;
        cur[i] = snow ? 0.12 : shade[0]; cur[i + 1] = snow ? 0.16 : shade[1]; cur[i + 2] = snow ? 0.26 : shade[2];
      }
      const nWin = 1 + Math.floor(rnd() * 3);
      for (let k = 0; k < nWin; k++) if (rnd() < 0.8) windows.push({ x: x + w * (0.15 + 0.7 * (k + rnd() * 0.5) / nWin), y: top + hh * (0.25 + 0.4 * rnd()), w: w * 0.1, h: hh * 0.24, t: rnd() });
    } else {
      const th = (0.07 + 0.09 * rnd()) * H, bw = w * 0.9;
      for (let yy = Math.floor(hyPx - th); yy < hyPx + 6 * S; yy++) {
        const u = (yy - (hyPx - th)) / th;
        const half = bw * 0.5 * Math.pow(u, 0.9) * (0.72 + 0.28 * (0.5 + 0.5 * Math.sin(u * 40 + x)));
        for (let xx = Math.floor(x + w * 0.5 - half); xx < x + w * 0.5 + half; xx++) {
          if (xx < 0 || xx >= W || yy < 0) continue;
          const i = (yy * W + xx) * 3, hl = 0.015 + 0.04 * sstep(0.4, 0, u) * 0.4;
          cur[i] = 0.01 + hl; cur[i + 1] = 0.02 + hl * 1.2; cur[i + 2] = 0.04 + hl * 1.6;
        }
      }
    }
    x += w * (0.6 + 0.3 * rnd());
  }
}
// fill the strip under the horizon with dark so the blurred band has no sky bleed
for (let y = Math.floor(hyPx); y < Math.floor(hyPx + 10 * S); y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 3; cur[i] = 0.012; cur[i + 1] = 0.02; cur[i + 2] = 0.05; }
for (const wd of windows) {
  for (let yy = Math.floor(wd.y); yy < wd.y + wd.h; yy++) for (let xx = Math.floor(wd.x); xx < wd.x + wd.w; xx++) {
    if (xx < 0 || xx >= W || yy < 0) continue;
    const i = (yy * W + xx) * 3, k = 0.8 + 0.5 * wd.t;
    cur[i] = 1.1 * k; cur[i + 1] = 0.62 * k; cur[i + 2] = 0.22 * k;
  }
}
await blurBuf(cur, 7.5 * S);

// ---------- 2. snow plane lit by the lamp ----------
const hs = (wx, wz) => {
  const fade = 1 / (1 + Math.pow(wz / 7, 2));
  const drift = 0.55 * fbm(wx * 0.9, wz * 0.9, 31) + 0.3 * fbm(wx * 3.2, wz * 3.2, 37);
  const groove = (Math.exp(-Math.pow((wx - (LWX - 2.2)) / 0.16, 2)) + Math.exp(-Math.pow((wx - (LWX - 3.35)) / 0.16, 2))) * (0.55 + 0.9 * fbm(wz * 0.8, 3, 39));
  return (drift - 0.55 * groove) * fade;
};
for (let y = Math.floor(hyPx); y < H; y++) {
  const wz = worldZ(y + 0.5);
  const fogK = Math.exp(-Math.max(0, wz - 0.4) * 0.05);
  for (let x = 0; x < W; x++) {
    const wx = worldX(x + 0.5, wz);
    const e = 0.03 + 0.012 * wz;
    const gx = (hs(wx + e, wz) - hs(wx - e, wz)) / (2 * e), gz = (hs(wx, wz + e) - hs(wx, wz - e)) / (2 * e);
    const dx = wx - LWX, dz = wz - LZ, d2 = dx * dx + dz * dz;
    const r2 = d2 + LH * LH, r = Math.sqrt(r2);
    // lamp direction in ground space
    const lx = -dx / r, lz = -dz / r, ly = LH / r;
    const nx = -gx * 0.34, nz = -gz * 0.34, ny = 1;
    const nl = Math.hypot(nx, ny, nz);
    const ndl = clamp((nx * lx + ny * ly + nz * lz) / nl);
    const E = ndl * LH * LH * 1.7 / (r2 * r);
    // moonlight/sky ambient (cool), slightly brighter toward the horizon haze
    const amb = 0.11 * (0.7 + 0.5 * clamp(gz * 0.4 + 0.5)) * fogK + 0.03 * (1 - fogK);
    let sp = 0;
    const gl = vnoise(x * 0.9 / S, y * 0.9 / S, 51);
    if (gl > 0.945) sp = (gl - 0.945) * 18 * clamp(E * 1.3) * (0.5 + hash(x, y, 4));
    const i = (y * W + x) * 3;
    const hz = sstep(hyPx, hyPx + 5 * S, y);
    const albedo = 0.92;
    cur[i] = lerp(cur[i], albedo * (amb * 0.55 + E * WARM[0]) + sp * 1.0, hz);
    cur[i + 1] = lerp(cur[i + 1], albedo * (amb * 0.82 + E * WARM[1]) + sp * 0.82, hz);
    cur[i + 2] = lerp(cur[i + 2], albedo * (amb * 1.35 + E * WARM[2]) + sp * 0.55, hz);
  }
}
// distant haze at the horizon line
for (let y = Math.floor(hyPx - 40 * S); y < Math.floor(hyPx + 60 * S); y++) for (let x = 0; x < W; x++) {
  const k = Math.exp(-Math.pow((y - hyPx) / (28 * S), 2)) * 0.5, i = (y * W + x) * 3;
  cur[i] += 0.07 * k; cur[i + 1] += 0.075 * k; cur[i + 2] += 0.12 * k;
}

// ---------- 3. volumetric light cone and haze (additive) ----------
{
  const half = 0.62;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = x - LX, dy = y - HEADY;
    const i = (y * W + x) * 3;
    const d = Math.hypot(dx, dy) / H;
    let g = Math.exp(-d / 0.05) * 0.38 + Math.exp(-d / 0.2) * 0.2 + Math.exp(-d / 0.6) * 0.12;
    if (dy > 0) {
      const ang = Math.atan2(Math.abs(dx), dy);
      const cone = sstep(half, half * 0.25, ang);
      const along = Math.exp(-(dy / H) / 0.5) * sstep(0, 0.05, dy / H) * sstep(FOOT, FOOT - 0.22 * H, y);
      const haze = 0.7 + 0.5 * fbm(x / (330 * S), y / (260 * S), 61);
      g += cone * along * 0.34 * haze;
    }
    cur[i] += WARM[0] * g * 0.62; cur[i + 1] += WARM[1] * g * 0.5; cur[i + 2] += WARM[2] * g * 0.34;
  }
}

// ---------- 4. the street lamp ----------
function put(x, y, r, g, b, a) {
  if (x < 0 || y < 0 || x >= W || y >= H || a <= 0) return;
  const i = (y * W + x) * 3;
  cur[i] = lerp(cur[i], r, a); cur[i + 1] = lerp(cur[i + 1], g, a); cur[i + 2] = lerp(cur[i + 2], b, a);
}
{
  // pole
  const topY = HEADY + 150 * S;
  for (let y = Math.floor(topY); y <= Math.ceil(FOOT); y++) {
    const t = (y - topY) / (FOOT - topY);
    let hw = lerp(8, 15, Math.pow(t, 0.8)) * S;
    // decorative collars
    for (const c of [0.0, 0.07, 0.62]) hw += 6 * S * Math.exp(-Math.pow((t - c) / 0.007, 2));
    if (t > 0.9) hw += (t - 0.9) * 150 * S;                    // flared base
    for (let x = Math.floor(LX - hw - 2); x <= Math.ceil(LX + hw + 2); x++) {
      const u = (x - LX) / hw;
      const cov = clamp((hw - Math.abs(x - LX)) + 0.5);
      if (cov <= 0) continue;
      const lampLight = Math.exp(-(y - topY) / (210 * S)) * 1.0 + Math.exp(-(FOOT - y) / (60 * S)) * 0.25;
      const cyl = 0.5 + 0.5 * (-u * 0.3 + (1 - u * u) * 0.7);
      const warm = lampLight * cyl;
      put(x, y, 0.02 + WARM[0] * warm * 0.55, 0.027 + WARM[1] * warm * 0.4, 0.045 + WARM[2] * warm * 0.28 + 0.01, cov);
    }
  }
  // snow built up on the base collar
  for (let k = -1; k <= 1; k += 2) for (let x = 0; x < 40 * S; x++) put(Math.round(LX + k * (14 * S + x)), Math.round(FOOT - 6 * S + x * 0.12), 0.55, 0.62, 0.78, clamp(1 - x / (40 * S)) * 0.8);

  // lantern: bottom plate, glass body, roof
  const bw0 = 52 * S, bw1 = 84 * S;                             // half widths at bottom / top of glass
  const gy0 = HEADY - 108 * S, gy1 = HEADY + 96 * S;
  const bulbX = LX, bulbY = HEADY - 4 * S;
  for (let y = Math.floor(gy0 - 70 * S); y <= Math.ceil(gy1 + 30 * S); y++) for (let x = Math.floor(LX - 120 * S); x <= Math.ceil(LX + 120 * S); x++) {
    const ty = (y - gy0) / (gy1 - gy0);
    const dx = x - LX;
    // glass
    if (ty >= 0 && ty <= 1) {
      const hw = lerp(bw1, bw0, ty);
      const cov = clamp(hw - Math.abs(dx) + 0.5);
      if (cov > 0) {
        const u = dx / hw;
        const bd = Math.hypot(x - bulbX, (y - bulbY) * 0.85) / S;
        const core = Math.exp(-bd / 22) * 2.4;
        const glass = lerp(0.9, 0.5, Math.abs(u)) * (0.75 + 0.25 * Math.sin(ty * 3.14));
        const v = glass + core;
        const frost = 0.92 + 0.1 * vnoise(x * 0.2 / S, y * 0.2 / S, 5);
        put(x, y, 1.15 * v * frost, 0.8 * v * frost, 0.38 * v * frost + core * 0.35, cov);
        // frame bars
        const bar = Math.max(Math.exp(-Math.pow((Math.abs(u) - 0.985) / (0.035), 2)), Math.exp(-Math.pow((Math.abs(u) - 0.34) / 0.02, 2)) * 0.78);
        if (bar > 0.01) put(x, y, 0.03 + 0.1 * (1 - ty), 0.03 + 0.07 * (1 - ty), 0.045, cov * clamp(bar));
      }
    }
    // bottom plate
    const py = (y - gy1) / (14 * S);
    if (py >= 0 && py <= 1) {
      const hw = bw0 + 14 * S * (1 - py) + 10 * S;
      const cov = clamp(hw - Math.abs(dx) + 0.5);
      if (cov > 0) put(x, y, 0.04 + 0.28 * (1 - py), 0.035 + 0.18 * (1 - py), 0.04 + 0.08 * (1 - py), cov);
    }
    // roof (pagoda cap)
    const ry = (gy0 - y) / (62 * S);
    if (ry >= -0.12 && ry <= 1) {
      const hw = lerp(bw1 + 28 * S, 18 * S, Math.pow(Math.max(0, ry), 0.8)) + (ry < 0 ? 0 : 0);
      const cov = clamp(hw - Math.abs(dx) + 0.5);
      if (cov > 0) {
        const warmUnder = Math.exp(-Math.max(0, ry + 0.12) * 4.5) * 0.55;
        put(x, y, 0.025 + WARM[0] * warmUnder * 0.9, 0.03 + WARM[1] * warmUnder * 0.55, 0.05 + WARM[2] * warmUnder * 0.25, cov);
      }
    }
  }
  // snow cap on the roof: lumpy mound, warm underlit
  const capY = gy0 - 50 * S;
  for (let y = Math.floor(capY - 70 * S); y <= Math.ceil(capY + 24 * S); y++) for (let x = Math.floor(LX - 130 * S); x <= Math.ceil(LX + 130 * S); x++) {
    const dx = (x - LX) / S;
    const prof = Math.max(0, 1 - Math.pow(Math.abs(dx) / 112, 2.2));
    const lump = 0.7 + 0.45 * vnoise(dx * 0.045 + 5, 1, 91) + 0.2 * vnoise(dx * 0.15, 3, 92);
    const topEdge = capY - 62 * S * Math.pow(prof, 0.75) * lump;
    const botEdge = capY + 16 * S * Math.pow(prof, 0.5);
    const cov = clamp(y - topEdge + 0.5) * clamp(botEdge - y + 0.5);
    if (cov <= 0 || prof <= 0) continue;
    const t = clamp((y - topEdge) / Math.max(1, botEdge - topEdge));
    const sky = 0.2 + 0.3 * (1 - t), under = Math.pow(t, 2.2);
    put(x, y, 0.2 * sky + 1.0 * under * 0.95 + 0.04, 0.27 * sky + 0.7 * under * 0.82 + 0.05, 0.42 * sky + 0.4 * under * 0.7 + 0.08, cov);
  }
  // finial
  for (let y = Math.floor(capY - 110 * S); y < capY - 40 * S; y++) { const hw = 6 * S * (1 - (y - (capY - 110 * S)) / (70 * S) * 0.4); for (let x = Math.floor(LX - hw); x <= LX + hw; x++) put(x, y, 0.03, 0.035, 0.06, clamp(hw - Math.abs(x - LX) + 0.5)); }
}

// ---------- 5. snowfall ----------
const flakes = new Float32Array(W * H * 3);
const ZF = 0.52;
function flake(cx, cy, rb, coc, I, col, elong, ang) {
  const r = Math.sqrt(rb * rb + coc * coc);
  const R = r * Math.max(1, elong) + 1.5;
  const amp = I * Math.pow(rb / r, 2);
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const x0 = Math.max(0, Math.floor(cx - R)), x1 = Math.min(W - 1, Math.ceil(cx + R));
  const y0 = Math.max(0, Math.floor(cy - R)), y1 = Math.min(H - 1, Math.ceil(cy + R));
  const bok = coc > 3 * S;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const dx = x - cx, dy = y - cy;
    const u = (dx * ca + dy * sa) / elong, v = -dx * sa + dy * ca;
    const d = Math.hypot(u, v) / r;
    let w;
    if (bok) w = (0.62 + 0.5 * sstep(0.5, 0.95, d)) * clamp((1 - d) * r / 1.2 + 0.5);
    else w = clamp((1 - d) * r / 1.0 + 0.5) * (1 - 0.35 * d);
    if (w <= 0) continue;
    const i = (y * W + x) * 3;
    flakes[i] += col[0] * amp * w; flakes[i + 1] += col[1] * amp * w; flakes[i + 2] += col[2] * amp * w;
  }
}
function lampLight(px, py, z) {
  const dx = (px - LX) / H, dy = (py - HEADY) / H, dz = (z - ZF) * 0.9;
  const d2 = dx * dx + dy * dy + dz * dz;
  return 1 / (1 + d2 / 0.018) * 0.85 + 0.045;
}
const nFar = 16000, nMid = 6500, nNear = 420;
const total = nFar + nMid + nNear;
for (let k = 0; k < total; k++) {
  let z, rb, coc;
  if (k < nFar) { z = 0.75 + 0.25 * rnd(); rb = lerp(1.7, 1.1, (z - 0.75) / 0.25) * S; coc = 0.8 * S + 9 * S * (z - ZF); }
  else if (k < nFar + nMid) { z = 0.36 + 0.4 * rnd(); rb = lerp(3.4, 1.9, (z - 0.36) / 0.4) * S; coc = (z < ZF ? 22 * (ZF - z) : 11 * (z - ZF)) * S; }
  else { z = 0.02 + 0.2 * rnd(); rb = lerp(7, 5, z / 0.22) * S; coc = (24 + 90 * (ZF - z)) * S * 0.62; }
  const px = rnd() * W, py = (rnd() * 1.08 - 0.04) * H;
  const lit = lampLight(px, py, z);
  const cool = [0.55, 0.72, 1.0], warm = [1.0, 0.78, 0.5];
  const t = clamp((lit - 0.05) * 1.25);
  const col = [lerp(cool[0], warm[0], t), lerp(cool[1], warm[1], t), lerp(cool[2], warm[2], t)];
  let I = lit * (k < nFar ? 1.25 : k < nFar + nMid ? 2.1 : 1.45) * (0.55 + 0.9 * rnd());
  if (k >= nFar + nMid) I *= 0.85;
  const calm = 0.62 + 0.38 * sstep(0.12, 0.4, px / W);            // quieter left third
  flake(px, py, rb, coc, I * calm, col, k >= nFar + nMid ? 1.12 : 1 + 0.5 * (k < nFar ? 1 : 0.5), 0.55 + (rnd() - 0.5) * 0.25);
}
for (let i = 0; i < cur.length; i++) cur[i] += flakes[i];

// ---------- 6. tone map, vignette, bloom, grain ----------
const fin = Buffer.alloc(W * H * 3);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = (y * W + x) * 3;
  const vx = x / W - 0.5, vy = y / H - 0.5;
  const vig = 1 - 0.42 * clamp((vx * vx + vy * vy) * 1.9);
  const g = (rnd() + rnd() - 1) * 3.0;
  for (let c = 0; c < 3; c++) {
    const v = cur[i + c] * vig;
    const tm = v / (1 + 0.5 * v);
    fin[i + c] = clamp(Math.round(Math.pow(clamp(tm * 1.55), 0.86) * 255 + g), 0, 255);
  }
}
const base = await sharp(fin, { raw: { width: W, height: H, channels: 3 } }).png().toBuffer();
const glow1 = await sharp(base).blur(Math.max(1, 14 * S)).linear(0.3, 0).toBuffer();
const glow2 = await sharp(base).blur(Math.max(1, 70 * S)).linear(0.3, 0).toBuffer();
await sharp(base).composite([{ input: glow1, blend: 'screen' }, { input: glow2, blend: 'screen' }]).png().toFile(out);
console.log('wrote', out, W, H);
