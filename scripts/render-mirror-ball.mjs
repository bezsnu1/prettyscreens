#!/usr/bin/env node
// Code-rendered 4K desktop wallpaper: a faceted mirror ball at a New Year party.
// Technique: per-pixel sphere with a lat/long mosaic of mirror tiles (each tile has its own slightly tilted normal, dark grout
// and bevel), every tile reflects a small environment of coloured spotlights (angular lobes) so only some tiles flash; the
// same tile normals reflect the lights onto the room: thousands of soft square light spots splatted on a far wall in 2 depths
// with defocus; defocused bokeh discs behind; star flare on the hottest tiles; bloom and grain.
// Usage: node scripts/render-mirror-ball.mjs <out.png> [scale]
import sharp from 'sharp';

const S = Number(process.argv[3] || 1);
const W = Math.round(3840 * S), H = Math.round(2160 * S);
const out = process.argv[2] || 'ball.png';
let seed = 20271;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// lights in the room (direction from the ball, colour, intensity); z>0 = towards the viewer
const LIGHTS0 = [
  { d: norm([-0.8, -0.35, 0.5]), c: [1.0, 0.25, 0.55], k: 1.0 },   // magenta, upper left
  { d: norm([0.75, -0.5, 0.45]), c: [1.0, 0.72, 0.3], k: 1.15 },   // amber, upper right
  { d: norm([0.1, 0.7, 0.7]), c: [0.25, 0.5, 1.0], k: 0.9 },       // blue, low front
  { d: norm([-0.5, 0.45, 0.75]), c: [0.2, 0.95, 0.85], k: 0.7 },   // teal, lower left
  { d: norm([0.9, 0.25, 0.3]), c: [1.0, 0.45, 0.2], k: 0.8 },      // orange, right
  { d: norm([0.0, -0.9, 0.3]), c: [1.0, 0.95, 0.85], k: 0.9 },     // warm white, from above
];
const LIGHTS = [...LIGHTS0];
for (let k = 0; k < 6; k++) {
  const a = rnd() * Math.PI * 2, e = (rnd() - 0.5) * 2.2, c = LIGHTS0[k % LIGHTS0.length].c;
  LIGHTS.push({ d: norm([Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e) * 0.8 + 0.3]), c, k: 0.8 });
}
const env = (r, tileRnd) => {
  let R = 0.012, G = 0.01, B = 0.025, best = 0, bi = -1;
  for (let li = 0; li < LIGHTS.length; li++) {
    const L = LIGHTS[li];
    const cs = dot(r, L.d);
    const broad = Math.pow(clamp(cs), 12) * 0.03 * L.k;
    const lobe = Math.pow(clamp((cs - 0.95) / 0.05), 1.5) * L.k * (0.5 + 1.0 * tileRnd);
    const t = broad + lobe;
    R += L.c[0] * t; G += L.c[1] * t; B += L.c[2] * t;
    if (lobe > best) { best = lobe; bi = li; }
  }
  return [R, G, B, bi];
};

const cur = new Float32Array(W * H * 3);
const add = (x, y, c, k) => { const i = (y * W + x) * 3; cur[i] += c[0] * k; cur[i + 1] += c[1] * k; cur[i + 2] += c[2] * k; };

// ---------- 1. dark room: deep gradient + faint wall reflections ----------
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const vx = x / W, vy = y / H;
  const g = 0.012 + 0.03 * Math.pow(1 - vy, 2);
  const i = (y * W + x) * 3;
  cur[i] = g * 1.2 + 0.01 * sstep(0.6, 1, vx); cur[i + 1] = g * 0.8; cur[i + 2] = g * 1.9 + 0.01;
}

// ---------- 2. defocused bokeh discs (party lights far behind) ----------
function disc(cx, cy, r, col, I) {
  const x0 = Math.max(0, Math.floor(cx - r - 1)), x1 = Math.min(W - 1, Math.ceil(cx + r + 1));
  const y0 = Math.max(0, Math.floor(cy - r - 1)), y1 = Math.min(H - 1, Math.ceil(cy + r + 1));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const d = Math.hypot(x - cx, y - cy) / r;
    const w = clamp((1 - d) * r + 0.5) * (0.6 + 0.6 * sstep(0.6, 0.97, d));
    if (w > 0) add(x, y, col, I * w);
  }
}
const pal = LIGHTS.map((l) => l.c);
for (let k = 0; k < 120; k++) {
  const r = (30 + rnd() * 80) * S, x = rnd() * W, y = rnd() * H;
  const calm = 0.35 + 0.65 * sstep(0.15, 0.5, x / W);
  disc(x, y, r, pal[Math.floor(rnd() * pal.length)], 0.05 * calm * (0.5 + rnd()) );
}

// ---------- 3. the ball ----------
const BX = 0.66 * W, BY = 0.46 * H, BR = 0.31 * H;
const NLON = 64, NLAT = 40;
const tileCache = new Map();
const tile = (a, b) => {
  const key = a * 1000 + b;
  let t = tileCache.get(key);
  if (!t) {
    const th = ((b + 0.5) / NLAT - 0.5) * Math.PI, ph = ((a + 0.5) / NLON) * Math.PI * 2;
    const n0 = [Math.cos(th) * Math.sin(ph), Math.sin(th), Math.cos(th) * Math.cos(ph)];
    const j = 0.05;
    t = { n: norm([n0[0] + (rnd() - 0.5) * j, n0[1] + (rnd() - 0.5) * j, n0[2] + (rnd() - 0.5) * j]), r: rnd() };
    tileCache.set(key, t);
  }
  return t;
};
const spin = 0.35; // ball rotation about the vertical axis
const spots = [];  // [dirx, diry, dirz, colour, strength]
const ballCol = new Float32Array(W * H * 3), ballA = new Float32Array(W * H);
for (let y = Math.floor(BY - BR - 2); y <= BY + BR + 2; y++) for (let x = Math.floor(BX - BR - 2); x <= BX + BR + 2; x++) {
  if (x < 0 || y < 0 || x >= W || y >= H) continue;
  const px = (x - BX) / BR, py = (y - BY) / BR, rr = px * px + py * py;
  const edge = clamp((1 - Math.sqrt(rr)) * BR / 1.2 + 0.5);
  if (edge <= 0) continue;
  const pz = Math.sqrt(Math.max(0, 1 - rr));
  // un-rotate to the ball's own frame to find the tile
  const cs = Math.cos(spin), sn = Math.sin(spin);
  const lx = px * cs - pz * sn, lz = px * sn + pz * cs;
  const lon = Math.atan2(lx, lz), lat = Math.asin(clamp(py, -1, 1));
  const af = ((lon / (Math.PI * 2)) + 1) * NLON, bf = (lat / Math.PI + 0.5) * NLAT;
  const ai = Math.floor(af) % NLON, bi = Math.min(NLAT - 1, Math.floor(bf));
  const fu = af - Math.floor(af), fv = bf - bi;
  const t = tile(ai, bi);
  // tile normal back to view space
  const nl = t.n; const n = [nl[0] * cs + nl[2] * sn, nl[1], -nl[0] * sn + nl[2] * cs];
  const bev = Math.min(fu, 1 - fu, fv, 1 - fv);
  const groutW = 0.06;
  const mirror = sstep(groutW * 0.5, groutW * 1.4, bev);
  // view ray (0,0,-1) reflected on n
  const v = [0, 0, -1]; const dn = dot(v, n);
  const rf = [v[0] - 2 * dn * n[0], v[1] - 2 * dn * n[1], v[2] - 2 * dn * n[2]];
  const e = env([rf[0], rf[1], -rf[2]], t.r);
  // tile body: dark mirror with slight vertical sheen, plus reflected lights
  const sheen = 0.01 + 0.07 * t.r * t.r * t.r + 0.05 * (0.5 - 0.5 * n[1]) * (0.6 + 0.4 * Math.sin(n[0] * 5));
  const rim = Math.pow(1 - pz, 3) * 0.08;
  const i = (y * W + x) * 3;
  const shade = 0.15 + 0.85 * mirror;
  const body = [sheen * 0.8, sheen * 0.85, sheen * 1.2];
  const hot = mirror * 2.1;
  const col = [body[0] * shade + e[0] * hot + rim * 0.9, body[1] * shade + e[1] * hot + rim * 0.6, body[2] * shade + e[2] * hot + rim * 1.1];
  ballCol[i] = col[0]; ballCol[i + 1] = col[1]; ballCol[i + 2] = col[2]; ballA[y * W + x] = edge;
  // light that hits this tile bounces out into the room: remember the brightest tiles
  const emax = Math.max(e[0], e[1], e[2]);
  if (mirror > 0.9 && e[3] >= 0 && emax > 0.3 && rnd() < 0.5) spots.push([x, y, n, e, emax, e[3]]);
}

// star flares on the hottest tiles
const flare = new Float32Array(W * H * 3);
let nf = 0;
for (const sp of spots) {
  if (sp[4] < 0.85 || nf > 70) continue; nf++;
  const L = (60 + 140 * sp[4]) * S, [x, y] = sp;
  for (let a = 0; a < 4; a++) {
    const ang = a * Math.PI / 4 + 0.2, ca = Math.cos(ang), sa = Math.sin(ang);
    for (let s = -L; s <= L; s += 1) {
      const px = Math.round(x + ca * s), py = Math.round(y + sa * s);
      if (px < 0 || py < 0 || px >= W || py >= H) continue;
      const w = Math.pow(1 - Math.abs(s) / L, 3) * (a % 2 ? 0.35 : 0.7) * 0.22;
      const i = (py * W + px) * 3; flare[i] += sp[3][0] * w; flare[i + 1] += sp[3][1] * w; flare[i + 2] += sp[3][2] * w;
    }
  }
}

// ---------- 4. light spots swept over the room (two depths, defocused) ----------
const wall = new Float32Array(W * H * 3);
function square(cx, cy, r, rot, col, I) {
  const R = r * 1.5 + 1, c = Math.cos(rot), s = Math.sin(rot);
  const x0 = Math.max(0, Math.floor(cx - R)), x1 = Math.min(W - 1, Math.ceil(cx + R));
  const y0 = Math.max(0, Math.floor(cy - R)), y1 = Math.min(H - 1, Math.ceil(cy + R));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const dx = x - cx, dy = y - cy, u = Math.abs(dx * c + dy * s) / r, v = Math.abs(-dx * s + dy * c) / r;
    const w = clamp((1 - Math.max(u, v)) * r / 2 + 0.5);
    if (w <= 0) continue;
    const i = (y * W + x) * 3; wall[i] += col[0] * I * w; wall[i + 1] += col[1] * I * w; wall[i + 2] += col[2] * I * w;
  }
}
for (const sp of spots) {
  if (rnd() > 0.1) continue;
  const n = sp[2], Ld = LIGHTS[sp[5]].d;
  const dn = dot(n, [Ld[0], Ld[1], -Ld[2]]);
  // light comes from direction Ld (room side, z toward viewer -> mirrored); outgoing = reflect
  const Lv = [Ld[0], Ld[1], -Ld[2]];
  const o = [2 * dn * n[0] - Lv[0], 2 * dn * n[1] - Lv[1], 2 * dn * n[2] - Lv[2]];
  const D = (1.1 + 1.2 * rnd()) * W * 0.6;
  const cx = BX + o[0] * D * 1.4 + (rnd() - 0.5) * 40, cy = BY + o[1] * D * 0.9 + (rnd() - 0.5) * 40;
  if (cx < -50 || cx > W + 50 || cy < -50 || cy > H + 50) continue;
  const calm = 0.3 + 0.7 * sstep(0.2, 0.55, cx / W);
  const r = (14 + 38 * rnd()) * S;
  square(cx, cy, r, rnd() * 1.57, sp[3], 0.14 * Math.min(1.4, sp[4]) * calm);
}
const toRaw8 = (buf, k) => { const r = Buffer.alloc(buf.length); for (let i = 0; i < buf.length; i++) r[i] = clamp(Math.round(buf[i] * k), 0, 255); return r; };
{
  const raw = await sharp(toRaw8(wall, 255), { raw: { width: W, height: H, channels: 3 } }).blur(Math.max(0.5, 3.5 * S)).raw().toBuffer();
  for (let i = 0; i < cur.length; i++) cur[i] += raw[i] / 255 * 1.0;
}

// ball composited over the room (spots stay behind it)
for (let p = 0; p < W * H; p++) { const a = ballA[p]; if (a <= 0) continue; const i = p * 3; cur[i] = cur[i] * (1 - a) + ballCol[i] * a; cur[i + 1] = cur[i + 1] * (1 - a) + ballCol[i + 1] * a; cur[i + 2] = cur[i + 2] * (1 - a) + ballCol[i + 2] * a; }
for (let i = 0; i < cur.length; i++) cur[i] += flare[i];

// ---------- 5. tone map, vignette, bloom, grain ----------
const fin = Buffer.alloc(W * H * 3);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = (y * W + x) * 3;
  const vx = x / W - 0.5, vy = y / H - 0.5;
  const vig = 1 - 0.4 * clamp((vx * vx + vy * vy) * 1.9);
  const g = (rnd() + rnd() - 1) * 3.0;
  for (let c = 0; c < 3; c++) {
    const v = cur[i + c] * vig;
    const tm = v / (1 + 0.45 * v);
    fin[i + c] = clamp(Math.round(Math.pow(clamp(tm * 1.5), 0.85) * 255 + g), 0, 255);
  }
}
const base = await sharp(fin, { raw: { width: W, height: H, channels: 3 } }).png().toBuffer();
const glow1 = await sharp(base).blur(Math.max(1, 12 * S)).linear(0.35, 0).toBuffer();
const glow2 = await sharp(base).blur(Math.max(1, 60 * S)).linear(0.3, 0).toBuffer();
await sharp(base).composite([{ input: glow1, blend: 'screen' }, { input: glow2, blend: 'screen' }]).png().toFile(out);
console.log('wrote', out, W, H);
