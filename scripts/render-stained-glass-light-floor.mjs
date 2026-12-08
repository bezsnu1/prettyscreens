#!/usr/bin/env node
// Code-rendered phone wallpaper: low sun shining through a gothic stained-glass window (out of frame) onto a worn
// limestone floor, with coloured light shafts in dusty air.
// Technique: per-pixel camera rays to the floor plane; each floor point is projected along the sun direction onto the
// window plane and looks up the window transmission (two pointed lancets; the rosette code is kept but disabled, irregular Voronoi panes with lead
// cames, per-pane glass colour with mottling); 5 jittered sun directions give the distance-dependent penumbra.
// Light shafts by ray marching the same window lookup through fBm haze at quarter resolution; dust motes in the beams;
// flagstone floor with joints, per-stone tone, polish, depth of field, vignette, bloom.
// Usage: node scripts/render-stained-glass-light-floor.mjs <out.png> [scale]
import sharp from 'sharp';

const S = Number(process.argv[3] || 1);
const W = Math.round(1440 * S), H = Math.round(3120 * S), N = W * H;
const out = process.argv[2] || 'stained-glass.png';
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (a, b, c = 0) => { let h = (a * 374761393 + b * 668265263 + c * 2246822519) >>> 0; h = ((h ^ (h >>> 13)) * 1274126177) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vnoise = (x, y, c = 0) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi; const s = (t) => t * t * (3 - 2 * t); const a = hash(xi, yi, c), b = hash(xi + 1, yi, c), d = hash(xi, yi + 1, c), e = hash(xi + 1, yi + 1, c); return lerp(lerp(a, b, s(fx)), lerp(d, e, s(fx)), s(fy)); };
const fbm = (x, y, o = 4, c = 0) => { let v = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < o; i++) { v += a * vnoise(x * f, y * f, c + i * 7); n += a; f *= 2.03; a *= 0.5; } return v / n; };
const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// scene
const C = [0.1, -2.2, 3.1], T = [0.0, 1.9, 0];
const F = norm([T[0] - C[0], T[1] - C[1], T[2] - C[2]]);
const RT = norm(cross(F, [0, 0, 1])), UP = cross(RT, F);
const tanY = Math.tan((62 / 2) * Math.PI / 180), tanX = tanY * W / H;
const LS = norm([0.08, 0.78, 0.58]); // towards the sun
const YW = 7.1; // window plane y
const SUN = 15, AMB = [0.075, 0.068, 0.07];
const GLASS = [[0.9, 0.07, 0.09], [0.12, 0.26, 0.98], [1.0, 0.62, 0.12], [0.1, 0.72, 0.32], [0.52, 0.14, 0.86], [0.95, 0.88, 0.66], [0.98, 0.3, 0.08]];
const PICK = [0, 0, 1, 1, 1, 2, 3, 4, 5, 5, 5, 6, 0, 1];

// window transmission at window-plane coords (u = x, v = height)
function win(u, v) {
  // rosette
  const rx = u, ry = v - 5.35, rr = Math.hypot(rx, ry);
  if (rr < 0.52 && false) {
    if (rr > 0.49) return null;
    const a = Math.atan2(ry, rx), seg = Math.round(a / (Math.PI / 4)), da = Math.abs(a - seg * Math.PI / 4) * rr;
    if (da < 0.012 || Math.abs(rr - 0.2) < 0.012 || rr < 0.05) return rr < 0.05 ? GLASS[2] : null;
    const k = rr < 0.2 ? 2 : (seg & 1 ? 0 : 1);
    return GLASS[k];
  }
  // two pointed lancets
  for (const cu of [-0.56, 0.56]) {
    const hw = 0.4, du = Math.abs(u - cu);
    if (du > hw || v < 1.4) continue;
    const top = 4.05 + 0.75 * Math.sqrt(Math.max(0, 1 - (du / hw) ** 2)) * (1 - 0.35 * du / hw);
    if (v > top) continue;
    if (hw - du < 0.025 || top - v < 0.025 || v - 1.4 < 0.025) return null; // frame came
    if (Math.abs(v - 2.6) < 0.018 || Math.abs(v - 3.5) < 0.018) return null; // saddle bars
    const gx = (u - cu) / 0.19 + 9, gy = v / 0.23;
    const ix = Math.floor(gx), iy = Math.floor(gy);
    let d1 = 9, d2 = 9, id = 0;
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
      const cx = ix + ox, cy = iy + oy;
      const px = cx + 0.2 + 0.6 * hash(cx, cy, cu > 0 ? 3 : 4), py = cy + 0.2 + 0.6 * hash(cx, cy, cu > 0 ? 5 : 6);
      const dd = Math.hypot(gx - px, gy - py);
      if (dd < d1) { d2 = d1; d1 = dd; id = cx * 131 + cy; } else if (dd < d2) d2 = dd;
    }
    if (d2 - d1 < 0.06) return null; // lead came between panes
    const g = GLASS[PICK[Math.floor(hash(id, 7, cu > 0 ? 1 : 2) * PICK.length)]];
    const m = (0.55 + 0.5 * hash(id, 9, 3)) * (0.75 + 0.4 * fbm(u * 9, v * 9, 3, 13));
    return [g[0] * m, g[1] * m, g[2] * m];
  }
  return null;
}
function winAt(P, L) {
  const s = (YW - P[1]) / L[1];
  if (s <= 0) return null;
  return win(P[0] + L[0] * s - 0.55, P[2] + L[2] * s);
}
// 16 jittered sun directions (golden-angle disc); the per-pixel loop rotates this pattern randomly (sun disc + sky scatter widen the penumbra)
const JIT = Array.from({ length: 16 }, (_, k) => { const r = Math.sqrt((k + 0.5) / 16) * 0.014, a = k * 2.39996; return norm([LS[0] + Math.cos(a) * r, LS[1], LS[2] + Math.sin(a) * r]); });

const col = new Float32Array(N * 3), depth = new Float32Array(N), Eb = new Float32Array(N * 3), Ab = new Float32Array(N * 3), Gb = new Float32Array(N);
for (let py = 0; py < H; py++) {
  const sy = 1 - (py + 0.5) / H * 2;
  for (let px = 0; px < W; px++) {
    const sx = (px + 0.5) / W * 2 - 1, i = py * W + px;
    const d = norm([F[0] + RT[0] * sx * tanX + UP[0] * sy * tanY, F[1] + RT[1] * sx * tanX + UP[1] * sy * tanY, F[2] + RT[2] * sx * tanX + UP[2] * sy * tanY]);
    if (d[2] >= -0.02) { depth[i] = 60; col[i * 3] = 0.004; col[i * 3 + 1] = 0.004; col[i * 3 + 2] = 0.006; continue; }
    const t = -C[2] / d[2], P = [C[0] + d[0] * t, C[1] + d[1] * t, 0];
    depth[i] = t;
    // flagstones: staggered rows, joints, per-stone tone and wear
    const row = Math.floor(P[1] / 0.62), off = (row & 1) * 0.37 + hash(row, 1, 3) * 0.2;
    const colI = Math.floor((P[0] + off) / 0.74);
    const fx = (P[0] + off) / 0.74 - colI, fy = P[1] / 0.62 - row;
    const edge = Math.min(fx * 0.74, (1 - fx) * 0.74, fy * 0.62, (1 - fy) * 0.62);
    const joint = sstep(0.004, 0.014, edge + (fbm(P[0] * 30, P[1] * 30, 2, 9) - 0.5) * 0.006);
    const st = hash(colI, row, 5);
    const n1 = fbm(P[0] * 5, P[1] * 5, 4, 11), n2 = fbm(P[0] * 60, P[1] * 60, 2, 17), n3 = fbm(P[0] * 220, P[1] * 220, 2, 19);
    const fossil = hash(Math.floor(P[0] * 260), Math.floor(P[1] * 260), 23) > 0.996 ? 0.75 : 1;
    const tone = (0.68 + 0.18 * st + 0.22 * (n1 - 0.5) + 0.24 * (n2 - 0.5) + 0.16 * (n3 - 0.5)) * fossil * (0.35 + 0.65 * joint);
    const alb = [0.62 * tone, 0.5 * tone, 0.36 * tone];
    // sunlight through the glass (penumbra from jittered directions)
    let E = [0, 0, 0];
    const rot = hash(px, py, 99) * 6.2832;
    for (let j = 0; j < 16; j++) { const rr = Math.sqrt((j + 0.5) / 16) * 0.014, aa = j * 2.39996 + rot; const L = norm([LS[0] + Math.cos(aa) * rr, LS[1], LS[2] + Math.sin(aa) * rr]); const g = winAt(P, L); if (g) { E[0] += g[0]; E[1] += g[1]; E[2] += g[2]; } }
    const k = SUN * LS[2] / JIT.length;
    // polished wear path catches a soft glossy reflection of the light
    const polish = 0.5 + 0.5 * Math.exp(-(((P[0] - 0.2) / 0.9) ** 2));
    for (let c = 0; c < 3; c++) { Eb[i * 3 + c] = E[c] * k; Ab[i * 3 + c] = alb[c]; } Gb[i] = 0.006 * polish * joint;
  }
}

// smooth the dithered penumbra in the irradiance only (stone detail stays sharp), then shade
{ const Es = boxBlur(Eb, 2.2 * S); for (let i = 0; i < N; i++) { if (depth[i] >= 60) continue; for (let c = 0; c < 3; c++) col[i * 3 + c] = Ab[i * 3 + c] * (Es[i * 3 + c] + AMB[c]) * 0.32 + Es[i * 3 + c] * Gb[i]; } }

// light shafts at quarter resolution: march camera rays through haze, look up the window along the sun direction
const q = 4, qw = Math.ceil(W / q), qh = Math.ceil(H / q), vol = new Float32Array(qw * qh * 3);
for (let y = 0; y < qh; y++) {
  const sy = 1 - (y * q + q / 2) / H * 2;
  for (let x = 0; x < qw; x++) {
    const sx = (x * q + q / 2) / W * 2 - 1;
    const d = norm([F[0] + RT[0] * sx * tanX + UP[0] * sy * tanY, F[1] + RT[1] * sx * tanX + UP[1] * sy * tanY, F[2] + RT[2] * sx * tanX + UP[2] * sy * tanY]);
    const tMax = d[2] < -0.02 ? Math.min(14, -C[2] / d[2]) : 14;
    const steps = 28, dt = tMax / steps; let a = [0, 0, 0];
    for (let s = 0; s < steps; s++) {
      const tt = (s + hash(x, y, s)) * dt, Q = [C[0] + d[0] * tt, C[1] + d[1] * tt, C[2] + d[2] * tt];
      if (Q[2] < 0) break;
      const g = winAt(Q, LS); if (!g) continue;
      const haze = 0.45 + 0.9 * fbm(Q[0] * 1.3 + Q[2] * 0.4, Q[1] * 1.3 - Q[2] * 0.5, 3, 29);
      const w = haze * dt * Math.exp(-Q[2] * 0.25);
      a[0] += g[0] * w; a[1] += g[1] * w; a[2] += g[2] * w;
    }
    for (let c = 0; c < 3; c++) vol[(y * qw + x) * 3 + c] = a[c] * 0.032;
  }
}
const v8 = new Uint16Array(qw * qh * 3); for (let i = 0; i < v8.length; i++) v8[i] = Math.round(clamp(vol[i] / 2) * 255);
const volBig = await sharp(Buffer.from(Uint8Array.from(v8)), { raw: { width: qw, height: qh, channels: 3 } }).blur(1.2).resize(W, H, { kernel: 'cubic' }).raw().toBuffer();
for (let i = 0; i < N * 3; i++) col[i] += volBig[i] / 255 * 2;

// dust motes floating in the beams
for (let m = 0; m < 1300; m++) {
  const Q = [(hash(m, 1, 41) - 0.5) * 5, -1.2 + hash(m, 2, 41) * 6.5, 0.05 + hash(m, 3, 41) * 2.6];
  const g = winAt(Q, LS); if (!g) continue;
  const v = [Q[0] - C[0], Q[1] - C[1], Q[2] - C[2]];
  const zc = v[0] * F[0] + v[1] * F[1] + v[2] * F[2]; if (zc < 0.4) continue;
  const sx = (v[0] * RT[0] + v[1] * RT[1] + v[2] * RT[2]) / zc / tanX, sy = (v[0] * UP[0] + v[1] * UP[1] + v[2] * UP[2]) / zc / tanY;
  const X = (sx + 1) / 2 * W, Y = (1 - sy) / 2 * H;
  const rad = (1.0 + Math.abs(1 / 4.4 - 1 / zc) * 30) * S, br = (0.25 + 0.75 * hash(m, 4, 41)) * 1.6 / (rad / S);
  for (let y = Math.floor(Y - rad - 1); y <= Y + rad + 1; y++) for (let x = Math.floor(X - rad - 1); x <= X + rad + 1; x++) {
    if (x < 0 || y < 0 || x >= W || y >= H) continue;
    const a = clamp(rad + 0.5 - Math.hypot(x - X, y - Y)) * br, i = y * W + x;
    for (let c = 0; c < 3; c++) col[i * 3 + c] += a * (0.35 + 0.65 * g[c]);
  }
}

// depth of field (near and far floor soften), float box blur
function boxBlur(src, sigma) {
  const r = Math.max(1, Math.round(Math.sqrt((12 * sigma * sigma) / 3 + 1) / 2));
  let a = Float32Array.from(src), b = new Float32Array(N * 3);
  const pass = (inp, outp, horiz) => {
    const len = horiz ? W : H, lines = horiz ? H : W, step = horiz ? 3 : W * 3, nn = 1 / (2 * r + 1);
    for (let l = 0; l < lines; l++) {
      const base = horiz ? l * W * 3 : l * 3;
      for (let k = 0; k < 3; k++) {
        let acc = 0;
        for (let j = -r; j <= r; j++) acc += inp[base + clamp(j, 0, len - 1) * step + k];
        for (let x = 0; x < len; x++) { outp[base + x * step + k] = acc * nn; acc += inp[base + Math.min(len - 1, x + r + 1) * step + k] - inp[base + Math.max(0, x - r) * step + k]; }
      }
    }
  };
  for (let p = 0; p < 3; p++) { pass(a, b, true); pass(b, a, false); }
  return a;
}
const fp = 4.6, levels = [0, 2.5, 7];
const blurred = [col, boxBlur(col, 2.5 * S), boxBlur(col, 7 * S)];
const dof = new Float32Array(N * 3);
for (let i = 0; i < N; i++) {
  const r = Math.min(7, Math.abs(1 / fp - 1 / depth[i]) * 38); let j = r > 2.5 ? 1 : 0;
  const t = clamp((r - levels[j]) / (levels[j + 1] - levels[j]));
  for (let k = 0; k < 3; k++) dof[i * 3 + k] = lerp(blurred[j][i * 3 + k], blurred[j + 1][i * 3 + k], t);
}

// bloom + tone map
const bw = Math.round(W / 4), bh = Math.round(H / 4), bq = Buffer.alloc(bw * bh * 3);
for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
  const i = (Math.min(H - 1, y * 4) * W + Math.min(W - 1, x * 4)) * 3;
  for (let k = 0; k < 3; k++) bq[(y * bw + x) * 3 + k] = Math.round(clamp((dof[i + k] - 0.5) * 0.5) * 255);
}
const bloom = await sharp(bq, { raw: { width: bw, height: bh, channels: 3 } }).blur(Math.max(0.3, 12 * S)).resize(W, H, { kernel: 'cubic' }).raw().toBuffer();
const buf = new Uint8Array(N * 3);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = (y * W + x) * 3;
  const gr = (hash(x, y * 3 + 1) + hash(x * 5 + 2, y) - 1) * 0.012;
  const vx = x / W - 0.5, vy = y / H - 0.55, vig = 1 - 0.7 * clamp(vx * vx * 1.6 + vy * vy * 1.2);
  for (let k = 0; k < 3; k++) {
    let v = (dof[i + k] + (bloom[i + k] / 255) * 0.6) * vig;
    v = v / (1 + v * 0.4) * 1.25; v = Math.pow(clamp(v), 1 / 2.2) + gr;
    buf[i + k] = Math.round(clamp(v) * 255);
  }
}
await sharp(Buffer.from(buf.buffer), { raw: { width: W, height: H, channels: 3 } }).png().toFile(out);
console.log('wrote', out, W, H);
