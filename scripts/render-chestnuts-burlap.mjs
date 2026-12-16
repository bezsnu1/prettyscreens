#!/usr/bin/env node
// Code-rendered 4K phone wallpaper: roasting chestnuts - glossy striped chestnuts with matte hilum patches, some scored with a split X showing
// golden flesh, with cranberries and rosemary on frayed burlap over dark slate, raked by a low warm lamp.
// Technique: one z-buffered heightfield; chestnut = flat-sided dome with a stripe field from stretched polar noise, fuzzy hilum + tip tuft, X-score slits
// (shell lips curled up, flesh dished and charred); woven burlap with slubs and a frayed edge; finite-difference normals, marched soft shadows,
// blurred-height AO, warm lamp pool, tilted-plane depth of field, string-light bokeh, bloom, grain.
// Usage: node scripts/render-chestnuts-burlap.mjs <out.png> [scale]
import sharp from 'sharp';

const S = Number(process.argv[3] || 1);
const W = Math.round(1440 * S), H = Math.round(3120 * S);
const out = process.argv[2] || 'chestnuts.png';
let seed = 20261216;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (a, b, c = 0) => { let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 1274126177)) >>> 0; h = (Math.imul(h ^ (h >>> 13), 1274126177)) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vnoise = (x, y, z = 0) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi; const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy); const a = hash(xi, yi, z), b = hash(xi + 1, yi, z), c = hash(xi, yi + 1, z), d = hash(xi + 1, yi + 1, z); return lerp(lerp(a, b, sx), lerp(c, d, sx), sy); };
const fbm = (x, y, z = 0) => vnoise(x, y, z) * 0.5 + vnoise(x * 2.03, y * 2.03, z + 7) * 0.27 + vnoise(x * 4.1, y * 4.1, z + 13) * 0.15 + vnoise(x * 8.3, y * 8.3, z + 19) * 0.08;


const N = W * H;
const hgt = new Float32Array(N), alb = new Float32Array(N * 3), spec = new Float32Array(N), shin = new Float32Array(N), glow = new Float32Array(N);
const kind = new Uint8Array(N);   // 0 board, 1 parchment, 2 dough, 3 other (no flour)

const W0 = 0;

// ---------- 1. dark slate ----------
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const X = x / S, Y = y / S, i = y * W + x;
  const fine = hash(x, y, 3), lo = fbm(X * 0.004, Y * 0.004, 12), mid = fbm(X * 0.02, Y * 0.02, 14);
  const m = (0.7 + 0.6 * lo) * (0.9 + 0.2 * mid) * (0.94 + 0.12 * fine);
  alb[i * 3] = 0.06 * m; alb[i * 3 + 1] = 0.066 * m; alb[i * 3 + 2] = 0.075 * m;
  hgt[i] = 2.5 * mid + 0.6 * fine; spec[i] = 0.2; shin[i] = 35;
}
function put(i, h, r, g, b, sp, sh, cov, gl = 0, k = 3) {
  if (cov <= 0) return;
  if (h < hgt[i] && cov < 1) return;
  if (h < hgt[i] - 0.4) return;
  hgt[i] = lerp(hgt[i], h, cov);
  alb[i * 3] = lerp(alb[i * 3], r, cov); alb[i * 3 + 1] = lerp(alb[i * 3 + 1], g, cov); alb[i * 3 + 2] = lerp(alb[i * 3 + 2], b, cov);
  spec[i] = lerp(spec[i], sp, cov); shin[i] = lerp(shin[i], sh, cov); glow[i] = lerp(glow[i], gl, cov);
  if (cov > 0.5) kind[i] = k;
}
function loop(x0, y0, x1, y1, fn) {
  const ax = Math.max(0, Math.floor(x0 * S)), bx = Math.min(W - 1, Math.ceil(x1 * S));
  const ay = Math.max(0, Math.floor(y0 * S)), by = Math.min(H - 1, Math.ceil(y1 * S));
  for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) fn(x / S, y / S, y * W + x);
}
const snapAt = (arr, X, Y) => arr[clamp(Math.round(Y * S), 0, H - 1) * W + clamp(Math.round(X * S), 0, W - 1)];
const rot = (X, Y, cx, cy, a) => { const c = Math.cos(a), s = Math.sin(a), dx = X - cx, dy = Y - cy; return [dx * c + dy * s, -dx * s + dy * c]; };
const sdCap = (px, py, ax, ay, bx, by, r) => { const pax = px - ax, pay = py - ay, bax = bx - ax, bay = by - ay; const h = clamp((pax * bax + pay * bay) / (bax * bax + bay * bay)); return Math.hypot(pax - bax * h, pay - bay * h) - r; };
function ball(cx, cy, rad, h0, col, sp, sh, gl = 0.1) {
  loop(cx - rad - 2, cy - rad - 2, cx + rad + 2, cy + rad + 2, (X, Y, i) => {
    const d = Math.hypot(X - cx, Y - cy); if (d > rad + 0.5) return;
    const q = Math.sqrt(Math.max(0, 1 - (d / rad) ** 2)), lt = 0.86 + 0.22 * vnoise(X * 0.4, Y * 0.4, 61);
    put(i, h0 + rad * 1.0 * q, col[0] * lt, col[1] * lt, col[2] * lt, sp, sh, clamp(rad - d + 0.5), gl, 3);
  });
}

// ---------- 2. burlap sheet with a frayed edge ----------
const BX = 700, BY = 1800, BA = -0.16;
loop(0, 500, 1440, 3120, (X, Y, i) => {
  const [u, v] = rot(X, Y, BX, BY, BA);
  // sheet edges: left/right off-canvas, top and bottom frayed
  const wob = 14 * (fbm(u * 0.01, v * 0.01, 20) - 0.5) + 6 * (hash(Math.floor(u / 3), 5, 21) - 0.5);
  const dTop = (v + 1010) + wob - 160 * Math.max(0, 1 - Math.abs(u + 300) / 700), dBot = 1e4;
  const dEdge = Math.min(dTop, dBot);
  if (dEdge < 0) return;
  const pitch = 11.5;
  const cu = u / pitch, cv = v / pitch;
  const fu = cu - Math.floor(cu), fv = cv - Math.floor(cv);
  const ti = Math.floor(cu), tj = Math.floor(cv);
  // threads: warp (vertical) and weft (horizontal) alternate over/under
  const over = (ti + tj) & 1;
  const wp = Math.sin(Math.PI * fu), wf = Math.sin(Math.PI * fv);
  const slubU = 0.75 + 0.5 * hash(ti, 0, 22) * (0.4 + fbm(u * 0.004, v * 0.03, 23)), slubV = 0.75 + 0.5 * hash(tj, 1, 24) * (0.4 + fbm(u * 0.03, v * 0.004, 25));
  const hw = wp * slubU, hf = wf * slubV;
  const h = over ? 5.5 * hw + 2 * hf : 5.5 * hf + 2 * hw;
  const gap = Math.pow((1 - wp) * (1 - wf), 1.4);
  const fiber = vnoise(u * 0.7, v * 0.12 * (over ? 0.2 : 5), 26);
  const tone = (0.78 + 0.35 * fiber) * (0.8 + 0.3 * (over ? slubU : slubV)) * (1 - 0.7 * gap) * (0.88 + 0.25 * fbm(u * 0.005, v * 0.005, 27));
  const fray = sstep(0, 30, dEdge);
  const cov = clamp(dEdge * 0.4 + 0.5) * (dEdge > 30 ? 1 : 0.35 + 0.65 * fray + 0.4 * (fiber - 0.5));
  put(i, 6 + h * fray + 1.5 * (1 - fray), 0.50 * tone, 0.36 * tone, 0.19 * tone, 0.12, 14, clamp(cov), 0, 1);
});

// ---------- 3. chestnuts ----------
function chestnut(cx, cy, R, ang, type, lift) {
  const A = 1.0, B = 0.9;
  loop(cx - R * 1.4, cy - R * 1.4, cx + R * 1.4, cy + R * 1.4, (X, Y, i) => {
    const [u, v] = rot(X, Y, cx, cy, ang);
    // flat-sided rounded outline: ellipse intersected with a flat base on +v
    const e = Math.hypot(u / (R * A), v / (R * B));
    const flat = (v - R * 0.74) / R;
    const d = Math.max((e - 1) * R * 0.9, flat * R * 0.9 - 0) * 1.0 + 0.0;
    if (d > 1.2) return;
    const cov = clamp(0.5 - d);
    const q = Math.sqrt(Math.max(0, 1 - Math.min(1, e * e)));
    const flatQ = sstep(0.0, -0.45, flat) ;
    const dome = (R * 0.85) * Math.pow(q, 0.78) * (0.55 + 0.45 * flatQ);
    let h = lift + 4 + dome;
    // stripe field radiating from the tip (top, -v) towards the hilum
    const tipx = u, tipy = v + R * 1.1;
    const an = Math.atan2(tipx, tipy), rr = Math.hypot(tipx, tipy);
    const str = fbm(an * 22, rr * 0.012, 70 + (type === 1 ? 1 : 0)), str2 = vnoise(an * 70, rr * 0.01, 72);
    const hil = sstep(R * 0.50, R * 0.74, v + 14 * (fbm(u * 0.03, v * 0.03, 73) - 0.5) + R * 0.0);
    const tip = sstep(-R * 0.62, -R * 0.95, v);
    let r0 = 0.30, g0 = 0.095, b0 = 0.032;
    const dark = sstep(0.38, 0.72, str) * 0.85 + 0.3 * str2;
    const k = (1.05 - 0.62 * dark) * (0.9 + 0.2 * fbm(X * 0.03, Y * 0.03, 74));
    let R_ = r0 * k, G_ = g0 * k, B_ = b0 * k;
    let sp = 1.0, sh = 95;
    // matte pale hilum patch with fuzz
    const fz = 0.8 + 0.4 * vnoise(X * 0.9, Y * 0.9, 75);
    R_ = lerp(R_, 0.42 * fz, hil); G_ = lerp(G_, 0.32 * fz, hil); B_ = lerp(B_, 0.2 * fz, hil);
    sp = lerp(sp, 0.12, hil); sh = lerp(sh, 12, hil);
    h += 1.6 * hil * vnoise(X * 0.5, Y * 0.5, 76);
    // tip tuft
    R_ = lerp(R_, 0.34 * fz, tip * 0.8); G_ = lerp(G_, 0.22 * fz, tip * 0.8); B_ = lerp(B_, 0.11 * fz, tip * 0.8);
    sp = lerp(sp, 0.2, tip * 0.8); sh = lerp(sh, 15, tip * 0.8);
    // fine surface wrinkle for the gloss
    h += 0.6 * (vnoise(X * 0.35, Y * 0.35, 77) - 0.5);
    let gl = 0;
    if (type === 1) {
      // X-score on the dome: shell peeled away along two slits
      const c1 = Math.cos(0.5), s1 = Math.sin(0.5);
      const [ru, rv] = [u * c1 + (v - R * 0.05) * s1, -u * s1 + (v - R * 0.05) * c1];
      const L = R * 0.62;
      const s1d = sdCap(ru, rv, -L, 0, L, 0, 0.1), s2d = sdCap(ru, rv, 0, -L * 0.9, 0, L * 0.9, 0.1);
      const sd = Math.min(s1d, s2d);
      const endFade = Math.min(1 - Math.abs(ru) / L, 1 - Math.abs(rv) / (L * 0.9));
      const openW = 7 + 22 * Math.sqrt(Math.max(0, Math.min(1, endFade * 1.4))) * (0.75 + 0.5 * fbm(X * 0.04, Y * 0.04, 78));
      const inSlit = sd < openW && endFade > 0;
      if (inSlit) {
        const f = sstep(openW, openW * 0.25, sd);
        const flesh = 0.9 + 0.2 * fbm(X * 0.08, Y * 0.08, 79);
        const char = sstep(0.55, 0.9, sd / openW);
        R_ = lerp(R_, (0.80 - 0.45 * char) * flesh, f); G_ = lerp(G_, (0.58 - 0.38 * char) * flesh, f); B_ = lerp(B_, (0.24 - 0.17 * char) * flesh, f);
        h -= f * 11;
        sp = lerp(sp, 0.18, f); sh = lerp(sh, 18, f); gl = f * 0.18;
      } else if (sd < openW + 9 && endFade > 0) {
        h += 4 * (1 - (sd - openW) / 9) * sstep(0, 0.15, endFade);
        R_ *= 0.8; G_ *= 0.75; B_ *= 0.7;
      }
    }
    put(i, h, R_, G_, B_, sp, sh, cov, gl, 3);
  });
}
// placement: loose pile, painter order from back (top) to front
const nuts = [];
{
  const tries = 20000;
  for (let t = 0; t < tries && nuts.length < 34; t++) {
    const R = 100 + 42 * rnd();
    const px = 100 + 1240 * rnd(), py = 800 + 1900 * rnd();
    const cxn = (px - 720) / 560, cyn = (py - 1730) / 960;
    if (cxn * cxn * 0.8 + cyn * cyn > 1 || (px < 260 && py < 1100)) continue;
    let ok = true;
    for (const n of nuts) if (Math.hypot(n.x - px, n.y - py) < (n.R + R) * 0.92) { ok = false; break; }
    if (ok) nuts.push({ x: px, y: py, R, a: rnd() * 6.283, type: 0, lift: 0 });
  }
  nuts.sort((p, q) => p.y - q.y);
  nuts.forEach((n, k) => { n.lift = nuts.slice(0, k).filter((m) => Math.hypot(m.x - n.x, m.y - n.y) < (m.R + n.R) * 0.99).length * 26; });
  // pick scored ones near the focus plane
  const mid = nuts.filter((n) => n.y > 1350 && n.y < 2300);
  for (let k = 0; k < Math.min(5, mid.length); k++) mid[(k * 3 + 1) % mid.length].type = 1;
  console.log('nuts', nuts.length, 'scored', nuts.filter((n) => n.type).length);
}
// scatter a few cranberries + rosemary before nuts so nuts sit on top of the sprigs' ends
function rosemary(P0, P1, P2, P3) {
  const bez = (t) => { const a = (1 - t) ** 3, b = 3 * (1 - t) ** 2 * t, c = 3 * (1 - t) * t * t, d = t ** 3; return [a * P0[0] + b * P1[0] + c * P2[0] + d * P3[0], a * P0[1] + b * P1[1] + c * P2[1] + d * P3[1]]; };
  const needles = [];
  for (let t = 0.03; t < 1; t += 0.0055) {
    const [x, y] = bez(t), [x2, y2] = bez(Math.min(1, t + 0.01)), dir = Math.atan2(y2 - y, x2 - x);
    for (const sg of [-1, 1]) {
      const a = dir + sg * (1.0 + 0.4 * rnd()), L = (70 + 40 * rnd()) * (1 - 0.35 * t);
      needles.push({ x, y, a, L, z: 14 + 8 * rnd(), g: 0.75 + 0.5 * rnd() });
    }
  }
  needles.sort(() => rnd() - 0.5);
  for (let t = 0; t < 1; t += 0.0012) { const [x, y] = bez(t); loop(x - 6, y - 6, x + 6, y + 6, (xx, yy, i) => { const d = Math.hypot(xx - x, yy - y); if (d > 4.5) return; const q = Math.sqrt(Math.max(0, 1 - (d / 4.5) ** 2)); put(i, 12 + 4 * q, 0.22, 0.14, 0.08, 0.2, 18, clamp(5 - d), 0, 3); }); }
  for (const nd of needles) {
    const ca = Math.cos(nd.a), sa = Math.sin(nd.a), r = 2.6;
    const ex = nd.x + ca * nd.L, ey = nd.y + sa * nd.L;
    loop(Math.min(nd.x, ex) - 5, Math.min(nd.y, ey) - 5, Math.max(nd.x, ex) + 5, Math.max(nd.y, ey) + 5, (xx, yy, i) => {
      const pax = xx - nd.x, pay = yy - nd.y, h = clamp((pax * ca + pay * sa) / nd.L), d = Math.hypot(pax - ca * nd.L * h, pay - sa * nd.L * h) - r * (1 - 0.4 * h);
      if (d > 0.6) return;
      const q = Math.sqrt(Math.max(0, 1 - ((d + r) / r) ** 2));
      put(i, nd.z + 5 * h + 3 * q, 0.14 * nd.g, 0.24 * nd.g, 0.13 * nd.g * (1 + 0.5 * h), 0.35, 30, clamp(0.5 - d), 0, 3);
    });
  }
}
rosemary([40, 2560], [260, 2700], [520, 2780], [760, 2960]);
rosemary([1420, 1000], [1250, 780], [1030, 760], [830, 640]);
for (const n of nuts) chestnut(n.x, n.y, n.R, n.a, n.type, n.lift);
// cranberries in the gaps (placed after, with their own lift)
{
  let placed = 0;
  for (let t = 0; t < 4000 && placed < 11; t++) {
    const px = 120 + 1200 * rnd(), py = 900 + 1800 * rnd(), br = 30 + 8 * rnd();
    if (nuts.some((n) => Math.hypot(n.x - px, n.y - py) < n.R * 1.25 + br)) continue;
    ball(px, py, br, 7, [0.5, 0.02, 0.05], 1.0, 110, 0.2); placed++;
  }
  console.log('cranberries', placed);
}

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
