#!/usr/bin/env node
// Code-rendered 4K phone wallpaper: a red enamel mug of hot chocolate with marshmallows seen from above, a candy cane and
// cinnamon sticks on worn slate-blue boards, lit by a low warm lamp.
// Technique: every object is written into one heightfield (enamel rim with speckles/chips, cocoa surface with a warped-spiral
// cream swirl, pillow marshmallows, striped tube candy cane, cinnamon quills) with albedo / specular / glow maps. Shading uses
// finite-difference normals, a marched soft shadow, blurred-height AO, a warm key and cool fill, and a tilted-plane depth of
// field; defocused string-light bokeh, bloom and grain finish it. Geometry lives in a 1440x3120 reference space scaled by S.
// Usage: node scripts/render-hot-chocolate-mug.mjs <out.png> [scale]
import sharp from 'sharp';

const S = Number(process.argv[3] || 1);
const W = Math.round(1440 * S), H = Math.round(3120 * S);
const out = process.argv[2] || 'cocoa.png';
let seed = 424242;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (a, b, c = 0) => { let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 1274126177)) >>> 0; h = (Math.imul(h ^ (h >>> 13), 1274126177)) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vnoise = (x, y, z = 0) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi; const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy); const a = hash(xi, yi, z), b = hash(xi + 1, yi, z), c = hash(xi, yi + 1, z), d = hash(xi + 1, yi + 1, z); return lerp(lerp(a, b, sx), lerp(c, d, sx), sy); };
const fbm = (x, y, z = 0) => vnoise(x, y, z) * 0.5 + vnoise(x * 2.03, y * 2.03, z + 7) * 0.27 + vnoise(x * 4.1, y * 4.1, z + 13) * 0.15 + vnoise(x * 8.3, y * 8.3, z + 19) * 0.08;

const N = W * H;
const hgt = new Float32Array(N), alb = new Float32Array(N * 3), spec = new Float32Array(N), shin = new Float32Array(N), glow = new Float32Array(N);

// ---------- 1. cold slate-blue painted boards (worn) ----------
const GA = 0.12; const gc = Math.cos(GA), gs = Math.sin(GA);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const X = x / S, Y = y / S, i = y * W + x;
  const u = X * gc + Y * gs, v = -X * gs + Y * gc;
  const plank = Math.floor((v + 80) / 430), pr = hash(plank, 5, 1);
  const warp = fbm(u * 0.0014, v * 0.004, 3);
  const fibre = vnoise(u * 0.01 + pr * 40, v * 1.1, 9), fibre2 = vnoise(u * 0.03, v * 0.5, 11);
  const rings = 0.5 + 0.5 * Math.sin((v + warp * 90) * 0.06 + 4 * fbm(u * 0.002, v * 0.01, 5));
  const wear = fbm(u * 0.004, v * 0.02, 21);                       // worn paint shows pale wood grain
  const worn = sstep(0.66, 0.78, wear) * 0.7 * (0.55 + 0.45 * fibre);
  const m = (0.8 + 0.3 * pr) * (0.82 + 0.3 * fibre) * (0.92 + 0.14 * rings) * (0.95 + 0.1 * fibre2);
  const paint = [0.05 * m, 0.082 * m, 0.105 * m], wood = [0.17 * m, 0.11 * m, 0.07 * m];
  for (let c = 0; c < 3; c++) alb[i * 3 + c] = lerp(paint[c], wood[c], worn * 0.8);
  hgt[i] = 0.5 * fibre + 0.3 * fibre2 - 0.7 * worn;
  spec[i] = 0.2 + 0.1 * worn; shin[i] = 40;
}
for (let k = 0; k < 5; k++) {                                      // plank seams
  const vs = k * 430 - 80;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const X = x / S, Y = y / S, v = -X * gs + Y * gc, d = Math.abs(v - vs);
    if (d < 5) { const i = y * W + x, q = 1 - d / 5; for (let c = 0; c < 3; c++) alb[i * 3 + c] *= 1 - 0.85 * q; hgt[i] -= 1.8 * q; }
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

// ---------- 3. red enamel mug of hot chocolate, seen from above ----------
const MX = 640, MY = 1760, RO = 395, RI = 338, HR = 130, HL = 104;  // centre, outer / inner radius, rim height, cocoa level
function mug() {
  // handle: elliptical tube on the right
  const hcx = MX + RO - 8, hcy = MY, ha = 120, hb = 150, tr = 30;
  loop(hcx - 10, hcy - hb - 50, hcx + ha + 50, hcy + hb + 50, (X, Y, i) => {
    const dx = X - hcx, dy = Y - hcy;
    const e = Math.hypot(dx / ha, dy / hb), d = Math.abs(e - 1) * Math.min(ha, hb) * (1 + 0.2 * Math.abs(dy) / hb);
    if (dx < -6 || d > tr + 1) return;
    const q = Math.sqrt(Math.max(0, 1 - (d / tr) ** 2));
    const sp = vnoise(X * 0.5, Y * 0.5, 91) > 0.93 ? 1.5 : 1;
    put(i, 40 + 34 * q, 0.52 * sp, 0.05 * sp, 0.055 * sp, 0.9, 120, clamp(tr - d + 0.5));
  });
  loop(MX - RO - 4, MY - RO - 4, MX + RO + 4, MY + RO + 4, (X, Y, i) => {
    const dx = X - MX, dy = Y - MY, rho = Math.hypot(dx, dy), phi = Math.atan2(dy, dx);
    if (rho > RO + 1) return;
    const cov = clamp(RO - rho + 0.5);
    if (rho > RI) {                                              // rim of the mug: rounded, enamel with speckles and a cream lip
      const t = (rho - RI) / (RO - RI);
      const round = Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2));
      const h = HR - 20 + 24 * Math.pow(round, 0.7) - 14 * t * t * t;
      const spk = vnoise(X * 0.9, Y * 0.9, 93) > 0.9 ? 1 : 0;
      const chip = fbm(phi * 4 + 3, rho * 0.02, 95) > 0.74 && t > 0.55 ? 1 : 0;
      const lite = 0.85 + 0.3 * fbm(X * 0.02, Y * 0.02, 97);
      let R_ = 0.56 * lite, G_ = 0.045 * lite, B_ = 0.05 * lite;
      if (t < 0.18) { const k = 1 - t / 0.18; R_ = lerp(R_, 0.8, k * 0.85); G_ = lerp(G_, 0.74, k * 0.85); B_ = lerp(B_, 0.64, k * 0.85); } // cream lip
      if (spk) { R_ = 0.85; G_ = 0.78; B_ = 0.7; }
      if (chip) { R_ = 0.07; G_ = 0.07; B_ = 0.075; }
      put(i, h, R_, G_, B_, 0.95, 140, cov);
    } else {                                                     // cocoa surface
      const t = rho / RI;
      const wave = 1.3 * (fbm(X * 0.012, Y * 0.012, 99) - 0.5);
      const men = Math.exp(-(RI - rho) / 6);                      // meniscus climbs the wall
      const h = HL + wave + 6 * men;
      // swirl: spiral arms warped by noise, cream stirred into cocoa
      const wx = fbm(X * 0.006 + 2, Y * 0.006, 101) - 0.5, wy = fbm(X * 0.006, Y * 0.006 + 5, 103) - 0.5;
      const sw = phi + rho * 0.0105 + 5.5 * wx * Math.exp(-t * 1.2) + 1.6 * wy;
      const arms = 0.5 + 0.5 * Math.sin(sw * 5 + 6 * (fbm(X * 0.008, Y * 0.008, 105) - 0.5) + rho * 0.012);
      const fine = fbm(X * 0.03, Y * 0.03, 107);
      let k = 0.8 * sstep(0.72, 0.97, arms * (0.8 + 0.4 * fine)) * (0.25 + 0.75 * sstep(0.12, 0.45, t)) * (1 - 0.3 * sstep(0.85, 1, t));
      const foam = sstep(0.93, 1.0, t) * 0.8 + 0.12 * sstep(0.2, 0.0, t);   // thin foam ring by the wall
      const lite = 0.9 + 0.2 * fine;
      let R_ = lerp(0.105, 0.52, k) * lite, G_ = lerp(0.045, 0.34, k) * lite, B_ = lerp(0.028, 0.2, k) * lite;
      R_ = lerp(R_, 0.34, foam * 0.6); G_ = lerp(G_, 0.2, foam * 0.6); B_ = lerp(B_, 0.12, foam * 0.6);
      put(i, h, R_, G_, B_, 0.85 * (1 - 0.5 * k), 150, 1, 0.03 + 0.06 * k);
    }
  });
}
mug();

// marshmallows floating on the cocoa: pillows of rounded boxes, some toasted, with a wet dark rim
function marsh(cx, cy, a, rot, id, toast) {
  const c = Math.cos(rot), s = Math.sin(rot);
  loop(cx - a * 1.5, cy - a * 1.5, cx + a * 1.5, cy + a * 1.5, (X, Y, i) => {
    const dx = X - cx, dy = Y - cy, u = dx * c + dy * s, v = -dx * s + dy * c;
    const ex = a * (1 + 0.04 * (fbm(u * 0.03 + id, v * 0.03, id) - 0.5) * 4);
    const q = Math.pow(Math.abs(u) / ex, 3.2) + Math.pow(Math.abs(v) / ex, 3.2);
    if (q >= 1.02) return;
    const cov = clamp((1 - q) * a * 0.3 + 0.5);
    const pil = Math.pow(Math.max(0, 1 - q), 0.42);
    const dent = 3 * (fbm(u * 0.05, v * 0.05, id + 3) - 0.5);
    const h = HL + 4 + 40 * pil + dent;
    const grain = vnoise(X * 0.8, Y * 0.8, 111), sug = vnoise(X * 0.4, Y * 0.4, 113);
    const br = toast * sstep(0.35, 0.8, fbm(X * 0.02 + id, Y * 0.02, id + 9) + 0.35 * (q - 0.4));
    const wet = sstep(0.8, 1.0, q);
    let R_ = lerp(0.88, 0.5, br) * (0.93 + 0.1 * grain), G_ = lerp(0.82, 0.3, br) * (0.93 + 0.1 * grain), B_ = lerp(0.7, 0.16, br) * (0.93 + 0.1 * grain);
    R_ = lerp(R_, 0.2, wet * 0.75); G_ = lerp(G_, 0.1, wet * 0.75); B_ = lerp(B_, 0.06, wet * 0.75);
    if (sug > 0.88) { R_ *= 1.08; G_ *= 1.08; B_ *= 1.08; }
    put(i, h, R_, G_, B_, 0.12, 20, cov, 0.32 * (1 - wet));
  });
}
marsh(545, 1680, 78, 0.35, 1, 0.75);
marsh(730, 1640, 70, -0.2, 2, 0.1);
marsh(780, 1815, 80, 0.7, 3, 0.4);
marsh(560, 1845, 66, 0.1, 4, 0);
marsh(655, 1770, 56, 1.0, 5, 0.2);
marsh(470, 1790, 50, 0.5, 8, 0.3);

// cocoa dust sprinkled over the foam and marshmallows
for (let k = 0; k < 2600; k++) {
  const a = rnd() * 6.283, r = RI * 0.85 * Math.sqrt(rnd()), X = MX + Math.cos(a) * r, Y = MY + Math.sin(a) * r, rr = 1.2 + 2.6 * rnd();
  loop(X - rr - 1, Y - rr - 1, X + rr + 1, Y + rr + 1, (px_, py_, i) => {
    const d = Math.hypot(px_ - X, py_ - Y); if (d > rr) return;
    if (hgt[i] > HL + 6) put(i, hgt[i] + 0.7, 0.16, 0.075, 0.04, 0.1, 15, clamp(rr - d + 0.5) * 0.85);
  });
}

// ---------- 4. candy cane lying on the boards ----------
function cane() {
  const pts = [];
  // straight shaft from lower-left to the right, then a hook
  const P0 = [130, 2690], P1 = [1010, 2535];
  const L = Math.hypot(P1[0] - P0[0], P1[1] - P0[1]), ux = (P1[0] - P0[0]) / L, uy = (P1[1] - P0[1]) / L;
  for (let t = 0; t <= L; t += 1.5) pts.push([P0[0] + ux * t, P0[1] + uy * t]);
  const base = Math.atan2(uy, ux), hr = 105;
  const hc = [P1[0] - uy * hr, P1[1] + ux * hr];                   // hook centre to the left of travel direction
  for (let a = 0; a <= Math.PI * 1.02; a += 0.012) { const th = base - Math.PI / 2 + a; pts.push([hc[0] + Math.cos(th) * hr, hc[1] + Math.sin(th) * hr]); }
  const r = 24;
  let len = 0;
  for (let k = 0; k < pts.length; k++) {
    if (k) len += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
    const [tx, ty] = pts[k], nx_ = k < pts.length - 1 ? pts[k + 1][0] - tx : tx - pts[k - 1][0], ny_ = k < pts.length - 1 ? pts[k + 1][1] - ty : ty - pts[k - 1][1];
    const nn = Math.hypot(nx_, ny_) || 1, tdx = nx_ / nn, tdy = ny_ / nn;
    loop(tx - r - 1, ty - r - 1, tx + r + 1, ty + r + 1, (X, Y, i) => {
      const dx = X - tx, dy = Y - ty, v = -dx * tdy + dy * tdx, uu = dx * tdx + dy * tdy;
      if (Math.abs(v) > r || Math.abs(uu) > 1.2) return;
      const q = Math.sqrt(1 - (v / r) ** 2), cov = clamp(r - Math.abs(v) + 0.5);
      const ph = (len + uu + v * 1.25) / 46; const f = ph - Math.floor(ph);
      const red = f < 0.5;
      const edge = sstep(0.0, 0.03, Math.min(f, Math.abs(f - 0.5), 1 - f));
      const lite = 0.92 + 0.12 * vnoise(X * 0.05, Y * 0.05, 121);
      const R_ = red ? lerp(0.5, 0.62, edge) * lite : 0.88 * lite, G_ = red ? 0.035 * lite : 0.84 * lite, B_ = red ? 0.045 * lite : 0.78 * lite;
      put(i, r * q * 1.0, R_, G_, B_, 0.95, 160, cov, red ? 0.05 : 0.12);
    });
  }
}
cane();

// ---------- 5. cinnamon sticks ----------
stick(960, 2395, -0.18, 560, 30, 30, 11);
stick(850, 2440, 0.05, 520, 27, 27, 12);
// out-of-focus pieces near the top (blurred later by the depth of field)
stick(1180, 1010, -0.5, 560, 36, 36, 13);
stick(300, 1180, 0.9, 480, 32, 32, 14);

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
  const pdx = (X - 0.55) / 0.9, pdy = (Y - 0.56) / 0.6;
  const pool = 0.07 + 1.1 * Math.exp(-(pdx * pdx + pdy * pdy) * 2.4);
  const ndl = Math.max(0, nx * Lv[0] + ny * Lv[1] + nz * Lv[2]);
  const ndh = Math.max(0, nx * Hv[0] + ny * Hv[1] + nz * Hv[2]);
  const diff = ndl * sh * pool * 3.0;
  const sp = Math.pow(ndh, shin[i]) * spec[i] * sh * pool * (shin[i] > 80 ? 5 : 2.4);
  // reflected-lamp sheen on the glossy surfaces (shifts with the surface slope)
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
const FY = 1800;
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
