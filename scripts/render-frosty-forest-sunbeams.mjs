#!/usr/bin/env node
// Code-rendered phone wallpaper (1440x3120): low winter sun behind a frosty pine forest, light shafts, long blue shadows on snow.
// Technique: ~70 perspective-projected leaning trunks (painter's order, defocus-dependent edge softness, backlit rim light,
// snow plastered on one side, fog by depth tinted by the sun glow), a snow ground plane with ripple normals and analytic
// trunk shadows (ray-vs-circle test in the top-down map, penumbra grows with distance), radial-march god rays computed
// from the occlusion mask with angular streak noise, and drifting ice dust. Single thread, plain JS + sharp for PNG.
// Usage: node scripts/render-frosty-forest-sunbeams.mjs <out.png>   (SCALE=0.25 for a quick preview)
const SCALE = Number(process.env.SCALE || 1);
const W = Math.round(1440 * SCALE), H = Math.round(3120 * SCALE);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const sm = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash2 = (a, b) => { let h = (a * 374761393 + b * 668265263 + 1013) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const n2 = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi; fx = fx * fx * fx * (fx * (fx * 6 - 15) + 10); fy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  return lerp(lerp(hash2(xi, yi), hash2(xi + 1, yi), fx), lerp(hash2(xi, yi + 1), hash2(xi + 1, yi + 1), fx), fy); };
const fbm = (x, y, o = 4) => { let a = 0.5, s = 0, f = 1; for (let k = 0; k < o; k++) { s += a * n2(x * f + k * 17.3, y * f - k * 9.1); f *= 2.02; a *= 0.5; } return s; };
let seed = 90210; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

const f = 1.1 * W, cx = W / 2, hy = 0.62 * H, camH = 1.6;
const sx = 0.6 * W, sy = 0.36 * H;
const ax = (sx - cx) / f, el = (hy - sy) / f;              // sun direction in camera space (x, up) with z = 1
const sl = Math.hypot(ax, el, 1), SUN = [ax / sl, el / sl, 1 / sl];
const azl = Math.hypot(ax, 1), AZ = [ax / azl, 1 / azl];   // horizontal sun direction (x, z)
const SHADOW_LEN = 26;

const COOL = [0.2, 0.3, 0.5], WARM = [1.55, 0.95, 0.5], TOP = [0.05, 0.1, 0.27];
function glowAt(x, y) { const dx = (x - sx) / W, dy = (y - sy) / W * 0.8; return Math.exp(-(dx * dx + dy * dy) / (2 * 0.3 * 0.3)); }
function fogCol(x, y) {
  const g = glowAt(x, y), band = Math.exp(-(((y - hy) / (0.09 * H)) ** 2)) * 0.45;
  const gg = clamp(Math.pow(g, 1.15) + band * (0.35 + 0.65 * g));
  let c = [lerp(COOL[0], WARM[0], gg), lerp(COOL[1], WARM[1], gg), lerp(COOL[2], WARM[2], gg)];
  const t = Math.pow(clamp(1 - y / hy), 1.6) * 0.75 * (1 - 0.7 * g);
  return c.map((v, i) => lerp(v, TOP[i], t));
}
const fogAmt = (Z) => 1 - Math.exp(-Z * 0.034);

// --- trunks ---------------------------------------------------------------
const trunks = [];
const place = (Z, X, r, o = {}) => trunks.push({ Z, X, r, lean: (rnd() - 0.5) * 0.05, ph: rnd() * 6.28, seed: rnd() * 100, ...o });
place(5.2, -1.15, 0.3, { lean: 0.012 });            // hero trunk, left of centre
place(2.7, 1.28, 0.27, { lean: -0.01 });            // blurred foreground trunks at the edges
place(2.3, -1.6, 0.3, { lean: 0.015 });
for (let tries = 0; tries < 900 && trunks.length < 90; tries++) {
  const Z = 3.4 + Math.pow(rnd(), 1.25) * 60, X = (rnd() * 2 - 1) * 0.55 * Z, r = 0.12 + rnd() * 0.17 + (Z < 10 ? 0.04 : 0);
  const xs = cx + f * X / Z;
  if (Z > 7 && Math.abs(xs - sx) < 0.045 * W) continue;       // keep the sun visible
  if (trunks.some(t => Math.hypot(t.X - X, t.Z - Z) < t.r + r + 0.7)) continue;
  place(Z, X, r);
}
const order = [...trunks].sort((a, b) => b.Z - a.Z);

const col = new Float32Array(W * H * 3), occ = new Float32Array(W * H);
const put = (i, c) => { col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2]; };

// --- sky ------------------------------------------------------------------
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const c = fogCol(x, y);
  const dx = x - sx, dy = y - sy, d = Math.hypot(dx, dy);
  const core = Math.exp(-(d * d) / (2 * (0.011 * W) ** 2)) * 28, mid = Math.exp(-d / (0.05 * W)) * 2.6, halo = Math.exp(-d / (0.3 * W)) * 0.4;
  const k = core + mid + halo, nb = 1 + 0.06 * (fbm(x * 0.004 / SCALE, y * 0.012 / SCALE, 3) - 0.5);
  put(y * W + x, [c[0] * nb + k * 1.0, c[1] * nb + k * 0.82, c[2] * nb + k * 0.5]);
}

// --- ground ---------------------------------------------------------------
const shadowTrunks = trunks.map(t => ({ X: t.X, Z: t.Z, r: t.r }));
const hgt = (qx, qz) => 0.05 * (fbm(qx * 1.1, qz * 1.1, 3) - 0.5) + 0.012 * (fbm(qx * 7, qz * 1.6, 3) - 0.5) + 0.003 * (fbm(qx * 40, qz * 14, 2) - 0.5);
for (let y = Math.floor(hy) + 1; y < H; y++) {
  const Z = f * camH / (y - hy + 0.5), fa = fogAmt(Z);
  for (let x = 0; x < W; x++) {
    const X = (x - cx) * Z / f;
    const e = 0.01 + 0.0016 * Z;
    const gx = (hgt(X + e, Z) - hgt(X - e, Z)) / (2 * e), gz = (hgt(X, Z + e) - hgt(X, Z - e)) / (2 * e);
    const nl = Math.hypot(gx, 1, gz), nx = -gx / nl, ny = 1 / nl, nz = -gz / nl;
    const ndl = Math.max(0, nx * SUN[0] + ny * SUN[1] + nz * SUN[2]);
    let sh = 1;
    for (const t of shadowTrunks) {
      const dX = t.X - X, dZ = t.Z - Z; if (dZ < -0.2) continue;
      const along = dX * AZ[0] + dZ * AZ[1]; if (along < 0 || along > SHADOW_LEN) continue;
      const perp = Math.abs(dX * AZ[1] - dZ * AZ[0]);
      const m = (1 - sm(t.r * 0.75, t.r * 1.0 + 0.025 * along + 0.03, perp)) * (1 - sm(SHADOW_LEN * 0.55, SHADOW_LEN, along));
      sh *= 1 - 0.93 * m;
    }
    const alb = 0.92 + 0.05 * (fbm(X * 3, Z * 3, 2) - 0.5);
    const dir = [1.45, 0.95, 0.5], amb = [0.12, 0.2, 0.4], au = 0.6 + 0.4 * ny;
    let c = [0, 1, 2].map(i => alb * (dir[i] * ndl * sh + amb[i] * au * (0.9 + 0.2 * sh)));
    // sparkling ice crystals
    const hv = hash2(x * 3 + 7, y * 5 + 1);
    if (hv > 0.9975) { const s = (hv - 0.9975) / 0.0025; const b = (1.2 + 5 * s) * (0.35 + 0.65 * sh) * (1 - fa); c = c.map((v, i) => v + b * [1.5, 1.15, 0.8][i]); }
    const fc = fogCol(x, y);
    put(y * W + x, c.map((v, i) => lerp(v, fc[i], fa * 0.92)));
  }
}

// --- trunks ---------------------------------------------------------------
for (const t of order) {
  const Z = t.Z, ybase = hy + f * camH / Z, fa = fogAmt(Z);
  const blur = 1 + 42 * Math.abs(1 / Z - 1 / 14) * SCALE + 1.0;
  const yEnd = Math.min(H - 1, Math.floor(ybase));
  for (let y = 0; y <= yEnd; y++) {
    const ht = (ybase - y) * Z / f;
    const Xc = t.X + t.lean * ht + 0.05 * Math.sin(0.45 * ht + t.ph);
    const xc = cx + f * Xc / Z, w = Math.max(0.7, f * t.r * (1 - 0.008 * ht) / Z);
    const x0 = Math.max(0, Math.floor(xc - w - blur * 1.5)), x1 = Math.min(W - 1, Math.ceil(xc + w + blur * 1.5));
    const su = Math.sign(sx - xc) || 1;
    for (let x = x0; x <= x1; x++) {
      const dx = x - xc, cov = clamp((w - Math.abs(dx)) / blur + 0.5) * sm(0.02, 0.32, ht - 0.28 * fbm(x * 0.03 / SCALE + t.seed, 3.1, 3));
      if (cov <= 0) continue;
      const u = clamp(dx / w, -1, 1), cth = Math.sqrt(1 - u * u);
      const fc = fogCol(x, y), g = glowAt(x, y);
      const fis = sm(0.0, 0.2, Math.abs(n2(u * 9 + t.seed, ht * 0.22 + 5 * n2(u * 3, ht * 0.05)) - 0.5) * 2), bark = (0.5 + 0.9 * fbm(u * 5 + t.seed, ht * 0.35, 3)) * (0.3 + 0.7 * fis) + 0.2 * (fbm(u * 30 + t.seed, ht * 2.5, 2) - 0.5);
      const amb = [0.022, 0.026, 0.042].map((v, i) => v * (0.5 + 0.5 * cth) * bark * [1.25, 1, 0.9][i]);
      const rim = Math.pow(clamp(u * su + 0.1), 6) * (0.55 + 0.9 * g) * (0.45 + 0.9 * fis) + 0.1 * Math.pow(clamp(-u * su), 3);
      let c = [0, 1, 2].map(i => amb[i] + [2.3, 1.25, 0.5][i] * rim * (0.6 + 0.6 * bark));
      // snow plastered on the weather side
      const sn = sm(0.6, 0.72, fbm(ht * 0.9 + t.ph, u * 2.5 + t.seed, 3) + 0.25 * (-u * su * 0.5 + 0.5)) * sm(14, 5, ht) * sm(0.55, 0.0, Math.abs(u + 0.15 * su) - 0.45);
      if (sn > 0) { const sc = [0, 1, 2].map(i => 0.8 * ([0.2, 0.3, 0.55][i] + [1.2, 0.85, 0.5][i] * (0.25 + 0.75 * clamp(u * su + 0.4)) * (0.4 + 0.6 * g))); c = c.map((v, i) => lerp(v, sc[i], sn)); }
      c = c.map((v, i) => lerp(v, fc[i], fa * 0.9));
      const i = y * W + x;
      col[i * 3] = lerp(col[i * 3], c[0], cov); col[i * 3 + 1] = lerp(col[i * 3 + 1], c[1], cov); col[i * 3 + 2] = lerp(col[i * 3 + 2], c[2], cov);
      occ[i] = occ[i] + cov * (1 - occ[i]) * (1 - 0.45 * fa);
    }
  }
}

// --- god rays (half-res radial march over the occlusion mask) ---------------
const HW = Math.max(2, W >> 1), HH = Math.max(2, H >> 1), mask = new Float32Array(HW * HH);
for (let y = 0; y < HH; y++) for (let x = 0; x < HW; x++) {
  const X = Math.min(W - 1, x * 2), Y = Math.min(H - 1, y * 2);
  mask[y * HW + x] = (1 - occ[Y * W + X]) * (Y > hy ? 0.22 : 1);
}
const sample = (px, py) => { const x = clamp(px, 0, HW - 1.001), y = clamp(py, 0, HH - 1.001), i = x | 0, j = y | 0, fx = x - i, fy = y - j, b = j * HW + i;
  return (mask[b] * (1 - fx) + mask[b + 1] * fx) * (1 - fy) + (mask[b + HW] * (1 - fx) + mask[b + HW + 1] * fx) * fy; };
const shaft = new Float32Array(HW * HH), NS = 56, hsx = sx / 2, hsy = sy / 2;
for (let y = 0; y < HH; y++) for (let x = 0; x < HW; x++) {
  let s = 0; const jit = hash2(x, y);
  for (let k = 0; k < NS; k++) { const t = (k + jit) / NS; s += sample(x + (hsx - x) * t, y + (hsy - y) * t); }
  shaft[y * HW + x] = s / NS;
}
const shaftAt = (x, y) => { const px = clamp(x / 2, 0, HW - 1.001), py = clamp(y / 2, 0, HH - 1.001), i = px | 0, j = py | 0, fx = px - i, fy = py - j, b = j * HW + i;
  return (shaft[b] * (1 - fx) + shaft[b + 1] * fx) * (1 - fy) + (shaft[b + HW] * (1 - fx) + shaft[b + HW + 1] * fx) * fy; };
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const dx = x - sx, dy = y - sy, d = Math.hypot(dx, dy), th = Math.atan2(dy, dx), i = y * W + x;
  const sv = shaftAt(x, y);
  const streak = 0.35 + 1.3 * fbm(th * 17 + 3, 0.3 + d * 0.0006 / SCALE, 3);
  const fall = 1 / (1 + Math.pow(d / (0.55 * H), 1.7));
  const air = y < hy ? 1 : 0.5 + 0.5 * sm(H, hy, y);
  const r = Math.pow(sv, 3.2) * streak * fall * air * 0.75 * (1 - 0.6 * occ[i]);
  col[i * 3] += r * 1.5; col[i * 3 + 1] += r * 1.02; col[i * 3 + 2] += r * 0.55;
}
// lens bloom over everything near the sun
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const d = Math.hypot(x - sx, y - sy), b = Math.exp(-d / (0.05 * W)) * 0.4 + Math.exp(-d / (0.2 * W)) * 0.06, i = (y * W + x) * 3;
  col[i] += b * 1.2; col[i + 1] += b * 0.85; col[i + 2] += b * 0.5;
}
// ice dust drifting through the light
const motes = Math.round(900 * SCALE * SCALE + 80);
for (let m = 0; m < motes; m++) {
  const mx = rnd() * W, my = rnd() * hy * 1.05, sv = shaftAt(mx, my);
  if (rnd() > Math.pow(sv, 2) * 1.3) continue;
  const rad = (1.2 + Math.pow(rnd(), 3) * 7) * Math.max(0.5, SCALE), br = (0.4 + rnd() * 1.4) * (rad < 3 ? 1 : 0.55);
  const R = Math.ceil(rad * 3);
  for (let yy = Math.max(0, Math.floor(my - R)); yy <= Math.min(H - 1, Math.ceil(my + R)); yy++) for (let xx = Math.max(0, Math.floor(mx - R)); xx <= Math.min(W - 1, Math.ceil(mx + R)); xx++) {
    const dd = ((xx - mx) ** 2 + (yy - my) ** 2) / (rad * rad), a = Math.exp(-dd * 1.2) * br * 0.5, i = (yy * W + xx) * 3;
    col[i] += a * 1.5; col[i + 1] += a * 1.1; col[i + 2] += a * 0.7;
  }
}

// --- grade ------------------------------------------------------------------
const out = new Uint8Array(W * H * 3);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = (y * W + x) * 3, dxn = x / W - 0.5, dyn = y / H - 0.5, vg = 1 - 0.34 * clamp(Math.hypot(dxn * 1.3, dyn * 0.8) - 0.3);
  const gr = (hash2(x, y * 3 + 1) + hash2(x * 5 + 2, y) - 1) * 0.014;
  const lum = (col[i] + col[i + 1] + col[i + 2]) / 3;
  for (let c = 0; c < 3; c++) {
    let v = lerp(lum, col[i + c], 1.12) * vg * 1.05;
    v = Math.max(v, 0); v = v / (1 + v * 0.8) * 1.5; v = Math.pow(clamp(v), 1 / 1.9) + gr;
    out[i + c] = Math.round(clamp(v) * 255);
  }
}
const sharp = (await import('sharp')).default;
const outPath = process.argv[2] || '/tmp/out/frosty-forest.png';
await sharp(Buffer.from(out.buffer), { raw: { width: W, height: H, channels: 3 } }).png().toFile(outPath);
console.log('wrote', outPath, W, H);
