#!/usr/bin/env node
// Code-rendered phone wallpaper (1440x3120): macro of a hand-knitted Fair Isle wool sweater with a snowflake motif.
// Technique: stockinette V-stitches as two 2-ply yarn legs each (capsule height field with twist grooves,
// fibre noise, tip-over-tail overlap), colour from a charted Fair Isle pattern, perspective + fold warp of the
// fabric, finite-difference lighting (wrapped diffuse, AO, wool sheen), stray-fibre halo, tilt-shift depth of field,
// foreground fairy-light bokeh in the calm top zone.
// Usage: node scripts/render-knit-fair-isle.mjs <out.png>
import sharp from 'sharp';

const W = 1440, H = 3120;
const out = process.argv[2] || '/tmp/out/knit.png';
let seed = 20261208;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const rr = (a, b) => a + (b - a) * rnd();
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const sm = t => t * t * (3 - 2 * t);
const P = Array.from({ length: 256 * 256 }, () => rnd());
const hv = (x, y) => P[((y & 255) << 8) | (x & 255)];
const n2 = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = sm(x - xi), fy = sm(y - yi);
  return lerp(lerp(hv(xi, yi), hv(xi + 1, yi), fx), lerp(hv(xi, yi + 1), hv(xi + 1, yi + 1), fx), fy); };
const fbm = (x, y, o = 4) => { let a = 0.5, s = 0, fr = 1; for (let k = 0; k < o; k++) { s += a * n2(x * fr, y * fr); fr *= 2.03; a *= 0.5; } return s; };
const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// ---- Fair Isle chart: 0 = red field, 1 = cream, 2 = green
const R0 = 0; // chart row 0 sits on the focus band
function flake(dx, dy, R) {
  const a = Math.abs(dx), b = Math.abs(dy), m = Math.max(a, b);
  if (m > R) return false;
  if (a === 0 || b === 0 || a === b) { if (m === 1 && (a === 0 || b === 0)) return false; return true; }
  const br = R - 3; // outward V-branches on the straight arms
  if (b > 0 && a >= br && (a - br) === b - 0 && b <= 2) return true;
  if (a > 0 && b >= br && (b - br) === a && a <= 2) return true;
  if (a + b === 2 && a !== 0 && b !== 0) return false;
  return false;
}
function chart(col, row) {
  const r = row - R0, ar = Math.abs(r), dx = col - 12;
  if (ar <= 9) {
    if (Math.abs(dx) <= 9 && flake(dx, r, 9)) return 1;
    // tiny ring around the centre
    if (Math.abs(dx) + ar === 2 && dx !== 0 && r !== 0) return 1;
    // sparse seed dots in the field, outside the flake
    if (Math.abs(dx) > 10 && ((col + ar * 2) % 4 === 0) && ar % 2 === 0) return 1;
    return 0;
  }
  if (ar === 10) return 0;
  if (ar === 11) return 1;
  if (ar === 12) return col % 2 === 0 ? 1 : 0;
  if (ar >= 13 && ar <= 17) { // green band with cream diamonds
    const pc = ((col % 8) + 8) % 8 - 4, pr = ar - 15;
    return Math.abs(pc) + Math.abs(pr) <= 2 && Math.abs(pc) + Math.abs(pr) !== 1 ? 1 : 2;
  }
  if (ar === 18) return 1;
  if (ar === 19) return 0;
  const pc = ((col % 6) + 6) % 6 - 3, pr = ((ar % 6) + 6) % 6 - 3; // small crosses
  return (pc === 0 && Math.abs(pr) <= 1) || (pr === 0 && Math.abs(pc) <= 1) ? 1 : 0;
}
const YARN = [[150, 22, 34], [233, 219, 188], [24, 80, 56]];

// ---- fabric mapping
const SW = 54, SH = 64; // stitch size in fabric px at scale 1
const a0 = 0.78, b0 = 0.62;
const scaleAt = y => a0 + b0 * (y / H);
const fabY = y => (H / b0) * Math.log(scaleAt(y) / a0);
const y0 = H * 0.56, Yf0 = fabY(y0);
const foldX = (x, y) => 38 * Math.sin(y * 0.0021 + 0.7) + 26 * (fbm(x * 0.0016, y * 0.0011, 3) - 0.5) * 2;
const foldY = (x, y) => 30 * (fbm(x * 0.0012 + 9, y * 0.0018, 3) - 0.5) * 2 + 22 * Math.sin(x * 0.0025);

// ---- height field + colour
const hgt = new Float32Array(W * H);
const col = new Float32Array(W * H * 3);
const wHalf = 0.285 * SW;
function leg(lx, ly, ax, ay, bx, by, wid) {
  const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
  let t = ((lx - ax) * dx + (ly - ay) * dy) / L2;
  const tc = clamp(t), px = ax + dx * tc, py = ay + dy * tc;
  const d = Math.hypot(lx - px, ly - py);
  const nx = -dy / Math.sqrt(L2), ny = dx / Math.sqrt(L2);
  const c = (lx - px) * nx + (ly - py) * ny; // signed across
  const len = Math.sqrt(L2), a = tc * len;
  const q = d / wid;
  if (q >= 1) return null;
  let h = Math.sqrt(1 - q * q);
  const e = Math.min(tc, 1 - tc);
  h *= 0.58 + 0.42 * sm(clamp(e / 0.3));
  return { h, a, c: c / wid, t };
}
for (let y = 0; y < H; y++) {
  const s = scaleAt(y), Y = fabY(y) - Yf0 + foldY(0, y);
  for (let x = 0; x < W; x++) {
    const X = (x - W / 2) / s + foldX(x, y) + foldY(x, y) * 0.35;
    const cC = Math.floor(X / SW + 12.5), rowF = Y / SH;
    let best = -1, bc = 0, bl = null, bw = 0;
    for (let k9 = 0; k9 < 9; k9++) {
      const dr = Math.floor(k9 / 3) - 1, dc = (k9 % 3) - 1;
      const row = Math.floor(rowF) - dr; // dr=1: the row above, its V tip reaches into this cell
      const cc = cC + dc;
      const lx = X - (cc - 12.5) * SW, ly = (rowF - row) * SH;
      const pat = chart(cc, row);
      const jit = (hash(cc, row) - 0.5) * 0.06;
      for (let side = 0; side < 2; side++) {
        const topx = side ? 0.8 * SW : 0.2 * SW;
        const r = leg(lx, ly, topx, -0.14 * SH, 0.5 * SW + (side ? 1 : -1) * 0.5, 1.1 * SH, wHalf * (1 + jit));
        if (!r) continue;
        // twist grooves: slanted stripes along the leg of a 2-ply yarn
        const tw = Math.sin(((r.a / 10.5) + r.c * 0.9 + side * 1.9 + hash(cc, row) * 6) * 2 * Math.PI);
        const fib = n2(r.c * 5 + cc * 7.1 + side * 3, r.a * 0.16 + row * 11);
        let h = r.h * (0.86 + 0.14 * (tw * 0.5 + 0.5)) + 0.05 * (fib - 0.5) + (dr === 0 ? 0.07 : dr === -1 ? 0.03 : 0);
        if (h > best) { best = h; bc = pat; bl = { tw, fib, r, side, cC: cc, row }; }
      }
    }
    const i = y * W + x;
    if (!bl) { hgt[i] = 0.02; const c0 = YARN[chart(cC, Math.floor(rowF))]; col[i * 3] = c0[0] * 0.25; col[i * 3 + 1] = c0[1] * 0.25; col[i * 3 + 2] = c0[2] * 0.25; continue; }
    hgt[i] = clamp(best);
    const base = YARN[bc];
    const tone = 1 + (hash(bl.cC + bl.side * 31, bl.row) - 0.5) * 0.16 + (bl.fib - 0.5) * 0.34 + (bl.tw - 0.0) * 0.07;
    const fine = 1 + (n2(x * 0.9, y * 0.9) - 0.5) * 0.16;
    col[i * 3] = base[0] * tone * fine; col[i * 3 + 1] = base[1] * tone * fine; col[i * 3 + 2] = base[2] * tone * fine;
  }
}

// soften the winner-takes-all stair edges (3x3 tent filter on height + colour)
function soften(a, ch) {
  const t = new Float32Array(a.length);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let c = 0; c < ch; c++) {
    const x0 = Math.max(0, x - 1), x1 = Math.min(W - 1, x + 1), b = y * W;
    t[(b + x) * ch + c] = 0.25 * a[(b + x0) * ch + c] + 0.5 * a[(b + x) * ch + c] + 0.25 * a[(b + x1) * ch + c];
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let c = 0; c < ch; c++) {
    const y0 = Math.max(0, y - 1), y1 = Math.min(H - 1, y + 1);
    a[(y * W + x) * ch + c] = 0.25 * t[(y0 * W + x) * ch + c] + 0.5 * t[(y * W + x) * ch + c] + 0.25 * t[(y1 * W + x) * ch + c];
  }
}
soften(hgt, 1); soften(col, 3);
// ---- lighting
const img = new Float32Array(W * H * 3);
const L = (() => { const v = [-0.5, -0.58, 0.64], n = Math.hypot(...v); return v.map(c => c / n); })();
const SGL = 10;
for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
  const i = y * W + x;
  const gx = (hgt[i + 1] - hgt[i - 1]) * 0.5 * SGL, gy = (hgt[i + W] - hgt[i - W]) * 0.5 * SGL;
  const nl = Math.hypot(gx, gy, 1), nx = -gx / nl, ny = -gy / nl, nz = 1 / nl;
  const dif = clamp((nx * L[0] + ny * L[1] + nz * L[2]) * 0.62 + 0.38);
  const h = hgt[i], ao = 0.3 + 0.7 * Math.pow(clamp(h * 1.05), 0.9);
  const sheen = Math.pow(1 - nz, 1.8) * 0.5;
  const folds = 0.72 + 0.55 * fbm(x * 0.0011 + 4, y * 0.0009, 3);
  const pool = 0.55 + 0.7 * Math.exp(-(((x - W * 0.58) / (W * 0.8)) ** 2) - (((y - H * 0.56) / (H * 0.42)) ** 2));
  const lit = (0.1 + 1.05 * dif * ao) * folds * pool;
  for (let c = 0; c < 3; c++) {
    const warm = [1.06, 0.97, 0.84][c], b = col[i * 3 + c];
    img[i * 3 + c] = b * lit * warm + sheen * (b * 0.45 + 22) * ao * folds * pool;
  }
}
// ---- convert, add stray fibres in the focus band
const to8 = (src) => { const o = Buffer.alloc(W * H * 3); for (let k = 0; k < o.length; k++) o[k] = clamp(src[k] / 255) * 255; return o; };
const sharpRaw = to8(img);
let hairs = '';
for (let k = 0; k < 11000; k++) {
  const y = clamp(0.56 + (rnd() + rnd() + rnd() - 1.5) * 0.3) * H, x = rnd() * W;
  const xi = Math.min(W - 1, Math.floor(x)), yi = Math.min(H - 1, Math.floor(y)), j = (yi * W + xi) * 3;
  const ang = rnd() * Math.PI, len = rr(10, 46), bend = rr(-0.4, 0.4) * len;
  const lc = c => Math.round(clamp((sharpRaw[j + c] * 1.25 + 26) / 255) * 255);
  hairs += `<path d="M${x.toFixed(1)} ${y.toFixed(1)} q${(Math.cos(ang) * len / 2 + bend * Math.sin(ang)).toFixed(1)} ${(Math.sin(ang) * len / 2 - bend * Math.cos(ang)).toFixed(1)} ${(Math.cos(ang) * len).toFixed(1)} ${(Math.sin(ang) * len).toFixed(1)}" stroke="rgb(${lc(0)},${lc(1)},${lc(2)})" stroke-width="${rr(0.7, 1.4).toFixed(2)}" stroke-opacity="${rr(0.25, 0.6).toFixed(2)}" fill="none" stroke-linecap="round"/>`;
}
const hairPng = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${hairs}</svg>`)).png().toBuffer();
const sharpPng = await sharp(sharpRaw, { raw: { width: W, height: H, channels: 3 } }).composite([{ input: hairPng }]).png().toBuffer();
const mk = async s => (await sharp(sharpPng).removeAlpha().blur(s).raw().toBuffer());
const [b1, b2, sh] = await Promise.all([mk(6), mk(24), sharp(sharpPng).removeAlpha().raw().toBuffer()]);

// ---- tilt-shift depth of field + bokeh + vignette + grain
const fin = new Float32Array(W * H * 3);
for (let y = 0; y < H; y++) {
  const be = Math.pow(clamp(Math.abs(y - H * 0.56) / (H * 0.46)), 1.25) * 1.25;
  for (let x = 0; x < W; x++) for (let c = 0; c < 3; c++) {
    const i = (y * W + x) * 3 + c;
    fin[i] = be < 0.45 ? lerp(sh[i], b1[i], be / 0.45) : lerp(b1[i], b2[i], clamp((be - 0.45) / 0.6));
  }
}
const lights = [];
for (let k = 0; k < 30; k++) {
  const top = rnd() < 0.82;
  const y = top ? rr(-0.02, 0.27) * H : rr(0.86, 1.02) * H, x = rr(0, 1) * W, r = rr(34, 120) * (top ? 1 : 0.8);
  const cc = rnd(); const colr = cc < 0.62 ? [255, 190, 96] : cc < 0.8 ? [255, 120, 70] : cc < 0.92 ? [255, 236, 190] : [150, 235, 170];
  lights.push({ x, y, r, colr, a: rr(0.14, 0.34) * (top ? 1 : 0.7) });
}
for (const l of lights) {
  const x0 = Math.max(0, Math.floor(l.x - l.r - 2)), x1 = Math.min(W - 1, Math.ceil(l.x + l.r + 2));
  const y0b = Math.max(0, Math.floor(l.y - l.r - 2)), y1 = Math.min(H - 1, Math.ceil(l.y + l.r + 2));
  for (let y = y0b; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const d = Math.hypot(x - l.x, y - l.y) / l.r;
    if (d > 1.04) continue;
    const prof = (d < 1 ? 0.62 + 0.9 * sm(clamp((d - 0.72) / 0.28)) : 0) * clamp((1.04 - d) / 0.04) * (1 - 0.18 * (1 - d));
    const i = (y * W + x) * 3;
    for (let c = 0; c < 3; c++) fin[i + c] += l.colr[c] * prof * l.a * 0.9;
  }
}
const outBuf = Buffer.alloc(W * H * 3);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const dx = (x - W / 2) / (W / 2), dy = (y - H * 0.52) / (H / 2), vg = 1 - 0.34 * clamp(Math.hypot(dx * 0.9, dy * 0.8) - 0.35);
  const g = (rnd() + rnd() - 1) * 5;
  for (let c = 0; c < 3; c++) { const i = (y * W + x) * 3 + c; outBuf[i] = clamp((fin[i] * vg + g) / 255) * 255; }
}
await sharp(outBuf, { raw: { width: W, height: H, channels: 3 } }).png().toFile(out);
console.log('wrote', out, W, H);
