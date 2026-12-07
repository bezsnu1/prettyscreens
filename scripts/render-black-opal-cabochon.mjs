#!/usr/bin/env node
// Code-rendered phone wallpaper: a polished black opal cabochon on dark slate, flashing play-of-colour.
// Technique: ellipsoid dome with analytic normals; view ray refracted into the stone (IOR 1.45) samples two
// play-of-colour layers at different depths (parallax); each layer is domain-warped Voronoi patches acting as tilted
// diffraction gratings (flash = alignment of grating normal with the light/refracted-view half vector, hue from
// grating angle, fine rolling-flash striations); Fresnel-weighted softbox reflection on the dome, dark refracting rim,
// soft contact shadow on fBm slate, defocused opal chips at other depths, bloom.
// Usage: node scripts/render-black-opal-cabochon.mjs <out.png> [scale]
import sharp from 'sharp';

const S = Number(process.argv[3] || 1);
const W = Math.round(1440 * S), H = Math.round(3120 * S), N = W * H;
const out = process.argv[2] || 'black-opal.png';
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const fract = (v) => v - Math.floor(v);
const hash = (a, b, c = 0) => { let h = (a * 374761393 + b * 668265263 + c * 2246822519) >>> 0; h = ((h ^ (h >>> 13)) * 1274126177) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vnoise = (x, y, c = 0) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi; const s = (t) => t * t * (3 - 2 * t); const a = hash(xi, yi, c), b = hash(xi + 1, yi, c), d = hash(xi, yi + 1, c), e = hash(xi + 1, yi + 1, c); return lerp(lerp(a, b, s(fx)), lerp(d, e, s(fx)), s(fy)); };
const fbm = (x, y, o = 4, c = 0) => { let v = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < o; i++) { v += a * vnoise(x * f, y * f, c + i * 7); n += a; f *= 2.03; a *= 0.5; } return v / n; };
// saturated spectral ramp: red -> orange -> yellow -> green -> cyan -> blue -> violet
const spec = (h) => {
  h = fract(h);
  const r = clamp(Math.abs(h * 6 - 3) - 1), g = clamp(2 - Math.abs(h * 6 - 2)), b = clamp(2 - Math.abs(h * 6 - 4));
  return [r, g, b];
};
const L = (() => { const v = [-0.42, -0.62, 0.66], l = Math.hypot(...v); return v.map((c) => c / l); })();

// One play-of-colour layer sampled at pattern-space point (x, y) with refracted view direction t.
function layer(x, y, t, cell, soft, seed, out3) {
  const wx = (fbm(x / (cell * 3.5), y / (cell * 3.5), 3, seed) - 0.5) * 1.8;
  const wy = (fbm(x / (cell * 3.5) + 7, y / (cell * 3.5) + 3, 3, seed + 5) - 0.5) * 1.8;
  const fwx = (fbm(x / (cell * 0.7), y / (cell * 0.7), 2, seed + 61) - 0.5) * 1.3, fwy = (fbm(x / (cell * 0.7) + 5, y / (cell * 0.7), 2, seed + 67) - 0.5) * 1.3;
  const gx = x / cell + wx * 1.4 + fwx, gy = y / (cell * 0.6) + wy * 1.4 + fwy; // slightly stretched patches
  const ix = Math.floor(gx), iy = Math.floor(gy);
  let d1 = 9, d2 = 9, id = 0;
  for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
    const cx = ix + ox, cy = iy + oy;
    const px = cx + 0.15 + 0.7 * hash(cx, cy, seed + 11), py = cy + 0.15 + 0.7 * hash(cx, cy, seed + 13);
    const dd = (gx - px) ** 2 + (gy - py) ** 2;
    if (dd < d1) { d2 = d1; d1 = dd; id = cx * 7919 + cy * 31; } else if (dd < d2) d2 = dd;
  }
  const e = Math.sqrt(d2) - Math.sqrt(d1);
  const th = hash(id, 1, seed) * Math.PI * 2, tau = 0.15 + 0.5 * hash(id, 2, seed);
  // grating normal tilted by tau toward th
  const gnx = Math.sin(tau) * Math.cos(th), gny = Math.sin(tau) * Math.sin(th), gnz = Math.cos(tau);
  // half vector between the light and the (reversed) refracted view ray
  let hx = L[0] - t[0], hy = L[1] - t[1], hz = L[2] - t[2]; const hl = Math.hypot(hx, hy, hz); hx /= hl; hy /= hl; hz /= hl;
  const al = clamp(gnx * hx + gny * hy + gnz * hz);
  const flash = (Math.pow(al, 34) * 4.6 + Math.pow(al, 6) * 0.2) * (0.45 + 0.9 * vnoise(x / (cell * 0.45), y / (cell * 0.45), seed + 71));
  const hue = 0.7 * fract(0.3 * hash(id, 3, seed) + 1.1 * (gnx * hx + gny * hy) + 1.4 * fbm(x / (cell * 5), y / (cell * 5), 2, seed + 21));
  const c = spec(hue + 0.12 * ((gx - ix) + (gy - iy) - 1) * (soft > 0.5 ? 0 : 1));
  // rolling-flash striations across each patch
  const sdx = Math.cos(th + 1.2), sdy = Math.sin(th + 1.2);
  const st = 0.5 + 0.5 * Math.sin(((x * sdx + y * sdy) / (cell * 0.045)) * Math.PI * 2 + 6 * vnoise(x / cell * 2, y / cell * 2, seed + 31));
  const stripe = soft > 0.5 ? 0.35 + 0.9 * vnoise(x / (cell * 0.35), y / (cell * 0.35), seed + 81) : 0.72 + 0.28 * st;
  const zone = sstep(0.3, 0.75, fbm(x / (cell * 4), y / (cell * 4), 3, seed + 41));
  const inten = (0.25 + 0.95 * hash(id, 4, seed)) * flash * stripe * (0.65 + 0.35 * sstep(0, 0.05 + soft * 0.25, e)) * (0.12 + 0.88 * zone);
  out3[0] = c[0] * inten; out3[1] = c[1] * inten; out3[2] = c[2] * inten;
}

const tmpA = [0, 0, 0], tmpB = [0, 0, 0];
// Opal shader at pixel (x, y) for stone P; writes rgb + coverage to res. Returns ellipse radius^2.
function opal(x, y, P, res) {
  const ex = (x - P.cx) / P.ax, ey = (y - P.cy) / P.ay, rr = ex * ex + ey * ey;
  const cov = clamp((1 - Math.sqrt(rr)) * P.ax / (1.2 * P.f) + 0.5);
  res[3] = cov;
  if (cov <= 0) { res[0] = res[1] = res[2] = 0; return rr; }
  const zr = Math.sqrt(Math.max(0, 1 - Math.min(rr, 1)));
  const c = P.ax * 0.38;
  let nx = ex / P.ax, ny = ey / P.ay, nz = zr / c; const nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl;
  // refraction of the straight-down view ray (0,0,-1) into the stone
  const eta = 1 / 1.45, cosi = nz, k = 1 - eta * eta * (1 - cosi * cosi);
  const tx = eta * 0 + (eta * cosi - Math.sqrt(k)) * nx, ty = (eta * cosi - Math.sqrt(k)) * ny, tz = -eta + (eta * cosi - Math.sqrt(k)) * nz;
  const tl = Math.hypot(tx, ty, tz), t = [tx / tl, ty / tl, tz / tl];
  const zs = zr * c; // surface height above the base, px
  const offA = (zs * 0.55) / Math.max(0.2, -t[2]), offB = (zs * 0.55 + c * 0.6) / Math.max(0.2, -t[2]);
  layer(x + t[0] * offA, y + t[1] * offA, t, P.cell, 0, P.seed, tmpA);
  layer(x + t[0] * offB, y + t[1] * offB, t, P.cell * 1.9, 1, P.seed + 100, tmpB);
  // potch body: near-black with a faint blue-grey milkiness
  const body = 0.006 + 0.01 * fbm(x / (P.cell * 2), y / (P.cell * 2), 2, P.seed + 50);
  const rimDark = sstep(1.0, 0.72, Math.sqrt(rr)); // steep sides refract the dark slate
  let R = (body * 0.8 + tmpA[0] + tmpB[0] * 0.24) * (0.35 + 0.65 * rimDark);
  let G = (body * 0.9 + tmpA[1] + tmpB[1] * 0.24) * (0.35 + 0.65 * rimDark);
  let B = (body * 1.2 + tmpA[2] + tmpB[2] * 0.24) * (0.35 + 0.65 * rimDark);
  // Fresnel reflection: softbox window above-left and a faint room
  const F = 0.04 + 0.96 * Math.pow(1 - nz, 5);
  const rx = 2 * nz * nx, ry = 2 * nz * ny, rz = 2 * nz * nz - 1;
  const px = rx / Math.max(0.05, rz), py = ry / Math.max(0.05, rz);
  const sbx = (px + 0.62) / 0.34, sby = (py + 0.92) / 0.22; // window centre and half-size in slope space
  const win = sstep(1.0, 0.8, Math.max(Math.abs(sbx), Math.abs(sby))) * (0.82 + 0.18 * sstep(0.06, 0.1, Math.abs(sbx)));
  const fill = 0.05 * sstep(1.4, 0, Math.hypot(px - 0.7, py - 0.6));
  const refl = win * 9 + fill;
  R = R * (1 - F) + F * refl * 1.0 + 0.0;
  G = G * (1 - F) + F * refl * 1.0;
  B = B * (1 - F) + F * refl * 1.04;
  // thin rim light on the far (lower right) girdle
  const rim = Math.exp(-(((1 - Math.sqrt(rr)) * P.ax / (2.5 * P.f)) ** 2)) * clamp(ex * 0.5 + ey * 0.7) * 0.25;
  res[0] = R + rim; res[1] = G + rim * 0.95; res[2] = B + rim * 0.9;
  return rr;
}

const col = new Float32Array(N * 3), res = [0, 0, 0, 0];
const MAIN = { cx: 0.5 * W, cy: 0.54 * H, ax: 0.355 * W, ay: 0.235 * H, cell: 105 * S, seed: 7, f: S };
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = (y * W + x) * 3, u = x / W, v = y / H;
  // dark slate lit softly from the upper left
  const tex = 0.75 + 0.35 * fbm(x / (240 * S), y / (90 * S), 5, 3) + 0.12 * (vnoise(x / (3 * S), y / (3 * S), 9) - 0.5);
  const lit = 0.004 + 0.014 * Math.exp(-(((u - 0.15) ** 2) * 2.2 + ((v - 0.25) ** 2) * 2.5));
  let br = lit * tex * 0.85, bg = lit * tex * 0.95, bb = lit * tex * 1.15;
  // soft contact shadow, offset away from the light
  const sx = (x - MAIN.cx - 0.03 * W) / (MAIN.ax * 1.04), sy = (y - MAIN.cy - 0.02 * H) / (MAIN.ay * 1.04);
  const sh = 1 - 0.85 * sstep(1.25, 0.85, Math.hypot(sx, sy));
  br *= sh; bg *= sh; bb *= sh;
  opal(x, y, MAIN, res);
  const c = res[3];
  col[i] = lerp(br, res[0], c); col[i + 1] = lerp(bg, res[1], c); col[i + 2] = lerp(bb, res[2], c);
}

// defocused opal chips: one far (upper right), one near (lower left), rendered small then blurred
const sw = Math.round(W / 4), shh = Math.round(H / 4);
for (const P of [
  { cx: 0.9 * sw, cy: 0.27 * shh, ax: 0.13 * sw, ay: 0.06 * shh, cell: 15 * S, seed: 19, f: S / 4, blur: 6, gain: 0.3 },
  { cx: 0.08 * sw, cy: 0.83 * shh, ax: 0.2 * sw, ay: 0.08 * shh, cell: 20 * S, seed: 29, f: S / 4, blur: 14, gain: 0.4 },
]) {
  const b8 = Buffer.alloc(sw * shh * 4);
  for (let y = 0; y < shh; y++) for (let x = 0; x < sw; x++) {
    opal(x, y, P, res); const j = (y * sw + x) * 4;
    for (let k = 0; k < 3; k++) b8[j + k] = Math.round(clamp(res[k] / 2) * 255);
    b8[j + 3] = Math.round(res[3] * 255);
  }
  const big = await sharp(b8, { raw: { width: sw, height: shh, channels: 4 } }).blur(P.blur).resize(W, H, { kernel: 'cubic' }).raw().toBuffer();
  for (let p = 0; p < N; p++) {
    const a = big[p * 4 + 3] / 255; if (a <= 0.002) continue;
    for (let k = 0; k < 3; k++) col[p * 3 + k] = lerp(col[p * 3 + k], (big[p * 4 + k] / 255) * 2 * P.gain, a);
  }
}

// bloom
const qw = Math.round(W / 4), qh = Math.round(H / 4), bq = Buffer.alloc(qw * qh * 3);
for (let y = 0; y < qh; y++) for (let x = 0; x < qw; x++) {
  const i = ((y * 4) * W + x * 4) * 3;
  for (let k = 0; k < 3; k++) bq[(y * qw + x) * 3 + k] = Math.round(clamp((col[i + k] - 0.5) * 0.45) * 255);
}
const bloom = await sharp(bq, { raw: { width: qw, height: qh, channels: 3 } }).blur(10).resize(W, H, { kernel: 'cubic' }).raw().toBuffer();
const buf = new Uint8Array(N * 3);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = (y * W + x) * 3;
  const gr = (hash(x, y * 3 + 1) + hash(x * 5 + 2, y) - 1) * 0.014;
  for (let k = 0; k < 3; k++) {
    let v = col[i + k] + (bloom[i + k] / 255) * 0.7;
    v = v * v / (v + 0.01); v = v / (1 + v * 0.45) * 1.3; v = Math.pow(clamp(v), 1 / 2.2) + gr;
    buf[i + k] = Math.round(clamp(v) * 255);
  }
}
await sharp(Buffer.from(buf.buffer), { raw: { width: W, height: H, channels: 3 } }).png().toFile(out);
console.log('wrote', out, W, H);
