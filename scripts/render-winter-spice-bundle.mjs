#!/usr/bin/env node
// Code-rendered 4K phone wallpaper: a winter-spice flat lay (cinnamon bundle tied with red twine, star anise, cloves, a
// dried orange slice) on dark varnished walnut, lit by a low warm lamp.
// Technique: every object is written into one heightfield (z-buffered cylinders, boat-shaped star-anise pods with slits and
// glossy seeds, wedge-segmented orange slice, draped twine) together with albedo / specular / glow maps. Shading uses
// finite-difference normals, a marched soft self-shadow along the light direction, blurred-height ambient occlusion, a warm
// key light under a lamp pool, a cool fill and a soft sheen reflection. A tilted-plane depth of field (row-wise blend of
// pre-blurred copies) defocuses the top; defocused string-light bokeh, bloom and grain finish it.
// Geometry is authored in a 1440x3120 reference space and scaled by S.
// Usage: node scripts/render-winter-spice-bundle.mjs <out.png> [scale]
import sharp from 'sharp';

const S = Number(process.argv[3] || 1);
const W = Math.round(1440 * S), H = Math.round(3120 * S);
const out = process.argv[2] || 'spice.png';
let seed = 777123;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (a, b, c = 0) => { let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 1274126177)) >>> 0; h = (Math.imul(h ^ (h >>> 13), 1274126177)) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vnoise = (x, y, z = 0) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi; const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy); const a = hash(xi, yi, z), b = hash(xi + 1, yi, z), c = hash(xi, yi + 1, z), d = hash(xi + 1, yi + 1, z); return lerp(lerp(a, b, sx), lerp(c, d, sx), sy); };
const fbm = (x, y, z = 0) => vnoise(x, y, z) * 0.5 + vnoise(x * 2.03, y * 2.03, z + 7) * 0.27 + vnoise(x * 4.1, y * 4.1, z + 13) * 0.15 + vnoise(x * 8.3, y * 8.3, z + 19) * 0.08;

const N = W * H;
const hgt = new Float32Array(N), alb = new Float32Array(N * 3), spec = new Float32Array(N), shin = new Float32Array(N), glow = new Float32Array(N);

// ---------- 1. varnished walnut table ----------
const GA = 0.2; const gc = Math.cos(GA), gs = Math.sin(GA);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const X = x / S, Y = y / S, i = y * W + x;
  const u = X * gc + Y * gs, v = -X * gs + Y * gc;               // u along the grain
  const warp = 7 * fbm(u * 0.0016, v * 0.006, 3);
  const rings = 0.5 + 0.5 * Math.sin((v + warp * 12) * 0.075 + 5 * fbm(u * 0.002, v * 0.012, 5));
  const fibre = vnoise(u * 0.012, v * 1.15, 9), fibre2 = vnoise(u * 0.03, v * 0.45, 11);
  const pores = vnoise(u * 0.5, v * 1.9, 15) > 0.86 ? 0.55 : 1;
  const m = (0.55 + 0.5 * rings) * (0.78 + 0.34 * fibre) * (0.9 + 0.2 * fibre2) * pores;
  alb[i * 3] = 0.105 * m; alb[i * 3 + 1] = 0.05 * m; alb[i * 3 + 2] = 0.03 * m;
  hgt[i] = 0.55 * fibre + 0.3 * fibre2;
  spec[i] = 0.42; shin[i] = 60;
}
// plank seams
for (const sx of [-0.1, 0.44, 0.97, 1.5]) {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const X = x / S, Y = y / S;
    const v = -X * gs + Y * gc;
    const d = Math.abs(v - (sx * 1.0 * 1500 - 100));
    if (d < 5) { const i = y * W + x, k = 1 - d / 5; alb[i * 3] *= 1 - 0.8 * k; alb[i * 3 + 1] *= 1 - 0.8 * k; alb[i * 3 + 2] *= 1 - 0.8 * k; hgt[i] -= 1.6 * k; }
  }
}

// ---------- z-buffered writer ----------
function put(i, h, r, g, b, sp, sh, cov, gl = 0) {
  if (cov <= 0) return;
  if (h < hgt[i] && cov < 1) return;
  if (h < hgt[i] - 0.4) return;
  hgt[i] = lerp(hgt[i], h, cov);
  alb[i * 3] = lerp(alb[i * 3], r, cov); alb[i * 3 + 1] = lerp(alb[i * 3 + 1], g, cov); alb[i * 3 + 2] = lerp(alb[i * 3 + 2], b, cov);
  spec[i] = lerp(spec[i], sp, cov); shin[i] = lerp(shin[i], sh, cov); glow[i] = lerp(glow[i], gl, cov);
}
function loop(x0, y0, x1, y1, fn) {
  const ax = Math.max(0, Math.floor(x0 * S)), bx = Math.min(W - 1, Math.ceil(x1 * S));
  const ay = Math.max(0, Math.floor(y0 * S)), by = Math.min(H - 1, Math.ceil(y1 * S));
  for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) fn(x / S, y / S, y * W + x);
}

// ---------- 2. cinnamon quills ----------
function stick(cx, cy, th, L, r, cz, id) {
  const c = Math.cos(th), s = Math.sin(th), ext = L / 2 + r + 6;
  const m = Math.abs(c) * ext + Math.abs(s) * (r + 6), n = Math.abs(s) * ext + Math.abs(c) * (r + 6);
  const seam = 0.38 * r;
  loop(cx - m, cy - n, cx + m, cy + n, (X, Y, i) => {
    const dx = X - cx, dy = Y - cy;
    const u = dx * c + dy * s, v = -dx * s + dy * c;
    if (Math.abs(v) >= r + 1) return;
    // frayed, rounded ends
    const fray = 9 * fbm(v * 0.35 + id * 7, 2.5, id);
    const eu = Math.abs(u) - (L / 2 - r - fray);
    let prof = 1; if (eu > 0) prof = Math.sqrt(Math.max(0, 1 - (eu / r) * (eu / r)));
    const rr = r * prof;
    if (rr < 1) return;
    const cov = clamp(rr - Math.abs(v) + 0.5);
    const rel = clamp(Math.abs(v) / rr, 0, 1);
    let h = cz + Math.sqrt(Math.max(0, rr * rr - v * v)) * (cz > 0 ? 1 : 1);
    // rolled-quill seam: a step along the stick
    const sd = v - seam;
    h -= 3.2 * sstep(-1.2, 1.2, sd) * (1 - sstep(0.5 * r, 0.9 * r, sd));
    const bark = fbm(u * 0.011 + id, v * 0.32, id * 3), lines = vnoise(u * 0.045 + id, v * 1.5, id + 4), cr = vnoise(u * 0.02, v * 0.2, id + 9);
    h += 1.6 * (bark - 0.5) + 1.0 * (lines - 0.5);
    const lite = 0.7 + 0.5 * bark + 0.22 * (lines - 0.5) - 0.28 * rel * rel;
    const seamDark = 1 - 0.55 * Math.exp(-sd * sd / 2.2);
    const tone = lerp(0, 1, cr);
    const R = lerp(0.42, 0.56, tone) * lite * seamDark, G = lerp(0.17, 0.26, tone) * lite * seamDark, B = lerp(0.06, 0.1, tone) * lite * seamDark;
    // hollow end: dark inside near the cut
    const hollow = sstep(0.0, 1.0, eu / r) * 0.5;
    put(i, h, R * (1 - hollow), G * (1 - hollow), B * (1 - hollow), 0.16, 22, cov);
  });
}
// bundle of three: two below, one on top, tied with twine
const BT = -1.02, BCX = 640, BCY = 1760, BL = 980;   // axis angle (up-right), centre, length
const bc = Math.cos(BT), bs = Math.sin(BT), px = -bs, py = bc;  // perp
const R1 = 40, R2 = 37, R3 = 39;
const at = (o, a) => [BCX + a * bc + o * px, BCY + a * bs + o * py];
{
  let [x, y] = at(-R1 - 1, 22); stick(x, y, BT + 0.01, BL - 40, R1, R1, 1);
  [x, y] = at(R2 + 3, -30); stick(x, y, BT - 0.012, BL - 10, R2, R2, 2);
  [x, y] = at(-2, 4); stick(x, y, BT + 0.004, BL, R3, R3 + 1.6 * (R1 + R2) * 0.5 * 0.99 + 4, 3);
}
// twine: two wraps with a red/cream twist, a small knot, two loose ends
{
  const U0 = [-70, -52];
  for (const u0 of U0) {
    const [tx, ty] = at(0, u0);
    loop(tx - 170, ty - 170, tx + 170, ty + 170, (X, Y, i) => {
      const dx = X - tx, dy = Y - ty, u = dx * bc + dy * bs, v = dx * px + dy * py;
      if (Math.abs(u) > 8 || Math.abs(v) > 125 || hgt[i] < 7) return;
      const prof = Math.sqrt(Math.max(0, 1 - (u / 8) * (u / 8)));
      const ph = Math.sin(v * 0.55 + u * 0.42 + 1.3);
      const cr = ph > 0.1;
      const hh = 5.5 * prof;
      const lite = 0.75 + 0.35 * vnoise(v * 0.3, u * 2, 33);
      if (cr) put(i, hgt[i] + hh, 0.62 * lite, 0.045 * lite, 0.05 * lite, 0.08, 20, clamp(8 - Math.abs(u) + 0.5));
      else put(i, hgt[i] + hh, 0.80 * lite, 0.72 * lite, 0.56 * lite, 0.08, 20, clamp(8 - Math.abs(u) + 0.5));
    });
  }
  // knot + loose ends (stamped capsules that drape over whatever is below)
  const [kx, ky] = at(14, -61);
  const stamp = (X0, Y0, rad, col, hAdd) => loop(X0 - rad - 1, Y0 - rad - 1, X0 + rad + 1, Y0 + rad + 1, (X, Y, i) => {
    const d = Math.hypot(X - X0, Y - Y0); if (d > rad + 0.5) return;
    const p = Math.sqrt(Math.max(0, 1 - (d / rad) * (d / rad)));
    const lite = 0.78 + 0.3 * vnoise(X * 0.4, Y * 0.4, 41);
    put(i, base0 + hAdd * p, col[0] * lite, col[1] * lite, col[2] * lite, 0.08, 20, clamp(rad - d + 0.5));
  });
  let base0 = 0;
  const redC = [0.62, 0.045, 0.05], creamC = [0.8, 0.72, 0.56];
  // knot
  base0 = 40; // approximate height of the top stick surface
  for (let k = 0; k < 14; k++) { const a = rnd() * 6.283, d = 7 * Math.sqrt(rnd()); base0 = 44; stamp(kx + Math.cos(a) * d, ky + Math.sin(a) * d, 9 + 3 * rnd(), k % 2 ? redC : creamC, 8); }
  // loose ends: stamp along a curve; height follows what is underneath
  const ends = [
    { dir: [px * 0.85 + bc * 0.2, py * 0.85 + bs * 0.2], len: 210, wob: 0.8, ph: 0.0 },
    { dir: [-px * 0.5 - bc * 0.8, -py * 0.5 - bs * 0.8], len: 170, wob: -1.0, ph: 1.7 },
  ];
  const snap = Float32Array.from(hgt);
  for (const e of ends) {
    let X = kx, Y = ky, ang = Math.atan2(e.dir[1], e.dir[0]), prevH = 38;
    const steps = Math.floor(e.len / 2);
    for (let t = 0; t < steps; t++) {
      const tt = t / steps;
      ang += 0.02 * e.wob * Math.sin(tt * 9 + e.ph) + (tt > 0.55 ? 0.012 * e.wob : 0);
      X += Math.cos(ang) * 2; Y += Math.sin(ang) * 2;
      const ix = Math.round(X * S), iy = Math.round(Y * S);
      const under = ix >= 0 && iy >= 0 && ix < W && iy < H ? snap[iy * W + ix] : 0;
      prevH = lerp(prevH, under, 0.5);
      base0 = prevH + 0.2;
      stamp(X, Y, 3.6, Math.floor(t / 14) % 2 ? redC : creamC, 5);
    }
  }
}

// ---------- 3. star anise ----------
function star(cx, cy, R, rot, id) {
  const ang = [];
  for (let k = 0; k < 8; k++) ang.push(rot + k * Math.PI / 4 + (rnd() - 0.5) * 0.08);
  const lens = ang.map(() => 0.88 + 0.12 * rnd());
  const Hh = 0.17 * R;
  loop(cx - R - 4, cy - R - 4, cx + R + 4, cy + R + 4, (X, Y, i) => {
    const dx = X - cx, dy = Y - cy, rho = Math.hypot(dx, dy);
    if (rho > R + 2) return;
    const phi = Math.atan2(dy, dx);
    // nearest pod
    let best = 0, bd = 9;
    for (let k = 0; k < 8; k++) { let d = phi - ang[k]; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) < Math.abs(bd)) { bd = d; best = k; } }
    const a = rho * Math.cos(bd), b = rho * Math.sin(bd);
    const Rp = R * lens[best], a0 = 0.05 * R;
    const s = clamp((a - a0) / (Rp - a0));
    let wmax = 0.255 * R;
    let w = Math.min(0.42 * a, wmax * Math.pow(Math.max(0, 1 - Math.pow(s, 1.7)), 0.62));
    const wr = 1 + 0.06 * (fbm(a * 0.05, id + best, 77) - 0.5);
    w *= wr;
    const boss = 0.27 * R;
    let inPod = a > 0 && a < Rp && Math.abs(b) < w;
    if (!inPod && rho > boss) return;
    const covPod = inPod ? clamp(w - Math.abs(b) + 0.5) * clamp(Rp - a + 0.5) : 0;
    const covBoss = rho <= boss ? clamp(boss - rho + 0.5) : 0;
    const cov = Math.max(covPod, covBoss);
    if (cov <= 0) return;
    const e = w > 0 ? clamp(Math.abs(b) / w) : 1;
    let h = Hh * Math.sqrt(Math.max(0, 1 - e * e)) * (0.62 + 0.38 * (1 - s * 0.85)) + 0.02 * R;
    if (rho <= boss) h = Math.max(h, 0.19 * R * (1 - 0.35 * (rho / boss) ** 2));
    const wr2 = fbm(a * 0.07 + id, b * 0.12, id * 5), wrk = vnoise(a * 0.045, b * 0.55, id + 3);
    h += 1.8 * (wr2 - 0.5) + 1.3 * (wrk - 0.5);
    const rimLite = 0.8 + 0.5 * (wr2) - 0.28 * e * e;
    let R_ = 0.40 * rimLite * (0.85 + 0.3 * wrk), G_ = 0.168 * rimLite * (0.85 + 0.3 * wrk), B_ = 0.08 * rimLite;
    let sp = 0.14, sh = 24, gl = 0;
    // slit along the pod, with a glossy seed
    if (inPod && s > 0.2 && s < 0.9) {
      const sw = 0.052 * R * (1 - 0.35 * s);
      const sd = Math.abs(b) / sw;
      const seedC = 0.46, seedA = 0.21;
      const seedD = Math.hypot((s - seedC) / seedA * 1.0, b / (0.7 * sw * 1.4));
      if (seedD < 1) {
        const hs = 0.075 * R * Math.sqrt(1 - seedD * seedD);
        h = Math.max(h - 0.05 * R, 0.02 * R) + hs + 0.03 * R;
        const t2 = 0.8 + 0.4 * (1 - seedD);
        R_ = 0.50 * t2; G_ = 0.24 * t2; B_ = 0.09 * t2; sp = 1.0; sh = 110;
      } else if (sd < 1) {
        const k = 1 - sd * sd;
        h -= 0.07 * R * k; R_ *= 1 - 0.8 * k; G_ *= 1 - 0.8 * k; B_ *= 1 - 0.8 * k;
      }
    }
    // central pit
    if (rho < 0.06 * R) { h -= 0.05 * R; R_ *= 0.3; G_ *= 0.3; B_ *= 0.3; }
    put(i, h, R_, G_, B_, sp, sh, cov, gl);
  });
}

// ---------- 4. cloves ----------
function clove(cx, cy, rot, sc = 1) {
  const c = Math.cos(rot), s = Math.sin(rot), L = 105 * sc, rh = 19 * sc;
  loop(cx - L - rh, cy - L - rh, cx + L + rh, cy + L + rh, (X, Y, i) => {
    const dx = X - cx, dy = Y - cy, u = dx * c + dy * s, v = -dx * s + dy * c;
    // stem: from the head (u=0) to the tail (u=L)
    if (u >= 0 && u <= L) {
      const rr = lerp(5.6, 2.6, u / L) * sc;
      const cov = clamp(rr - Math.abs(v) + 0.5);
      if (cov > 0) {
        const h = rr + Math.sqrt(Math.max(0, rr * rr - v * v));
        const lite = 0.7 + 0.5 * vnoise(u * 0.25, v * 0.8, 61);
        put(i, h, 0.20 * lite, 0.075 * lite, 0.038 * lite, 0.25, 30, cov);
      }
    }
    // head: sphere with four sepals and a small bud
    const d = Math.hypot(u + 2 * sc, v);
    if (d < rh + 1) {
      const cov = clamp(rh - d + 0.5), q = Math.sqrt(Math.max(0, 1 - (d / rh) ** 2));
      const lite = 0.75 + 0.4 * vnoise(u * 0.3, v * 0.3, 63);
      put(i, 7 * sc + rh * 0.8 * q, 0.2 * lite, 0.075 * lite, 0.04 * lite, 0.3, 35, cov);
    }
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + Math.PI / 4, sx = Math.cos(a) * 12 * sc - 2 * sc, sy = Math.sin(a) * 12 * sc;
      const dd = Math.hypot(u - sx, v - sy), rr = 7.5 * sc;
      if (dd < rr + 1) { const q = Math.sqrt(Math.max(0, 1 - (dd / rr) ** 2)); put(i, 12 * sc + 6 * q * sc, 0.17, 0.062, 0.034, 0.25, 30, clamp(rr - dd + 0.5)); }
    }
    const db = Math.hypot(u + 2 * sc, v);
    if (db < 7.5 * sc) { const q = Math.sqrt(1 - (db / (7.5 * sc)) ** 2); put(i, 18 * sc + 6 * sc * q, 0.30, 0.13, 0.065, 0.4, 45, clamp(7.5 * sc - db + 0.5)); }
  });
}

// ---------- 5. dried orange slice ----------
function orange(cx, cy, R, rot, id) {
  const nW = 10, per = Math.PI * 2 / nW;
  loop(cx - R - 6, cy - R - 6, cx + R + 6, cy + R + 6, (X, Y, i) => {
    const dx = X - cx, dy = Y - cy, rho = Math.hypot(dx, dy), phi = Math.atan2(dy, dx);
    const Re = R * (1 + 0.025 * (fbm(Math.cos(phi) * 1.6 + id, Math.sin(phi) * 1.6, id) - 0.5) * 2);
    if (rho > Re + 1) return;
    const cov = clamp(Re - rho + 0.5);
    let f = ((phi - rot) / per) % 1; if (f < 0) f += 1;
    const dAng = Math.min(f, 1 - f) * per;
    const across = rho * Math.sin(dAng);
    const pulpEnd = 0.855 * Re;
    let h, r_, g_, b_, sp = 0.5, sh = 40, gl = 0;
    if (rho > pulpEnd) {                              // peel ring
      const t = (rho - pulpEnd) / (Re - pulpEnd);
      h = 17 + 8 * Math.sin(Math.PI * clamp(t)) ** 0.6;
      const pores = vnoise(X * 0.55, Y * 0.55, 71) > 0.8 ? 0.7 : 1;
      const lite = (0.75 + 0.5 * fbm(X * 0.05, Y * 0.05, 73)) * pores;
      r_ = 0.66 * lite; g_ = 0.27 * lite; b_ = 0.035 * lite; sp = 0.35; sh = 50; gl = 0.12;
    } else {
      const bulge = Math.pow(Math.sin(Math.PI * clamp(f)), 0.55);
      const membrane = rho > 0.07 * Re && across < 3.4 ? 1 - across / 3.4 : 0;
      const ves = vnoise(X * 0.11, Y * 0.11, 75) * 0.6 + vnoise(X * 0.27, Y * 0.27, 77) * 0.4;
      const fib = vnoise(rho * 0.09, phi * rho * 0.045, 79);
      h = 12 + 8 * bulge * (0.85 + 0.3 * ves) + 7 * membrane;
      const lite = 0.72 + 0.55 * ves * (0.8 + 0.4 * fib);
      r_ = lerp(0.98, 1.0, membrane) * lite; g_ = lerp(0.36, 0.7, membrane) * lite; b_ = lerp(0.04, 0.26, membrane) * lite;
      const rim = sstep(0.8 * Re, pulpEnd, rho);
      r_ *= 1 - 0.18 * rim; g_ *= 1 - 0.3 * rim; sp = 0.55; sh = 55; gl = 0.26 * (1 - membrane * 0.4) * (0.7 + 0.5 * ves);
      if (rho < 0.07 * Re) { r_ = 1.0; g_ = 0.85; b_ = 0.55; h = 18; gl = 0.1; }
    }
    put(i, h, r_, g_, b_, sp, sh, cov, gl);
  });
}

// scene layout (reference space 1440 x 3120)
orange(1075, 2105, 255, 0.4, 1);
star(345, 2600, 168, 0.25, 2);
star(1010, 2660, 140, 0.62, 3);
clove(620, 2470, 0.9, 1); clove(710, 2545, 2.3, 0.95); clove(560, 2640, -0.5, 1);
clove(230, 2255, 3.5, 1); clove(300, 2330, -2.1, 0.95); clove(790, 2335, 1.4, 1);
clove(1250, 2430, -1.1, 1); clove(120, 2430, 0.2, 0.9);
// out-of-focus pieces near the top (blurred later by the depth of field)
star(250, 1020, 215, 1.1, 4);
star(1215, 700, 180, 0.15, 5);
stick(1130, 1020, -0.42, 520, 38, 38, 5);
clove(560, 980, 0.6, 1.2); clove(860, 640, 2.5, 1.1);

// ---------- 6. ambient occlusion from the blurred heightfield ----------
function boxBlur(src, rad) {
  const tmp = new Float32Array(N), dst = new Float32Array(N), r = Math.max(1, Math.round(rad * S));
  for (let y = 0; y < H; y++) {
    let acc = 0; const row = y * W;
    for (let x = -r; x <= r; x++) acc += src[row + clamp(x, 0, W - 1)];
    for (let x = 0; x < W; x++) { tmp[row + x] = acc / (2 * r + 1); acc += src[row + Math.min(W - 1, x + r + 1)] - src[row + Math.max(0, x - r)]; }
  }
  for (let x = 0; x < W; x++) {
    let acc = 0;
    for (let y = -r; y <= r; y++) acc += tmp[clamp(y, 0, H - 1) * W + x];
    for (let y = 0; y < H; y++) { dst[y * W + x] = acc / (2 * r + 1); acc += tmp[Math.min(H - 1, y + r + 1) * W + x] - tmp[Math.max(0, y - r) * W + x]; }
  }
  return dst;
}
let hb1 = boxBlur(hgt, 14); hb1 = boxBlur(hb1, 14);
let hb2 = boxBlur(hgt, 55); hb2 = boxBlur(hb2, 55);

// ---------- 7. shading ----------
const cur = new Float32Array(N * 3);
const EL = 0.5;                                               // light elevation (rad)
const cE = Math.cos(EL), sE = Math.sin(EL), tE = Math.tan(EL);
const L2 = [0.66, -0.75]; { const m = Math.hypot(L2[0], L2[1]); L2[0] /= m; L2[1] /= m; }
const Lv = [L2[0] * cE, L2[1] * cE, sE];
const Hv = (() => { const v = [Lv[0], Lv[1], Lv[2] + 1]; const m = Math.hypot(...v); return v.map((q) => q / m); })();
const KEY = [1.0, 0.64, 0.30], FILL = [0.04, 0.10, 0.14];
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x, X = x / W, Y = y / H;
  const xm = x > 0 ? i - 1 : i, xp = x < W - 1 ? i + 1 : i, ym = y > 0 ? i - W : i, yp = y < H - 1 ? i + W : i;
  const hx = (hgt[xp] - hgt[xm]) * S / 2, hy = (hgt[yp] - hgt[ym]) * S / 2;
  const nl = Math.hypot(hx, hy, 1), nx = -hx / nl, ny = -hy / nl, nz = 1 / nl;
  // soft marched shadow towards the light
  let sh = 1;
  const h0 = hgt[i] + 1.2;
  for (let t = 2, stp = 2; t < 150 * S; t += stp, stp *= 1.06) {
    const sx = Math.round(x + L2[0] * t), sy = Math.round(y + L2[1] * t);
    if (sx < 0 || sy < 0 || sx >= W || sy >= H) break;
    const rz = h0 + tE * (t / S), d = rz - hgt[sy * W + sx];
    if (d < 0) { sh = 0; break; }
    sh = Math.min(sh, clamp(d / (0.1 * (t / S) + 1.5)));
  }
  const ao = (1 - 0.75 * clamp((hb1[i] - hgt[i]) / 26)) * (1 - 0.5 * clamp((hb2[i] - hgt[i]) / 40));
  // lamp pool: warm light concentrated under the lamp, falling off towards the top and edges
  const pdx = (X - 0.66) / 0.9, pdy = (Y - 0.68) / 0.62;
  const pool = 0.07 + 1.1 * Math.exp(-(pdx * pdx + pdy * pdy) * 2.4);
  const ndl = Math.max(0, nx * Lv[0] + ny * Lv[1] + nz * Lv[2]);
  const ndh = Math.max(0, nx * Hv[0] + ny * Hv[1] + nz * Hv[2]);
  const diff = ndl * sh * pool * 3.0;
  const sp = Math.pow(ndh, shin[i]) * spec[i] * sh * pool * (shin[i] > 80 ? 5 : 2.4);
  // reflected-lamp sheen on the varnish (shifts with the surface slope)
  const sheen = spec[i] * 0.85 * Math.exp(-(((X - 0.84 + nx * 2.6) / 0.46) ** 2 + ((Y - 0.62 + ny * 2.6) / 0.5) ** 2)) * sh * (0.4 + 0.6 * ao);
  const fill = 0.55 + 0.45 * nz;
  const A = [alb[i * 3], alb[i * 3 + 1], alb[i * 3 + 2]];
  const g = glow[i];
  for (let c = 0; c < 3; c++) {
    cur[i * 3 + c] = A[c] * (KEY[c] * diff * (0.35 + 0.65 * ao) + FILL[c] * fill * ao * (0.7 + 0.5 * pool) + g * KEY[c] * 0.55 * (0.5 + 0.5 * ao))
      + (c === 0 ? 1.0 : c === 1 ? 0.78 : 0.5) * (sp + sheen * 0.2);
  }
}

// ---------- 8. depth of field (tilted focal plane) ----------
const toRaw8 = (buf, k = 160) => { const r = Buffer.alloc(buf.length); for (let i = 0; i < buf.length; i++) r[i] = clamp(Math.round(buf[i] * k), 0, 255); return r; };
async function blurred(sigma) {
  const raw = await sharp(toRaw8(cur), { raw: { width: W, height: H, channels: 3 } }).blur(Math.max(0.5, sigma * S)).raw().toBuffer();
  const f = new Float32Array(N * 3); for (let i = 0; i < f.length; i++) f[i] = raw[i] / 160; return f;
}
const SIG = [0, 5, 14, 34];
const levels = [cur];
for (let k = 1; k < SIG.length; k++) levels.push(await blurred(SIG[k]));
const FY = 1900;
const sigmaAt = (Yr) => Yr < FY ? 38 * Math.pow((FY - Yr) / FY, 1.7) : 9 * Math.pow((Yr - FY) / (3120 - FY), 1.2);
const dof = new Float32Array(N * 3);
for (let y = 0; y < H; y++) {
  const sg = sigmaAt(y / S);
  let k = 0; while (k < SIG.length - 2 && sg > SIG[k + 1]) k++;
  const t = clamp((sg - SIG[k]) / (SIG[k + 1] - SIG[k]));
  const A = levels[k], B = levels[k + 1];
  for (let x = 0; x < W; x++) { const i = (y * W + x) * 3; for (let c = 0; c < 3; c++) dof[i + c] = lerp(A[i + c], B[i + c], t); }
}

// ---------- 9. defocused string-light bokeh in the calm top ----------
const cols = [[1.0, 0.62, 0.24], [1.0, 0.42, 0.18], [0.95, 0.15, 0.1], [1.0, 0.85, 0.55], [0.35, 0.8, 0.45]];
for (let k = 0; k < 30; k++) {
  const Xr = rnd() * 1440, Yr = Math.pow(rnd(), 1.4) * 1000, rad = 18 + 40 * rnd();
  const col = cols[Math.floor(rnd() * (rnd() < 0.5 ? 4 : 5))];
  const I = (0.1 + 0.26 * rnd()) * (1 - sstep(300, 1050, Yr));
  const cx = Xr * S, cy = Yr * S, R = rad * S;
  const x0 = Math.max(0, Math.floor(cx - R - 2)), x1 = Math.min(W - 1, Math.ceil(cx + R + 2));
  const y0 = Math.max(0, Math.floor(cy - R - 2)), y1 = Math.min(H - 1, Math.ceil(cy + R + 2));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const d = Math.hypot(x - cx, y - cy) / R; if (d > 1.02) continue;
    const w = (0.6 + 0.55 * sstep(0.6, 0.97, d)) * clamp((1 - d) * R + 0.5);
    const i = (y * W + x) * 3;
    dof[i] += col[0] * I * w; dof[i + 1] += col[1] * I * w; dof[i + 2] += col[2] * I * w;
  }
}

// ---------- 10. tone map, vignette, bloom, grain ----------
const fin = Buffer.alloc(N * 3);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = (y * W + x) * 3;
  const vx = x / W - 0.5, vy = y / H - 0.5;
  const vig = 1 - 0.38 * clamp((vx * vx * 1.4 + vy * vy * 0.9) * 2.2);
  const gr = (rnd() + rnd() - 1) * 3.2;
  for (let c = 0; c < 3; c++) {
    const v = dof[i + c] * vig;
    const tm = v / (1 + 0.55 * v);
    fin[i + c] = clamp(Math.round(Math.pow(clamp(tm * 1.45), 0.95) * 255 + gr), 0, 255);
  }
}
const base = await sharp(fin, { raw: { width: W, height: H, channels: 3 } }).png().toBuffer();
const glow1 = await sharp(base).blur(Math.max(1, 10 * S)).linear(0.34, 0).toBuffer();
const glow2 = await sharp(base).blur(Math.max(1, 55 * S)).linear(0.3, 0).toBuffer();
await sharp(base).composite([{ input: glow1, blend: 'screen' }, { input: glow2, blend: 'screen' }]).png().toFile(out);
console.log('wrote', out, W, H);
