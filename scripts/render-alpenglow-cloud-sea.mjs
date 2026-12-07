#!/usr/bin/env node
// Code-rendered desktop wallpaper (3840x2160): alpenglow on a snow peak rising from a cloud sea at dusk.
// Technique: ridged multifractal height field (3072^2 grid) + a noisy cloud-sea surface, heightfield ray marching with
// bisection refinement, soft sun shadows marched over the combined surface (peaks shade the clouds), snow/rock split by
// slope + noise, detail normals, wrapped magenta terminator, aerial perspective, dusk sky gradient with faint stars.
// Usage: node scripts/render-alpenglow-cloud-sea.mjs <out.png>   (SCALE=0.25 for a quick preview)
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import os from 'node:os';

const SCALE = Number(process.env.SCALE || 1);
const W = Math.round(3840 * SCALE), H = Math.round(2160 * SCALE);
const GN = 3072, X0 = -14, X1 = 14, Z0 = -1, Z1 = 26;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const sm = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash2 = (a, b) => { let h = (a * 374761393 + b * 668265263 + 1013) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const n2 = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi; fx = fx * fx * fx * (fx * (fx * 6 - 15) + 10); fy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  return lerp(lerp(hash2(xi, yi), hash2(xi + 1, yi), fx), lerp(hash2(xi, yi + 1), hash2(xi + 1, yi + 1), fx), fy); };
const fbm = (x, y, o = 4) => { let a = 0.5, s = 0, f = 1; for (let k = 0; k < o; k++) { s += a * n2(x * f + k * 17.3, y * f - k * 9.1); f *= 2.02; a *= 0.5; } return s; };
const ridged = (x, y, o = 6) => { let a = 0.5, s = 0, f = 1, w = 1; for (let k = 0; k < o; k++) { let r = 1 - Math.abs(2 * n2(x * f + k * 31.7, y * f + k * 7.3) - 1); r *= r; r *= w; w = clamp(r * 1.8); s += a * r; f *= 2.1; a *= 0.5; } return s; };

const FOG = 1.05;
function terrain(x, z) {
  const wx = x + 1.4 * (fbm(x * 0.2 + 3, z * 0.2) - 0.5), wz = z + 1.4 * (fbm(x * 0.2, z * 0.2 + 8) - 0.5);
  const R = ridged(wx * 0.32, wz * 0.32);
  const range = sm(0.25, 0.7, fbm(x * 0.09 + 5, z * 0.09 + 2, 3));
  const dx = x - 2.6, dz = z - 9.2;
  const mass = Math.exp(-(dx * dx / 5.2 + dz * dz / 10 + 0.18 * dx * dz / 6));
  const horn = Math.exp(-((x - 2.6) ** 2 / 0.9 + (z - 9.2) ** 2 / 1.4));
  const far = sm(8, 20, z) * 0.55;
  return 0.15 + 1.25 * R * (0.3 + 0.7 * range) + 3.0 * mass * (0.5 + 0.5 * R) + 0.9 * horn + far * (0.5 + R) * 0.9;
}
const cloud = (x, z) => FOG + 0.34 * (fbm(x * 0.9 + 40, z * 1.6, 5) - 0.5) + 0.07 * (fbm(x * 5, z * 11 + 3, 3) - 0.5);

function render(rows0, rows1, nw, k, out) {
  const grid = new Float32Array(GN * GN);
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) grid[j * GN + i] = terrain(X0 + (X1 - X0) * i / (GN - 1), Z0 + (Z1 - Z0) * j / (GN - 1));
  const gs = (GN - 1) / (X1 - X0), gz = (GN - 1) / (Z1 - Z0);
  const T = (x, z) => {
    let u = (x - X0) * gs, v = (z - Z0) * gz; u = clamp(u, 0, GN - 1.001); v = clamp(v, 0, GN - 1.001);
    const i = u | 0, j = v | 0, fu = u - i, fv = v - j, b = j * GN + i;
    return (grid[b] * (1 - fu) + grid[b + 1] * fu) * (1 - fv) + (grid[b + GN] * (1 - fu) + grid[b + GN + 1] * fu) * fv;
  };
  const S = (x, z) => Math.max(T(x, z), cloud(x, z));
  const sun = (() => { const v = [-0.92, 0.17, 0.22], n = Math.hypot(...v); return v.map(c => c / n); })();
  const cam = [0.3, 2.05, 0], pitch = 0.035, hf = Math.tan(0.5 * 52 * Math.PI / 180), vf = hf * H / W;
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const sky = (rd) => {
    const h = Math.max(rd[1], 0), g = Math.pow(Math.max(0, rd[0] * sun[0] + rd[2] * sun[2]) / Math.hypot(rd[0], rd[2]), 3);
    const zen = [0.012, 0.03, 0.12], mid = [0.1, 0.12, 0.34], hor = [1.3, 0.5, 0.25], horC = [0.5, 0.26, 0.45];
    const hc = [lerp(horC[0], hor[0], g), lerp(horC[1], hor[1], g), lerp(horC[2], hor[2], g)];
    const a = Math.pow(1 - clamp(h * 2.6), 2.2), b = Math.pow(1 - clamp(h * 7), 3);
    return [0, 1, 2].map(c => lerp(lerp(zen[c], mid[c], a), hc[c], b * (0.55 + 0.45 * g)));
  };
  for (let y = rows0; y < rows1; y++) {
    if (y % nw !== k) continue;
    for (let x = 0; x < W; x++) {
      const sx = ((x + 0.5) / W * 2 - 1) * hf, sy = (1 - (y + 0.5) / H * 2) * vf;
      let dx = sx, dy = sy * cp + sp, dz = cp - sy * sp; const dl = Math.hypot(dx, dy, dz); dx /= dl; dy /= dl; dz /= dl;
      let t = 0.5, hit = false, px = 0, py = 0, pz = 0;
      let prevT = t;
      for (let s = 0; s < 900 && t < 60; s++) {
        px = cam[0] + dx * t; py = cam[1] + dy * t; pz = cam[2] + dz * t;
        if (py > 4.6 && dy > 0) break;
        const hh = S(px, pz);
        if (py < hh) { hit = true; break; }
        prevT = t; t += Math.max(0.004 * t, Math.min(0.3, (py - hh) * 0.45));
      }
      let col;
      if (!hit) {
        col = sky([dx, dy, dz]);
        const hs = hash2(x * 7 + 3, y * 13 + 1);
        if (dy > 0.06 && hs > 0.99965) { const b = (hs - 0.99965) / 0.00035 * 0.5 * clamp(dy * 3) + 0.15; col = col.map(c => c + b); }
      } else {
        let a = prevT, bT = t;
        for (let it = 0; it < 9; it++) { const m = (a + bT) / 2; if (cam[1] + dy * m < S(cam[0] + dx * m, cam[2] + dz * m)) bT = m; else a = m; }
        t = (a + bT) / 2; px = cam[0] + dx * t; py = cam[1] + dy * t; pz = cam[2] + dz * t;
        const tt = T(px, pz), cc = cloud(px, pz), wc = sm(-0.02, 0.05, cc - tt);
        // normals: mix of clouds and terrain with detail
        const e = 0.003 + 0.0004 * t;
        const hfun = (qx, qz) => {
          const alt = clamp((T(qx, qz) - 0.9) / 1.2); const tr = T(qx, qz) + (0.07 * (ridged(qx * 3.1, qz * 3.1, 4) - 0.3) + 0.02 * (ridged(qx * 14, qz * 14, 3) - 0.3) + 0.004 * (fbm(qx * 70, qz * 70, 2) - 0.5)) * (0.35 + 0.65 * alt);
          const cl = cloud(qx, qz) + 0.022 * (fbm(qx * 9, qz * 22, 3) - 0.5);
          return lerp(tr, cl, wc);
        };
        const gx = (hfun(px + e, pz) - hfun(px - e, pz)) / (2 * e), gz2 = (hfun(px, pz + e) - hfun(px, pz - e)) / (2 * e);
        const nl = Math.hypot(gx, 1, gz2), nx = -gx / nl, ny = 1 / nl, nz = -gz2 / nl;
        // soft shadow over the combined surface
        let sh = 1; { let ts = 0.03;
          for (let s = 0; s < 70; s++) { const qx = px + sun[0] * ts, qy = py + sun[1] * ts + 0.01, qz = pz + sun[2] * ts;
            if (qz > Z1 || qx < X0 || qy > 4.8) break; const d = qy - S(qx, qz); if (d < 0) { sh = 0; break; } sh = Math.min(sh, 7 * d / ts); ts += Math.max(0.03, ts * 0.07); } }
        sh = sh * sh * (3 - 2 * sh);
        const ndl = nx * sun[0] + ny * sun[1] + nz * sun[2];
        const lit = (Math.max(ndl, 0) * (1 - wc) + wc * (0.3 + 0.7 * clamp(ndl + 0.5)) * 0.85) * sh;
        const wrap = clamp((ndl + 0.35) / 1.35) ** 2;
        // albedo
        const slope = ny + 0.12 * (fbm(px * 14, pz * 14, 3) - 0.5) + 0.06 * (fbm(px * 60, pz * 60, 2) - 0.5);
        const rockAmt = (1 - sm(0.4, 0.62, slope)) * sm(0.2, 0.5, py - 0.4) + (1 - sm(0.22, 0.45, slope)) * 0.7;
        const rockTone = 0.65 + 0.7 * fbm(px * 40, pz * 40, 3);
        const rock = [0.2 * rockTone, 0.165 * rockTone, 0.16 * rockTone];
        const snowA = 0.9, alb = [0, 1, 2].map(c => lerp(snowA * [1, 0.99, 1][c], rock[c], clamp(rockAmt)));
        // snow on cloud = cloud white
        const albF = alb.map(v => lerp(v, 0.88, wc));
        const sunC = [2.8, 0.95, 0.38], ambC = [0.11, 0.14, 0.31], termC = [0.7, 0.2, 0.42];
        const alt = clamp((py - 0.8) / 2.6);
        const sunTint = sunC.map((v, c) => lerp(v, [1.9, 1.1, 0.7][c], 0.0) * 1);
        const skyUp = 0.5 + 0.5 * ny; const dtl = hfun(px, pz) - hfun(px + sun[0] * 0.02, pz + sun[2] * 0.02) ; const ao = clamp(0.8 + 14 * dtl * 0.3 * (1 - wc), 0.45, 1.25);
        col = [0, 1, 2].map(c => albF[c] * ao * (sunTint[c] * lit + ambC[c] * (0.35 + 0.65 * skyUp) * (1 - 0.35 * (1 - sh)) + termC[c] * wrap * (1 - lit) * 0.38 * sh * 0.0 + termC[c] * 0.4 * wrap * (1 - clamp(lit * 1.6)) * (0.4 + 0.6 * sh)));
        // cloud underlight / glow in shaded areas
        if (wc > 0) { const gl = [0.2, 0.1, 0.22]; col = col.map((v, c) => v + wc * gl[c] * (1 - sh) * 0.9); }
        // aerial perspective
        const sk = sky([dx, Math.max(dy, 0.01), dz]);
        const fogAmt = 1 - Math.exp(-t * 0.02 * (1 + 0.8 * clamp(1.6 - py)));
        col = col.map((v, c) => lerp(v, sk[c] * 0.95 + [0.06, 0.04, 0.08][c], fogAmt * 0.62));
      }
      // tonemap + grade
      const px3 = (y * W + x) * 3;
      const dxn = (x / W - 0.5), dyn = (y / H - 0.5), vg = 1 - 0.38 * clamp(Math.hypot(dxn * 1.1, dyn) - 0.28);
      const gr = (hash2(x, y * 3 + 1) + hash2(x * 5 + 2, y) - 1) * 0.012;
      for (let c = 0; c < 3; c++) {
        let v = col[c] * vg * 1.15; v = v / (1 + v * 0.5) * 1.5; v = Math.pow(clamp(v), 1 / 1.95) + gr;
        out[px3 + c] = Math.round(clamp(v) * 255);
      }
    }
  }
}

if (isMainThread) {
  const outPath = process.argv[2] || '/tmp/out/alpen.png';
  const nw = Math.max(1, Math.min(8, os.cpus().length));
  const sab = new SharedArrayBuffer(W * H * 3), buf = new Uint8Array(sab);
  const file = fileURLToPath(import.meta.url);
  await Promise.all(Array.from({ length: nw }, (_, k) => new Promise((res, rej) => {
    const w = new Worker(file, { workerData: { sab, nw, k } }); w.on('exit', res); w.on('error', rej);
  })));
  const sharp = (await import('sharp')).default;
  await sharp(Buffer.from(sab), { raw: { width: W, height: H, channels: 3 } }).png().toFile(outPath);
  console.log('wrote', outPath, W, H);
} else {
  render(0, H, workerData.nw, workerData.k, new Uint8Array(workerData.sab));
}
