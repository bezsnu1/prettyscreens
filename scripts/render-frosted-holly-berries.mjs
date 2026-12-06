#!/usr/bin/env node
// Code-rendered 1440x3120 phone wallpaper: a frost-dusted holly sprig with red berries at night.
// Technique: per-leaf analytic model in a leaf-local frame (toothed margin from a sawtooth profile, cupped blade with a
// folded midrib and puckering, so a height field gives per-pixel normals), glossy diffuse + specular shading, lateral veins,
// hoarfrost from threshold fBm biased to margins plus ridged-noise crystals and glints, cold rim light. Berries are shaded
// spheres (subsurface warm term, Fresnel rim, window highlight, frost cap, dark calyx dot). Painter order with soft
// contact shadows; three depth layers (near/far blurred, middle sharp) over a deep teal night with warm bokeh, then bloom + grain.
// Usage: node scripts/render-frosted-holly-berries.mjs <out.png> [scale]
import sharp from 'sharp';

const S = Number(process.argv[3] || 1);
const W = Math.round(1440 * S), H = Math.round(3120 * S);
const out = process.argv[2] || 'holly.png';
let seed = 90210;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (a, b, c = 0) => { let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 1274126177)) >>> 0; h = (Math.imul(h ^ (h >>> 13), 1274126177)) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vnoise = (x, y, z = 0) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi; const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy); const a = hash(xi, yi, z), b = hash(xi + 1, yi, z), c = hash(xi, yi + 1, z), d = hash(xi + 1, yi + 1, z); return lerp(lerp(a, b, sx), lerp(c, d, sx), sy); };
const fbm = (x, y, z = 0) => vnoise(x, y, z) * 0.5 + vnoise(x * 2.03, y * 2.03, z + 7) * 0.27 + vnoise(x * 4.1, y * 4.1, z + 13) * 0.15 + vnoise(x * 8.3, y * 8.3, z + 19) * 0.08;
const norm3 = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };

const LIGHT = norm3(-0.55, -0.6, 0.58);
const HALF = norm3(LIGHT[0], LIGHT[1], LIGHT[2] + 1);

// ---------- layers (premultiplied-free float RGBA, painter 'over') ----------
const mkLayer = () => new Float32Array(W * H * 4);
function put(L, i, r, g, b, a) {
  if (a <= 0) return;
  const o = i * 4, ia = 1 - a, da = L[o + 3];
  const na = a + da * ia;
  L[o] = (r * a + L[o] * da * ia) / na; L[o + 1] = (g * a + L[o + 1] * da * ia) / na; L[o + 2] = (b * a + L[o + 2] * da * ia) / na; L[o + 3] = na;
}

function toothed(u, side, phase, teeth) {
  const f = (u * teeth + phase + (side > 0 ? 0 : 0.5)) % 1;
  const s = 1 - Math.abs(f - 0.5) * 2;
  return 0.6 + 0.4 * Math.pow(s, 1.5);
}
const bodyW = (u) => Math.pow(Math.sin(Math.PI * Math.pow(u, 0.72)), 1.05);

function leaf(L, cx, cy, ang, Ln, Wn, o = {}) {
  const { soft = 1.1, shadow = false, phase = rnd(), tilt = [0, 0], teeth = 5, bright = 1, frostAmt = 1, salt = 1, teethAmp = 1 } = o;
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const R = Ln + Wn + 40 + (shadow ? 40 : 0);
  const x0 = Math.max(0, Math.floor(cx - R)), x1 = Math.min(W - 1, Math.ceil(cx + R));
  const y0 = Math.max(0, Math.floor(cy - R)), y1 = Math.min(H - 1, Math.ceil(cy + R));
  const sh = shadow ? [10 * S, 16 * S] : [0, 0];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const dx = x - cx - sh[0], dy = y - cy - sh[1];
    const along = dx * ca + dy * sa, across = -dx * sa + dy * ca;
    const u = along / Ln;
    if (u < 0 || u > 1) continue;
    const side = across >= 0 ? 1 : -1;
    const tooth = 1 - teethAmp * (1 - toothed(u, side, phase, teeth)) * Math.pow(Math.sin(Math.PI * u), 0.4);
    const halfw = Wn * bodyW(u) * tooth;
    const edge = halfw - Math.abs(across);
    const cov = clamp(edge / soft + 0.5);
    if (cov <= 0) continue;
    const i = y * W + x;
    if (shadow) { put(L, i, 0, 4, 8, cov * 0.5); continue; }
    const v = clamp(across / Math.max(halfw, 1e-3), -1, 1);
    // height field (leaf frame): cupped blade, folded midrib, puckering waves
    const hgt = (uu, vv) => (1 - vv * vv) * 0.9 - 0.35 * Math.exp(-Math.pow(vv / 0.14, 2)) + 0.16 * Math.sin(uu * 17 + phase * 6.28) * vv + 0.12 * Math.sin(uu * 6 + phase * 3);
    const e = 0.01;
    const dhu = (hgt(u + e, v) - hgt(u - e, v)) / (2 * e) / Ln * Wn * 0.55;
    const dhv = (hgt(u, v + e) - hgt(u, v - e)) / (2 * e) / Math.max(halfw, 4) * Wn * 0.55;
    let na = -dhu + tilt[0], nb = -dhv * 1 + tilt[1];
    let nx = na * ca - nb * sa, ny = na * sa + nb * ca;
    const [Nx, Ny, Nz] = norm3(nx, ny, 1);
    const ndl = clamp(Nx * LIGHT[0] + Ny * LIGHT[1] + Nz * LIGHT[2]);
    const ndh = clamp(Nx * HALF[0] + Ny * HALF[1] + Nz * HALF[2]);
    // albedo
    const vein = Math.exp(-Math.pow(Math.sin(Math.PI * (u * 9 - Math.abs(v) * 1.5)) / 0.12, 2)) * (1 - v * v) * 0.5;
    const mid = Math.exp(-Math.pow(v / 0.05, 2)) * sstep(0.02, 0.15, u) * (1 - u * 0.5);
    const gt = clamp(0.25 + 0.75 * ndl);
    let r = lerp(6, 34, gt) + vein * 30 + mid * 90, g = lerp(40, 118, gt) + vein * 50 + mid * 100, b = lerp(30, 66, gt) + vein * 20 + mid * 40;
    r *= bright; g *= bright; b *= bright;
    // cool sky fill from above-left on the cupped surface
    const sky = clamp(-Ny * 0.5 + 0.5) * 0.35;
    b += sky * 50; g += sky * 20;
    // gloss
    const spec = Math.pow(ndh, 38) * 0.95 * (1 - mid * 0.5);
    r += spec * 190; g += spec * 220; b += spec * 255;
    // rim light on the margin
    const rim = Math.exp(-edge / (7 * S)) * 0.45;
    r += rim * 70; g += rim * 130; b += rim * 190;
    // hoarfrost
    const ex = Math.pow(Math.abs(v), 2.2);
    const fl = fbm(x * 0.011 / S * S, y * 0.011, salt) + 0.55 * ex + 0.2 * (1 - u) * 0.3 - 0.12;
    let fr = sstep(0.5, 0.78, fl) * frostAmt;
    fr = Math.min(1, fr + ex * ex * 0.35 * frostAmt);
    const ridged = 1 - Math.abs(2 * vnoise(x * 0.28 / S, y * 0.28 / S, salt + 3) - 1);
    const needles = Math.pow(ridged, 5);
    const crystal = fr * (0.45 + 0.6 * needles);
    const glint = Math.pow(vnoise(x * 0.8 / S, y * 0.8 / S, salt + 9), 16) * 5 * fr;
    const fc = 0.45 + 0.65 * (0.35 + 0.65 * ndl);
    const fa = clamp(crystal * 0.9);
    r = lerp(r, 205 * fc + glint * 60, fa); g = lerp(g, 228 * fc + glint * 60, fa); b = lerp(b, 250 * fc + glint * 60, fa);
    put(L, i, clamp(r, 0, 255), clamp(g, 0, 255), clamp(b, 0, 255), cov);
  }
}

function berry(L, cx, cy, R, o = {}) {
  const { soft = 1.1, shadow = false, frost = 1 } = o;
  const Rr = R + 30;
  const sh = shadow ? [12 * S, 18 * S] : [0, 0];
  for (let y = Math.max(0, Math.floor(cy - Rr)); y <= Math.min(H - 1, Math.ceil(cy + Rr)); y++)
    for (let x = Math.max(0, Math.floor(cx - Rr)); x <= Math.min(W - 1, Math.ceil(cx + Rr)); x++) {
      const dx = (x - cx - sh[0]) / R, dy = (y - cy - sh[1]) / R;
      const rr = Math.hypot(dx, dy);
      const cov = clamp((1 - rr) * R / soft + 0.5);
      if (cov <= 0) continue;
      const i = y * W + x;
      if (shadow) { put(L, i, 0, 3, 8, cov * 0.55 * (1 - 0.4 * rr)); continue; }
      const nz = Math.sqrt(Math.max(0, 1 - rr * rr));
      const ndl = clamp(dx * LIGHT[0] + dy * LIGHT[1] + nz * LIGHT[2]);
      const ndh = clamp(dx * HALF[0] + dy * HALF[1] + nz * HALF[2]);
      const fres = Math.pow(1 - nz, 3);
      // red body with warm subsurface glow near the terminator
      const sss = Math.exp(-Math.pow((ndl - 0.25) / 0.3, 2)) * 0.5;
      let r = 40 + 190 * ndl + 70 * sss, g = 3 + 22 * ndl + 8 * sss, b = 8 + 20 * ndl;
      // cool ambient on the shadow side (reflects blue night)
      const amb = clamp(dx * 0.5 + dy * 0.5) * 0.5 * (1 - ndl);
      b += amb * 60; r += amb * 10;
      // window highlight + small secondary glint
      const hx = dx + 0.38, hy = dy + 0.42;
      const win = Math.exp(-Math.pow(hx / 0.2, 2) - Math.pow(hy / 0.13, 2)) * 1.2;
      const win2 = Math.exp(-(Math.pow((dx - 0.42) / 0.07, 2) + Math.pow((dy - 0.35) / 0.07, 2))) * 0.5;
      const spec = Math.pow(ndh, 90) * 0.8 + win + win2;
      r += spec * 230; g += spec * 235; b += spec * 245;
      r += fres * 60; g += fres * 110; b += fres * 190;
      // calyx: tiny dark star at the bottom-right
      const cxn = dx - 0.2, cyn = dy - 0.28;
      const cal = Math.exp(-(cxn * cxn + cyn * cyn) / 0.006);
      r = lerp(r, 20, cal * 0.9); g = lerp(g, 14, cal * 0.9); b = lerp(b, 10, cal * 0.9);
      // frost cap on the top-left
      const up = clamp(-dy * 0.7 - dx * 0.2 + 0.1);
      const fl = fbm(x * 0.03 / S, y * 0.03 / S, 31) + up * 0.7 - 0.55;
      const fr = sstep(0.28, 0.6, fl) * frost * (0.5 + 0.5 * Math.pow(vnoise(x * 0.3 / S, y * 0.3 / S, 4), 0.5));
      const fcol = 0.55 + 0.5 * ndl;
      r = lerp(r, 215 * fcol, fr * 0.85); g = lerp(g, 232 * fcol, fr * 0.85); b = lerp(b, 250 * fcol, fr * 0.85);
      put(L, i, clamp(r, 0, 255), clamp(g, 0, 255), clamp(b, 0, 255), cov);
    }
}

function stem(L, x0, y0, x1, y1, w, o = {}) {
  const { shadow = false } = o;
  const minx = Math.max(0, Math.floor(Math.min(x0, x1) - w - 30)), maxx = Math.min(W - 1, Math.ceil(Math.max(x0, x1) + w + 30));
  const miny = Math.max(0, Math.floor(Math.min(y0, y1) - w - 30)), maxy = Math.min(H - 1, Math.ceil(Math.max(y0, y1) + w + 30));
  const sx = shadow ? 8 * S : 0, sy = shadow ? 12 * S : 0;
  const vx = x1 - x0, vy = y1 - y0, len2 = vx * vx + vy * vy;
  for (let y = miny; y <= maxy; y++) for (let x = minx; x <= maxx; x++) {
    const px = x - sx - x0, py = y - sy - y0;
    const t = clamp((px * vx + py * vy) / len2);
    const d = Math.hypot(px - vx * t, py - vy * t);
    const ww = w * (1 - 0.25 * t);
    const cov = clamp((ww - d) / 1.1 + 0.5);
    if (cov <= 0) continue;
    const i = y * W + x;
    if (shadow) { put(L, i, 0, 3, 8, cov * 0.45); continue; }
    const nn = clamp(1 - d / ww);
    const lit = 0.3 + 0.7 * clamp(nn * 0.7 + 0.35 * (-(vy / Math.sqrt(len2)) * 0.5 + 0.3));
    const fr = sstep(0.55, 0.8, fbm(x * 0.02, y * 0.02, 77)) * 0.5;
    put(L, i, lerp(58 * lit + 20, 200, fr), lerp(50 * lit + 24, 225, fr), lerp(36 * lit + 20, 245, fr), cov);
  }
}

// ---------- background ----------
const bg = new Float32Array(W * H * 3);
for (let y = 0; y < H; y++) {
  const Y = y / H;
  for (let x = 0; x < W; x++) {
    const X = x / W;
    const v = fbm(X * 3, Y * 5, 2);
    // deep teal-navy night, slightly lighter low centre where the sprig sits
    const glow = Math.exp(-(Math.pow((X - 0.55) / 0.55, 2) + Math.pow((Y - 0.55) / 0.3, 2)));
    const i = (y * W + x) * 3;
    bg[i] = lerp(4, 16, glow) + v * 6; bg[i + 1] = lerp(14, 52, glow) + v * 12 + Y * 4; bg[i + 2] = lerp(26, 70, glow) + v * 16;
  }
}
// warm / cool bokeh discs (distant lights through falling snow)
const discs = [];
for (let k = 0; k < 90; k++) {
  const X = rnd(), Y = rnd();
  if (Y > 0.88 && rnd() < 0.7) continue;
  const R = lerp(14, 70, Math.pow(rnd(), 1.8)) * S;
  const pal = [[255, 170, 70], [255, 120, 60], [255, 215, 140], [120, 200, 230], [230, 90, 80]][Math.floor(rnd() * 5)];
  discs.push({ x: X * W, y: Y * H, R, c: pal, a: lerp(0.06, 0.26, rnd()) * (Y < 0.25 ? 0.35 : 1) });
}
for (const d of discs) {
  for (let y = Math.max(0, Math.floor(d.y - d.R - 2)); y <= Math.min(H - 1, Math.ceil(d.y + d.R + 2)); y++)
    for (let x = Math.max(0, Math.floor(d.x - d.R - 2)); x <= Math.min(W - 1, Math.ceil(d.x + d.R + 2)); x++) {
      const r = Math.hypot(x - d.x, y - d.y) / d.R;
      if (r > 1.03) continue;
      const a = d.a * (0.7 + 0.3 * sstep(0.7, 1, r)) * clamp((1.03 - r) / 0.04);
      const i = (y * W + x) * 3;
      bg[i] += d.c[0] * a; bg[i + 1] += d.c[1] * a; bg[i + 2] += d.c[2] * a;
    }
}

// ---------- scene: a diagonal sprig, focus on the middle ----------
const P0 = [0.04 * W, 0.80 * H], P1 = [0.40 * W, 0.78 * H], P2 = [0.90 * W, 0.40 * H];
const bez = (t) => [(1 - t) * (1 - t) * P0[0] + 2 * (1 - t) * t * P1[0] + t * t * P2[0], (1 - t) * (1 - t) * P0[1] + 2 * (1 - t) * t * P1[1] + t * t * P2[1]];
const dir = (t) => { const a = bez(t - 0.01), b = bez(t + 0.01); return Math.atan2(b[1] - a[1], b[0] - a[0]); };
const layers = { far: mkLayer(), mid: mkLayer(), near: mkLayer() };

const nodes = [
  { t: 0.18, layer: 'near', len: 560, wid: 190 },
  { t: 0.36, layer: 'mid', len: 520, wid: 175 },
  { t: 0.56, layer: 'mid', len: 500, wid: 170 },
  { t: 0.76, layer: 'mid', len: 470, wid: 160 },
  { t: 0.94, layer: 'far', len: 440, wid: 150 },
];
// twig first (mid), plus far-layer leaves from a second, out-of-focus twig
const twigPts = []; for (let t = 0; t <= 1.0001; t += 0.05) twigPts.push(bez(t));
for (const pass of ['shadow', 'draw']) for (let k = 0; k < twigPts.length - 1; k++) {
  const w = lerp(20, 9, k / twigPts.length) * S;
  stem(layers.mid, ...twigPts[k], ...twigPts[k + 1], w, { shadow: pass === 'shadow' });
}
const leafSpecs = [];
for (const n of nodes) {
  const [px, py] = bez(n.t), d = dir(n.t);
  for (const sgn of [-1, 1]) {
    const a = d + sgn * lerp(0.85, 1.3, rnd()) + (rnd() - 0.5) * 0.2;
    const len = n.len * lerp(0.9, 1.08, rnd()) * S, wid = n.wid * lerp(0.9, 1.08, rnd()) * S;
    leafSpecs.push({ layer: n.layer, px, py, a, len, wid, t: n.t });
  }
}
// extra out-of-focus leaves
for (const e of [
  { layer: 'far', px: 0.80 * W, py: 0.17 * H, a: 2.2, len: 520, wid: 170 },
  { layer: 'far', px: 0.12 * W, py: 0.30 * H, a: 0.5, len: 480, wid: 160 },
  { layer: 'near', px: 1.0 * W, py: 0.86 * H, a: 2.9, len: 560, wid: 190 },
]) leafSpecs.push({ ...e, len: e.len * S, wid: e.wid * S });
leafSpecs.sort((a, b) => ({ far: 0, mid: 1, near: 2 }[a.layer] - { far: 0, mid: 1, near: 2 }[b.layer]) || a.t - b.t);
let li = 0;
for (const sp of leafSpecs) {
  const L = layers[sp.layer];
  const tilt = [(rnd() - 0.5) * 0.5, (rnd() - 0.5) * 0.5];
  const o = { phase: rnd(), tilt, salt: 10 + li, bright: sp.layer === 'mid' ? 1 : 0.8, soft: 1.1 };
  leaf(L, sp.px, sp.py, sp.a, sp.len, sp.wid, { ...o, shadow: true });
  leaf(L, sp.px, sp.py, sp.a, sp.len, sp.wid, o);
  li++;
}
// berry cluster at the middle node (sharp)
const [bx, by] = bez(0.5);
const cluster = [[-40, 70, 80], [66, 118, 76], [-112, 170, 70], [24, 212, 78], [112, 36, 68]];
const nodeAt = [bx, by];
for (const [ox, oy] of cluster) stem(layers.mid, nodeAt[0], nodeAt[1], bx + ox * S, by + oy * S, 5 * S, {});
for (const [ox, oy, r] of cluster) berry(layers.mid, bx + ox * S, by + oy * S, r * S, { shadow: true });
for (const [ox, oy, r] of cluster) berry(layers.mid, bx + ox * S, by + oy * S, r * S, {});
// a few far, defocused berries
berry(layers.far, 0.78 * W, 0.30 * H, 54 * S, {}); berry(layers.far, 0.86 * W, 0.34 * H, 48 * S, {});

// ---------- composite ----------
const bgBuf = Buffer.alloc(W * H * 3);
for (let i = 0; i < bg.length; i++) bgBuf[i] = clamp(Math.round(bg[i]), 0, 255);
let cur = await sharp(bgBuf, { raw: { width: W, height: H, channels: 3 } }).png().toBuffer();
const layerPng = async (L, blur) => {
  const px = Buffer.alloc(W * H * 4);
  for (let i = 0; i < W * H; i++) { const o = i * 4; px[o] = clamp(Math.round(L[o]), 0, 255); px[o + 1] = clamp(Math.round(L[o + 1]), 0, 255); px[o + 2] = clamp(Math.round(L[o + 2]), 0, 255); px[o + 3] = clamp(Math.round(L[o + 3] * 255), 0, 255); }
  let s = sharp(px, { raw: { width: W, height: H, channels: 4 } });
  if (blur > 0) s = s.blur(blur);
  return s.png().toBuffer();
};
for (const [name, blur] of [['far', 11 * S], ['mid', 0], ['near', 26 * S]]) {
  cur = await sharp(cur).composite([{ input: await layerPng(layers[name], blur), blend: 'over' }]).png().toBuffer();
}

// bloom, vignette, grain
const fin = await sharp(cur).removeAlpha().raw().toBuffer();
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = (y * W + x) * 3;
  const vx = x / W - 0.5, vy = y / H - 0.5;
  const vig = 1 - 0.45 * clamp((vx * vx * 1.4 + vy * vy * 0.7) * 1.8);
  const g = (rnd() + rnd() - 1) * 3;
  for (let c = 0; c < 3; c++) fin[i + c] = clamp(Math.round(fin[i + c] * vig + g), 0, 255);
}
const baseOut = await sharp(fin, { raw: { width: W, height: H, channels: 3 } }).png().toBuffer();
const bright = await sharp(baseOut).linear(1.6, -170).blur(Math.max(1, 18 * S)).toBuffer();
await sharp(baseOut).composite([{ input: bright, blend: 'screen' }]).png().toFile(out);
console.log('wrote', out, W, H);
