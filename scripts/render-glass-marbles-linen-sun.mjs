// Glass marbles on sunlit linen, seen from above (phone 1440x3120).
// Per-pixel orthographic ray tracing of glass spheres (Fresnel reflection, refraction, interior
// march through twisted cat's-eye vanes / tinted glass with bubbles, exit refraction onto the
// cloth) + photon-traced caustics: sun rays refracted through each marble are splatted onto the
// linen, so every marble throws a coloured shadow with a focused bright spot. Woven linen height
// field (over/under threads, slubs, soft folds) lit by a soft window patch + cool sky fill.
// Usage: node scripts/render-glass-marbles-linen-sun.mjs out.png [scale]
import sharp from 'sharp';

const out = process.argv[2] || 'glass-marbles.png';
const S = Number(process.argv[3] || 1);
const W = Math.round(1440 * S), H = Math.round(3120 * S);

// ---------- helpers ----------
let seed = 7;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function hash2(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, o = 5) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, y * f); f *= 2.03; a *= 0.5; } return s; }
function refract(d, n, eta) {
  const c = -dot(n, d), k = 1 - eta * eta * (1 - c * c);
  if (k < 0) return null;
  const t = eta * c - Math.sqrt(k);
  return [eta * d[0] + t * n[0], eta * d[1] + t * n[1], eta * d[2] + t * n[2]];
}
const reflect = (d, n) => { const k = 2 * dot(d, n); return [d[0] - k * n[0], d[1] - k * n[1], d[2] - k * n[2]]; };
const fresnel = (cosi) => 0.04 + 0.96 * Math.pow(1 - clamp(cosi, 0, 1), 5);

// ---------- scene ----------
const elev = 34 * Math.PI / 180;
const az = norm([0.62, -0.78, 0]);
const L = norm([az[0] * Math.cos(elev), az[1] * Math.cos(elev), Math.sin(elev)]);
const SUN = [1.0, 0.8, 0.56];
const SKY = [0.26, 0.40, 0.72];
const IOR = 1.52;

function rotM() { // random rotation matrix
  const a = rnd() * Math.PI * 2, b = Math.acos(2 * rnd() - 1), c = rnd() * Math.PI * 2;
  const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c);
  return [ca * cc - sa * cb * sc, -ca * sc - sa * cb * cc, sa * sb, sa * cc + ca * cb * sc, -sa * sc + ca * cb * cc, -ca * sb, sb * sc, sb * cc, cb];
}
const M = [ // x, y (fractions), r (px @1440), type, colours / tint
  { x: 0.62, y: 0.50, r: 225, type: 'cats', vanes: [[0.95, 0.12, 0.05], [1.0, 0.52, 0.06], [0.95, 0.12, 0.05]], tint: [0.10, 0.03, 0.12] },
  { x: 0.33, y: 0.43, r: 150, type: 'tint', tint: [0.9, 0.18, 0.25] },
  { x: 0.40, y: 0.62, r: 122, type: 'cats', vanes: [[0.06, 0.22, 0.95], [0.95, 0.95, 0.98], [0.06, 0.22, 0.95], [0.95, 0.95, 0.98]], tint: [0.12, 0.04, 0.10] },
  { x: 0.78, y: 0.66, r: 105, type: 'tint', tint: [0.15, 0.45, 1.3] },
  { x: 0.21, y: 0.58, r: 82, type: 'cats', vanes: [[0.1, 0.75, 0.2], [1.0, 0.85, 0.1], [0.1, 0.75, 0.2]], tint: [0.10, 0.03, 0.12] },
  { x: 0.70, y: 0.365, r: 72, type: 'tint', tint: [1.1, 0.6, 0.1] },
  { x: 0.53, y: 0.725, r: 62, type: 'tint', tint: [0.9, 0.16, 0.6] },
].map((m) => {
  const r = m.r * S;
  const bubbles = [];
  for (let i = 0; i < (m.type === 'tint' ? 26 : 10); i++) {
    let p; do { p = [rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1]; } while (dot(p, p) > 0.7);
    bubbles.push([p[0], p[1], p[2], 0.008 + rnd() * rnd() * 0.035]);
  }
  return { ...m, r, c: [m.x * W, m.y * H, r], R: rotM(), twist: 0.35 + rnd() * 0.5, bubbles };
});

// interior march: returns transmitted colour [r,g,b] and vane colour seen (for view rays)
function interior(m, p0, d, chord, wantLight) {
  const N = wantLight ? Math.max(24, Math.min(56, Math.round(chord / (2 * S)))) : Math.max(32, Math.min(200, Math.round(chord / (0.9 * S))));
  const ds = chord / N, dsu = ds / m.r;
  let T = [1, 1, 1]; const col = [0, 0, 0];
  const R = m.R, c = m.c, r = m.r;
  for (let i = 0; i < N; i++) {
    const t = (i + 0.5) * ds;
    const wx = (p0[0] + d[0] * t - c[0]) / r, wy = (p0[1] + d[1] * t - c[1]) / r, wz = (p0[2] + d[2] * t - c[2]) / r;
    const qx = R[0] * wx + R[1] * wy + R[2] * wz, qy = R[3] * wx + R[4] * wy + R[5] * wz, qz = R[6] * wx + R[7] * wy + R[8] * wz;
    // glass absorption (Beer-Lambert)
    const tn = m.tint;
    T[0] *= Math.exp(-tn[0] * dsu); T[1] *= Math.exp(-tn[1] * dsu); T[2] *= Math.exp(-tn[2] * dsu);
    if (m.type === 'cats') {
      const lim = 0.36 * Math.sqrt(Math.max(0, 1 - (qz / 0.8) ** 2));
      if (lim > 0) {
        const nv = m.vanes.length;
        for (let k = 0; k < nv; k++) {
          const th = (k * Math.PI) / nv + m.twist * qz;
          const cs = Math.cos(th), sn = Math.sin(th);
          const s = cs * qx + sn * qy;
          if (Math.abs(s) > lim) continue;
          const dpl = Math.abs(-sn * qx + cs * qy);
          const w = 0.032 * Math.sqrt(1 - (s / lim) ** 2) + 0.004;
          const a = (1 - sstep(w * 0.55, w, dpl)) * clamp(dsu * 9, 0, 1) * 6;
          if (a <= 0) continue;
          const al = clamp(a, 0, 0.85);
          const vc = m.vanes[k];
          // shading: light hitting the vane face
          const nvx = -sn, nvy = cs; // vane normal in local frame -> approximate with |n.L|
          const ln = Math.abs(nvx * 0.5 + nvy * 0.6 + 0.3) * 0.7 + 0.3;
          col[0] += T[0] * al * vc[0] * ln; col[1] += T[1] * al * vc[1] * ln; col[2] += T[2] * al * vc[2] * ln;
          const keep = wantLight ? 1 - al * 0.85 : 1 - al;
          T = [T[0] * keep * (wantLight ? (0.15 + 0.85 * vc[0]) : 1), T[1] * keep * (wantLight ? (0.15 + 0.85 * vc[1]) : 1), T[2] * keep * (wantLight ? (0.15 + 0.85 * vc[2]) : 1)];
        }
      }
    }
    if (!wantLight) for (const b of m.bubbles) {
      const dx = qx - b[0], dy = qy - b[1], dz = qz - b[2], q2 = dx * dx + dy * dy + dz * dz;
      if (q2 < b[3] * b[3]) { const e = 1 - Math.sqrt(q2) / b[3]; const g = 0.35 * (1 - e) ** 3 + 0.05; col[0] += T[0] * g; col[1] += T[1] * g; col[2] += T[2] * g; T = T.map((v) => v * 0.9); }
    }
  }
  return { T, col };
}
function hitSphere(m, o, d) {
  const ox = o[0] - m.c[0], oy = o[1] - m.c[1], oz = o[2] - m.c[2];
  const b = ox * d[0] + oy * d[1] + oz * d[2], cc = ox * ox + oy * oy + oz * oz - m.r * m.r;
  const disc = b * b - cc; if (disc < 0) return -1;
  const t = -b - Math.sqrt(disc); return t > 1e-3 ? t : -1;
}
// trace a ray that enters marble m at point p with incoming dir d (outside). Returns exit point/dir and colour info.
function throughMarble(m, p, d, wantLight) {
  const n = norm([p[0] - m.c[0], p[1] - m.c[1], p[2] - m.c[2]]);
  const ci = -dot(d, n);
  const F = fresnel(ci);
  const t1 = refract(d, n, 1 / IOR); if (!t1) return null;
  const chord = -2 * ((p[0] - m.c[0]) * t1[0] + (p[1] - m.c[1]) * t1[1] + (p[2] - m.c[2]) * t1[2]);
  const { T, col } = interior(m, p, t1, chord, wantLight);
  const pe = [p[0] + t1[0] * chord, p[1] + t1[1] * chord, p[2] + t1[2] * chord];
  const ne = norm([m.c[0] - pe[0], m.c[1] - pe[1], m.c[2] - pe[2]]);
  const t2 = refract(t1, ne, IOR);
  return { F, n, T, col, pe, d2: t2 };
}

// ---------- window light mask on the cloth ----------
function windowMask(x, y) {
  const u = x / W, v = y / H;
  const sh = v + (u - 0.5) * 0.06; // slight shear
  const top = sstep(0.24, 0.33, sh), bot = 1 - sstep(0.76, 0.86, sh);
  const left = sstep(0.0, 0.22, u + (v - 0.5) * 0.1);
  return 0.06 + 0.94 * top * bot * (0.35 + 0.65 * left);
}

// ---------- linen ----------
const P = 8.5 * S;
function threadVar(i, t) { return 0.75 + 0.5 * vnoise(i * 7.13, t / (P * 6)) + (hash2(i, 91) > 0.93 ? 0.3 : 0); }
function linenH(x, y) {
  const gx = x / P, gy = y / P, i = Math.floor(gx), j = Math.floor(gy), fx = gx - i, fy = gy - j;
  const wv = threadVar(i, y), wf = threadVar(j + 5000, x);
  const pw = Math.sqrt(Math.max(0, 1 - ((fx - 0.5) / (0.42 * wv)) ** 2));
  const pf = Math.sqrt(Math.max(0, 1 - ((fy - 0.5) / (0.42 * wf)) ** 2));
  const warpTop = ((i + j) & 1) === 0;
  const hw = pw * (warpTop ? 0.6 + 0.4 * Math.sin(Math.PI * fy) : 0.45);
  const hf = pf * (warpTop ? 0.45 : 0.6 + 0.4 * Math.sin(Math.PI * fx));
  return Math.max(hw, hf) + 0.18 * (vnoise(x / (1.3 * S), y / (1.3 * S)) - 0.5);
}
const foldS = 1 / (520 * S);
function foldH(x, y) { return fbm(x * foldS + 3.1, y * foldS * 0.7 + 1.7, 4); }

const albedo = new Float32Array(W * H * 3);
const nrm = new Float32Array(W * H * 3);
console.time('linen');
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const e = 0.7;
  const hx = linenH(x + e, y) - linenH(x - e, y), hy = linenH(x, y + e) - linenH(x, y - e);
  const fx = (foldH(x + 4, y) - foldH(x - 4, y)) * 7 * S, fy = (foldH(x, y + 4) - foldH(x, y - 4)) * 7 * S;
  const amp = 0.55;
  const n = norm([-(hx * amp + fx), -(hy * amp + fy), 1]);
  const i3 = (y * W + x) * 3;
  nrm[i3] = n[0]; nrm[i3 + 1] = n[1]; nrm[i3 + 2] = n[2];
  const h = linenH(x, y);
  const blot = fbm(x / (90 * S), y / (90 * S), 4);
  const fib = vnoise(x / (0.8 * S), y / (5 * S)) * 0.5 + vnoise(x / (5 * S), y / (0.8 * S)) * 0.5;
  const k = (0.82 + 0.18 * h) * (0.9 + 0.16 * blot) * (0.93 + 0.1 * fib);
  albedo[i3] = 0.80 * k; albedo[i3 + 1] = 0.64 * k; albedo[i3 + 2] = 0.42 * k;
}
console.timeEnd('linen');

// ---------- photon-traced sun light through marbles ----------
const photon = new Float32Array(W * H * 3);
function splat(x, y, c, w) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  if (xi < 0 || yi < 0 || xi >= W - 1 || yi >= H - 1) return;
  const ws = [(1 - fx) * (1 - fy), fx * (1 - fy), (1 - fx) * fy, fx * fy], ids = [yi * W + xi, yi * W + xi + 1, (yi + 1) * W + xi, (yi + 1) * W + xi + 1];
  for (let k = 0; k < 4; k++) { const i3 = ids[k] * 3, ww = ws[k] * w; photon[i3] += c[0] * ww; photon[i3 + 1] += c[1] * ww; photon[i3 + 2] += c[2] * ww; }
}
const SUN_SPREAD = 0.018;
function jitterL() { const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * SUN_SPREAD; const u = norm([-L[1], L[0], 0]); const v = [L[1] * u[2] - L[2] * u[1], L[2] * u[0] - L[0] * u[2], L[0] * u[1] - L[1] * u[0]]; return norm([L[0] + (u[0] * Math.cos(a) + v[0] * Math.sin(a)) * rr, L[1] + (u[1] * Math.cos(a) + v[1] * Math.sin(a)) * rr, L[2] + (u[2] * Math.cos(a) + v[2] * Math.sin(a)) * rr]); }
console.time('photons');
for (const m of M) {
  const u = norm([-L[1], L[0], 0]); const v = [L[1] * u[2] - L[2] * u[1], L[2] * u[0] - L[0] * u[2], L[0] * u[1] - L[1] * u[0]];
  const dens = 5; // photons per px^2 of cross-section
  const n = Math.round(Math.PI * m.r * m.r * dens);
  const w = 1 / dens;
  for (let k = 0; k < n; k++) {
    const Lj = jitterL();
    const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * m.r;
    const o = [m.c[0] + Lj[0] * 3 * m.r + (u[0] * Math.cos(a) + v[0] * Math.sin(a)) * rr, m.c[1] + Lj[1] * 3 * m.r + (u[1] * Math.cos(a) + v[1] * Math.sin(a)) * rr, m.c[2] + Lj[2] * 3 * m.r + (u[2] * Math.cos(a) + v[2] * Math.sin(a)) * rr];
    const d = [-Lj[0], -Lj[1], -Lj[2]];
    const t = hitSphere(m, o, d); if (t < 0) continue;
    const p = [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
    const tr = throughMarble(m, p, d, true); if (!tr || !tr.d2 || tr.d2[2] >= 0) continue;
    const s = -tr.pe[2] / tr.d2[2];
    const gx = tr.pe[0] + tr.d2[0] * s, gy = tr.pe[1] + tr.d2[1] * s;
    const ff = (1 - tr.F) * (1 - fresnel(dot(tr.d2, norm([tr.pe[0] - m.c[0], tr.pe[1] - m.c[1], tr.pe[2] - m.c[2]]))));
    const wm = windowMask(gx, gy);
    splat(gx, gy, [tr.T[0] * ff * SUN[0], tr.T[1] * ff * SUN[1], tr.T[2] * ff * SUN[2]], w * wm);
  }
}
console.timeEnd('photons');
// light blur of the photon map to remove noise
function boxBlur(buf, rad) {
  const tmp = new Float32Array(buf.length);
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < H; y++) for (let ch = 0; ch < 3; ch++) { let acc = 0; for (let x = -rad; x <= rad; x++) acc += buf[(y * W + clamp(x, 0, W - 1)) * 3 + ch]; for (let x = 0; x < W; x++) { tmp[(y * W + x) * 3 + ch] = acc / (2 * rad + 1); acc += buf[(y * W + Math.min(W - 1, x + rad + 1)) * 3 + ch] - buf[(y * W + Math.max(0, x - rad)) * 3 + ch]; } }
    for (let x = 0; x < W; x++) for (let ch = 0; ch < 3; ch++) { let acc = 0; for (let y = -rad; y <= rad; y++) acc += tmp[(clamp(y, 0, H - 1) * W + x) * 3 + ch]; for (let y = 0; y < H; y++) { buf[(y * W + x) * 3 + ch] = acc / (2 * rad + 1); acc += tmp[(Math.min(H - 1, y + rad + 1) * W + x) * 3 + ch] - tmp[(Math.max(0, y - rad) * W + x) * 3 + ch]; } }
  }
}
boxBlur(photon, Math.max(1, Math.round(1.5 * S)));

// ---------- ground radiance ----------
const ground = new Float32Array(W * H * 3);
console.time('ground');
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i3 = (y * W + x) * 3;
  const n = [nrm[i3], nrm[i3 + 1], nrm[i3 + 2]];
  // direct sun (soft: 4 jittered directions), blocked by marbles (that light arrives via photons)
  let vis = 0;
  for (let s = 0; s < 8; s++) {
    const a = (s + 0.5) * Math.PI / 4 + hash2(x, y) * 6.28, rr = SUN_SPREAD * (0.4 + 0.6 * hash2(y, x));
    const Lj = norm([L[0] + Math.cos(a) * rr, L[1] + Math.sin(a) * rr, L[2]]);
    let hit = false;
    for (const m of M) { if (hitSphere(m, [x, y, 0], Lj) > 0) { hit = true; break; } }
    if (!hit) vis += 0.125;
  }
  const lam = Math.max(0, dot(n, L)) / Math.sin(elev);
  const wm = windowMask(x, y);
  const direct = vis * lam * wm * Math.sin(elev);
  // sky fill with marble ambient occlusion
  let ao = 1;
  for (const m of M) { const d2 = (x - m.c[0]) ** 2 + (y - m.c[1]) ** 2; const k = (m.r * m.r / (d2 + m.r * m.r)) ** 1.5; ao *= 1 - 0.75 * k; }
  const sky = (0.55 + 0.45 * n[2]) * ao * (0.35 + 0.65 * wm);
  // bounce from the sunlit cloth (warm) in the shade
  const bounce = 0.05 * ao;
  const ph = lam;
  for (let c = 0; c < 3; c++) ground[i3 + c] = albedo[i3 + c] * (direct * SUN[c] * 1.0 + photon[i3 + c] * ph + sky * SKY[c] * 0.42 + bounce * SUN[c]);
}
console.timeEnd('ground');

function groundAt(x, y) {
  x = clamp(x, 0, W - 1.001); y = clamp(y, 0, H - 1.001);
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, o = [0, 0, 0];
  for (let c = 0; c < 3; c++) {
    const a = ground[(yi * W + xi) * 3 + c], b = ground[(yi * W + xi + 1) * 3 + c], d = ground[((yi + 1) * W + xi) * 3 + c], e = ground[((yi + 1) * W + xi + 1) * 3 + c];
    o[c] = (a * (1 - fx) + b * fx) * (1 - fy) + (d * (1 - fx) + e * fx) * fy;
  }
  return o;
}
// environment seen in reflections: dim room, bright window towards the sun, the sun itself
function env(r) {
  if (r[2] < 0) { return [0.16, 0.13, 0.1]; }
  const c = dot(r, L);
  const win = sstep(0.82, 0.93, c) * 2.6;
  const room = 0.05 + 0.05 * r[2];
  const sun = Math.pow(Math.max(0, c), 3000) * 60;
  return [room * 1.0 + win * SUN[0] + sun, room * 0.95 + win * SUN[1] + sun, room * 0.9 + win * SUN[2] + sun * 0.95];
}

// ---------- render ----------
const img = new Float32Array(W * H * 3);
img.set(ground);
console.time('marbles');
const SS = [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]];
for (const m of M) {
  const x0 = Math.max(0, Math.floor(m.c[0] - m.r - 2)), x1 = Math.min(W - 1, Math.ceil(m.c[0] + m.r + 2));
  const y0 = Math.max(0, Math.floor(m.c[1] - m.r - 2)), y1 = Math.min(H - 1, Math.ceil(m.c[1] + m.r + 2));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const i3 = (y * W + x) * 3; const acc = [0, 0, 0]; let cov = 0;
    for (const [sx, sy] of SS) {
      const px = x + sx, py = y + sy;
      const dx = px - m.c[0], dy = py - m.c[1];
      if (dx * dx + dy * dy >= m.r * m.r) continue;
      const pz = m.c[2] + Math.sqrt(m.r * m.r - dx * dx - dy * dy);
      const d = [0, 0, -1];
      const tr = throughMarble(m, [px, py, pz], d, false); if (!tr) continue;
      const refl = env(reflect(d, tr.n));
      let behind;
      if (tr.d2 && tr.d2[2] < 0) { const s = -tr.pe[2] / tr.d2[2]; behind = groundAt(tr.pe[0] + tr.d2[0] * s, tr.pe[1] + tr.d2[1] * s); }
      else if (tr.d2) behind = env(tr.d2).map((v) => v * 0.6);
      else behind = [0.05, 0.04, 0.035];
      // vane colour is lit by the sun light reaching the inside of the marble
      const lit = 0.25 + 1.1 * windowMask(m.c[0], m.c[1]);
      // sunlight scattered inside the glass and leaving on the side away from the sun
      const away = sstep(-0.3, 0.9, -(tr.n[0] * L[0] + tr.n[1] * L[1]) / Math.cos(elev));
      const glow = 0.3 * away * windowMask(m.c[0], m.c[1]);
      for (let c = 0; c < 3; c++) acc[c] += tr.F * refl[c] + (1 - tr.F) * (behind[c] * tr.T[c] + glow * tr.T[c] * SUN[c] + tr.col[c] * lit * SUN[c] * 0.55);
      cov++;
    }
    if (!cov) continue;
    const a = cov / 4;
    for (let c = 0; c < 3; c++) img[i3 + c] = img[i3 + c] * (1 - a) + (acc[c] / cov) * a;
  }
}
console.timeEnd('marbles');

// ---------- bloom, vignette, tonemap, grain ----------
const bloom = new Float32Array(W * H * 3);
for (let i = 0; i < img.length; i++) bloom[i] = Math.max(0, img[i] - 1.1);
boxBlur(bloom, Math.round(10 * S));
const EXP = 1.55;
const aces = (x) => clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0, 1);
const px = Buffer.alloc(W * H * 3);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i3 = (y * W + x) * 3;
  const u = x / W - 0.55, v = y / H - 0.52;
  const vig = 1 - 0.55 * clamp(u * u * 1.6 + v * v * 2.2, 0, 1);
  const g = (hash2(x * 3 + 1, y * 7 + 2) - 0.5) * 0.022;
  for (let c = 0; c < 3; c++) {
    const lin = aces((img[i3 + c] + bloom[i3 + c] * 0.6) * EXP * vig);
    const s = lin <= 0.0031308 ? lin * 12.92 : 1.055 * Math.pow(lin, 1 / 2.4) - 0.055;
    px[i3 + c] = clamp(Math.round((s + g) * 255), 0, 255);
  }
}
await sharp(px, { raw: { width: W, height: H, channels: 3 } }).png({ compressionLevel: 6 }).toFile(out);
console.log('wrote', out, W, H);
