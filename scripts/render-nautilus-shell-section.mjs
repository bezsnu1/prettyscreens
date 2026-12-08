#!/usr/bin/env node
// Code-rendered desktop wallpaper: a halved nautilus shell (cut face up) on dark slate in warm side light.
// Technique: logarithmic-spiral coordinates (whorl index + across-whorl u from ln(rho)/b - phi), bowed septa at even
// angular steps with a siphuncle tube, recessed concave chambers and a deep body chamber as one height field;
// finite-difference normals, short ray-marched self-shadows toward the light, polished nacre cut walls with growth
// lines and thin-film iridescence in the chambers, tiger-striped porcelain on the outer whorl seen as a rounded rim;
// blurred contact shadow on fBm slate, vignette, bloom, film grain.
// Usage: node scripts/render-nautilus-shell-section.mjs <out.png> [scale]
import sharp from 'sharp';

const S = Number(process.argv[3] || 1);
const W = Math.round(3840 * S), H = Math.round(2160 * S), N = W * H;
const out = process.argv[2] || 'nautilus.png';
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const fract = (v) => v - Math.floor(v);
const hash = (a, b, c = 0) => { let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1440662683)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vnoise = (x, y, c = 0) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi; const s = (t) => t * t * (3 - 2 * t); const a = hash(xi, yi, c), b = hash(xi + 1, yi, c), d = hash(xi, yi + 1, c), e = hash(xi + 1, yi + 1, c); return lerp(lerp(a, b, s(fx)), lerp(d, e, s(fx)), s(fy)); };
const fbm = (x, y, o = 4, c = 0) => { let v = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < o; i++) { v += a * vnoise(x * f, y * f, c + i * 7); n += a; f *= 2.03; a *= 0.5; } return v / n; };
const spec = (h) => { h = fract(h); return [clamp(Math.abs(h * 6 - 3) - 1), clamp(2 - Math.abs(h * 6 - 2)), clamp(2 - Math.abs(h * 6 - 4))]; };
const TAU = Math.PI * 2;

const L = (() => { const v = [-0.62, -0.52, 0.58], l = Math.hypot(...v); return v.map((c) => c / l); })();
const Lxy = Math.hypot(L[0], L[1]), LDX = L[0] / Lxy, LDY = L[1] / Lxy, LSLOPE = L[2] / Lxy;

// ---------- shell geometry ----------
const B = Math.log(3.1) / TAU;              // whorl expansion per turn
const TMAX = 5.6 * Math.PI;                // angle of the aperture
const RMAX = 0.43 * H;                     // outer wall radius at the aperture
const A = RMAX / Math.exp(B * TMAX);
const CX = 0.655 * W, CY = 0.535 * H, ROT = 2.25;
const DSEP = TAU / 13, BODY = TMAX - 0.75 * Math.PI, SEPT0 = 0.9 * Math.PI;
const RIM = 0.075;                          // outer porcelain rim width (fraction of rho)

// returns code: 0 outside, 1 cut wall, 2 chamber, 3 body chamber, 4 outer rim, 5 core; fills G
const G = { h: 0, u: 0, v: 0, th: 0, rho: 0, code: 0, wallOuter: 0, siph: 0 };
function shell(x, y) {
  const dx = x - CX, dy = y - CY, rho = Math.hypot(dx, dy) + 1e-6;
  let phi = Math.atan2(dy, dx) - ROT; phi -= TAU * Math.floor(phi / TAU); // 0..2pi
  G.rho = rho; G.siph = 0; G.wallOuter = 0;
  const t = Math.log(rho / A) / B;
  const kk = (t - phi) / TAU, k = Math.floor(kk), u = kk - k;
  const th = phi + TAU * (k + 1); // angle of the outer wall bounding this point
  const lip = 0.35 * Math.sin(Math.PI * u) - 0.12 * u;
  G.u = u; G.th = th;
  if (th > TMAX + lip) {
    // outside the last whorl: porcelain rim just beyond the outer wall of the last whorl
    const thIn = th - TAU; // the whorl just inside
    if (thIn <= TMAX - 0.12 && thIn > 0) {
      const rOut = A * Math.exp(B * thIn); // outer wall radius of the last whorl at this phi
      const e = (rho - rOut) / (rOut * RIM);
      if (e < 1) { G.code = 4; G.v = e; G.h = -Math.pow(e, 2.2) * rOut * RIM * 2.2; G.th = thIn; return 4; }
    }
    G.code = 0; G.h = -0.45 * RMAX; return 0;
  }
  if (th < 2.2) { G.code = 5; G.h = -2 * S; return 5; }
  const width = rho * (1 - 1 / Math.exp(B * TAU)) * 1.0; // width of this whorl at the point (approx)
  const wallT = 0.055 + 0.03 * sstep(0, TAU * 2, th); // spiral wall thickness (fraction of whorl width)
  // body chamber (no septa), open toward the aperture
  const inBody = th > BODY;
  // septa: bowed curves at even steps of the outer-wall angle
  const q = (th + 0.7 * DSEP * Math.pow(Math.sin(Math.PI * u), 0.8)) / DSEP, i = Math.round(q);
  const sepDist = Math.abs(q - i) * DSEP * rho; // px
  const sepOK = !inBody && i * DSEP < BODY && i * DSEP > SEPT0 - 0.01;
  const sepT = 0.03 * width + 1.5 * S;
  const uIn = u * width, uOut = (1 - u) * width, wallPx = wallT * width;
  const wallDist = Math.min(uIn - wallPx * 0.6, uOut - wallPx * 1.15);
  if (wallDist < 0 || (sepOK && sepDist < sepT * 0.5)) {
    G.code = 1; G.h = 0; G.wallOuter = uOut < wallPx * 1.15 ? 1 - uOut / (wallPx * 1.15) : 0; return 1;
  }
  // chamber interior: concave bowl, deeper in the middle
  const uu = clamp((u - wallT * 0.6) / (1 - wallT * 1.75));
  if (inBody || th < SEPT0) {
    const along = inBody ? clamp((th - BODY) / (TMAX - BODY)) : 0.5;
    const depth = (inBody ? 0.85 : 0.45) * width;
    G.code = inBody ? 3 : 2; G.v = along;
    G.h = -depth * Math.pow(Math.sin(Math.PI * uu), 0.55) * (inBody ? sstep(0, 0.12, along) * (1 - 0.35 * along) + 0.02 : 1);
    return G.code;
  }
  const v = clamp(fract(q + 0.5) * DSEP * rho / (DSEP * rho)); // 0..1 between septa
  const vEdge = Math.min(fract(q + 0.5), 1 - fract(q + 0.5)) * DSEP * rho; // px to nearest septum
  const vv = clamp((vEdge - sepT * 0.5) / (DSEP * rho * 0.5 - sepT * 0.5));
  G.code = 2; G.v = v;
  // siphuncle: a thin tube through the middle of the chambers
  const sd = Math.abs(u - 0.5) * width;
  G.siph = 1 - sstep(0.035 * width, 0.05 * width, sd);
  const depth = 0.42 * width;
  G.h = -depth * Math.pow(Math.sin(Math.PI * uu), 0.5) * Math.pow(Math.sin(Math.PI * 0.5 * vv), 0.45) + G.siph * depth * 0.55;
  return 2;
}
const hAt = (x, y) => { shell(x, y); return G.h; };

// ---------- background slate ----------
const sw = Math.round(W / 4), shh = Math.round(H / 4), mask = Buffer.alloc(sw * shh);
for (let y = 0; y < shh; y++) for (let x = 0; x < sw; x++) mask[y * sw + x] = shell(x * 4 + 2, y * 4 + 2) ? 255 : 0;
const shadowA = await sharp(mask, { raw: { width: sw, height: shh, channels: 1 } }).blur(14).raw().toBuffer();
const shadowB = await sharp(mask, { raw: { width: sw, height: shh, channels: 1 } }).blur(3).raw().toBuffer();
const sampleQ = (buf, x, y) => { const ch = buf.length / (sw * shh), X = clamp(Math.round(x / 4), 0, sw - 1), Y = clamp(Math.round(y / 4), 0, shh - 1); return buf[(Y * sw + X) * ch] / 255; };

const col = new Float32Array(N * 3);
const SUN = [1.0, 0.86, 0.68];
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = (y * W + x) * 3, u = x / W, v = y / H;
  const code = shell(x, y);
  let r, g, b;
  if (code === 0) {
    const tex = 0.75 + 0.4 * fbm(x / (340 * S), y / (300 * S), 6, 3) + 0.1 * (vnoise(x / (2.5 * S), y / (2.5 * S), 9) - 0.5);
    const pool = 0.012 + 0.07 * Math.exp(-(((u - 0.62) / 0.42) ** 2 + ((v - 0.45) / 0.55) ** 2));
    const sh = 1 - 0.85 * sampleQ(shadowA, x - 120 * S, y - 100 * S) - 0.5 * sampleQ(shadowB, x - 14 * S, y - 12 * S);
    const l = pool * tex * clamp(sh);
    r = l * 0.35; g = l * 0.62; b = l * 0.75;
  } else {
    // normal from the height field
    const e = 1.5 * S, h0 = G.h, uu = G.u, vv = G.v, th = G.th, rho = G.rho, wo = G.wallOuter, siph = G.siph;
    const hx = hAt(x + e, y), hy = hAt(x, y + e);
    let nx = -(hx - h0) / e, ny = -(hy - h0) / e, nz = 1; const nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl;
    // soft self-shadow: march toward the light over the height field
    let lit = 1;
    if (code !== 1) {
      const width = rho * (1 - 1 / Math.exp(B * TAU));
      const jit = hash(x, y, 77);
      for (let j = 0; j < 10; j++) {
        const s = width * 0.006 * (j + jit) ** 1.7 + 1.5 * S;
        const hh = hAt(x + LDX * s, y + LDY * s);
        const need = h0 + s * LSLOPE;
        if (hh > need) lit = Math.min(lit, clamp(1 - (hh - need) / (width * 0.12)));
      }
      lit = 0.15 + 0.85 * lit;
    }
    const diff = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]);
    const hz = L[2] + 1, hl = Math.hypot(L[0], L[1], hz), sp = Math.max(0, (nx * L[0] + ny * L[1] + nz * hz) / hl);
    let ar, ag, ab, gloss = 0.25, irid = 0;
    if (code === 1) {
      // polished cut wall: pearly cream with growth lines, porcelain outer layer with brown stripes
      const lines = 0.9 + 0.1 * Math.sin(Math.log(rho / A) / B * 3.0 + 4 * fbm(x / (60 * S), y / (60 * S), 2, 5));
      ar = 0.82 * lines; ag = 0.74 * lines; ab = 0.62 * lines;
      const stripe = sstep(0.3, 0.8, Math.sin(th * 7 + 6 * fbm(th * 1.3, rho / (160 * S), 3, 11)) * 0.5 + 0.5) * sstep(TAU * 1.6, TAU * 2.2, th);
      const outerLayer = sstep(0.55, 0.8, wo);
      ar = lerp(ar, lerp(0.86, 0.5, stripe), outerLayer); ag = lerp(ag, lerp(0.8, 0.2, stripe), outerLayer); ab = lerp(ab, lerp(0.68, 0.07, stripe), outerLayer);
      irid = 0.06 * (1 - outerLayer); gloss = 0.5;
    } else if (code === 2 || code === 5) {
      // nacre chamber
      const k = fbm(x / (140 * S), y / (140 * S), 3, 21);
      ar = 0.62 + 0.1 * k; ag = 0.55 + 0.08 * k; ab = 0.5 + 0.08 * k;
      irid = 0.42; gloss = 0.7;
      if (siph > 0) { ar = lerp(ar, 0.5, siph * 0.6); ag = lerp(ag, 0.33, siph * 0.6); ab = lerp(ab, 0.2, siph * 0.6); }
    } else if (code === 3) {
      // deep body chamber: nacre fading to amber shadow
      const gl = 0.96 + 0.035 * Math.sin(Math.log(rho / A) / B * 45 + 9 * fbm(x / (70 * S), y / (70 * S), 3, 7)) + 0.08 * (fbm(x / (25 * S), y / (25 * S), 3, 8) - 0.5);
      ar = 0.64 * gl; ag = 0.53 * gl; ab = 0.43 * gl; irid = 0.16; gloss = 0.5;
    } else {
      // outer porcelain rim with tiger flames, curving away
      const flame = sstep(0.3, 0.8, Math.sin(th * 7 + 6 * fbm(th * 1.3, rho / (160 * S) + vv * 2, 3, 11) + vv * 2.5) * 0.5 + 0.5) * sstep(TAU * 1.6, TAU * 2.2, th) * (0.6 + 0.4 * sstep(0, 0.6, vv));
      ar = lerp(0.85, 0.48, flame); ag = lerp(0.78, 0.19, flame); ab = lerp(0.64, 0.06, flame); gloss = 0.45;
    }
    // thin-film nacre colours drifting with angle and position
    if (irid > 0) {
      const hue = 0.55 * nz + 1.6 * fbm(x / (120 * S), y / (120 * S), 4, 33) + 0.3 * (nx - ny);
      const c = spec(hue);
      ar = lerp(ar, ar * (0.4 + 1.2 * c[0]), irid); ag = lerp(ag, ag * (0.4 + 1.2 * c[1]), irid); ab = lerp(ab, ab * (0.4 + 1.2 * c[2]), irid);
    }
    const occl = code === 1 ? 1 : clamp(1 + h0 / (rho * 0.9)); // deeper = less ambient
    const amb = 0.1 * occl;
    const keyL = diff * lit * 1.6;
    const spc = (Math.pow(sp, 60) * 1.4 + Math.pow(sp, 12) * 0.12) * gloss * lit;
    r = ar * (keyL * SUN[0] + amb * 0.6) + spc * SUN[0];
    g = ag * (keyL * SUN[1] + amb * 0.75) + spc * SUN[1];
    b = ab * (keyL * SUN[2] + amb * 0.95) + spc * SUN[2];
    if (code === 3) { const d = clamp(-h0 / (rho * 0.4)); r *= 1 - 0.45 * d; g *= 1 - 0.52 * d; b *= 1 - 0.6 * d; }
  }
  col[i] = r; col[i + 1] = g; col[i + 2] = b;
}

// bloom + tone map + grain
const qw = Math.round(W / 4), qh = Math.round(H / 4), bq = Buffer.alloc(qw * qh * 3);
for (let y = 0; y < qh; y++) for (let x = 0; x < qw; x++) {
  const i = ((y * 4) * W + x * 4) * 3;
  for (let k = 0; k < 3; k++) bq[(y * qw + x) * 3 + k] = Math.round(clamp((col[i + k] - 0.8) * 0.4) * 255);
}
const bloom = await sharp(bq, { raw: { width: qw, height: qh, channels: 3 } }).blur(10).resize(W, H, { kernel: 'cubic' }).raw().toBuffer();
const buf = new Uint8Array(N * 3);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = (y * W + x) * 3, u = x / W, v = y / H;
  const vig = 1 - 0.35 * clamp(((u - 0.6) / 0.75) ** 2 + ((v - 0.5) / 0.75) ** 2);
  const gr = (hash(x, y * 3 + 1) + hash(x * 5 + 2, y) - 1) * 0.014;
  for (let k = 0; k < 3; k++) {
    let val = (col[i + k] + (bloom[i + k] / 255) * 0.6) * vig;
    val = val * val / (val + 0.012); val = val / (1 + val * 0.5) * 1.35; val = Math.pow(clamp(val), 1 / 2.2) + gr;
    buf[i + k] = Math.round(clamp(val) * 255);
  }
}
await sharp(Buffer.from(buf.buffer), { raw: { width: W, height: H, channels: 3 } }).png().toFile(out);
console.log('wrote', out, W, H);
