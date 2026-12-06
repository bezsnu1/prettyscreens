#!/usr/bin/env node
// Code-rendered 4K desktop wallpaper: backlit icicles hanging from a snowy eave at a low winter sunset.
// Technique: every icicle is a revolved, rippled profile shaded per pixel as a cylindrical ice lens: the sunset
// behind it is sampled inverted and magnified (refraction), tinted by absorption, plus a milky scattering core with
// vertical streaks, Fresnel rim light on the sun side, a broken specular streak and an inner caustic. Three depth
// layers (far = blurred behind the cornice, mid = sharp, near = big blurred foreground), a lit snow cornice with a
// glowing translucent lip, hanging water drops, defocused spruces, snow bokeh and a low sun, then bloom and grain.
// Usage: node scripts/render-backlit-icicles-eave.mjs <out.png> [scale]
import sharp from 'sharp';

const S = Number(process.argv[3] || 1);
const W = Math.round(3840 * S), H = Math.round(2160 * S);
const out = process.argv[2] || 'icicles.png';
const A = W / H;
let seed = 90517;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (a, b, c = 0) => { let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 1274126177)) >>> 0; h = (Math.imul(h ^ (h >>> 13), 1274126177)) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vnoise = (x, y, z = 0) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi; const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy); const a = hash(xi, yi, z), b = hash(xi + 1, yi, z), c = hash(xi, yi + 1, z), d = hash(xi + 1, yi + 1, z); return lerp(lerp(a, b, sx), lerp(c, d, sx), sy); };
const fbm = (x, y, z = 0) => vnoise(x, y, z) * 0.5 + vnoise(x * 2.03, y * 2.03, z + 7) * 0.27 + vnoise(x * 4.1, y * 4.1, z + 13) * 0.15 + vnoise(x * 8.3, y * 8.3, z + 19) * 0.08;

const SUN = [1.0, 0.72, 0.4];
const SUNX = 0.74, SUNY = 0.77;

// ---------- background: sunset sky, spruces, snowfield ----------
const cur = new Float32Array(W * H * 3);
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
function skyAt(X, Y) {
  const h = clamp(Y / 0.82);
  const top = [0.05, 0.12, 0.34], mid = [0.46, 0.34, 0.6], low = [1.0, 0.56, 0.38];
  let c = h < 0.5 ? mix3(top, mid, sstep(0, 0.5, h)) : mix3(mid, low, sstep(0.5, 1, h));
  const streak = 0.88 + 0.24 * fbm(X * 2.2, Y * 13, 3);
  c = [c[0] * streak, c[1] * streak, c[2] * streak];
  const d = Math.hypot((X - SUNX) * A, Y - SUNY);
  const g = Math.exp(-d * d / 0.03) * 1.7 + Math.exp(-d / 0.45) * 0.42;
  return [c[0] + SUN[0] * g, c[1] + SUN[1] * g, c[2] + SUN[2] * g];
}
const treeTop = (X) => {
  // irregular spruce crowns: min over jittered triangular peaks of varying height
  const xx = X * A * 34, c0 = Math.floor(xx);
  const clump = fbm(X * 4.2, 2, 4);
  let top = 1;
  for (let c = c0 - 3; c <= c0 + 3; c++) {
    const cx = c + 0.5 + (hash(c, 5, 2) - 0.5) * 0.9;
    const hgt = 0.045 + 0.2 * Math.pow(clump, 1.5) * (0.45 + 0.9 * hash(c, 9, 2)) + 0.03 * hash(c, 1, 2);
    const slope = 0.2 + 0.12 * hash(c, 3, 2);
    top = Math.min(top, 0.79 - hgt + Math.abs(xx - cx) * slope * 0.16 * (1 + 2.4 * Math.abs(xx - cx)));
  }
  return top;
};
for (let y = 0; y < H; y++) {
  const Y = y / H;
  for (let x = 0; x < W; x++) {
    const X = x / W, i = (y * W + x) * 3;
    let c = skyAt(X, Y);
    const horizon = 0.81 + 0.006 * fbm(X * 9, 5, 6);
    const dsun = Math.abs((X - SUNX) * A);
    if (Y > treeTop(X) && Y < horizon + 0.01) {
      const rim = Math.exp(-Math.pow((Y - treeTop(X)) / 0.03, 2)) * Math.exp(-dsun * dsun / 0.5) * 0.5;
      c = [0.025 + SUN[0] * rim * 0.4, 0.05 + SUN[1] * rim * 0.28, 0.12 + SUN[2] * rim * 0.2];
    }
    if (Y >= horizon) {
      const k = (Y - horizon) / (1 - horizon);
      const shade = [0.17, 0.25, 0.5];
      const drift = fbm(X * 7, Y * 22, 8);
      const warm = Math.exp(-Math.pow((X - SUNX) * A / 0.38, 2)) * (0.9 - 0.5 * k) * (0.5 + drift * 0.8);
      c = [shade[0] * (1.05 - 0.5 * k) + SUN[0] * warm * 0.95, shade[1] * (1.05 - 0.5 * k) + SUN[1] * warm * 0.68, shade[2] * (1.05 - 0.4 * k) + SUN[2] * warm * 0.42];
    }
    cur[i] = c[0]; cur[i + 1] = c[1]; cur[i + 2] = c[2];
  }
}

// ---------- helpers on float buffers ----------
const toRaw8 = (buf) => { const o = Buffer.alloc(buf.length); for (let i = 0; i < buf.length; i++) o[i] = clamp(Math.round(Math.pow(clamp(buf[i] / 1.6), 0.8) * 255), 0, 255); return o; };
const fromRaw8 = (raw, buf) => { for (let i = 0; i < buf.length; i++) buf[i] = Math.pow(raw[i] / 255, 1 / 0.8) * 1.6; };
async function blurBuf(buf, sigma) {
  const raw = await sharp(toRaw8(buf), { raw: { width: W, height: H, channels: 3 } }).blur(Math.max(0.5, sigma)).raw().toBuffer();
  fromRaw8(raw, buf);
}
function sample(buf, x, y) {
  x = clamp(x, 0, W - 1.001); y = clamp(y, 0, H - 1.001);
  const xi = x | 0, yi = y | 0, fx = x - xi, fy = y - yi;
  const i00 = (yi * W + xi) * 3, i10 = i00 + 3, i01 = i00 + W * 3, i11 = i01 + 3;
  const r = [0, 0, 0];
  for (let c = 0; c < 3; c++) r[c] = lerp(lerp(buf[i00 + c], buf[i10 + c], fx), lerp(buf[i01 + c], buf[i11 + c], fx), fy);
  return r;
}

// defocus the backdrop (sky, spruces, snow) – it is far behind the ice
await blurBuf(cur, 11 * S);

// snow / sun bokeh discs in the backdrop (additive, rim-weighted like real lens bokeh)
function bokeh(buf, cx, cy, R, col, amp) {
  const x0 = Math.max(0, Math.floor(cx - R - 2)), x1 = Math.min(W - 1, Math.ceil(cx + R + 2));
  const y0 = Math.max(0, Math.floor(cy - R - 2)), y1 = Math.min(H - 1, Math.ceil(cy + R + 2));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const d = Math.hypot(x - cx, y - cy) / R;
    if (d > 1.04) continue;
    const edge = sstep(1.04, 0.94, d);
    const v = (0.55 + 0.45 * sstep(0.55, 0.98, d)) * edge * amp;
    const i = (y * W + x) * 3;
    buf[i] += col[0] * v; buf[i + 1] += col[1] * v; buf[i + 2] += col[2] * v;
  }
}
for (let k = 0; k < 150; k++) {
  const X = clamp(0.28 + Math.pow(rnd(), 0.8) * 0.72, 0, 1), Y = 0.52 + rnd() * 0.46;
  const keep = 0.35 + 0.65 * Math.exp(-Math.pow((X - 0.72) / 0.28, 2));
  if (rnd() > keep) continue;
  const R = lerp(10, 46, Math.pow(rnd(), 1.6)) * S;
  const warm = rnd() < 0.7;
  bokeh(cur, X * W, Y * H, R, warm ? [1.0, 0.78, 0.5] : [0.75, 0.88, 1.0], 0.07 + 0.14 * rnd());
}

// ---------- ice rendering ----------
const edgeY = (x) => {
  const X = x / W;
  return H * (0.085 + 0.04 * X + 0.05 * (fbm(X * 4.5, 1, 11) - 0.5) + 0.012 * Math.sin(X * 31 + 1.3) * fbm(X * 9, 4, 12));
};

function icicle(put, ic) {
  const { x0, y0, L, r0, lean, sd, ph, ripple } = ic;
  const ymin = Math.max(0, Math.floor(y0)), ymax = Math.min(H - 1, Math.ceil(y0 + L));
  const rp = 22 * S;
  for (let y = ymin; y <= ymax; y++) {
    const t = (y - y0) / L;
    const prof = Math.pow(1 - t, 0.78);
    const rr = r0 * prof * (1 + 0.14 * (fbm(t * 5, sd) - 0.5) * 2) * (1 + ripple * Math.sin((y - y0) / rp + ph));
    if (rr < 0.7) continue;
    const xc = x0 + lean * (y - y0) + 8 * S * (fbm(t * 2.5, sd + 3) - 0.5) * 2;
    const xa = Math.max(0, Math.floor(xc - rr - 2)), xb = Math.min(W - 1, Math.ceil(xc + rr + 2));
    const ring = Math.sin((y - y0) / rp + ph);
    const baseFade = sstep(0, 16 * S, y - y0);
    for (let x = xa; x <= xb; x++) {
      const u = (x - xc) / rr, au = Math.abs(u);
      const cover = clamp((1 - au) * rr + 0.5);
      if (cover <= 0) continue;
      const nz = Math.sqrt(Math.max(0, 1 - Math.min(1, au * au)));
      // refraction through a cylindrical lens: inverted, magnified view of what is behind
      const bgc = sample(cur, xc - u * rr * 2.1, y - u * rr * 0.35);
      const absorb = lerp(0.97, 0.58, nz);
      let r = bgc[0] * absorb * 0.8, g = bgc[1] * absorb * 0.92, b = bgc[2] * absorb;
      // milky scattering core with vertical streaks and trapped bubbles
      const vn = vnoise(u * 4 + sd, (y - y0) / (95 * S), sd + 9);
      const vn2 = vnoise(u * 9 + sd * 3, (y - y0) / (30 * S), sd + 21);
      const core = Math.exp(-u * u * 2.4) * (0.35 + 0.9 * vn) * (0.7 + 0.3 * vn2) * (1 - 0.5 * t);
      r += 0.22 * core; g += 0.17 * core; b += 0.15 * core;
      // Fresnel rim: sun side glows warm, far side reflects the cold dark sky
      const fr = Math.pow(1 - nz, 2.6);
      if (u > 0) { r += SUN[0] * fr * 1.5; g += SUN[1] * fr * 1.5; b += SUN[2] * fr * 1.5; }
      else { r += 0.18 * fr; g += 0.3 * fr; b += 0.55 * fr; }
      // broken specular streak and inner caustic (both interrupted by the ripples)
      const brk = 0.45 + 0.55 * clamp(0.5 + 0.7 * Math.sin((y - y0) / rp + ph + 1.7) + (vn2 - 0.5));
      const spec = Math.exp(-Math.pow((u - 0.5) / 0.075, 2)) * brk * 0.9;
      r += spec * 1.05; g += spec * 1.0; b += spec * 0.95;
      const caus = Math.exp(-Math.pow((u + 0.46) / 0.13, 2)) * (0.3 + 0.7 * (0.5 + 0.5 * ring)) * (0.4 + 0.6 * vn);
      r += SUN[0] * caus * 0.62; g += SUN[1] * caus * 0.55; b += SUN[2] * caus * 0.4;
      // darker bands where the surface ripple turns away
      const band = 1 - 0.09 * Math.max(0, -ring) * nz;
      put(x, y, r * band, g * band, b * band, cover * baseFade);
    }
  }
  // hanging water drop at the tip (ball lens)
  if (ic.drop) {
    const rd = ic.drop * S, cx = x0 + lean * L, cy = y0 + L + rd * 0.9;
    for (let y = Math.floor(cy - rd - 2); y <= Math.ceil(cy + rd + 2); y++) for (let x = Math.floor(cx - rd - 2); x <= Math.ceil(cx + rd + 2); x++) {
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const u = (x - cx) / rd, v = (y - cy) / (rd * 1.15), d = Math.hypot(u, v);
      const cover = clamp((1 - d) * rd + 0.5);
      if (cover <= 0) continue;
      const nz = Math.sqrt(Math.max(0, 1 - Math.min(1, d * d)));
      const bgc = sample(cur, cx - u * rd * 2.2, cy - v * rd * 2.2);
      let r = bgc[0] * 0.9 * (0.7 + 0.5 * nz), g = bgc[1] * 0.95 * (0.7 + 0.5 * nz), b = bgc[2] * (0.7 + 0.5 * nz);
      const fr = Math.pow(1 - nz, 2.2) * 0.9;
      r += SUN[0] * fr * (u > 0 ? 1.2 : 0.2); g += SUN[1] * fr * (u > 0 ? 1.2 : 0.3); b += SUN[2] * fr * (u > 0 ? 1.2 : 0.55);
      const hs = Math.exp(-(Math.pow(u + 0.35, 2) + Math.pow(v + 0.42, 2)) / 0.018) * 1.4;
      const cs = Math.exp(-(Math.pow(u - 0.2, 2) + Math.pow(v - 0.5, 2)) / 0.05) * 0.5;
      r += hs + SUN[0] * cs; g += hs + SUN[1] * cs; b += hs + SUN[2] * cs * 0.7;
      put(x, y, r, g, b, cover);
    }
  }
}

const direct = (x, y, r, g, b, a) => { const i = (y * W + x) * 3; cur[i] = lerp(cur[i], r, a); cur[i + 1] = lerp(cur[i + 1], g, a); cur[i + 2] = lerp(cur[i + 2], b, a); };
const mkIc = (X, y0, lmin, lmax, rmin, rmax) => {
  const lenP = Math.pow(rnd(), 1.5);
  const L = lerp(lmin, lmax, lenP) * H;
  return { x0: X * W, y0, L, r0: lerp(rmin, rmax, Math.pow(rnd(), 1.2)) * S * (0.8 + 0.5 * lenP), lean: (rnd() - 0.5) * 0.03, sd: Math.floor(rnd() * 900), ph: rnd() * 6.28, ripple: 0.03 + 0.05 * rnd(), drop: rnd() < 0.3 ? 5 + rnd() * 5 : 0 };
};
// right-heavy distribution: the left third stays calm for desktop icons
const pickX = (minX) => { for (;;) { const X = minX + rnd() * (1.04 - minX); if (rnd() < 0.25 + 0.75 * sstep(0.18, 0.55, X)) return X; } };

// far layer – behind the cornice, small, blurred
for (let k = 0; k < 60; k++) {
  const X = pickX(0.05);
  icicle(direct, mkIc(X, edgeY(X * W) - 20 * S, 0.06, 0.26, 7, 14));
}
await blurBuf(cur, 5.5 * S);

// ---------- snow cornice ----------
{
  const hs = (x, y) => fbm(x / (210 * S), y / (150 * S), 15);
  for (let x = 0; x < W; x++) {
    const ey = edgeY(x), X = x / W;
    const ymax = Math.min(H - 1, Math.ceil(ey + 4));
    for (let y = 0; y <= ymax; y++) {
      const cover = clamp((ey - y) + 0.5);
      if (cover <= 0) continue;
      const e = 14 * S;
      const gx = hs(x + e, y) - hs(x - e, y), gy = hs(x, y + e) - hs(x, y - e);
      const lit = clamp(0.5 + gx * 3.2 - gy * 1.2);
      const depth = ey - y;                                            // distance above the lip
      const lip = Math.exp(-depth / (16 * S));                          // translucent glow at the edge
      const under = 1 - 0.55 * sstep(60 * S, 4 * S, depth) * (1 - lip);
      const sun = clamp(0.35 + 0.65 * sstep(0.1, 0.9, X));
      let r = lerp(0.17, 0.95, lit * sun) * under + SUN[0] * lip * 0.85;
      let g = lerp(0.24, 0.72, lit * sun) * under + SUN[1] * lip * 0.7;
      let b = lerp(0.46, 0.62, lit * sun) * under + SUN[2] * lip * 0.55;
      const sp = vnoise(x * 0.6, y * 0.6, 77);                           // snow sparkle
      if (sp > 0.93) { r += 0.5; g += 0.45; b += 0.4; }
      const i = (y * W + x) * 3;
      cur[i] = lerp(cur[i], r, cover); cur[i + 1] = lerp(cur[i + 1], g, cover); cur[i + 2] = lerp(cur[i + 2], b, cover);
    }
  }
}

// mid layer – the sharp icicles (largest ones first so small ones overlap them)
const mids = [];
for (let k = 0; k < 46; k++) {
  const X = pickX(0.12);
  mids.push(mkIc(X, edgeY(X * W) - 4 * S, 0.1, 0.56, 14, 34));
}
mids.sort((a, b) => b.L - a.L);
for (const ic of mids) icicle(direct, ic);
// one hero icicle near the right thirds line
icicle(direct, { x0: 0.665 * W, y0: edgeY(0.665 * W) - 4 * S, L: 0.62 * H, r0: 40 * S, lean: 0.004, sd: 424, ph: 1.1, ripple: 0.05, drop: 9 });

// near layer – a few giant out-of-focus icicles in front, hanging from above the frame
{
  const P = new Float32Array(W * H * 3), AL = new Float32Array(W * H * 3);
  const layer = (x, y, r, g, b, a) => {
    const i = y * W + x, k = 1 - a;
    P[i * 3] = r * a + P[i * 3] * k; P[i * 3 + 1] = g * a + P[i * 3 + 1] * k; P[i * 3 + 2] = b * a + P[i * 3 + 2] * k;
    const na = a + AL[i * 3] * k; AL[i * 3] = AL[i * 3 + 1] = AL[i * 3 + 2] = na;
  };
  const nears = [
    { x0: 0.57 * W, y0: -0.05 * H, L: 1.02 * H, r0: 96 * S, lean: 0.01, sd: 11, ph: 0.4, ripple: 0.04, drop: 0 },
    { x0: 0.93 * W, y0: -0.05 * H, L: 0.82 * H, r0: 78 * S, lean: -0.012, sd: 12, ph: 2.2, ripple: 0.04, drop: 0 },
  ];
  for (const ic of nears) icicle(layer, ic);
  await blurBuf(P, 17 * S);
  const raw = Buffer.alloc(AL.length);
  for (let i = 0; i < AL.length; i++) raw[i] = clamp(Math.round(AL[i] * 255), 0, 255);
  const al8 = await sharp(raw, { raw: { width: W, height: H, channels: 3 } }).blur(17 * S).raw().toBuffer();
  for (let i = 0; i < W * H; i++) {
    const a = (al8[i * 3] / 255) * 0.85;
    for (let c = 0; c < 3; c++) cur[i * 3 + c] = cur[i * 3 + c] * (1 - a) + P[i * 3 + c] * 0.85 * (a > 0 ? 1 : 0);
  }
}

// ---------- tone map, vignette, bloom, grain ----------
const fin = Buffer.alloc(W * H * 3);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = (y * W + x) * 3;
  const vx = x / W - 0.5, vy = y / H - 0.5;
  const vig = 1 - 0.34 * clamp((vx * vx + vy * vy) * 1.7);
  const calm = 1 - 0.1 * (1 - sstep(0.1, 0.4, x / W));               // slightly quieter left third
  const g = (rnd() + rnd() - 1) * 3.2;
  for (let c = 0; c < 3; c++) {
    const v = cur[i + c] * vig * calm;
    const tm = v / (1 + 0.28 * v);
    fin[i + c] = clamp(Math.round(Math.pow(clamp(tm * 1.18), 0.9) * 255 + g), 0, 255);
  }
}
const base = await sharp(fin, { raw: { width: W, height: H, channels: 3 } }).png().toBuffer();
const glow = await sharp(base).blur(Math.max(1, 26 * S)).linear(0.38, 0).toBuffer();
await sharp(base).composite([{ input: glow, blend: 'screen' }]).png().toFile(out);
console.log('wrote', out, W, H);
