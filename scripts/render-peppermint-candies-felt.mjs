#!/usr/bin/env node
// Code-rendered 4K phone wallpaper: a loose pile of swirled red-and-white peppermint candies, red sugar-glass shards, sugar crystals and a fir sprig on deep green felt.
// Technique: one z-buffered heightfield; each candy = pillow dome with a spiral stripe phase (angle*K + twist*r^2), grooved white bands, glossy sugar-glass red with edge glow,
// bevelled rim; fibrous felt; needle-capsule fir; finite-difference normals, marched soft shadows, blurred-height AO, warm lamp pool, tilted-plane depth of field, bokeh, bloom, grain.
// finite-difference normals, marched soft shadows, blurred-height AO, warm lamp pool, tilted-plane depth of field, gold bokeh, bloom, grain.
// Usage: node scripts/render-peppermint-candies-felt.mjs <out.png> [scale]
import sharp from 'sharp';

const S = Number(process.argv[3] || 1);
const W = Math.round(1440 * S), H = Math.round(3120 * S);
const out = process.argv[2] || 'chestnuts.png';
let seed = 20261217;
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

// ---------- 1. deep pine-green felt ----------
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const X = x / S, Y = y / S, i = y * W + x;
  const fold = fbm(X * 0.002 + 0.3 * fbm(X * 0.004, Y * 0.004, 31), Y * 0.0028, 32);
  const fib = vnoise(X * 0.9, Y * 0.35, 33) * 0.4 + vnoise(X * 0.3, Y * 1.1, 35) * 0.3 + hash(x, y, 34) * 0.3;
  const m = (0.7 + 0.7 * fold) * (0.8 + 0.4 * fib);
  alb[i * 3] = 0.02 * m; alb[i * 3 + 1] = 0.11 * m; alb[i * 3 + 2] = 0.06 * m;
  hgt[i] = 10 * fold + 0.9 * fib; spec[i] = 0.05; shin[i] = 8;
}

// ---------- 2. peppermint candies ----------
// one candy: domed sugar-glass disc, raised rim, swirled red/white stripes (spiral phase = angle*K + twist*radius), glossy lacquer, edge translucency
function mint(cx, cy, R, ang, lift, K, tw, shade) {
  const seedM = Math.floor(rnd() * 999), tilt = [0.12 * (rnd() - 0.5), 0.12 * (rnd() - 0.5)];
  loop(cx - R * 1.3, cy - R * 1.3, cx + R * 1.3, cy + R * 1.3, (X, Y, i) => {
    const [u, v] = rot(X, Y, cx, cy, ang);
    const wob = 1 + 0.025 * (fbm(Math.atan2(v, u) * 1.5 + 5, seedM, 3) - 0.5);
    const e = Math.hypot(u, v) / (R * wob), d = (e - 1) * R;
    if (d > 1.2) return;
    const cov = clamp(0.5 - d);
    const rr = Math.min(1, e);
    // profile: flat-ish pillow top, rounded rim
    const dome = Math.sqrt(Math.max(0, 1 - Math.pow(rr, 3.2)));
    let h = lift + 5 + R * 0.30 * dome + tilt[0] * u + tilt[1] * v;
    // the central swirl groove: shallow ridges between stripes
    const an = Math.atan2(v, u);
    const ph = (an * K / 6.283 + tw * rr * rr * 1.6 + 0.04 * (fbm(u * 0.03, v * 0.03, seedM) - 0.5)) ;
    const f = ph - Math.floor(ph);
    const band = sstep(0.0, 0.05, f) * sstep(0.56, 0.5, f) ;           // 1 = red band, 0 = white
    const edge = Math.min(sstep(0.0, 0.05, f), sstep(0.56, 0.5, f));
    h += 1.7 * Math.sin(f * 6.283 * 0.9) * (1 - rr) * 0.0 + (-1.8) * (1 - band) * dome * 0.8;
    // red sugar glass (translucent: deeper red with glow at the edges) vs. opaque white sugar
    const rimT = sstep(0.55, 1.0, rr);
    const grain = 0.94 + 0.12 * vnoise(X * 0.9, Y * 0.9, 41);
    let r_ = lerp(0.93, 0.78, band), g_ = lerp(0.9, 0.035, band), b_ = lerp(0.84, 0.045, band);
    r_ *= grain * shade; g_ *= grain * shade; b_ *= grain * shade;
    // translucency: red darkens to ruby in the thick centre, brightens thinly at the rim
    const ruby = band * (0.8 + 0.4 * rimT);
    r_ = lerp(r_, r_ * 1.05, ruby * 0.3); 
    // thin white bevel catches light on the rim
    const bevel = sstep(0.93, 0.985, rr) * (1 - sstep(0.985, 1.0, rr));
    r_ = lerp(r_, 0.96, bevel * 0.45); g_ = lerp(g_, 0.9, bevel * 0.45); b_ = lerp(b_, 0.85, bevel * 0.45);
    // centre dimple (a little hole-less dent)
    h -= 1.6 * Math.exp(-(rr * rr) / 0.015);
    const gl = (0.05 + 0.5 * Math.pow(rimT, 2)) * band * 0.7 + 0.06 * (1 - band) * rimT;
    put(i, h, r_, g_, b_, lerp(1.1, 0.8, 1 - band), lerp(300, 150, 1 - band), cov, gl, 3);
  });
}
// broken red shard (triangular, sharp-edged, translucent)
function shard(cx, cy, size, ang, lift) {
  const pts = [[1.0, 0.0], [-0.55 - 0.3 * rnd(), 0.8 + 0.2 * rnd()], [-0.7, -0.75 - 0.2 * rnd()]].map(([a, b]) => [a * size, b * size]);
  const th = 3 + 4 * rnd(), tx = 0.3 * (rnd() - 0.5), ty = 0.3 * (rnd() - 0.5);
  loop(cx - size * 1.4, cy - size * 1.4, cx + size * 1.4, cy + size * 1.4, (X, Y, i) => {
    const [u, v] = rot(X, Y, cx, cy, ang);
    let d = -1e9;
    for (let k = 0; k < 3; k++) {
      const a = pts[k], b = pts[(k + 1) % 3], ex = b[0] - a[0], ey = b[1] - a[1], l = Math.hypot(ex, ey);
      d = Math.max(d, ((u - a[0]) * ey - (v - a[1]) * ex) / l);
    }
    if (d > 0.8) return;
    const inner = clamp(-d / 14);
    const h = lift + th + 4 * Math.pow(inner, 0.6) + tx * u + ty * v + 0.4 * (fbm(X * 0.05, Y * 0.05, 77) - 0.5);
    const t = 0.8 + 0.4 * fbm(X * 0.02, Y * 0.02, 78);
    put(i, h, 0.7 * t, 0.025 * t, 0.04 * t, 1.2, 280, clamp(0.5 - d), 0.3 * (1 - inner) + 0.05, 3);
  });
}
// sugar crystals (tiny bright facets) around and on the pile
function crystal(cx, cy, s, lift) {
  const ang = rnd() * 6.283, ex = 0.6 + 0.5 * rnd();
  loop(cx - s * 2, cy - s * 2, cx + s * 2, cy + s * 2, (X, Y, i) => {
    const [u, v] = rot(X, Y, cx, cy, ang);
    const d = Math.max(Math.abs(u) / ex, Math.abs(v)) * 0.8 + Math.hypot(u / ex, v) * 0.2 - s;
    if (d > 0.6) return;
    put(i, lift + 2.5 + (Math.abs(u) * 0.5 - Math.abs(v) * 0.35) + 2 * (1 - clamp(d / -s)), 0.95, 0.93, 0.88, 1.5, 320, clamp(0.5 - d), 0.1, 3);
  });
}

const CX = 720, CY = 1800;
const mints = [];
// loose pile: a spiral of overlapping candies, each a little different
const spots = [[0, 0, 0], [-250, -60, 0], [250, -40, 0], [-110, -300, 0], [150, -310, 0], [-330, 230, 0], [-60, 280, 0], [230, 270, 0], [-440, -330, 0], [380, -400, 0], [-200, 560, 0], [300, 540, 0], [-470, 640, 0]];
spots.forEach(([dx, dy], k) => {
  const R = (k === 0 ? 205 : 140 + 50 * rnd());
  mints.push({ x: CX + dx + 30 * (rnd() - 0.5), y: CY + dy + 30 * (rnd() - 0.5), R, a: rnd() * 6.283, lift: 0, K: k % 3 === 0 ? 8 : (k % 3 === 1 ? 6 : 10), tw: 0.5 + 0.5 * rnd() * (rnd() < 0.5 ? -1 : 1), shade: 0.88 + 0.2 * rnd() });
});
// painter order by y; the biggest, hero candy is drawn on top of a stacked one
mints.sort((p, q) => p.y - q.y);
for (const m of mints) mint(m.x, m.y, m.R, m.a, m.lift, m.K, m.tw, m.shade);
// a stacked candy resting on top of the hero (lifted)
mint(CX + 150, CY + 120, 140, 0.9, 0.2 * 70, 7, 0.8, 1.0);
// shards
shard(CX - 420, CY + 90, 70, 0.5, 0); shard(CX + 360, CY + 700, 85, 2.2, 0); shard(CX + 70, CY + 740, 55, 4.1, 0); shard(CX - 520, CY - 10 , 48, 3.3, 0);

// ---------- 3. fir sprig across the lower right + sugar crystals ----------
function needleSprig(x0, y0, x1, y1, len, nw) {
  const L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L;
  for (let t = 0; t < L; t += 3) {
    const bx = x0 + ux * t, by = y0 + uy * t;
    loop(bx - 3, by - 3, bx + 3, by + 3, (X, Y, i) => { const d = Math.hypot(X - bx, Y - by); put(i, 14 - 8 * (t / L) + 3 * Math.sqrt(Math.max(0, 1 - (d / 3) ** 2)), 0.16, 0.09, 0.04, 0.3, 30, clamp(3 - d + 0.5), 0, 3); });
  }
  const needles = [];
  for (let t = 14; t < L; t += 2.6) for (const sd of [-1, 1]) {
    const a = Math.atan2(uy, ux) + sd * (1.05 + 0.25 * (rnd() - 0.5)), l = len * (1 - 0.55 * (t / L)) * (0.8 + 0.4 * rnd());
    needles.push({ bx: x0 + ux * t, by: y0 + uy * t, ex: x0 + ux * t + Math.cos(a) * l, ey: y0 + uy * t + Math.sin(a) * l, t: rnd() });
  }
  needles.sort((p, q) => p.by - q.by);
  for (const n of needles) {
    const w = nw, tone = 0.8 + 0.4 * n.t;
    loop(Math.min(n.bx, n.ex) - w - 2, Math.min(n.by, n.ey) - w - 2, Math.max(n.bx, n.ex) + w + 2, Math.max(n.by, n.ey) + w + 2, (X, Y, i) => {
      const d = sdCap(X, Y, n.bx, n.by, n.ex, n.ey, w); if (d > 0.7) return;
      const q = Math.sqrt(Math.max(0, 1 - Math.min(1, (d + w) / w) ** 2 * 0 - (1 + d / w) ** 2 * 0));
      const k = clamp(1 + d / w);
      put(i, 16 + 7 * Math.sqrt(Math.max(0, 1 - (1 - k) ** 2)), 0.05 * tone, 0.22 * tone, 0.1 * tone, 0.5, 60, clamp(0.5 - d), 0.03, 3);
    });
  }
}
needleSprig(1500, 2440, 860, 3010, 92, 4.6);
needleSprig(-40, 2330, 300, 2900, 80, 4.2);
for (let k = 0; k < 34; k++) {
  const a = rnd() * 6.283, r = 80 + 700 * Math.pow(rnd(), 0.8);
  const x = CX + Math.cos(a) * r * 1.0, y = CY + 150 + Math.sin(a) * r * 1.0;
  crystal(x, y, 2.5 + 4 * rnd(), snapAt(hgt, x, y));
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
const KEY = [1.0, 0.76, 0.46], FILL = [0.05, 0.1, 0.26];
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
  const pdx = (X - 0.5) / 0.85, pdy = (Y - 0.58) / 0.5;
  const pool = 0.07 + 1.1 * Math.exp(-(pdx * pdx + pdy * pdy) * 2.4);
  const ndl = Math.max(0, nx * Lv[0] + ny * Lv[1] + nz * Lv[2]);
  const ndh = Math.max(0, nx * Hv[0] + ny * Hv[1] + nz * Hv[2]);
  const diff = ndl * sh * pool * 3.0;
  const sp = Math.pow(ndh, shin[i]) * spec[i] * sh * pool * (shin[i] > 80 ? 5 : 2.4);
  // reflected-lamp sheen on the varnish (shifts with the surface slope)
  const sheen = spec[i] * 0.85 * Math.exp(-(((X - 0.7 + nx * 2.6) / 0.46) ** 2 + ((Y - 0.62 + ny * 2.6) / 0.5) ** 2)) * sh * (0.4 + 0.6 * ao);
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
const FY = 1810;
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
const cols = [[1.0, 0.72, 0.3], [1.0, 0.6, 0.2], [1.0, 0.85, 0.55], [0.5, 0.6, 1.0], [1.0, 0.78, 0.4]];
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
