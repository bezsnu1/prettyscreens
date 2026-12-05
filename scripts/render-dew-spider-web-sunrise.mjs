#!/usr/bin/env node
// Code-rendered phone wallpaper: an orb spider web strung with dew drops, backlit by sunrise over a meadow.
// Technique: an orb web built like the real thing (jittered radial spokes, a polygonal capture spiral that
// runs straight between spokes, sagging lower turns) on a slightly tilted plane. Silk is rasterised as
// anti-aliased splats; it only lights up where the thread is perpendicular to the direction of the sun, so the
// glints line up into a streak through the light source, with a faint iridescent hue drift. Dew drops sit along
// the spiral (bigger lower down) and are shaded as ball lenses: an inverted, magnified view of the blurred
// meadow, dark refraction rim, specular dot and a warm caustic crescent. The web layer is depth-of-field
// blurred by its distance to the focus plane and composited over a bokeh meadow; bloom, tone map, grain.
// Usage: node scripts/render-dew-spider-web-sunrise.mjs <out.png> [scale]
import sharp from 'sharp';

const S = Number(process.argv[3] || 1);
const W = Math.round(1440 * S), H = Math.round(3120 * S), N = W * H;
const out = process.argv[2] || 'web.png';
let seed = 77031;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const rr = (a, b) => a + (b - a) * rnd();
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (a, b, c = 0) => { let h = (a * 374761393 + b * 668265263 + c * 2246822519) >>> 0; h = ((h ^ (h >>> 13)) * 1274126177) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vnoise = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi; const s = t => t * t * (3 - 2 * t); const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1); return lerp(lerp(a, b, s(fx)), lerp(c, d, s(fx)), s(fy)); };

function boxBlur(src, r) {
  if (r < 1) return new Float32Array(src);
  const tmp = new Float32Array(N), dst = new Float32Array(src);
  const pass = (a, b, horiz) => {
    const len = horiz ? W : H, lines = horiz ? H : W, step = horiz ? 1 : W, ls = horiz ? W : 1, inv = 1 / (2 * r + 1);
    for (let l = 0; l < lines; l++) {
      const base = l * ls; let acc = 0;
      for (let k = -r; k <= r; k++) acc += a[base + clamp(k, 0, len - 1) * step];
      for (let i = 0; i < len; i++) { b[base + i * step] = acc * inv; acc += a[base + Math.min(len - 1, i + r + 1) * step] - a[base + Math.max(0, i - r) * step]; }
    }
  };
  for (let p = 0; p < 3; p++) { pass(dst, tmp, true); pass(tmp, dst, false); }
  return dst;
}

const SUN = [0.8 * W, 0.2 * H];
const SUNC = [255, 196, 120];

// ---- background: out-of-focus meadow at sunrise (warm glow upper right, deep green below, bokeh)
const BG = [new Float32Array(N), new Float32Array(N), new Float32Array(N)];
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x, d = Math.hypot((x - SUN[0]) / W, (y - SUN[1]) / W);
  const glow = 1.15 * Math.exp(-d * d / 0.09) + 0.35 * Math.exp(-d * d / 0.6);
  const gy = y / H, n = vnoise(x / (260 * S), y / (260 * S));
  const green = [10 + 22 * n, 30 + 40 * n * (1 - gy * 0.4), 22 + 16 * n];
  const t = clamp(glow);
  BG[0][i] = lerp(green[0], 235, t * 0.9) + glow * 30; BG[1][i] = lerp(green[1], 165, t * 0.85) + glow * 18; BG[2][i] = lerp(green[2], 70, t * 0.8);
  const dark = 0.55 + 0.45 * (1 - sstep(0.55, 1, gy));
  for (let c = 0; c < 3; c++) BG[c][i] *= dark;
}
// bokeh discs: sunlit grass tips and leaves far behind
for (let k = 0; k < 160; k++) {
  const x = rr(-0.05, 1.05) * W, y = rr(0.25, 1.02) * H, r = rr(22, 85) * S;
  const warm = Math.exp(-Math.hypot((x - SUN[0]) / W, (y - SUN[1]) / W) * 2.2);
  const col = rnd() < 0.55 ? [120 + 120 * warm, 150 + 60 * warm, 50 + 20 * warm] : [40, 110 + 40 * warm, 60];
  const a = rr(0.08, 0.3) * (y < 0.3 * H ? 0.4 : 1);
  for (let yy = Math.max(0, Math.floor(y - r - 2)); yy <= Math.min(H - 1, y + r + 2); yy++) for (let xx = Math.max(0, Math.floor(x - r - 2)); xx <= Math.min(W - 1, x + r + 2); xx++) {
    const q = Math.hypot(xx - x, yy - y) / r; if (q > 1.02) continue;
    const e = sstep(1.02, 0.94, q) * (0.8 + 0.2 * sstep(0.7, 0.98, q));
    const i = yy * W + xx;
    for (let c = 0; c < 3; c++) BG[c][i] = lerp(BG[c][i], BG[c][i] + col[c], a * e);
  }
}
const BGB = BG.map(ch => boxBlur(ch, Math.round(10 * S)));
const BGL = BG.map(ch => boxBlur(ch, Math.round(26 * S))); // what the drops see (even softer)

// ---- web geometry (web plane coords -> screen), tilted: right side closer to the lens
const HUB = [0.56 * W, 0.56 * H];
const TILT = 0.84;
const toScreen = (u, v) => [HUB[0] + u * TILT, HUB[1] + v];
const depthOf = x => (x - HUB[0]) / W; // signed distance from the focus plane (focus through the hub)
const NSPOKE = 31;
const spokes = [];
for (let k = 0; k < NSPOKE; k++) spokes.push((k / NSPOKE) * Math.PI * 2 + rr(-0.05, 0.05));
const RMAX = 1.15 * W;
// spiral radius along spoke k for turn index j (spacing grows outwards, lower turns sag a bit)
const R0 = 0.07 * W, GAP = 0.028 * W;
const spiralR = (j, k) => {
  const a = spokes[k];
  const sag = 1 + 0.06 * Math.max(0, Math.sin(a));
  return (R0 + j * GAP * (1 + j * 0.012) + GAP * (k / NSPOKE)) * sag * (1 + 0.04 * (hash(j, k, 5) - 0.5));
};

const L = [new Float32Array(N), new Float32Array(N), new Float32Array(N), new Float32Array(N)]; // premult rgb + alpha
const splatLine = (x0, y0, x1, y1, width, shade) => {
  const len = Math.hypot(x1 - x0, y1 - y0); if (len < 0.5) return;
  const tx = (x1 - x0) / len, ty = (y1 - y0) / len, steps = Math.ceil(len / 0.7);
  for (let s = 0; s <= steps; s++) {
    const px = x0 + (x1 - x0) * (s / steps), py = y0 + (y1 - y0) * (s / steps);
    if (px < -2 || py < -2 || px > W + 1 || py > H + 1) continue;
    const col = shade(px, py, tx, ty); if (!col) continue;
    const rad = Math.ceil(width + 1);
    for (let oy = -rad; oy <= rad; oy++) for (let ox = -rad; ox <= rad; ox++) {
      const X = Math.round(px) + ox, Y = Math.round(py) + oy; if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
      const dx = X - px, dy = Y - py, dn = Math.abs(dx * -ty + dy * tx);
      const cov = clamp(width * 0.5 + 0.5 - dn) * 0.22;
      if (cov <= 0) continue;
      const i = Y * W + X, a = L[3][i], na = clamp(a + cov * (1 - a));
      const add = na - a;
      L[0][i] += col[0] * add; L[1][i] += col[1] * add; L[2][i] += col[2] * add; L[3][i] = na;
    }
  }
};
// silk shading: glints where the thread is perpendicular to the direction of the sun
const silk = (px, py, tx, ty) => {
  const sx = SUN[0] - px, sy = SUN[1] - py, sl = Math.hypot(sx, sy) || 1;
  const along = (tx * sx + ty * sy) / sl;
  const glint = Math.exp(-(along * along) / 0.018);
  const hue = (px * 0.004 + py * 0.003) % 1;
  const irid = [0.75 + 0.25 * Math.sin(hue * 6.28), 0.75 + 0.25 * Math.sin(hue * 6.28 + 2.1), 0.75 + 0.25 * Math.sin(hue * 6.28 + 4.2)];
  const base = 58, g = 520 * glint;
  return [base + g * irid[0], base * 0.95 + g * irid[1] * 0.92, base * 0.8 + g * irid[2] * 0.8];
};
const SW = 1.25 * S;
// radial spokes
for (let k = 0; k < NSPOKE; k++) {
  const a = spokes[k];
  const [x0, y0] = toScreen(Math.cos(a) * R0 * 0.3, Math.sin(a) * R0 * 0.3);
  const [x1, y1] = toScreen(Math.cos(a) * RMAX, Math.sin(a) * RMAX);
  splatLine(x0, y0, x1, y1, SW, silk);
}
// capture spiral: straight segments between neighbouring spokes, slight catenary sag
const drops = [];
for (let j = 0; j < 46; j++) {
  for (let k = 0; k < NSPOKE; k++) {
    const k2 = (k + 1) % NSPOKE;
    const r1 = spiralR(j, k), r2 = k2 === 0 ? spiralR(j + 1, 0) : spiralR(j, k2);
    if (r1 > RMAX) continue;
    const a1 = spokes[k], a2 = spokes[k2] + (k2 === 0 ? Math.PI * 2 : 0);
    const p1 = [Math.cos(a1) * r1, Math.sin(a1) * r1], p2 = [Math.cos(a2) * r2, Math.sin(a2) * r2];
    const segs = 6;
    let prev = toScreen(...p1);
    for (let s = 1; s <= segs; s++) {
      const t = s / segs, sag = Math.sin(Math.PI * t) * 0.012 * Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
      const cur = toScreen(lerp(p1[0], p2[0], t), lerp(p1[1], p2[1], t) + sag);
      splatLine(prev[0], prev[1], cur[0], cur[1], SW, silk);
      prev = cur;
    }
    // dew drops strung along this segment
    const segLen = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) * 0.92;
    let t = rr(0.02, 0.12);
    while (t < 0.98) {
      const u = lerp(p1[0], p2[0], t), v = lerp(p1[1], p2[1], t) + Math.sin(Math.PI * t) * 0.012 * segLen;
      const [x, y] = toScreen(u, v);
      const lower = sstep(-0.2, 0.5, v / RMAX);
      const r = (rr(2.2, 5.5) + (rnd() < 0.12 ? rr(5, 11) : 0) + lower * rr(0, 5)) * S;
      if (x > -20 && y > -20 && x < W + 20 && y < H + 20) drops.push([x, y, r]);
      t += (r / S * 2.6 + rr(4, 16)) * S / Math.max(segLen, 1);
    }
  }
}
// ball-lens dew drops
const lw = (x, y) => { const X = clamp(Math.round(x), 0, W - 1), Y = clamp(Math.round(y), 0, H - 1); return Y * W + X; };
for (const [cx, cy, r] of drops) {
  for (let y = Math.max(0, Math.floor(cy - r - 1)); y <= Math.min(H - 1, Math.ceil(cy + r + 1)); y++)
    for (let x = Math.max(0, Math.floor(cx - r - 1)); x <= Math.min(W - 1, Math.ceil(cx + r + 1)); x++) {
      const dx = (x - cx) / r, dy = (y - cy) / r, q = Math.hypot(dx, dy);
      const a = clamp((1 - q) * r + 0.5); if (a <= 0) continue;
      const j = lw(cx - dx * r * 9, cy - dy * r * 9);
      let col = [0, 1, 2].map(c => BGL[c][j] * 1.8 + 18);
      const rim = sstep(0.55, 1, q);
      col = col.map(c => c * (1 - 0.72 * rim));
      const toSun = [SUN[0] - cx, SUN[1] - cy], ts = Math.hypot(...toSun) || 1, sd = [toSun[0] / ts, toSun[1] / ts];
      const spec = Math.exp(-(((dx - sd[0] * 0.42) ** 2 + (dy - sd[1] * 0.42) ** 2) / 0.022));
      const caus = Math.exp(-(((q - 0.72) / 0.13) ** 2)) * clamp(-(dx * sd[0] + dy * sd[1]) / Math.max(q, 1e-3)) ** 2;
      col = [col[0] + 300 * spec + SUNC[0] * 0.9 * caus, col[1] + 290 * spec + SUNC[1] * 0.9 * caus, col[2] + 270 * spec + SUNC[2] * 0.9 * caus];
      const i = y * W + x;
      for (let c = 0; c < 3; c++) L[c][i] = L[c][i] * (1 - a) + col[c] * a;
      L[3][i] = clamp(L[3][i] * (1 - a) + a);
    }
}

// ---- depth of field on the web layer (focus plane through the hub, tilted)
const levels = [0, 2, 5, 10, 18, 30].map(r => Math.round(r * S));
const LB = levels.map(r => L.map(ch => boxBlur(ch, r)));
const O = [new Float32Array(N), new Float32Array(N), new Float32Array(N)];
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x;
  // plane tilted top-away: sharp band through the hub, softer upwards (calm clock area) and at the sides
  const dyf = (y - HUB[1]) / H;
  const coc = clamp(Math.max(0, -dyf - 0.1) * 13 + Math.max(0, dyf - 0.2) * 9 + Math.abs(depthOf(x)) * 2.5, 0, levels.length - 1.001);
  const k = Math.floor(coc), f = coc - k;
  const a = lerp(LB[k][3][i], LB[k + 1][3][i], f);
  for (let c = 0; c < 3; c++) O[c][i] = BGB[c][i] * (1 - a) + lerp(LB[k][c][i], LB[k + 1][c][i], f);
}

// ---- bloom, tone map, vignette, grain
const BL = O.map(ch => { const t = new Float32Array(N); for (let i = 0; i < N; i++) t[i] = Math.max(0, ch[i] - 200); return boxBlur(t, Math.round(18 * S)); });
const img = Buffer.alloc(N * 3);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x, vx = x / W - 0.6, vy = y / H - 0.45, vig = 1 - 0.45 * (vx * vx * 0.8 + vy * vy * 1.2);
  for (let c = 0; c < 3; c++) {
    const v = (O[c][i] + BL[c][i] * 0.9) / 255 * vig;
    const tm = 1 - Math.exp(-v * 1.45);
    img[i * 3 + c] = clamp(Math.round(tm * 255 + (rnd() + rnd() - 1) * 2.4), 0, 255);
  }
}
await sharp(img, { raw: { width: W, height: H, channels: 3 } }).png().toFile(out);
console.log('wrote', out, W, H, 'drops', drops.length);
